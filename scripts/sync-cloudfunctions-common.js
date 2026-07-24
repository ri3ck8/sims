const fs = require('fs')
const path = require('path')

const cloudfunctionsDir = path.resolve(__dirname, '..', 'cloudfunctions')
const sourceCommonDir = path.join(cloudfunctionsDir, 'common')

function exists(filePath) {
    return fs.existsSync(filePath)
}

function isCloudFunctionDir(entry) {
    if (!entry.isDirectory() || entry.name === 'common') {
        return false
    }

    const dir = path.join(cloudfunctionsDir, entry.name)
    return exists(path.join(dir, 'index.js')) || exists(path.join(dir, 'package.json'))
}

function assertInside(parentDir, childPath) {
    const relativePath = path.relative(parentDir, childPath)
    if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
        throw new Error(`Refusing to sync outside ${parentDir}: ${childPath}`)
    }
}

if (!exists(sourceCommonDir)) {
    throw new Error(`Source common directory not found: ${sourceCommonDir}`)
}

const functionNames = fs
    .readdirSync(cloudfunctionsDir, {withFileTypes: true})
    .filter(isCloudFunctionDir)
    .map((entry) => entry.name)

for (const functionName of functionNames) {
    const functionDir = path.join(cloudfunctionsDir, functionName)
    const targetCommonDir = path.join(functionDir, 'common')

    assertInside(functionDir, targetCommonDir)

    fs.rmSync(targetCommonDir, {recursive: true, force: true})
    fs.cpSync(sourceCommonDir, targetCommonDir, {recursive: true})

    console.log(`synced common -> ${functionName}`)
}

if (functionNames.length === 0) {
    console.log('No cloud function directories found.')
}
