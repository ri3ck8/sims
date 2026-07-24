// 此文件由 scripts/sync-asset-config.js 生成，请修改根目录 asset-manifest.json。
export const ASSET_MANIFEST = Object.freeze({
  "schemaVersion": 1,
  "releaseId": "demo-v1",
  "remoteBaseUrl": "https://REPLACE_WITH_CLOUDBASE_DOMAIN/",
  "remoteRoot": "life-sim-assets/releases",
  "assets": {
    "roleSheet": {
      "sourcePath": "images/roles/roles-sheet.png",
      "delivery": "remote",
      "remotePath": "roles/roles-sheet.png",
      "loadAt": [
        "startRun"
      ]
    },
    "talentSheet": {
      "sourcePath": "images/talents/talents-sheet.png",
      "delivery": "package",
      "loadAt": [
        "talents"
      ]
    },
    "attributeSheet": {
      "sourcePath": "images/attributes/attributes-sheet.png",
      "delivery": "package",
      "loadAt": [
        "startRun"
      ]
    },
    "achievementSheet": {
      "sourcePath": "images/achievements/achievements-sheet.png",
      "delivery": "remote",
      "remotePath": "achievements/achievements-sheet.png",
      "loadAt": [
        "achievements",
        "settlement"
      ]
    },
    "hiddenAchievementBadge": {
      "sourcePath": "images/achievements/badge_hidden_placeholder.png",
      "delivery": "package",
      "loadAt": [
        "achievements"
      ]
    },
    "achievementGalleryBg": {
      "sourcePath": "images/achievements/bg_achievement_gallery.png",
      "delivery": "remote",
      "remotePath": "achievements/bg_achievement_gallery.png",
      "loadAt": [
        "talents",
        "achievements"
      ]
    }
  }
});
