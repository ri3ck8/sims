# 人生模拟小游戏当前云函数接口契约

## 一、文档职责

本文档面向前后端协作。

用于记录客户端调用当前七个云函数所需的请求字段、返回字段、错误规则和关键约束。

后端内部实现以 `docs/tech.md` 为准。

玩法规则以 `docs/planning.md` 为准。

本文档只描述当前代码行为。没有出现在当前请求或返回示例中的字段，不应由调用方自行补造。

---

## 二、通用约定

### 身份

云函数通过微信云开发上下文获取调用者身份。

后端优先使用 `cloud.getWXContext().OPENID`。

本地调试可兼容 `event.uuid`。

### 返回结构

当前返回结构保持简单。

客户端通过 `wx.cloud.callFunction` 调用后，以下业务响应位于调用结果的 `result` 字段中。

当前实现成功时在业务数据顶层返回 `success: true`。

当前实现失败时在业务数据顶层返回 `success: false`。除 `currentTime` 使用 `errMsg` 外，其余云函数使用 `message` 返回错误原因；部分失败结果还会附带 `gold`、`needGold` 或 `roundIndex` 等诊断字段。

当前实现尚未提供统一错误码、接口版本或稳定的失败响应包。云函数未捕获的数据库、网络或 SDK 异常仍可能直接使调用失败。

### 时间

服务器写入数据时使用服务器时间。

客户端时间只作为诊断或展示参考，不作为奖励和结算依据。

---

## 三、login

### 用途

登录或注册用户。

首次登录时创建 `user` 记录。

已有用户直接返回完整局外信息。

### 请求

```js
{}
```

### 返回

```js
{
  success: true,
  isNewUser,
  user: {
    _id,
    openid,
    appid,
    unionid,
    nickname,
    avatarUrl,
    gold,
    talents,
    achievements,
    life,
    stats,
    createdAt,
    updatedAt
  }
}
```

`isNewUser` 表示本次调用是否创建了新用户。当前实现返回的 `user` 还可能包含数据库中已有的兼容字段。

未能从微信上下文或本地调试字段取得身份时，当前失败返回为：

```js
{
  success: false,
  message: 'openid not found'
}
```

---

## 四、updateUser

### 用途

更新玩家可编辑资料。

不处理金币、天赋、成就和对局结果。

### 请求

```js
{
  nickname, // 可选
  avatarUrl // 可选
}
```

请求至少需要包含一个可更新字段。昵称会转为字符串、去除首尾空白并截取前24个 JavaScript 字符单元；空昵称会写为 `Player`。头像 URL 当前只转为字符串并去除首尾空白。

### 返回

```js
{
  success: true,
  user: {
    nickname,
    avatarUrl,
    updatedAt
  }
}
```

`user` 只包含本次实际提交并更新的资料字段以及 `updatedAt`；只更新一个资料字段时，另一个字段不会出现在返回中。

失败返回为：

```js
{
  success: false,
  message
}
```

---

## 五、upgradeTalent

### 用途

消耗金币升级天赋。

### 客户端调用约束

客户端调用前必须先根据本地用户数据和天赋配置判断当前天赋是否已达到最高等级。

若已达到最高等级，客户端应直接本地提示，不再请求 `upgradeTalent` 云函数。

服务端仍保留“天赋已达到最高等级”的失败条件，作为客户端状态过期或异常请求的兜底校验。

### 请求

```js
{
  talentId
}
```

### 返回

```js
{
  success: true,
  gold,
  talentId,
  talentLevel
}
```

### 失败条件

* 用户未登录
* 天赋ID不存在
* 天赋已达到最高等级
* 金币不足

普通失败返回 `{ success: false, message }`。金币不足时当前实现额外返回升级前金币和所需金币：

```js
{
  success: false,
  message: '金币不足',
  gold,
  needGold
}
```

---

## 六、startLife

### 用途

开始一局人生。

### 请求

```js
{}
```

### 返回

```js
{
  success: true,
  runId,
  seed,
  configVersion,
  identityCandidates: [
    {
      id,
      name,
      baseHealth,
      baseWealth,
      baseAbility,
      baseFans,
      bonusEventCategory,
      bonusValue
    }
  ],
  adLimits: {
    refreshMax,
    reviveMax,
    doubleGoldMax
  },
  reused // 仅复用已有对局时返回 true
}
```

新建对局时当前实现不返回 `reused` 字段；复用24小时内仍处于 `started` 状态的已有对局时返回 `reused: true`。

### 关键约束

* 服务器生成对局ID
* 服务器生成随机种子
* 服务器生成3个身份候选
* 服务器将当前对局可信状态写入 `user.life`
* 同一玩家同时只能存在一局未结算对局；若已有未过期对局，服务端可直接返回当前对局

失败返回为 `{ success: false, message }`。

---

## 七、requestAdIntent

### 用途

播放激励视频广告前，申请一次性广告意图。

广告意图用于绑定广告类型、对局、回合和过期时间，供 `settleLife` 校验一次性使用、过期状态和绑定关系。

当前函数只创建服务端意图，不接收或验证广告 SDK 的播放完成状态。原生 Canvas 联调 Demo 会直接申请并使用意图来模拟对应流程。

### 请求

```js
{
  runId,
  adType, // refresh | revive | doubleGold
  roundIndex, // refresh、revive 必填
  age         // refresh、revive 必填
}
```

`roundIndex` 和 `age` 在结算双倍金币场景可省略；当前实现会忽略这两个输入并在返回中写为 `null`。刷新和复活场景会将这两个字段转为数值并要求为整数。

### 返回

```js
{
  success: true,
  adIntentId,
  adType,
  runId,
  roundIndex,
  age,
  expiresAt
}
```

### 关键约束

* 用户必须已登录
* 对局必须存在于当前用户的 `user.life`
* `user.life.status` 必须为 `started`
* 广告类型必须是当前允许的三种类型
* 广告意图只可使用1次
* 广告意图过期后不可使用
* 广告意图只能用于创建时绑定的对局、广告类型和回合

### 失败条件

* 用户未登录
* 对局不存在
* 对局已结算
* 广告类型不合法
* 广告意图创建时机不合法

失败返回为 `{ success: false, message }`。

---

## 八、settleLife

### 用途

结束对局并进行服务端复算。

### 请求

```js
{
  runId,
  selectedIdentityId,
  rounds: [
    {
      roundIndex,
      age,
      candidateEventIds,
      selectedEventId,
      usedRefresh,
      refreshAdIntentId,
      beforeRefreshCandidateEventIds,
      afterRefreshCandidateEventIds
    }
  ],
  reviveAds: [
    {
      roundIndex,
      age,
      adIntentId
    }
  ],
  doubleGoldAd: {
    used,
    adIntentId
  },
  clientResult // 可选；当前实现不用于复算或成就判定
}
```

`rounds` 必须为非空数组且不得超过43项。当前实现会读取 `reviveAds` 中的 `adIntentId`，并根据服务端复算到的健康归零时机校验广告意图；客户端仍应按上述结构同时记录 `roundIndex` 和 `age`。

### 返回

```js
{
  success: true,
  finalAge,
  finalAttributes: {
    health,
    wealth,
    ability,
    fans
  },
  score,
  scoreRank,
  baseGold,
  doubleGoldBonus,
  achievementGold,
  finalGold,
  newAchievements: [
    {
      id,
      name,
      category,
      hidden,
      conditionType,
      rewardGold
    }
  ],
  leaderboardChange: {
    wealthImproved,
    scoreImproved,
    upload: {
      uploaded,
      key, // wealth
      skipped,
      reason,
      errorCode
    },
    uploadPersisted
  },
  endedEarly,
  userPatch: {
    gold,
    talents,
    achievements,
    stats,
    life
  }
}
```

`achievementGold` 是本局所有新成就奖励金币之和。当前实现的 `newAchievements` 不返回 `unlockedAt`；解锁时间只写入 `userPatch.achievements`。

### 排行榜返回约束

`settleLife` 复算通过并写入本局结算后，服务端先用本局最终财富与 `user.stats.bestWealth` 比较。

只有本局最终财富严格大于历史最大财富时，后端才调用微信 `storage.setUserStorage` 上报好友排行榜托管数据。

当前只上报财富榜，托管数据 key 为 `wealth`。

`user.stats.bestWealth` 记录玩家历史达到的最大财富，本局结算后会更新为 `max(历史最大财富, 本局最终财富)`。

`leaderboardChange.wealthImproved` 表示本局最终财富是否超过历史最大财富。

`leaderboardChange.upload.uploaded` 表示本次微信托管数据上报是否成功。排行榜上报失败不回滚本局金币、成就和统计写入；失败时可返回归一化的 `errorCode`，不会透传 OpenAPI 原始响应或错误文本。

如果本局财富没有超过历史最大财富，服务端不会调用微信上报接口，`leaderboardChange.upload.skipped` 返回 `true`，`reason` 为 `notBestWealth`。

当前方案不保存完整对局结果。`leaderboardChange.uploadPersisted` 保留为兼容字段，表示排行榜上报结果是否被额外持久化；当前固定不持久化，不影响本局结算成功状态。

财富榜上报值使用微信排行榜规范的 JSON 字符串：

```js
{
  wxgame: {
    score,
    update_time
  },
  detail: {
    score,
    scoreRank,
    finalAge,
    health,
    wealth,
    ability,
    fans,
    runId
  }
}
```

其中 `wxgame.score` 使用整数财富值，并受微信排行榜 Int32 分数限制；开放数据域展示游戏内好友榜时，应优先读取 `detail.wealth` 展示完整财富。

### 成就返回约束

`newAchievements` 只返回本次结算新达成的成就。

已解锁成就不重复返回。

成就达成结果由服务端复算产生，客户端上报的 `clientResult` 不作为成就事实来源。

成就条件分为两类：

* `attribute`：属性需求或对局统计需求
* `specialEvent`：完成指定特殊事件

成就奖励金币若存在，应计入 `finalGold`。

结算双倍金币广告不影响成就条件。

### 失败条件

* 对局不存在于当前用户的 `user.life`
* 对局正在结算或状态不合法
* 开局身份不在本局候选身份中
* 候选事件与服务器复算不一致
* 选择事件不在候选列表中
* 刷新次数超过每局3次
* 刷新广告意图不存在、过期、已使用或与当前回合不匹配
* 复活时机不合法
* 复活广告意图不存在、过期、已使用或与健康归零回合不匹配
* 结算双倍金币次数超过1次
* 结算双倍金币广告意图不存在、过期、已使用或与当前对局不匹配

失败时本局不发放奖励，并返回 `{ success: false, message }`。部分回合校验失败还会返回 `roundIndex`。

---

## 九、currentTime

### 用途

服务器时间、登录校验和网络延迟诊断工具。

不作为核心玩法流程依赖。

### 请求

```js
{
  clientTimestamp // 可选
}
```

未提供 `clientTimestamp` 时，返回中的 `clientTimestamp` 和 `latency` 均为 `null`。提供值时当前实现先使用 `Number` 转换；只有转换结果为有限数值时才计算 `latency`，否则 `latency` 为 `null`。

### 返回

```js
{
  success: true,
  openid,
  clientTimestamp,
  serverTimestamp,
  latency
}
```

`currentTime` 需要用户记录已经存在。用户不存在时，它与其他当前云函数不同，失败字段使用 `errMsg`：

```js
{
  success: false,
  errMsg: '用户不存在，请先登录'
}
```

---
