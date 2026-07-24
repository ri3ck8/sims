GameGlobal.canvas = wx.createCanvas();

const windowInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
const logicalWidth = Math.max(1, Math.round(Number(windowInfo.screenWidth || windowInfo.windowWidth) || 375));
const logicalHeight = Math.max(1, Math.round(Number(windowInfo.screenHeight || windowInfo.windowHeight) || 667));
const renderScale = Math.max(1, Math.min(3, Number(windowInfo.pixelRatio) || 1));

canvas.width = Math.round(logicalWidth * renderScale);
canvas.height = Math.round(logicalHeight * renderScale);

export const SCREEN_WIDTH = logicalWidth;
export const SCREEN_HEIGHT = logicalHeight;
export const RENDER_SCALE = renderScale;
