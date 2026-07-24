import {_decorator, Component, director, Label} from 'cc';
import {
    callCloudFunction,
    CloudbaseConfig,
    CloudbaseClientError,
    CloudFunctionClient,
    CloudFunctionResult,
    getCloudRuntime,
    initCloudService,
} from './CloudbaseService';

const {ccclass} = _decorator;

export interface MessageFailure {
    success: false;
    message: string;
    errMsg?: never;
}

export interface ErrMsgFailure {
    success: false;
    errMsg: string;
    message?: never;
}

export type CloudFunctionFailure = MessageFailure | ErrMsgFailure;

export interface AdLimits {
    refreshMax: number;
    reviveMax: number;
    doubleGoldMax: number;
}

export interface UserAchievementState {
    unlocked: boolean;
    unlockedAt?: unknown;
}

export interface UserStats {
    totalRuns: number;
    settledRuns: number;
    bestWealth: number;
    bestFans: number;
    bestScore: number;
    totalAdViews: number;
    reviveAdCount: number;
    refreshAdCount: number;
    doubleGoldAdCount: number;
}

export interface EmptyLifeState {
    status: 'none';
}

export interface ActiveLifeState {
    status: 'started' | 'settling';
    runId: string;
    seed: string;
    configVersion: string;
    identityCandidateIds: string[];
    adLimits: AdLimits;
    startedAt?: unknown;
    settlingAt?: unknown;
}

export type UserLifeState = EmptyLifeState | ActiveLifeState;

export interface LoginUser {
    _id?: string;
    openid: string;
    appid?: string;
    unionid?: string;
    nickname: string;
    avatarUrl: string;
    gold: number;
    talents: Record<string, number>;
    achievements: Record<string, UserAchievementState>;
    stats: UserStats;
    life: UserLifeState;
    createdAt?: unknown;
    updatedAt?: unknown;
}

export interface LoginSuccess {
    success: true;
    isNewUser: boolean;
    user: LoginUser;
}

export type LoginFunctionResult = LoginSuccess | MessageFailure;

export type UpdateUserRequest =
    | {
        nickname: string;
        avatarUrl?: string;
    }
    | {
        nickname?: string;
        avatarUrl: string;
    };

export interface UpdateUserSuccess {
    success: true;
    user: {
        nickname?: string;
        avatarUrl?: string;
        updatedAt: unknown;
    };
}

export type UpdateUserFunctionResult = UpdateUserSuccess | MessageFailure;

export interface UpgradeTalentRequest {
    talentId: string;
}

export interface UpgradeTalentSuccess {
    success: true;
    gold: number;
    talentId: string;
    talentLevel: number;
}

export type UpgradeTalentFunctionResult =
    | UpgradeTalentSuccess
    | (MessageFailure & {
        gold?: number;
        needGold?: number;
    });

export interface IdentityCandidate {
    id: string;
    name: string;
    baseHealth: number;
    baseWealth: number;
    baseAbility: number;
    baseFans: number;
    bonusEventCategory: string;
    bonusValue: number;
}

export interface StartLifeSuccess {
    success: true;
    runId: string;
    seed: string;
    configVersion: string;
    identityCandidates: IdentityCandidate[];
    adLimits: AdLimits;
    reused?: true;
}

export type StartLifeFunctionResult = StartLifeSuccess | MessageFailure;

export type AdType = 'refresh' | 'revive' | 'doubleGold';

export interface RoundBoundAdIntentRequest {
    runId: string;
    adType: 'refresh' | 'revive';
    roundIndex: number;
    age: number;
}

export interface DoubleGoldAdIntentRequest {
    runId: string;
    adType: 'doubleGold';
    roundIndex?: never;
    age?: never;
}

export type RequestAdIntentRequest =
    | RoundBoundAdIntentRequest
    | DoubleGoldAdIntentRequest;

export interface RequestAdIntentSuccess {
    success: true;
    adIntentId: string;
    adType: AdType;
    runId: string;
    roundIndex: number | null;
    age: number | null;
    expiresAt: unknown;
}

export type RequestAdIntentFunctionResult =
    | RequestAdIntentSuccess
    | MessageFailure;

export interface LifeAttributes {
    health: number;
    wealth: number;
    ability: number;
    fans: number;
}

interface LifeRoundRecordBase {
    roundIndex: number;
    age: number;
    candidateEventIds: string[];
    selectedEventId: string;
}

export type LifeRoundRecord =
    | (LifeRoundRecordBase & {
        usedRefresh: false;
        refreshAdIntentId?: never;
        beforeRefreshCandidateEventIds?: never;
        afterRefreshCandidateEventIds?: never;
    })
    | (LifeRoundRecordBase & {
        usedRefresh: true;
        refreshAdIntentId: string;
        beforeRefreshCandidateEventIds: string[];
        afterRefreshCandidateEventIds: string[];
    });

export interface ReviveAdRecord {
    roundIndex: number;
    age: number;
    adIntentId: string;
}

export type DoubleGoldAdRecord =
    | {
        used: false;
        adIntentId?: never;
    }
    | {
        used: true;
        adIntentId: string;
    };

export interface ClientResultSnapshot {
    finalAttributes?: LifeAttributes;
    age?: number;
    [key: string]: unknown;
}

export interface SettleLifeRequest {
    runId: string;
    selectedIdentityId: string;
    rounds: LifeRoundRecord[];
    reviveAds: ReviveAdRecord[];
    doubleGoldAd: DoubleGoldAdRecord;
    /**
     * 仅用于客户端诊断；当前服务端不会把该字段作为结算或成就事实来源。
     */
    clientResult?: ClientResultSnapshot;
}

export type ScoreRank = 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export interface NewAchievement {
    id: string;
    name: string;
    category: string;
    hidden: boolean;
    conditionType: 'attribute' | 'specialEvent';
    rewardGold: number;
}

export interface LeaderboardUploadResult {
    uploaded: boolean;
    key: 'wealth';
    skipped?: true;
    reason?: 'notBestWealth';
    errorCode?: string;
}

export interface LeaderboardChange {
    wealthImproved: boolean;
    scoreImproved: boolean;
    upload: LeaderboardUploadResult;
    uploadPersisted: false;
}

export interface SettlementUserPatch {
    gold: number;
    talents: Record<string, number>;
    achievements: Record<string, UserAchievementState>;
    stats: UserStats;
    life: EmptyLifeState;
}

export interface SettleLifeSuccess {
    success: true;
    finalAge: number;
    finalAttributes: LifeAttributes;
    score: number;
    scoreRank: ScoreRank;
    baseGold: number;
    doubleGoldBonus: number;
    achievementGold: number;
    finalGold: number;
    newAchievements: NewAchievement[];
    leaderboardChange: LeaderboardChange;
    endedEarly: boolean;
    userPatch: SettlementUserPatch;
}

export type SettleLifeFunctionResult =
    | SettleLifeSuccess
    | (MessageFailure & {
        roundIndex?: number;
    });

export interface CurrentTimeSuccess {
    success: true;
    openid: string;
    clientTimestamp: number | null;
    serverTimestamp: number;
    latency: number | null;
}

export type CurrentTimeFunctionResult = CurrentTimeSuccess | ErrMsgFailure;

export function getCloudFunctionError(
    result: {success: boolean; message?: string; errMsg?: string},
    functionName: string,
): string | null {
    if (result.success) {
        return null;
    }

    return result.message || result.errMsg || `${functionName} 调用失败`;
}

function getSafeErrorMessage(error: unknown): string {
    if (error instanceof CloudbaseClientError) {
        return error.message;
    }

    return 'CloudBase SDK 调用异常（详情已省略）';
}

@ccclass('CloudbaseAPI')
export class CloudbaseAPI extends Component {
    initialize(config: CloudbaseConfig): Promise<CloudFunctionClient> {
        return initCloudService(config);
    }

    async login(): Promise<LoginFunctionResult> {
        const response = await this.loginWithResponse();
        return response.result;
    }

    async loginWithResponse(): Promise<CloudFunctionResult<LoginFunctionResult>> {
        return callCloudFunction<LoginFunctionResult>({
            name: 'login',
        });
    }

    async updateUser(request: UpdateUserRequest): Promise<UpdateUserFunctionResult> {
        const response = await this.updateUserWithResponse(request);
        return response.result;
    }

    async updateUserWithResponse(
        request: UpdateUserRequest,
    ): Promise<CloudFunctionResult<UpdateUserFunctionResult>> {
        return callCloudFunction<UpdateUserFunctionResult, UpdateUserRequest>({
            name: 'updateUser',
            data: request,
        });
    }

    async upgradeTalent(
        request: UpgradeTalentRequest,
    ): Promise<UpgradeTalentFunctionResult> {
        const response = await this.upgradeTalentWithResponse(request);
        return response.result;
    }

    async upgradeTalentWithResponse(
        request: UpgradeTalentRequest,
    ): Promise<CloudFunctionResult<UpgradeTalentFunctionResult>> {
        return callCloudFunction<UpgradeTalentFunctionResult, UpgradeTalentRequest>({
            name: 'upgradeTalent',
            data: request,
        });
    }

    async startLife(): Promise<StartLifeFunctionResult> {
        const response = await this.startLifeWithResponse();
        return response.result;
    }

    async startLifeWithResponse(): Promise<
        CloudFunctionResult<StartLifeFunctionResult>
    > {
        return callCloudFunction<StartLifeFunctionResult>({
            name: 'startLife',
        });
    }

    async requestAdIntent(
        request: RequestAdIntentRequest,
    ): Promise<RequestAdIntentFunctionResult> {
        const response = await this.requestAdIntentWithResponse(request);
        return response.result;
    }

    async requestAdIntentWithResponse(
        request: RequestAdIntentRequest,
    ): Promise<CloudFunctionResult<RequestAdIntentFunctionResult>> {
        return callCloudFunction<RequestAdIntentFunctionResult, RequestAdIntentRequest>({
            name: 'requestAdIntent',
            data: request,
        });
    }

    async settleLife(request: SettleLifeRequest): Promise<SettleLifeFunctionResult> {
        const response = await this.settleLifeWithResponse(request);
        return response.result;
    }

    async settleLifeWithResponse(
        request: SettleLifeRequest,
    ): Promise<CloudFunctionResult<SettleLifeFunctionResult>> {
        return callCloudFunction<SettleLifeFunctionResult, SettleLifeRequest>({
            name: 'settleLife',
            data: request,
        });
    }

    async currentTime(clientTimestamp?: number): Promise<CurrentTimeFunctionResult> {
        const response = await this.currentTimeWithResponse(clientTimestamp);
        return response.result;
    }

    async currentTimeWithResponse(
        clientTimestamp?: number,
    ): Promise<CloudFunctionResult<CurrentTimeFunctionResult>> {
        const data = clientTimestamp === undefined
            ? undefined
            : {clientTimestamp};

        return callCloudFunction<
            CurrentTimeFunctionResult,
            {clientTimestamp: number}
        >({
            name: 'currentTime',
            ...(data ? {data} : {}),
        });
    }

    async onLoginButtonClick(): Promise<void> {
        try {
            const response = await this.loginWithResponse();
            const result = response.result;
            const errorMessage = getCloudFunctionError(result, 'login');

            if (errorMessage) {
                console.warn('[CloudbaseAPI] login failed', {
                    runtime: response.runtime,
                    requestId: response.requestId,
                    message: errorMessage,
                });
                return;
            }

            const loginResult = result as LoginSuccess;
            console.log('[CloudbaseAPI] login success', {
                runtime: response.runtime,
                requestId: response.requestId,
                isNewUser: loginResult.isNewUser,
            });

            const currentUser = director
                .getScene()
                ?.getChildByName('Canvas')
                ?.getChildByName('CurrentUser');
            const currentUserLabel = currentUser?.getComponent(Label);

            if (currentUserLabel) {
                currentUserLabel.string = '当前用户：已登录';
            }
        } catch (error) {
            console.error('[CloudbaseAPI] login call failed', getSafeErrorMessage(error));
        }
    }

    async onCurrentTimeButtonClick(): Promise<void> {
        try {
            const response = await this.currentTimeWithResponse(Date.now());
            const result = response.result;
            const errorMessage = getCloudFunctionError(result, 'currentTime');

            if (errorMessage) {
                console.warn('[CloudbaseAPI] currentTime failed', {
                    runtime: response.runtime,
                    requestId: response.requestId,
                    message: errorMessage,
                });
                return;
            }

            const currentTimeResult = result as CurrentTimeSuccess;
            console.log('[CloudbaseAPI] currentTime success', {
                runtime: response.runtime,
                requestId: response.requestId,
                clientTimestamp: currentTimeResult.clientTimestamp,
                serverTimestamp: currentTimeResult.serverTimestamp,
                latency: currentTimeResult.latency,
            });
            console.log('[CloudbaseAPI] cloud runtime', getCloudRuntime());
        } catch (error) {
            console.error(
                '[CloudbaseAPI] currentTime call failed',
                getSafeErrorMessage(error),
            );
        }
    }
}
