# 人生模拟小游戏当前回归检查

## 一、文档职责

本文档记录当前代码可执行的静态检查，以及需要在微信云开发环境中手工验证的已有行为。

玩法预期以 `docs/planning.md` 为准，接口字段以 `docs/api.md` 为准，后端实现以 `docs/tech.md` 为准。

## 二、测试现状

仓库没有业务行为自动化测试框架。根目录现有脚本覆盖：

- Excel 配置导出和共享代码同步
- 运行时资源配置生成
- 远程资源待上传目录生成
- 首包体积与资源分层
- Canvas 逻辑尺寸和 DPR 缩放关系

云函数、数据库、微信开放数据域和 Cocos Creator 目标工程仍需要在对应环境中联调。仓库内脚本通过不等于远程资源、控制台配置或真机行为已经通过。

## 三、可执行检查

```bash
npm run build:config
npm run assets:sync
npm run assets:prepare
npm run check:package-size
npm run check:canvas
```

附加语法检查可对 JavaScript 文件运行 `node --check`。修改 `scripts/cocos/` 后还应在目标 Cocos Creator 工程中完成 TypeScript 编译；Node 语法检查不能替代 Cocos 编译。

## 四、云函数手工回归

### login

- 首次调用创建一条用户记录。
- 已有用户返回标准化结果；仅当 `gold`、`talents`、`achievements`、`stats` 或 `life` 整个顶层字段缺失时才持久化默认值。
- 返回金币、天赋、成就、统计和当前对局状态。
- 无法取得调用者身份时返回 `success: false`。

### updateUser

- 仅昵称、仅头像或二者同时更新时，返回本次实际更新的字段。
- 空昵称写为 `Player`。
- 昵称去除首尾空白并截取前 24 个 JavaScript 字符单元。
- 请求不包含可更新字段时失败。

### upgradeTalent

- 有效天赋按目标等级配置扣除金币。
- 金币不足时不升级，并返回当前金币和所需金币。
- Lv10 继续升级时失败。
- 联调 Demo 在满级时本地拦截，不调用云函数。

### startLife

- 已登录用户得到 `runId`、`seed`、固定 `configVersion`、三个身份候选和广告次数限制。
- 24 小时内已有 `started` 对局时返回同一对局并包含 `reused: true`。
- `settling` 状态拒绝开新局。
- 用户不存在时失败。

### currentTime

- 已有用户时返回服务器时间戳。
- 有效客户端时间戳时返回延迟差；缺失或不能转换为有限数值时返回 `null`。
- 用户不存在时使用 `errMsg` 返回失败原因。

## 五、对局与事件手工回归

- 18 岁开始，正常流程提交 43 条回合记录并在 60 岁结束。
- 回合序号和年龄不连续时结算失败。
- 选择的身份必须来自本局三个候选。
- 每回合候选与服务端按 `seed` 和当前随函数部署的配置复算结果一致。
- 玩家选择必须属于当前展示候选。
- 同回合事件不重复，同分类最多两个，并尽量包含工作、学习或健康类事件。
- `oncePerGame`、`cooldown` 和同类持续事件限制生效。
- 即时事件当回合结算。
- 持续事件只在选择时判定一次，成功后按配置回合持续结算。
- 延迟事件在 `roundIndex + delayRounds + 1` 对应回合开始时结算。
- 每回合事件结算后按年龄扣减健康。
- 健康归零且没有合法复活意图时提前结束。
- 客户端伪造 `clientResult` 不改变服务端结算。
- 对局校验失败时不发放金币或成就。
- 已结算或正在结算的 `runId` 不重复发奖。

`configVersion` 当前只记录 `v0.1` 元数据；本回归不能把它解释为历史配置快照选择能力。

## 六、广告意图手工回归

原生 Canvas Demo 不播放真实激励视频，只模拟以下意图流程：

- `refresh`：最多三次，绑定当前对局、回合和年龄。
- `revive`：最多一次，只能在服务端复算到健康归零时使用。
- `doubleGold`：最多一次，绑定当前对局。

每类意图均应覆盖：

- 用户或对局不存在
- 对局状态不是 `started`
- 类型非法
- 刷新或复活缺少整数回合/年龄
- 意图不存在
- 十分钟后过期
- 已使用
- 跨用户、跨对局、跨类型或跨回合使用
- 同一个意图在一次结算请求中重复使用

核销成功后状态由 `pending` 更新为 `used`。代码不会把过期意图写成单独的 `expired` 状态。

真实广告加载、关闭回调和完整观看不在当前仓库实现范围内，不能通过上述模拟回归推断。

## 七、成就和财富榜手工回归

### 成就

- 只有 `settleLife` 服务端复算成功后才解锁。
- `attribute` 成就使用最终属性或整局统计快照。
- `specialEvent` 成就使用服务端事件记录。
- 已解锁成就不重复返回，也不重复发放金币。
- 同一局可解锁多个成就。
- 持续事件不会因后续每次持续收益重复触发特殊事件成就。
- 延迟事件在最终结果实际应用时才记录。
- 双倍金币意图不影响成就条件。

### 财富榜

- `user.stats.bestWealth` 保存历史最大财富。
- 只有本局最终财富严格创新高时才调用 `storage.setUserStorage`。
- 托管数据 key 为 `wealth`。
- `wxgame.score` 为整数并限制在 Int32 范围；完整财富位于 `detail.wealth`。
- 未创新高时返回 `skipped: true` 和 `reason: notBestWealth`。
- 上报失败不回滚本局金币、成就、统计和对局清理。
- `uploadPersisted` 当前固定为 `false`。

开放数据域的真实写入和好友榜读取依赖微信环境与后台配置，必须单独联调。

## 八、资源与 Canvas 检查

### 首包与资源清单

- `npm run check:package-size` 校验首包原始文件总量低于 4 MiB。
- `delivery = remote` 的文件必须被 `project.config.json` 排除。
- `delivery = package` 的运行时文件不得被排除。
- `js/asset-config.generated.js` 必须与 `asset-manifest.json` 一致。
- 公开仓库中的 `remoteBaseUrl` 应保持 `REPLACE_WITH_CLOUDBASE_DOMAIN` 占位值。

### Canvas

- `npm run check:canvas` 模拟多个逻辑尺寸和 DPR。
- 主 Canvas 物理尺寸等于逻辑尺寸乘以 `clamp(pixelRatio, 1, 3)`。
- 开放数据域使用主域下发的逻辑尺寸和渲染倍率。
- 布局和触摸继续使用逻辑坐标。

上述脚本是静态检查，不代表远程 URL、iOS/Android 真机、分享截图或内存表现已经验证。

## 九、Cocos Creator 示例回归

修改 `scripts/cocos/` 后检查：

- 示例覆盖 `login`、`updateUser`、`upgradeTalent`、`startLife`、`requestAdIntent`、`settleLife` 和 `currentTime`。
- 请求字段、成功返回、失败返回及可选字段与 `docs/api.md` 一致。
- 缺少初始化配置、重复使用不同配置初始化、云调用被拒绝和业务 `success: false` 都能得到明确错误。
- 微信小游戏运行时不会注入本地调试 UUID。
- 日志不输出原始响应、完整用户对象或用户标识。
- 在目标 Cocos Creator 工程中完成 TypeScript 编译和微信小游戏目标构建。

## 十、公开仓库脱敏检查

提交前扫描当前跟踪文件和拟提交的未跟踪文件，确认没有：

- 真实 CloudBase 环境 ID、托管域名或微信 AppID
- Publishable Key、SecretId、SecretKey、AKID、JWT、访问令牌或私钥
- 真实 `openid`、`unionid`、持久 UUID 或完整用户对象
- 个人邮箱、手机号、本机用户名或绝对路径
- 带账号密码的连接串

还需单独检查 Git 历史。当前工作树替换为占位符不会自动移除旧提交中的标识。
