# 人生模拟小游戏当前后端技术说明

## 一、文档职责

本文档记录当前工程结构、云函数职责、服务端对局流程、数据结构和资源运行时实现。

玩法规则以 `docs/planning.md` 为准，接口字段以 `docs/api.md` 为准，回归范围以 `docs/qa.md` 为准。

## 二、工程边界

仓库包含：

- 微信云开发云函数
- Excel 策划配置导出
- 原生 Canvas 微信小游戏联调 Demo
- 微信开放数据域好友财富榜示例
- Cocos Creator 云函数调用示例
- 图片资源分层和包体检查脚本

`js/main.js` 是联调当前云函数和玩法流程的 Demo。`scripts/cocos/` 是可复制到外部 Cocos Creator 工程的调用参考，二者都不是独立 SDK。

## 三、技术栈

- 平台：微信小游戏云开发
- 云函数运行时：Node.js
- 服务端 SDK：`wx-server-sdk`
- 模块规范：CommonJS
- 数据库：微信云开发文档型数据库
- 小游戏界面：原生 Canvas
- 策划配置源：Excel，运行时读取导出的 JSON

每个云函数在自己的目录中包含 `index.js`、`package.json`、`config.json` 和同步后的 `common/`。

## 四、项目结构

```text
├── cloudfunctions/
│   ├── common/
│   │   ├── config/                    # 导出的策划配置 JSON
│   │   ├── game.js                    # 随机、事件、评分、金币和成就规则
│   │   └── user.js                    # 身份获取和用户查询
│   ├── login/
│   ├── updateUser/
│   ├── upgradeTalent/
│   ├── startLife/
│   ├── requestAdIntent/
│   ├── settleLife/
│   └── currentTime/
├── docs/
├── excel/game-config.xlsx
├── images/
├── js/
│   ├── asset-config.generated.js
│   ├── main.js
│   └── render.js
├── openDataContext/index.js
├── scripts/
│   ├── cocos/
│   ├── export-config-from-excel.js
│   ├── sync-cloudfunctions-common.js
│   ├── sync-asset-config.js
│   ├── prepare-remote-assets.js
│   ├── check-minigame-package-size.js
│   └── check-canvas-scaling.js
├── asset-manifest.json
├── package.json
└── project.config.json
```

## 五、脚本命令

| 命令 | 当前作用 |
|------|----------|
| `npm run export:config` | 从 Excel 导出 JSON 到 `cloudfunctions/common/config/` |
| `npm run sync:cloudfunctions` | 把 `cloudfunctions/common/` 同步到七个云函数 |
| `npm run build:config` | 顺序执行配置导出与共享代码同步 |
| `npm run assets:sync` | 从 `asset-manifest.json` 生成运行时资源配置 |
| `npm run assets:prepare` | 生成版本化的远程资源待上传目录和哈希清单 |
| `npm run check:package-size` | 校验资源分层、忽略规则和 4 MiB 首包上限 |
| `npm run check:canvas` | 静态检查主域和开放数据域的 Canvas 缩放 |
| `npm run build:assets` | 准备远程资源并执行包体检查 |

修改 `cloudfunctions/common/` 后必须执行 `npm run sync:cloudfunctions`，否则各云函数可能继续使用旧副本。

## 六、身份与共享代码

每个云函数使用：

```js
cloud.init({env: cloud.DYNAMIC_CURRENT_ENV})
```

`cloudfunctions/common/user.js` 提供：

- `getOpenid(event)`：优先使用 `cloud.getWXContext().OPENID`；缺失时使用 `event.uuid` 作为本地调试回退。
- `getUser(event)`：按 `openid` 查询 `user` 集合。

`event.uuid` 是当前代码的调试兼容行为。客户端示例只允许在非微信运行时显式配置本地 UUID，公开仓库不保存真实值。

`cloudfunctions/common/game.js` 提供：

- 默认用户数据标准化
- 随机种子和对局 ID
- 身份候选
- 天赋加成
- 事件筛选、权重和确定性随机
- 即时、持续、延迟事件结算
- 健康衰减
- 评分和金币
- 成就判定

当前 `CONFIG_VERSION` 固定为 `v0.1`。

## 七、当前云函数职责

### login

1. 获取调用者身份并查询用户。
2. 已有用户返回标准化结果；仅当 `gold`、`talents`、`achievements`、`stats` 或 `life` 整个顶层字段缺失时才持久化默认值。
3. 新用户写入初始金币、八项 Lv1 天赋、空成就、默认统计和 `{status: 'none'}` 对局状态。
4. 返回完整用户对象。

### updateUser

只更新昵称和头像 URL。昵称会去除首尾空白、截取前 24 个 JavaScript 字符单元，空值写为 `Player`。

### upgradeTalent

1. 校验用户和天赋 ID。
2. 读取目标等级配置。
3. 校验最高等级和金币。
4. 扣除金币并更新对应天赋等级。
5. 返回剩余金币和新等级。

### startLife

1. 校验用户。
2. `settling` 状态拒绝开局。
3. 24 小时内已有 `started` 对局时复用。
4. 否则生成 `runId`、随机 `seed` 和三个身份候选。
5. 把固定 `configVersion = v0.1`、候选 ID、广告次数限制和开始时间写入 `user.life`。

该函数返回身份候选的基础属性，不单独返回计算后的本局初始属性。

### requestAdIntent

支持 `refresh`、`revive`、`doubleGold`：

1. 校验用户、当前对局和类型。
2. 刷新、复活要求整数 `roundIndex` 和 `age`。
3. 创建有效期十分钟、状态为 `pending` 的意图。
4. 返回意图 ID 和绑定信息。

该函数不发放奖励，也不接收广告播放完成回调。

### settleLife

1. 读取 `user.life` 并校验 `runId` 与 `started` 状态。
2. 校验身份来自本局候选。
3. 使用本局 `seed` 和当前随云函数部署的配置复算每个回合。
4. 校验候选、选择、刷新、复活、双倍金币和广告意图。
5. 计算最终属性、评分、金币和新成就。
6. 条件更新 `user.life.status` 为 `settling`，防止同一对局并发重复发奖。
7. 把已使用广告意图改为 `used`。
8. 更新用户金币、成就、统计并清空当前对局。
9. 财富创新高时调用 `storage.setUserStorage`。
10. 返回结算结果和 `userPatch`。

结算不会根据 `run.configVersion` 选择历史配置；该字段当前只是元数据。

### currentTime

要求用户已经存在，返回客户端时间戳、服务器时间戳和可计算的延迟。该函数使用 `errMsg` 返回业务失败，其他当前云函数主要使用 `message`。

## 八、对局复算

服务器是金币、成就、统计和财富榜结果的裁决方。客户端负责展示确定性预演并记录选择。

客户端提交：

- `runId`
- 选择的身份 ID
- 每回合年龄、候选和选择
- 刷新前后候选与刷新意图
- 复活意图
- 双倍金币意图
- 可选的 `clientResult`

`clientResult` 不参与服务端复算或成就判定。

每个回合的服务端顺序：

1. 校验回合序号和年龄。
2. 应用到期的持续或延迟效果。
3. 若健康归零，校验并使用复活意图；没有合法复活则提前结束。
4. 按当前属性和事件状态生成候选。
5. 校验刷新及广告意图。
6. 校验选择属于展示候选。
7. 应用事件成本和结果。
8. 应用当前年龄的健康衰减。
9. 再次处理健康归零。

正常流程要求 43 条回合记录；提前结束允许更短记录。详细随机和数值规则见 `docs/planning.md`。

原生 Canvas Demo 没有真实广告 SDK。点击刷新、复活或双倍金币后会直接申请意图并记录到结算请求，因此这里只能联调意图绑定与核销。

## 九、排行榜

财富榜不提供独立云函数。

`settleLife` 在本局财富严格超过 `user.stats.bestWealth` 时调用：

```js
cloud.openapi.storage.setUserStorage({
  openid,
  kvList: [{
    key: 'wealth',
    value: JSON.stringify({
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
    })
  }]
})
```

`wxgame.score` 限制为 Int32，开放数据域从 `detail.wealth` 读取完整财富。上报失败不回滚本局结算，当前也不持久化上报结果。

## 十、当前数据结构

### user

```js
{
  openid,
  appid,
  unionid,
  nickname,
  avatarUrl,
  gold,
  talents: {
    strong_body: 1,
    wealthy_family: 1,
    gifted_mind: 1,
    born_traffic: 1,
    workaholic: 1,
    startup_genius: 1,
    investment_master: 1,
    internet_sense: 1
  },
  achievements: {
    [achievementId]: {
      unlocked: true,
      unlockedAt
    }
  },
  stats: {
    totalRuns,
    settledRuns,
    bestWealth,
    bestFans,
    bestScore,
    totalAdViews,
    reviveAdCount,
    refreshAdCount,
    doubleGoldAdCount
  },
  life,
  createdAt,
  updatedAt
}
```

### user.life

无当前对局：

```js
{status: 'none'}
```

活动对局：

```js
{
  status: 'started', // 结算抢锁后为 settling
  runId,
  seed,
  configVersion,
  identityCandidateIds,
  adLimits,
  startedAt,
  settlingAt
}
```

结算成功后重新写为 `{status: 'none'}`。当前不保存完整历史对局或可重放的历史结算响应。

### ad_intent

```js
{
  adIntentId,
  openid,
  runId,
  adType,       // refresh | revive | doubleGold
  roundIndex,   // doubleGold 为 null
  age,          // doubleGold 为 null
  status,       // pending | used
  expiresAt,
  usedAt,
  createdAt
}
```

过期通过比较 `expiresAt` 判断；当前代码不会把状态改写为 `expired`。

## 十一、资源运行时

`asset-manifest.json` 是资源交付配置源，生成 `js/asset-config.generated.js`。

- `package`：文件保留在小游戏首包。
- `remote`：源图由 `project.config.json` 排除，`assets:prepare` 复制到版本化待上传目录。

远程地址格式：

```text
<remoteBaseUrl>/life-sim-assets/releases/<releaseId>/<remotePath>
```

公开仓库使用域名占位符。运行时远程加载失败后尝试本地路径，仍失败则使用 Canvas 降级绘制。仓库无法证明 CloudBase 托管、微信合法域名或真机访问状态。

主 Canvas 和开放数据域都使用 `clamp(pixelRatio, 1, 3)` 计算绘图缓冲区，布局和触摸保持逻辑坐标。

## 十二、Cocos Creator 示例

`scripts/cocos/` 覆盖当前七个云函数：

- `CloudbaseService.ts`：显式初始化、运行时适配、调用封装和安全错误信息。
- `CloudbaseAPI.ts`：当前请求/返回类型与调用示例。
- `README.md`：依赖、配置、构建、联调和脱敏说明。

示例不内置环境 ID、AppID、Publishable Key、用户标识或服务端密钥。

## 十三、当前限制

- `configVersion` 不是历史配置快照选择器。
- 原生 Demo 不播放真实激励视频。
- `settleLife` 的锁、广告意图更新和用户更新不是一个数据库事务。
- `settling` 状态没有租约恢复逻辑。
- 没有完整历史结算记录或通用 `operationId`。
- 仓库没有数据库索引、迁移、ACL/IAM、限流、CI/CD、监控、告警或备份配置。
- 控制台和远程环境状态不能从当前仓库推断。
