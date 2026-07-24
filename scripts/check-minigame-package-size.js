const fs = require('fs')
const path = require('path')

const { readManifest, renderAssetConfig, OUTPUT_PATH } = require('./sync-asset-config')

const ROOT = path.resolve(__dirname, '..')
const PROJECT_CONFIG_PATH = path.join(ROOT, 'project.config.json')
const MAIN_PACKAGE_LIMIT = 4 * 1024 * 1024
const WARNING_LIMIT = Math.floor(MAIN_PACKAGE_LIMIT * 0.9)
const BUILTIN_METADATA_DIRECTORIES = new Set(['.git', '.hg', '.svn'])

function normalizeRelativePath(value) {
  return String(value || '')
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .replace(/^\/+|\/+$/g, '')
}

function formatMiB(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(3)} MiB`
}

function isSafeRelativePath(value) {
  const raw = String(value || '').replace(/\\/g, '/')
  const normalized = normalizeRelativePath(raw)
  return Boolean(normalized) && !raw.startsWith('/') && !/^[a-z]:\//i.test(raw) && !normalized.split('/').includes('..')
}

function isPathInsideRoot(absolutePath) {
  const relative = path.relative(ROOT, absolutePath)
  return Boolean(relative) && !relative.startsWith('..') && !path.isAbsolute(relative)
}

function loadIgnoreRules(projectConfig) {
  const rules = (projectConfig.packOptions && projectConfig.packOptions.ignore) || []
  return rules.map(rule => {
    if (!rule || !['file', 'folder'].includes(rule.type)) {
      throw new Error(`不支持的 packOptions.ignore 规则：${JSON.stringify(rule)}`)
    }
    return {
      type: rule.type,
      value: normalizeRelativePath(rule.value).toLowerCase()
    }
  })
}

function matchesIgnore(relativePath, rules) {
  const normalized = normalizeRelativePath(relativePath).toLowerCase()
  return rules.some(rule => {
    if (rule.type === 'file') return normalized === rule.value
    return normalized === rule.value || normalized.startsWith(`${rule.value}/`)
  })
}

function walkFiles(directory, relativeDirectory, rules, files) {
  fs.readdirSync(directory, { withFileTypes: true }).forEach(entry => {
    const relativePath = normalizeRelativePath(path.posix.join(relativeDirectory, entry.name))
    if (entry.isSymbolicLink()) {
      if (!matchesIgnore(relativePath, rules)) {
        throw new Error(`发现未忽略的符号链接：${relativePath}`)
      }
      return
    }
    if (entry.isDirectory()) {
      if (BUILTIN_METADATA_DIRECTORIES.has(entry.name) || matchesIgnore(relativePath, rules)) return
      walkFiles(path.join(directory, entry.name), relativePath, rules, files)
      return
    }
    if (entry.isFile() && !matchesIgnore(relativePath, rules)) {
      files.push({ path: relativePath, bytes: fs.statSync(path.join(directory, entry.name)).size })
    }
  })
}

function validateManifest(manifest, rules) {
  const errors = []
  if (manifest.schemaVersion !== 1) errors.push(`schemaVersion 必须为 1，当前为 ${manifest.schemaVersion}`)
  if (!isSafeRelativePath(manifest.releaseId)) errors.push(`releaseId 不是安全的相对路径：${manifest.releaseId}`)
  if (!isSafeRelativePath(manifest.remoteRoot)) errors.push(`remoteRoot 不是安全的相对路径：${manifest.remoteRoot}`)

  const placeholder = String(manifest.remoteBaseUrl || '').includes('REPLACE_WITH_CLOUDBASE_DOMAIN')
  if (!placeholder) {
    try {
      const remoteBaseUrl = new URL(manifest.remoteBaseUrl)
      if (remoteBaseUrl.protocol !== 'https:' || remoteBaseUrl.pathname !== '/' || remoteBaseUrl.search || remoteBaseUrl.hash) {
        errors.push('remoteBaseUrl 必须是只包含域名的 HTTPS URL，不附加路径、查询或片段')
      }
    } catch (error) {
      errors.push(`remoteBaseUrl 不是有效 URL：${manifest.remoteBaseUrl}`)
    }
  }

  const sourcePaths = new Set()
  const remotePaths = new Set()
  Object.entries(manifest.assets || {}).forEach(([assetId, asset]) => {
    const sourcePath = normalizeRelativePath(asset.sourcePath)
    const absoluteSource = path.resolve(ROOT, sourcePath)
    const ignored = matchesIgnore(sourcePath, rules)

    if (!isSafeRelativePath(asset.sourcePath) || sourcePaths.has(sourcePath.toLowerCase())) {
      errors.push(`${assetId}.sourcePath 无效或重复：${asset.sourcePath}`)
    }
    sourcePaths.add(sourcePath.toLowerCase())
    if (!isPathInsideRoot(absoluteSource) || !fs.existsSync(absoluteSource) || !fs.statSync(absoluteSource).isFile()) {
      errors.push(`${assetId}.sourcePath 不存在或不是文件：${asset.sourcePath}`)
    }
    if (!['remote', 'package'].includes(asset.delivery)) {
      errors.push(`${assetId}.delivery 必须是 remote 或 package`)
    }
    if (asset.delivery === 'remote' && !ignored) {
      errors.push(`远程资源仍会进入首包：${sourcePath}`)
    }
    if (asset.delivery === 'package' && ignored) {
      errors.push(`首包资源被错误忽略：${sourcePath}`)
    }
    if (asset.delivery === 'remote') {
      const remotePath = normalizeRelativePath(asset.remotePath)
      if (!isSafeRelativePath(asset.remotePath) || remotePaths.has(remotePath.toLowerCase())) {
        errors.push(`${assetId}.remotePath 无效或重复：${asset.remotePath}`)
      }
      remotePaths.add(remotePath.toLowerCase())
    }
  })

  const generated = fs.existsSync(OUTPUT_PATH) ? fs.readFileSync(OUTPUT_PATH, 'utf8') : ''
  if (generated !== renderAssetConfig(manifest)) {
    errors.push('js/asset-config.generated.js 与 asset-manifest.json 不一致，请运行 npm run assets:sync')
  }

  return errors
}

function main() {
  const projectConfig = JSON.parse(fs.readFileSync(PROJECT_CONFIG_PATH, 'utf8'))
  const includeRules = (projectConfig.packOptions && projectConfig.packOptions.include) || []
  if (includeRules.length) {
    throw new Error('当前审计脚本不支持非空 packOptions.include；请先扩展审计规则，避免体积结果失真')
  }
  const manifest = readManifest()
  const rules = loadIgnoreRules(projectConfig)
  const errors = validateManifest(manifest, rules)
  const files = []
  walkFiles(ROOT, '', rules, files)
  files.sort((a, b) => b.bytes - a.bytes)
  const totalBytes = files.reduce((sum, file) => sum + file.bytes, 0)

  console.log(`小游戏首包原始文件上界：${totalBytes} bytes (${formatMiB(totalBytes)})`)
  console.log(`4 MiB 限制占用：${(totalBytes / MAIN_PACKAGE_LIMIT * 100).toFixed(1)}%`)
  console.log('最大首包文件：')
  files.slice(0, 15).forEach(file => console.log(`  ${String(file.bytes).padStart(9)}  ${file.path}`))

  const placeholder = String(manifest.remoteBaseUrl || '').includes('REPLACE_WITH_CLOUDBASE_DOMAIN')
  if (placeholder) {
    console.warn('警告：remoteBaseUrl 仍是占位值，上传资源后需替换为 CloudBase HTTPS 域名。')
  }
  if (totalBytes >= WARNING_LIMIT && totalBytes < MAIN_PACKAGE_LIMIT) {
    console.warn(`警告：首包已超过 90% 安全线（${formatMiB(WARNING_LIMIT)}）。`)
  }
  if (totalBytes >= MAIN_PACKAGE_LIMIT) {
    errors.push(`首包达到或超过 4 MiB：${formatMiB(totalBytes)}`)
  }

  if (errors.length) {
    errors.forEach(error => console.error(`错误：${error}`))
    process.exitCode = 1
    return
  }

  console.log('首包体积与资源交付配置检查通过。')
}

try {
  main()
} catch (error) {
  console.error(`配置检查失败：${error.message}`)
  process.exitCode = 2
}
