# 人生模拟小游戏云函数与联调示例

本仓库提供一套人生模拟小游戏的微信云开发示例，包含云函数、策划配置导出、原生 Canvas 联调 Demo、开放数据域示例和 Cocos Creator 云函数调用示例。

当前代码提供登录、资料更新、开局、事件选择、广告意图、服务端复算、金币、天赋、成就和好友财富榜调用路径。原生 Demo 不播放真实激励视频，会直接申请广告意图来模拟刷新、复活和双倍金币；排行榜写入是否成功取决于接入方的微信环境与 OpenAPI 权限。

## 目录

```text
├── cloudfunctions/                    # 七个云函数及同步后的共享代码
├── docs/                              # 当前玩法、资源、接口、QA 和技术说明
├── excel/game-config.xlsx             # 策划配置编辑源
├── images/                            # 源图、单图、图集和预览图
├── js/
│   ├── asset-config.generated.js      # 由资源清单生成
│   ├── main.js                        # 原生 Canvas 联调 Demo
│   └── render.js                      # Canvas 尺寸与 DPR
├── openDataContext/index.js           # 好友财富榜开放数据域
├── scripts/
│   ├── cocos/                         # Cocos Creator 云函数调用示例
│   ├── export-config-from-excel.js
│   ├── sync-cloudfunctions-common.js
│   ├── sync-asset-config.js
│   ├── prepare-remote-assets.js
│   ├── check-minigame-package-size.js
│   └── check-canvas-scaling.js
├── asset-manifest.json
├── game.js
├── game.json
├── package.json
└── project.config.json
```

## 安装与常用命令

```bash
npm install
npm run build:config
npm run assets:sync
npm run assets:prepare
npm run check:package-size
npm run check:canvas
```

Windows PowerShell 执行策略限制下可使用 `npm.cmd run ...`。

命令说明：

- `build:config`：从 Excel 导出 JSON，并把共享代码同步到七个云函数。
- `assets:sync`：从 `asset-manifest.json` 生成小游戏运行时资源配置。
- `assets:prepare`：生成 `dist/cloudbase-assets/` 待上传目录和哈希清单。
- `check:package-size`：校验资源分层、忽略规则和 4 MiB 首包上限。
- `check:canvas`：静态检查主域和开放数据域的 Canvas 缩放。

## 微信开发者工具

公开版本的 `project.config.json` 使用 `touristappid`。本地联调时在微信开发者工具中选择自己的小游戏 AppID，不要把真实 AppID 提交回仓库。

云函数使用动态当前环境：

```js
cloud.init({env: cloud.DYNAMIC_CURRENT_ENV})
```

请在自己的 CloudBase 环境中创建 `user` 和 `ad_intent` 集合，并通过微信开发者工具部署 `cloudfunctions/` 下的七个函数。仓库不记录具体环境 ID、控制台权限或索引状态。

## 策划配置

`excel/game-config.xlsx` 是配置编辑源。修改后运行：

```bash
npm run build:config
```

云函数读取 `cloudfunctions/common/config/*.json`。不要只编辑某个云函数目录中的同步副本。

## CloudBase 图片资源

公开仓库中的 `asset-manifest.json` 使用：

```text
https://REPLACE_WITH_CLOUDBASE_DOMAIN/
```

本地准备远程资源前，将它替换为自己的 HTTPS 托管域名，然后执行：

```bash
npm run build:assets
```

待上传目录：

```text
dist/cloudbase-assets/life-sim-assets/releases/<releaseId>/
```

可以在 CloudBase 控制台上传 `dist/cloudbase-assets/life-sim-assets`，或使用 CLI：

```powershell
tcb login
tcb hosting deploy .\dist\cloudbase-assets\life-sim-assets life-sim-assets -e <YOUR_CLOUDBASE_ENV_ID>
tcb hosting detail -e <YOUR_CLOUDBASE_ENV_ID>
```

实际域名和环境 ID 只用于本地或私有部署配置，不应提交到公共仓库。占位域名未替换时，联调 Demo 会跳过远程 URL，继续尝试本地路径和 Canvas 降级。

## Cocos Creator 示例

[`scripts/cocos/README.md`](./scripts/cocos/README.md) 说明如何把 `CloudbaseService.ts` 和 `CloudbaseAPI.ts` 复制到目标 Cocos Creator 工程，并配置自己的云环境。

示例覆盖当前七个云函数：

- `login`
- `updateUser`
- `upgradeTalent`
- `startLife`
- `requestAdIntent`
- `settleLife`
- `currentTime`

示例不内置环境 ID、AppID、Publishable Key、用户标识或服务端密钥，日志也不会输出原始云函数响应或完整用户对象。

## 公开仓库检查

提交前至少执行：

```bash
npm run assets:sync
npm run check:package-size
npm run check:canvas
```

并扫描当前跟踪文件和拟提交文件，确认没有真实环境 ID、AppID、托管域名、访问密钥、令牌、用户标识、本机路径或个人信息。

工作树脱敏不会删除旧提交中的内容。如果原 Git 历史曾包含项目标识，应使用脱敏后的工作树创建干净的公共仓库或单提交快照，除非明确决定重写历史。

## 文档

- [工程概览](./docs/overview.md)
- [玩法规则](./docs/planning.md)
- [界面与美术资源](./docs/art.md)
- [云函数接口](./docs/api.md)
- [回归检查](./docs/qa.md)
- [后端技术说明](./docs/tech.md)
- [仓库协作说明](./AGENTS.md)
