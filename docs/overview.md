# 人生模拟小游戏当前工程概览

## 一、仓库用途

本仓库用于演示和联调人生模拟小游戏的微信云开发后端，包含：

- 七个云函数
- Excel 策划配置及 JSON 导出链路
- 原生 Canvas 微信小游戏联调 Demo
- 微信开放数据域好友财富榜示例
- Cocos Creator 云函数调用示例
- 运行时图片清单、远程资源打包和包体检查脚本

当前代码用于验证已有玩法和云函数流程。仓库不包含真实激励视频播放；联调 Demo 会直接申请广告意图来模拟刷新、复活和双倍金币路径。

## 二、当前组件

| 组件 | 位置 | 当前职责 |
|------|------|----------|
| 云函数 | `cloudfunctions/` | 登录、资料更新、天赋升级、开局、广告意图、结算和时间诊断 |
| 共享规则 | `cloudfunctions/common/` | 用户辅助、随机算法、事件结算、评分、金币和成就判定 |
| 策划配置 | `excel/game-config.xlsx` | 配置编辑源 |
| 导出配置 | `cloudfunctions/common/config/` | 云函数实际读取的 JSON |
| 联调 Demo | `game.js`、`js/` | 原生 Canvas 流程展示和云函数调用 |
| 好友财富榜 | `openDataContext/` | 读取开放数据域中的 `wealth` 托管数据 |
| Cocos 示例 | `scripts/cocos/` | 外部 Cocos Creator 工程的类型和调用参考 |
| 美术资源 | `images/`、`asset-manifest.json` | 已有图集、首包/远程分层和加载配置 |

## 三、当前云函数

- `login`：登录或创建用户。
- `updateUser`：更新昵称和头像 URL。
- `upgradeTalent`：消耗金币升级天赋。
- `startLife`：创建或复用当前对局，返回随机种子、配置标签和三个身份候选。
- `requestAdIntent`：为刷新、复活或双倍金币创建一次性广告意图。
- `settleLife`：按随机种子和当前随函数部署的配置复算对局，结算金币、成就、统计和财富榜上报。
- `currentTime`：返回服务器时间和延迟诊断信息。

请求和返回字段以 `docs/api.md` 为准。

## 四、当前玩法循环

```text
login
  ↓
startLife
  ↓
从 3 个身份中选择 1 个
  ↓
18 岁开始，每回合从 3 个事件中选择 1 个
  ↓
即时、持续或延迟效果结算，年龄推进并扣减健康
  ↓
健康归零时选择模拟复活，或在 60 岁完成对局
  ↓
settleLife 服务端复算
  ↓
金币、成就和统计更新，并在财富创新高时尝试上报好友榜
  ↓
使用金币升级天赋并再次开局
```

正常完整对局共 43 回合。当前已实现四维属性、四种身份、八项天赋、十六个事件、三类广告意图、二十个成就、人生评分和好友财富榜调用路径；真实上报仍依赖接入环境的权限与后台配置。

## 五、配置与资源

策划配置修改流程：

```text
excel/game-config.xlsx
  → npm run export:config
  → cloudfunctions/common/config/*.json
  → npm run sync:cloudfunctions
  → 各云函数 common/config/
```

资源配置修改流程：

```text
asset-manifest.json
  → npm run assets:sync
  → js/asset-config.generated.js
  → npm run assets:prepare
  → dist/cloudbase-assets/
```

远程托管地址在公开仓库中保持占位值。是否已经上传、配置合法域名或完成真机验证，不能从本仓库推断。

## 六、当前限制

- `configVersion` 当前固定为 `v0.1`，只作为对局元数据；结算不会据此加载历史配置快照。
- 联调 Demo 不创建或播放真实激励视频。
- 结算成功后只保留用户当前状态和统计，不保存可查询的完整历史结算结果。
- CloudBase 索引、权限、托管域名和微信后台配置不在仓库内声明。
- 仓库没有业务行为自动化测试框架；现有脚本主要覆盖配置、Canvas 缩放、资源交付和包体结构。

## 七、文档导航

- 玩法规则：`docs/planning.md`
- 已有美术和资源交付：`docs/art.md`
- 云函数契约：`docs/api.md`
- 回归检查：`docs/qa.md`
- 后端实现：`docs/tech.md`
