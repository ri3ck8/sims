const fs = require('fs')
const path = require('path')

const ROOT = path.resolve(__dirname, '..')
const MANIFEST_PATH = path.join(ROOT, 'asset-manifest.json')
const OUTPUT_PATH = path.join(ROOT, 'js', 'asset-config.generated.js')

function readManifest() {
  return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'))
}

function renderAssetConfig(manifest) {
  return [
    '// 此文件由 scripts/sync-asset-config.js 生成，请修改根目录 asset-manifest.json。',
    `export const ASSET_MANIFEST = Object.freeze(${JSON.stringify(manifest, null, 2)});`,
    ''
  ].join('\n')
}

function syncAssetConfig() {
  const manifest = readManifest()
  fs.writeFileSync(OUTPUT_PATH, renderAssetConfig(manifest), 'utf8')
  console.log(`已同步小游戏资源配置：${path.relative(ROOT, OUTPUT_PATH)}`)
}

if (require.main === module) {
  syncAssetConfig()
}

module.exports = {
  MANIFEST_PATH,
  OUTPUT_PATH,
  readManifest,
  renderAssetConfig,
  syncAssetConfig
}
