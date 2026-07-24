# Cocos Creator 云函数调用示例

本目录提供可复制到 Cocos Creator 3.x 项目的 TypeScript 调用示例，匹配本仓库当前 7 个云函数：

* `login`
* `updateUser`
* `upgradeTalent`
* `startLife`
* `requestAdIntent`
* `settleLife`
* `currentTime`

它只负责 CloudBase 初始化、请求/响应类型和云函数调用。玩法演算仍由接入项目实现。

## 文件

* `CloudbaseService.ts`：选择微信小游戏 `wx.cloud` 或 CloudBase JS SDK 运行时，封装初始化和 `callFunction`。
* `CloudbaseAPI.ts`：定义当前业务契约，并为 7 个云函数提供类型化方法。

## 接入

将两个 `.ts` 文件复制到 Cocos Creator 项目的 `assets` 目录。统一示例包含 CloudBase JS SDK 和 Cocos Native 适配器的动态导入，因此目标工程需要安装这两个依赖；适配器只会在原生运行时注册：

```bash
npm install @cloudbase/js-sdk@^2.25.1 @cloudbase/adapter-cocos_native@^1.0.0
```

官方 Cocos 适配器当前要求 Cocos Creator 3.x、Node.js 22 及以上、`@cloudbase/js-sdk` 2.25.1 及以上，并要求在 `cloudbase.init()` 前注册原生适配器。本示例固定使用 JS SDK v2 兼容范围，避免 npm 的最新主版本变化影响复制结果；版本要求与最新用法以 [CloudBase Cocos Adapter 文档](https://docs.cloudbase.net/en/api-reference/webv2/adapter/cocos-adapter) 和 [JS SDK v2 初始化文档](https://docs.cloudbase.net/api-reference/webv2/initialization) 为准。

在场景启动阶段显式初始化一次。公共代码中只保留占位符，真实值应由接入项目的私有配置注入：

```ts
import {_decorator, Component} from 'cc';
import {CloudbaseAPI, LoginUser} from './CloudbaseAPI';

const {ccclass, property} = _decorator;

@ccclass('GameBootstrap')
export class GameBootstrap extends Component {
    @property(CloudbaseAPI)
    private cloudbaseAPI!: CloudbaseAPI;

    private currentUser: LoginUser | null = null;

    start(): void {
        void this.bootstrap();
    }

    private async bootstrap(): Promise<void> {
        try {
            await this.cloudbaseAPI.initialize({
                env: '<YOUR_CLOUDBASE_ENV_ID>',
                traceUser: false,
            });

            const loginResult = await this.cloudbaseAPI.login();

            if (!loginResult.success) {
                console.warn('[GameBootstrap] login 业务失败');
                return;
            }

            this.currentUser = loginResult.user;
        } catch {
            console.error('[GameBootstrap] CloudBase 初始化或调用失败（详情已省略）');
        }
    }
}
```

微信小游戏构建使用 `wx.cloud`，不需要 Publishable Key，也不要手动传 `openid`。

编辑器、浏览器或 Cocos Native 联调使用 CloudBase JS SDK：

```ts
await this.cloudbaseAPI.initialize({
    env: '<YOUR_CLOUDBASE_ENV_ID>',
    region: '<YOUR_CLOUDBASE_REGION>',
    publishableKey: '<YOUR_PUBLISHABLE_KEY>',
    traceUser: false,
    localDebugUuid: '<LOCAL_DEBUG_USER_ID>',
});
```

`localDebugUuid` 只适配本仓库后端当前的 `event.uuid` 本地调试回退，默认不会生成或发送，也不能替代微信调用者身份。它只应在非微信运行时的受控本地联调中显式设置，不得用于公开部署或正式身份方案。

初始化成功后若再次传入不同环境或鉴权配置，示例会明确报错，避免同一进程静默连接到错误环境。

## 调用示例

更新用户资料：

```ts
const result = await this.cloudbaseAPI.updateUser({
    nickname: 'Player',
    avatarUrl: 'https://example.invalid/avatar.png',
});
```

升级天赋：

```ts
const result = await this.cloudbaseAPI.upgradeTalent({
    talentId: 'strong_body',
});
```

开始对局：

```ts
const result = await this.cloudbaseAPI.startLife();

if (result.success) {
    const {runId, identityCandidates, adLimits} = result;
    // 保存到本局内存状态，后续生成回合记录；不要把完整响应写入日志。
}
```

申请刷新或复活广告意图时必须带回合和年龄：

```ts
const result = await this.cloudbaseAPI.requestAdIntent({
    runId,
    adType: 'refresh',
    roundIndex,
    age,
});
```

结算双倍金币不带回合和年龄：

```ts
const result = await this.cloudbaseAPI.requestAdIntent({
    runId,
    adType: 'doubleGold',
});
```

结算请求必须提交服务端可复算的完整选择记录：

```ts
const result = await this.cloudbaseAPI.settleLife({
    runId,
    selectedIdentityId,
    rounds,
    reviveAds,
    doubleGoldAd,
    clientResult: {
        finalAttributes,
        age,
    },
});
```

`clientResult` 仅用于诊断。当前服务端不会把客户端给出的最终属性或成就当作结算事实。

时间诊断：

```ts
const result = await this.cloudbaseAPI.currentTime(Date.now());
```

省略参数时不会发送 `clientTimestamp`，服务端返回的 `latency` 为 `null`。

## 错误处理

SDK 网络错误、缺少初始化配置等问题会抛出异常；CloudBase JS SDK 返回错误码或缺少业务 `result` 时，封装会抛出 `CloudFunctionInvokeError`，保留错误码与 `requestId`，但不会把 SDK 原始错误文本放进异常消息。云函数业务失败通常返回 `success: false`。当前 `currentTime` 失败使用 `errMsg`，其他函数通常使用 `message`，调用方需要同时处理：

```ts
const result = await this.cloudbaseAPI.startLife();

if (!result.success) {
    const message = result.message || result.errMsg || 'startLife 调用失败';
    throw new Error(message);
}
```

## 公开仓库注意事项

* 不要把真实环境 ID、Publishable Key 或本地调试用户 ID 写进本目录。
* Publishable Key 是客户端匿名权限凭据，但仍绑定具体项目；通用公共示例保留占位符即可。参考 [CloudBase API Key 文档](https://docs.cloudbase.net/api-reference/webv3/api-key)。
* API Key、SecretId、SecretKey、私钥和服务端令牌绝不能放进客户端代码。
* 不要记录 SDK 原始响应、完整 `user`、`openid`、`appid`、`unionid`、昵称或头像 URL。
* 真实配置应由目标 Cocos 项目的私有且被忽略的配置文件或本地构建参数注入。

## 接入方前置条件

接入方需要在自己的环境中完成以下配置；本仓库不能证明控制台、权限或目标工程已经配置：

* 部署本仓库 7 个云函数及其同步后的 `common` 目录。
* 创建 CloudBase 数据库 `user` 和 `ad_intent` 集合。
* 为 `settleLife` 配置 `storage.setUserStorage` 所需 OpenAPI 权限。
* 将微信小游戏关联到接入方自己的 CloudBase 环境。
* 浏览器或编辑器联调 JS SDK 时，将实际域名或带端口的 `localhost`/`127.0.0.1` 加入 CloudBase 安全来源列表，否则可能遇到 CORS 错误。

具体请求、返回和失败条件以 [`docs/api.md`](../../docs/api.md) 为准。
