import {sys} from 'cc';

declare const wx: {
    cloud?: {
        init(options: {env: string; traceUser?: boolean}): void;
        callFunction<T = unknown>(options: CloudFunctionOptions): Promise<CloudFunctionResponse<T>>;
        [key: string]: unknown;
    };
    [key: string]: unknown;
} | undefined;

export type CloudRuntime = 'wechat-minigame' | 'cloudbase-js-sdk' | 'unknown';

export class CloudbaseClientError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'CloudbaseClientError';
    }
}

export class CloudFunctionInvokeError extends CloudbaseClientError {
    readonly functionName: string;
    readonly code?: string;
    readonly requestId?: string;

    constructor(functionName: string, code?: string, requestId?: string) {
        super(code ? `${functionName} 调用失败（错误码：${code}）` : `${functionName} 未返回业务结果`);
        this.name = 'CloudFunctionInvokeError';
        this.functionName = functionName;

        if (code) {
            this.code = code;
        }

        if (requestId) {
            this.requestId = requestId;
        }
    }
}

export interface CloudbaseConfig {
    /**
     * CloudBase 环境 ID。公共仓库中不要填写真实值，由接入项目在启动时注入。
     */
    env: string;
    /**
     * 非微信小游戏运行时使用的 CloudBase 地域，例如 ap-shanghai。
     */
    region?: string;
    /**
     * 仅供客户端使用的 Publishable Key。
     * 不要在客户端放入 API Key、SecretId、SecretKey 或其他服务端凭据。
     */
    publishableKey?: string;
    traceUser?: boolean;
    timeout?: number;
    /**
     * 仅用于本仓库后端的本地联调身份回退。
     * 微信小游戏不需要该值；公开部署和正式身份方案必须保持为空。
     */
    localDebugUuid?: string;
}

export interface CloudFunctionOptions<
    TData extends object = Record<string, unknown>,
> {
    name: string;
    data?: TData;
}

export interface CloudFunctionResult<TResult = unknown> {
    result: TResult;
    requestId?: string;
    runtime: CloudRuntime;
}

interface CloudFunctionResponse<TResult = unknown> {
    result?: TResult;
    code?: string;
    message?: string;
    requestID?: string;
    requestId?: string;
    errMsg?: string;
    [key: string]: unknown;
}

export interface CloudFunctionClient {
    callFunction<TResult = unknown>(
        options: CloudFunctionOptions,
    ): Promise<CloudFunctionResponse<TResult>>;
    [key: string]: unknown;
}

interface ResolvedCloudbaseConfig extends CloudbaseConfig {
    env: string;
    timeout: number;
    traceUser: boolean;
}

const DEFAULT_TIMEOUT_MS = 15000;

class CloudbaseService {
    private client: CloudFunctionClient | null = null;
    private config: ResolvedCloudbaseConfig | null = null;
    private initPromise: Promise<CloudFunctionClient> | null = null;
    private runtime: CloudRuntime = 'unknown';
    private nativeAdapterRegistered = false;

    init(config: CloudbaseConfig): Promise<CloudFunctionClient> {
        const resolvedConfig = this.resolveConfig(config);

        if (this.initPromise) {
            if (!this.isSameConfig(resolvedConfig)) {
                return Promise.reject(
                    new CloudbaseClientError(
                        'CloudBase 已初始化，不能在同一进程中切换环境或鉴权配置',
                    ),
                );
            }

            return this.initPromise;
        }

        this.config = resolvedConfig;
        this.initPromise = this.initInternal(resolvedConfig).catch((error) => {
            this.client = null;
            this.config = null;
            this.runtime = 'unknown';
            this.initPromise = null;
            throw error;
        });

        return this.initPromise;
    }

    async callFunction<
        TResult = unknown,
        TData extends object = Record<string, unknown>,
    >(
        options: CloudFunctionOptions<TData>,
    ): Promise<CloudFunctionResult<TResult>> {
        if (!this.initPromise) {
            throw new CloudbaseClientError(
                'CloudBase 尚未初始化，请先调用 initCloudService(config)',
            );
        }

        const client = await this.initPromise;
        const response = await client.callFunction<TResult>(this.withLocalDebugUuid(options));
        const requestId = response.requestId || response.requestID;
        const responseCode = response.code ? String(response.code) : undefined;

        if (responseCode || response.result === undefined) {
            throw new CloudFunctionInvokeError(options.name, responseCode, requestId);
        }

        return {
            result: response.result,
            runtime: this.runtime,
            ...(requestId ? {requestId} : {}),
        };
    }

    getRuntime(): CloudRuntime {
        return this.runtime;
    }

    getClient(): CloudFunctionClient | null {
        return this.client;
    }

    isInitialized(): boolean {
        return this.client !== null;
    }

    private async initInternal(config: ResolvedCloudbaseConfig): Promise<CloudFunctionClient> {
        if (this.shouldUseWeChatCloud()) {
            return this.initWeChatCloud(config);
        }

        return this.initCloudbaseJsSdk(config);
    }

    private initWeChatCloud(config: ResolvedCloudbaseConfig): CloudFunctionClient {
        if (typeof wx === 'undefined' || !wx || !wx.cloud) {
            throw new CloudbaseClientError(
                '当前环境未提供 wx.cloud，无法初始化微信云开发',
            );
        }

        wx.cloud.init({
            env: config.env,
            traceUser: config.traceUser,
        });

        this.runtime = 'wechat-minigame';
        this.client = wx.cloud as unknown as CloudFunctionClient;
        console.log('[CloudbaseService] 微信云开发初始化完成');
        return this.client;
    }

    private async initCloudbaseJsSdk(
        config: ResolvedCloudbaseConfig,
    ): Promise<CloudFunctionClient> {
        if (!config.region) {
            throw new CloudbaseClientError(
                '非微信小游戏运行时需要配置 CloudBase region',
            );
        }

        if (!config.publishableKey) {
            throw new CloudbaseClientError(
                '非微信小游戏运行时需要配置 CloudBase Publishable Key',
            );
        }

        const cloudbaseModule = await import('@cloudbase/js-sdk');
        const cloudbaseSDK = ((cloudbaseModule as {default?: unknown}).default ||
            cloudbaseModule) as unknown as {
            init(options: Record<string, unknown>): unknown;
            useAdapters(adapter: unknown): void;
        };

        if (sys.isNative && !this.nativeAdapterRegistered) {
            const adapterModule = await import('@cloudbase/adapter-cocos_native');
            const cocosNativeAdapter =
                (adapterModule as {default?: unknown}).default || adapterModule;
            cloudbaseSDK.useAdapters(cocosNativeAdapter);
            this.nativeAdapterRegistered = true;
        }

        const app = cloudbaseSDK.init({
            env: config.env,
            region: config.region,
            accessKey: config.publishableKey,
            timeout: config.timeout,
        }) as CloudFunctionClient;

        this.runtime = 'cloudbase-js-sdk';
        this.client = app;
        console.log('[CloudbaseService] CloudBase JS SDK 初始化完成');
        return app;
    }

    private shouldUseWeChatCloud(): boolean {
        return typeof wx !== 'undefined' && Boolean(wx && wx.cloud);
    }

    private resolveConfig(config: CloudbaseConfig): ResolvedCloudbaseConfig {
        const env = String(config && config.env ? config.env : '').trim();

        if (!env) {
            throw new CloudbaseClientError('CloudBase env 不能为空');
        }

        const timeout = Number(config.timeout ?? DEFAULT_TIMEOUT_MS);

        if (!Number.isFinite(timeout) || timeout <= 0) {
            throw new CloudbaseClientError('CloudBase timeout 必须是正数');
        }

        const region = config.region ? String(config.region).trim() : undefined;
        const publishableKey = config.publishableKey
            ? String(config.publishableKey).trim()
            : undefined;
        const localDebugUuid = config.localDebugUuid
            ? String(config.localDebugUuid).trim()
            : undefined;

        const resolvedConfig: ResolvedCloudbaseConfig = {
            env,
            traceUser: config.traceUser === true,
            timeout,
        };

        if (region) {
            resolvedConfig.region = region;
        }

        if (publishableKey) {
            resolvedConfig.publishableKey = publishableKey;
        }

        if (localDebugUuid) {
            resolvedConfig.localDebugUuid = localDebugUuid;
        }

        return resolvedConfig;
    }

    private isSameConfig(config: ResolvedCloudbaseConfig): boolean {
        return Boolean(
            this.config &&
            this.config.env === config.env &&
            this.config.region === config.region &&
            this.config.publishableKey === config.publishableKey &&
            this.config.traceUser === config.traceUser &&
            this.config.timeout === config.timeout &&
            this.config.localDebugUuid === config.localDebugUuid,
        );
    }

    private withLocalDebugUuid<TData extends object>(
        options: CloudFunctionOptions<TData>,
    ): CloudFunctionOptions {
        const localDebugUuid =
            this.runtime === 'wechat-minigame' ? undefined : this.config?.localDebugUuid;

        if (!localDebugUuid) {
            return options as CloudFunctionOptions;
        }

        const data = (options.data || {}) as Record<string, unknown>;

        return {
            ...options,
            data: {
                ...data,
                uuid: localDebugUuid,
            },
        };
    }
}

export const cloudbaseService = new CloudbaseService();

export function initCloudService(config: CloudbaseConfig): Promise<CloudFunctionClient> {
    return cloudbaseService.init(config);
}

export function callCloudFunction<
    TResult = unknown,
    TData extends object = Record<string, unknown>,
>(
    options: CloudFunctionOptions<TData>,
): Promise<CloudFunctionResult<TResult>> {
    return cloudbaseService.callFunction<TResult, TData>(options);
}

export function getCloudbase(): CloudFunctionClient | null {
    return cloudbaseService.getClient();
}

export function getCloudRuntime(): CloudRuntime {
    return cloudbaseService.getRuntime();
}

export function isCloudServiceInitialized(): boolean {
    return cloudbaseService.isInitialized();
}

export function isWeChatGamePlatform(): boolean {
    return getCloudRuntime() === 'wechat-minigame';
}

export default cloudbaseService;
