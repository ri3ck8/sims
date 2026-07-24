const crypto = require('crypto')
const fs = require('fs')
const path = require('path')

const { readManifest, syncAssetConfig } = require('./sync-asset-config')

const ROOT = path.resolve(__dirname, '..')
const OUTPUT_ROOT = path.join(ROOT, 'dist', 'cloudbase-assets')

function assertSafeRelativePath(value, label) {
  const raw = String(value || '').replace(/\\/g, '/')
  const normalized = raw.replace(/^\.\//, '').replace(/^\/+|\/+$/g, '')
  if (
    !normalized ||
    raw.startsWith('/') ||
    /^[a-z]:\//i.test(raw) ||
    normalized.split('/').includes('..')
  ) {
    throw new Error(`${label} 不是安全的相对路径：${value}`)
  }
  return normalized
}

function fileSha256(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex')
}

function prepareRemoteAssets() {
  const manifest = readManifest()
  if (manifest.schemaVersion !== 1) {
    throw new Error(`不支持的 asset manifest 版本：${manifest.schemaVersion}`)
  }

  const remoteRoot = assertSafeRelativePath(manifest.remoteRoot, 'remoteRoot')
  const releaseId = assertSafeRelativePath(manifest.releaseId, 'releaseId')
  const releaseDirectory = path.join(OUTPUT_ROOT, ...remoteRoot.split('/'), releaseId)
  const releaseManifestPath = path.join(releaseDirectory, 'manifest.json')
  const releaseAssets = {}

  const remoteEntries = Object.entries(manifest.assets || {}).filter(([, asset]) => asset.delivery === 'remote')
  const existingReleaseManifest = fs.existsSync(releaseManifestPath)
    ? JSON.parse(fs.readFileSync(releaseManifestPath, 'utf8'))
    : null

  if (existingReleaseManifest) {
    const existingAssetIds = Object.keys(existingReleaseManifest.assets || {}).sort()
    const currentAssetIds = remoteEntries.map(([assetId]) => assetId).sort()
    if (JSON.stringify(existingAssetIds) !== JSON.stringify(currentAssetIds)) {
      throw new Error(`releaseId=${releaseId} 的远程资源集合发生变化，请递增 releaseId 后再构建`)
    }
    remoteEntries.forEach(([assetId, asset]) => {
      const sourcePath = assertSafeRelativePath(asset.sourcePath, `${assetId}.sourcePath`)
      const remotePath = assertSafeRelativePath(asset.remotePath, `${assetId}.remotePath`)
      const absoluteSource = path.join(ROOT, ...sourcePath.split('/'))
      const existingAsset = existingReleaseManifest.assets && existingReleaseManifest.assets[assetId]
      const currentSha256 = fs.existsSync(absoluteSource) ? fileSha256(absoluteSource) : ''
      if (!existingAsset || existingAsset.path !== remotePath || existingAsset.sha256 !== currentSha256) {
        throw new Error(`releaseId=${releaseId} 已生成且资源发生变化，请递增 releaseId 后再构建`)
      }
    })
  }

  remoteEntries.forEach(([assetId, asset]) => {
    const sourcePath = assertSafeRelativePath(asset.sourcePath, `${assetId}.sourcePath`)
    const remotePath = assertSafeRelativePath(asset.remotePath, `${assetId}.remotePath`)
    const absoluteSource = path.join(ROOT, ...sourcePath.split('/'))
    const absoluteTarget = path.join(releaseDirectory, ...remotePath.split('/'))

    if (!fs.existsSync(absoluteSource) || !fs.statSync(absoluteSource).isFile()) {
      throw new Error(`远程资源不存在：${sourcePath}`)
    }

    fs.mkdirSync(path.dirname(absoluteTarget), { recursive: true })
    fs.copyFileSync(absoluteSource, absoluteTarget)

    const bytes = fs.statSync(absoluteSource).size
    const sha256 = fileSha256(absoluteSource)
    releaseAssets[assetId] = { path: remotePath, bytes, sha256 }
    console.log(`${assetId}: ${remotePath} (${bytes} bytes)`)
  })

  const releaseManifest = {
    schemaVersion: 1,
    releaseId: manifest.releaseId,
    generatedAt: existingReleaseManifest ? existingReleaseManifest.generatedAt : new Date().toISOString(),
    assets: releaseAssets
  }
  fs.mkdirSync(releaseDirectory, { recursive: true })
  fs.writeFileSync(
    releaseManifestPath,
    `${JSON.stringify(releaseManifest, null, 2)}\n`,
    'utf8'
  )

  syncAssetConfig()
  console.log(`\nCloudBase 待上传目录：${OUTPUT_ROOT}`)
  console.log(`云端版本目录：/${remoteRoot}/${releaseId}`)
}

prepareRemoteAssets()
