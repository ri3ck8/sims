# 仓库协作说明

在修改本仓库代码或文档之前，请先阅读本文档全部内容。

本文件只说明必读文档、事实来源、冲突优先级和更新落点。项目当前行为以代码、配置和 `docs/*.md` 中对应文档为准。

## 必读文档

- `AGENTS.md`：仓库协作入口和更新规则
- `docs/overview.md`：当前工程边界、组件和已实现流程
- `docs/planning.md`：当前玩法、数值、事件、广告意图、成就和排行榜规则
- `docs/art.md`：当前界面表现、已有资源和运行时资源分层
- `docs/api.md`：当前七个云函数的请求、返回和失败约束
- `docs/qa.md`：当前可执行检查和手工回归范围
- `docs/tech.md`：当前工程结构、服务端流程和数据结构

## 事实来源

- 工程边界和组件以 `docs/overview.md` 为准。
- 玩法、数值和策划配置以 `docs/planning.md` 以及 `excel/game-config.xlsx` 导出的 JSON 为准。
- 视觉表现和资源交付以 `docs/art.md`、`asset-manifest.json` 及实际资源文件为准。
- 云函数请求和返回字段以 `docs/api.md` 与对应云函数实现为准。
- 回归范围以 `docs/qa.md` 为准。
- 后端流程和数据结构以 `docs/tech.md` 与当前代码为准。

代码、生成配置与文档冲突时，先核对生成链路和运行时代码，再同步修正文档；不要把规划或猜测写成当前行为。

## 协作规则

- Windows PowerShell 读取可能包含中文的文件时，必须使用 `Get-Content -Encoding UTF8 <文件>`。
- 涉及玩法、数值、事件、广告意图、成就、排行榜或服务端对局流程的修改前，必须阅读 `docs/planning.md`、`docs/api.md`、`docs/qa.md` 和 `docs/tech.md`。
- 策划配置以 `excel/game-config.xlsx` 为编辑源。修改后运行 `npm run build:config`。
- 修改 `cloudfunctions/common/` 后运行 `npm run sync:cloudfunctions`。
- 修改 `asset-manifest.json` 后运行 `npm run assets:sync`，并执行资源与包体检查。
- 文档按内容更新到现有 `docs/*.md`，不要新增或恢复单体 `docs/design.md`。
- CloudBase 控制台、微信后台、远程资源和真机状态只有在存在可复查证据时才能描述为已配置或已通过。

## 工程边界

本仓库包含云函数后端、策划配置导出、原生 Canvas 联调 Demo、开放数据域示例和 Cocos Creator 云函数调用示例。

`js/main.js` 用于联调当前流程；`scripts/cocos/` 用于复制到外部 Cocos Creator 工程。二者都不是独立 SDK，也不应被描述为完整客户端。

## 公开仓库脱敏

- 不提交真实 CloudBase 环境 ID、微信 AppID、托管域名、Publishable Key、SecretId、SecretKey、访问令牌或用户标识。
- 示例配置使用明确占位符；本地私有配置保留在已忽略文件中。
- 不记录完整云函数响应、用户对象、`openid`、`unionid`、持久 UUID 或本机绝对路径。
- 修改生成配置后同时检查源文件和生成文件。
- 发布前检查当前工作树和 Git 历史；当前文件已脱敏不代表旧提交已经清除。
