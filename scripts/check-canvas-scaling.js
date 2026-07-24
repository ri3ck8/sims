const assert = require('assert')
const fs = require('fs')
const path = require('path')
const vm = require('vm')

const ROOT = path.resolve(__dirname, '..')

function runRenderCase(windowInfo, expected) {
  const canvas = { width: 0, height: 0 }
  const context = {
    GameGlobal: {},
    canvas,
    wx: {
      createCanvas: () => canvas,
      getWindowInfo: () => windowInfo
    },
    result: null
  }
  const source = fs.readFileSync(path.join(ROOT, 'js', 'render.js'), 'utf8')
    .replace(/export const /g, 'const ')
  vm.runInNewContext(
    `${source}\nresult = { SCREEN_WIDTH, SCREEN_HEIGHT, RENDER_SCALE };`,
    context,
    { filename: 'js/render.js' }
  )

  assert.deepStrictEqual(
    JSON.parse(JSON.stringify(context.result)),
    expected.logical,
    `逻辑尺寸或渲染倍率错误：${JSON.stringify(windowInfo)}`
  )
  assert.strictEqual(canvas.width, expected.physicalWidth)
  assert.strictEqual(canvas.height, expected.physicalHeight)
}

function runOpenDataCase() {
  const calls = []
  const ctx = {
    setTransform: (...args) => calls.push(['setTransform', ...args]),
    clearRect: (...args) => calls.push(['clearRect', ...args]),
    fillRect: () => {},
    fillText: () => {},
    measureText: text => ({ width: String(text).length * 12 }),
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    stroke: () => {}
  }
  const sharedCanvas = {
    width: 1,
    height: 1,
    getContext: () => ctx
  }
  let messageHandler = null
  const context = {
    sharedCanvas,
    wx: {
      onMessage: handler => { messageHandler = handler }
    }
  }
  const source = fs.readFileSync(path.join(ROOT, 'openDataContext', 'index.js'), 'utf8')
  vm.runInNewContext(source, context, { filename: 'openDataContext/index.js' })

  assert.strictEqual(typeof messageHandler, 'function')
  messageHandler({
    type: 'showFriendLeaderboard',
    key: 'wealth',
    width: 320,
    height: 80,
    pixelRatio: 3
  })

  assert.strictEqual(sharedCanvas.width, 960)
  assert.strictEqual(sharedCanvas.height, 240)
  assert(calls.some(call => call[0] === 'setTransform' && call[1] === 3 && call[4] === 3))
  assert(calls.some(call => call[0] === 'clearRect' && call[3] === 320 && call[4] === 80))
}

runRenderCase(
  { windowWidth: 390, windowHeight: 800, screenWidth: 390, screenHeight: 844, pixelRatio: 3 },
  { logical: { SCREEN_WIDTH: 390, SCREEN_HEIGHT: 844, RENDER_SCALE: 3 }, physicalWidth: 1170, physicalHeight: 2532 }
)
runRenderCase(
  { windowWidth: 430, windowHeight: 932, screenWidth: 430, screenHeight: 932, pixelRatio: 3 },
  { logical: { SCREEN_WIDTH: 430, SCREEN_HEIGHT: 932, RENDER_SCALE: 3 }, physicalWidth: 1290, physicalHeight: 2796 }
)
runRenderCase(
  { windowWidth: 440, windowHeight: 956, screenWidth: 440, screenHeight: 956, pixelRatio: 4 },
  { logical: { SCREEN_WIDTH: 440, SCREEN_HEIGHT: 956, RENDER_SCALE: 3 }, physicalWidth: 1320, physicalHeight: 2868 }
)
runOpenDataCase()

const mainSource = fs.readFileSync(path.join(ROOT, 'js', 'main.js'), 'utf8')
assert(mainSource.includes('pixelRatio: RENDER_SCALE'), '主域未向开放数据域传递渲染倍率')
assert(!mainSource.includes('this.openDataContext.canvas.width ='), '主域不应以逻辑像素直接覆盖 sharedCanvas 物理宽度')

console.log('高清 Canvas 回归检查通过：iPhone 12、宽屏机型、DPR 上限和开放数据域。')
