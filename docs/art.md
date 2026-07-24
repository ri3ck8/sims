# 人生模拟小游戏当前界面与美术资源

## 一、文档职责

本文档记录原生 Canvas 联调 Demo 已有的界面表现、仓库内实际资源、运行时资源分层和加载降级行为。

资源是否存在以 `images/` 为准；运行时交付方式以 `asset-manifest.json` 和 `project.config.json` 为准；绘制行为以 `js/main.js` 为准。

## 二、当前界面

联调 Demo 目前绘制以下状态：

- 加载
- 首页：金币、已结算局数、最佳财富、最佳评分、玩法入口、好友财富榜和联调日志
- 身份选择：三个身份候选及基础属性
- 对局：年龄、回合、四维属性、三个事件候选和模拟广告刷新
- 健康归零：模拟复活或直接结算
- 结算前确认：普通结算或模拟双倍金币
- 服务端结算：最终属性、评分、金币和新成就
- 天赋升级
- 成就图鉴与成就详情

首页还调用微信分享接口生成当前 Canvas 截图。昵称和头像资料没有在当前首页中绘制。

事件分类使用文字与字母徽标；广告入口使用文字按钮；评分等级使用文字。仓库没有单独的事件分类图标、广告入口插画或评级徽章。

## 三、当前视觉实现

界面采用浅色背景、白色卡片、圆角和高识别度操作色。`js/main.js` 中的当前颜色常量为：

| 用途 | 色值 |
|------|------|
| 背景 | `#F4F7FB` |
| 主文字 | `#263238` |
| 次文字 | `#667085` |
| 分隔线 | `#DDE5EF` |
| 财富金 | `#F5B83D` |
| 成长绿 | `#35B86B` |
| 能力蓝 | `#3B82F6` |
| 粉丝粉 | `#EC5FA7` |
| 健康红 | `#EF5B5B` |

主 Canvas 使用逻辑尺寸布局，物理缓冲区按下式创建：

```text
renderScale = clamp(pixelRatio, 1, 3)
physicalWidth = logicalWidth × renderScale
physicalHeight = logicalHeight × renderScale
```

开放数据域使用同一渲染倍率。触摸、滚动和布局继续使用逻辑坐标。

## 四、仓库已有资源

### 项目头像

- `images/miniprogram-avatar.png`
- 144 × 144 PNG
- 该文件被小游戏首包忽略

### 身份

`images/roles/` 包含四个身份单图、源图、预览图、图集和图集标注图：

- 职场新人
- 大学生
- 小店店主
- 新人主播

运行时使用 `roles-sheet.png`，尺寸为 2048 × 1024。

### 属性与涨跌

`images/attributes/` 包含：

- 健康
- 财富
- 能力
- 粉丝
- 属性增加
- 属性减少

运行时使用 `attributes-sheet.png`，尺寸为 384 × 256。

### 天赋

`images/talents/` 包含八项天赋的单图、源图、预览图和图集：

- 强健体魄
- 家境优渥
- 天资聪颖
- 自带流量
- 工作狂
- 创业天才
- 投资高手
- 网感达人

运行时使用 `talents-sheet.png`，尺寸为 512 × 256。

### 成就

`images/achievements/` 包含：

- 二十个已解锁徽章
- 二十个锁定态徽章
- 隐藏成就占位图
- 成就图集和图集标注图
- 成就图鉴背景
- 源图与预览图

运行时使用：

- `achievements-sheet.png`：1280 × 1024
- `badge_hidden_placeholder.png`：512 × 512
- `bg_achievement_gallery.png`：941 × 1672

### 设计参考

`images/home/` 中的首页源图和 `home-screen-mockup.png` 只用于参考，未被当前运行时代码加载，并被首包忽略。

## 五、运行时资源分层

`asset-manifest.json` 当前登记六个资源：

| 资源 ID | 文件 | 交付方式 | 加载时机 |
|---------|------|----------|----------|
| `roleSheet` | `images/roles/roles-sheet.png` | remote | 开始对局 |
| `talentSheet` | `images/talents/talents-sheet.png` | package | 天赋页 |
| `attributeSheet` | `images/attributes/attributes-sheet.png` | package | 开始对局 |
| `achievementSheet` | `images/achievements/achievements-sheet.png` | remote | 成就页、结算 |
| `hiddenAchievementBadge` | `images/achievements/badge_hidden_placeholder.png` | package | 成就页 |
| `achievementGalleryBg` | `images/achievements/bg_achievement_gallery.png` | remote | 天赋页、成就页 |

`delivery = remote` 的源图由 `project.config.json` 排除，不进入首包。公开仓库中的 `remoteBaseUrl` 保持占位值；配置实际域名后，远程 URL 格式为：

```text
<remoteBaseUrl>/life-sim-assets/releases/<releaseId>/<remotePath>
```

运行时加载顺序：

1. 远程资源已配置时先尝试版本化 HTTPS URL。
2. 再尝试清单中的本地源路径。
3. 图片仍不可用时使用 Canvas 色块、文字或渐变继续绘制，不阻断云函数流程。

远程资源是否实际上传或可访问不属于仓库内可证明状态。

## 六、构建与检查

```bash
npm run assets:sync
npm run assets:prepare
npm run check:package-size
npm run check:canvas
```

- `assets:sync` 从清单生成 `js/asset-config.generated.js`。
- `assets:prepare` 把远程资源复制到 `dist/cloudbase-assets/` 并生成哈希清单。
- `check:package-size` 校验资源分层、忽略规则和 4 MiB 首包上限。
- `check:canvas` 静态模拟多个逻辑尺寸和 DPR，检查主域与开放数据域的缩放关系。

这些脚本检查仓库结构和算法，不代表远程托管、微信后台配置或真机显示已经通过。
