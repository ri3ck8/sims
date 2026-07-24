const canvas = sharedCanvas;
const ctx = canvas.getContext('2d');

const COLORS = {
  text: '#263238',
  sub: '#667085',
  line: '#DDE5EF',
  gold: '#F5B83D',
  blue: '#3B82F6',
  bg: '#FFFFFF'
};

let currentKey = 'wealth';
let viewWidth = Math.max(1, Number(canvas.width) || 1);
let viewHeight = Math.max(1, Number(canvas.height) || 1);
let renderScale = 1;

function money(value) {
  const n = Math.abs(Math.round(Number(value) || 0));
  const sign = Number(value) < 0 ? '-' : '';
  if (n >= 100000000) return sign + (n / 100000000).toFixed(1).replace('.0', '') + '亿';
  if (n >= 10000) return sign + (n / 10000).toFixed(n >= 100000 ? 0 : 1).replace('.0', '') + '万';
  return sign + n;
}

function resize(width, height, pixelRatio) {
  viewWidth = Math.max(1, Math.floor(Number(width) || 1));
  viewHeight = Math.max(1, Math.floor(Number(height) || 1));
  renderScale = Math.max(1, Math.min(3, Number(pixelRatio) || 1));

  const physicalWidth = Math.max(1, Math.round(viewWidth * renderScale));
  const physicalHeight = Math.max(1, Math.round(viewHeight * renderScale));
  if (canvas.width !== physicalWidth) canvas.width = physicalWidth;
  if (canvas.height !== physicalHeight) canvas.height = physicalHeight;

  ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);
  ctx.imageSmoothingEnabled = true;
  if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, viewWidth, viewHeight);
}

function parseEntry(item) {
  const kv = (item.KVDataList || []).find(data => data.key === currentKey);
  let payload = {};
  try {
    payload = kv && kv.value ? JSON.parse(kv.value) : {};
  } catch (error) {
    payload = {};
  }

  const detail = payload.detail || {};
  const wxgame = payload.wxgame || {};
  return {
    nickname: item.nickname || '好友',
    avatarUrl: item.avatarUrl || '',
    wealth: Number(detail.wealth !== undefined ? detail.wealth : wxgame.score || 0),
    score: Number(detail.score || 0),
    rank: detail.scoreRank || ''
  };
}

function drawEmpty(text) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, viewWidth, viewHeight);
  ctx.fillStyle = COLORS.sub;
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  const lines = wrapText(text, Math.max(80, viewWidth - 24), 12).slice(0, 5);
  const startY = Math.max(24, Math.floor((viewHeight - lines.length * 18) / 2) + 12);
  lines.forEach((line, index) => {
    ctx.fillText(line, 12, startY + index * 18);
  });
}

function friendlyError(error) {
  const message = error && error.errMsg ? error.errMsg : String(error || 'unknown');
  if (message.indexOf('privacy') >= 0 || message.indexOf('announce your privacy usage') >= 0) {
    return '好友榜读取失败：需在微信公众平台完成隐私接口声明并发布隐私协议。';
  }
  if (message.indexOf('auth') >= 0 || message.indexOf('authorize') >= 0) {
    return '好友榜读取失败：用户未授权或当前环境不支持好友数据。';
  }
  return `好友榜读取失败：${message}`;
}

function wrapText(text, maxWidth, size) {
  ctx.font = `${size}px sans-serif`;
  const result = [];
  let line = '';
  String(text || '').split('').forEach((ch) => {
    const next = line + ch;
    if (ctx.measureText(next).width > maxWidth && line) {
      result.push(line);
      line = ch;
    } else {
      line = next;
    }
  });
  if (line) result.push(line);
  return result.length ? result : [''];
}

function drawLeaderboard(rawList) {
  const list = rawList
    .map(parseEntry)
    .filter(item => item.wealth > 0)
    .sort((a, b) => b.wealth - a.wealth)
    .slice(0, 5);

  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, viewWidth, viewHeight);

  if (!list.length) {
    drawEmpty('暂无好友财富数据');
    return;
  }

  const rowH = Math.min(34, Math.floor(viewHeight / Math.max(3, list.length)));
  list.forEach((item, index) => {
    const y = index * rowH;
    if (index > 0) {
      ctx.strokeStyle = COLORS.line;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(viewWidth, y);
      ctx.stroke();
    }

    ctx.fillStyle = index === 0 ? COLORS.gold : COLORS.blue;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(String(index + 1), 6, y + 22);

    ctx.fillStyle = COLORS.text;
    ctx.font = '13px sans-serif';
    const name = item.nickname.length > 7 ? item.nickname.slice(0, 7) + '...' : item.nickname;
    ctx.fillText(name, 32, y + 22);

    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(money(item.wealth), viewWidth - 8, y + 22);
  });
}

function loadFriendLeaderboard() {
  if (!wx.getFriendCloudStorage) {
    drawEmpty('开放数据域 API 不可用');
    return;
  }

  drawEmpty('好友榜加载中...');
  wx.getFriendCloudStorage({
    keyList: [currentKey],
    success(res) {
      drawLeaderboard(res.data || []);
    },
    fail(error) {
      drawEmpty(friendlyError(error));
    }
  });
}

wx.onMessage((message) => {
  if (!message || message.type !== 'showFriendLeaderboard') return;
  currentKey = message.key || 'wealth';
  resize(message.width, message.height, message.pixelRatio);
  loadFriendLeaderboard();
});
