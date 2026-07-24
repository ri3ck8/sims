const fs = require('fs')
const path = require('path')
const XLSX = require('xlsx')

const workbookPath = path.resolve(__dirname, '..', 'excel', 'game-config.xlsx')
const outputDir = path.resolve(__dirname, '..', 'cloudfunctions', 'common', 'config')

function isEmptyCell(value) {
    return value === undefined || value === null || value === ''
}

function isEmptyRow(row) {
    return !row || row.every(isEmptyCell)
}

function normalizeHeader(value) {
    return String(value || '').trim()
}

function normalizeId(value) {
    return String(value || '').trim()
}

function assertInside(parentDir, childPath) {
    const relativePath = path.relative(parentDir, childPath)
    if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
        throw new Error(`Refusing to write outside ${parentDir}: ${childPath}`)
    }
}

function parseSheet(sheetName, sheet) {
    const rows = XLSX.utils.sheet_to_json(sheet, {
        header: 1,
        raw: true,
        blankrows: false,
    })

    if (rows.length === 0 || rows.every(isEmptyRow)) {
        return null
    }

    const headerRow = rows[0] || []
    const headers = []
    const seenHeaders = new Set()

    for (let index = 0; index < headerRow.length; index += 1) {
        const header = normalizeHeader(headerRow[index])
        if (!header) {
            throw new Error(`${sheetName}: empty header at column ${index + 1}`)
        }

        if (seenHeaders.has(header)) {
            throw new Error(`${sheetName}: duplicate header "${header}"`)
        }

        seenHeaders.add(header)
        headers.push(header)
    }

    const idIndex = headers.indexOf('id')
    if (idIndex === -1) {
        throw new Error(`${sheetName}: missing required "id" header`)
    }

    const records = {}

    rows.slice(1).forEach((row, rowOffset) => {
        if (isEmptyRow(row)) {
            return
        }

        const excelRowNumber = rowOffset + 2
        const id = normalizeId(row[idIndex])

        if (!id) {
            throw new Error(`${sheetName}: missing id at row ${excelRowNumber}`)
        }

        if (records[id]) {
            throw new Error(`${sheetName}: duplicate id "${id}" at row ${excelRowNumber}`)
        }

        const record = {}

        headers.forEach((header, columnIndex) => {
            const value = row[columnIndex]
            if (isEmptyCell(value)) {
                return
            }

            record[header] = value
        })

        records[id] = record
    })

    return records
}

function writeJson(sheetName, data) {
    const outputPath = path.join(outputDir, `${sheetName}.json`)
    assertInside(outputDir, outputPath)
    fs.mkdirSync(outputDir, {recursive: true})
    fs.writeFileSync(outputPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8')
    console.log(`exported ${sheetName} -> ${path.relative(process.cwd(), outputPath)}`)
}

if (!fs.existsSync(workbookPath)) {
    throw new Error(`Excel config not found: ${workbookPath}`)
}

const workbook = XLSX.readFile(workbookPath, {cellDates: false})

for (const sheetName of workbook.SheetNames) {
    if (sheetName.startsWith('_')) {
        continue
    }

    const records = parseSheet(sheetName, workbook.Sheets[sheetName])
    if (!records) {
        continue
    }

    writeJson(sheetName, records)
}
