import { SCREEN_WIDTH, SCREEN_HEIGHT, RENDER_SCALE } from './render';
import { ASSET_MANIFEST } from './asset-config.generated';

const ctx = canvas.getContext('2d');
const W = SCREEN_WIDTH;
const H = SCREEN_HEIGHT;
ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
ctx.imageSmoothingEnabled = true;
if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
console.log(`[LifeSimDemo] Canvas ${W}x${H} @${RENDER_SCALE} => ${canvas.width}x${canvas.height}`);

const C = {
  bg: '#F4F7FB',
  text: '#263238',
  sub: '#667085',
  line: '#DDE5EF',
  card: '#FFFFFF',
  gold: '#F5B83D',
  green: '#35B86B',
  blue: '#3B82F6',
  pink: '#EC5FA7',
  red: '#EF5B5B',
  dark: '#1F2937'
};

const CATEGORY = {
  work: ['工作', C.gold, 'W'],
  study: ['学习', C.blue, 'S'],
  startup: ['创业', C.green, 'B'],
  investment: ['投资', '#8B5CF6', 'I'],
  health: ['健康', C.red, 'H'],
  traffic: ['流量', C.pink, 'F']
};

const IDENTITIES = {
  workplace_newcomer: identity('workplace_newcomer', '职场新人', 120, 50000, 10, 100, 'work', 0.2, '工作收益 +20%'),
  college_student: identity('college_student', '大学生', 100, 100000, 30, 500, 'study', 0.2, '学习收益 +20%'),
  shop_owner: identity('shop_owner', '小店店主', 100, 200000, 20, 300, 'startup', 0.1, '创业收益和成功率 +10%'),
  rookie_streamer: identity('rookie_streamer', '新人主播', 90, 100000, 10, 5000, 'traffic', 0.2, '流量收益 +20%')
};

function joinAssetUrl(...parts) {
  return parts
    .filter(Boolean)
    .map((part, index) => String(part).replace(index === 0 ? /\/+$/g : /^\/+|\/+$/g, ''))
    .join('/');
}

function isRemoteAssetHostConfigured() {
  const baseUrl = String(ASSET_MANIFEST.remoteBaseUrl || '');
  return /^https:\/\//i.test(baseUrl) && !baseUrl.includes('REPLACE_WITH_CLOUDBASE_DOMAIN');
}

function getAssetSources(assetId) {
  const asset = ASSET_MANIFEST.assets && ASSET_MANIFEST.assets[assetId];
  if (!asset) throw new Error(`未登记的美术资源：${assetId}`);

  const sources = [];
  if (asset.delivery === 'remote' && isRemoteAssetHostConfigured()) {
    sources.push(joinAssetUrl(
      ASSET_MANIFEST.remoteBaseUrl,
      ASSET_MANIFEST.remoteRoot,
      ASSET_MANIFEST.releaseId,
      asset.remotePath
    ));
  }
  sources.push(asset.sourcePath);
  return sources;
}

const ROLE_SHEET_SOURCES = getAssetSources('roleSheet');
const ROLE_RECTS = {
  workplace_newcomer: [0, 0, 512, 1024],
  college_student: [512, 0, 512, 1024],
  shop_owner: [1024, 0, 512, 1024],
  rookie_streamer: [1536, 0, 512, 1024]
};

const EVENTS = [
  ev('work_part_time', '打工', '踏实工作，稳定增加财富。', 'work', 18, 60, 100, 'always', 0, 'instant', 0, 0, 1, false, {}, { wealth: 10000 }, {}),
  ev('work_overtime', '加班', '短期多赚一些钱，但会消耗健康。', 'work', 18, 55, 70, 'cooldown', 2, 'instant', 0, 0, 1, false, { health: -5 }, { wealth: 20000 }, {}),
  ev('work_promotion', '争取晋升', '主动承担关键任务，争取更好的岗位和收入。', 'work', 22, 55, 50, 'cooldown', 3, 'instant', 0, 0, 0.75, false, {}, { wealth: 50000, ability: 3 }, { ability: 1 }),
  ev('study_training', '培训', '投入时间学习，提升能力。', 'study', 18, 60, 100, 'always', 0, 'instant', 0, 0, 1, false, {}, { ability: 5 }, {}),
  ev('study_mba', '读MBA', '系统学习商业知识，收益延迟出现。', 'study', 24, 45, 45, 'oncePerGame', 0, 'delayed', 0, 2, 0.7, false, { wealth: -50000 }, { ability: 20 }, { ability: 5 }),
  ev('startup_restaurant', '开餐厅', '高风险高收益的创业尝试。', 'startup', 18, 60, 55, 'cooldown', 3, 'instant', 0, 0, 0.45, true, {}, { wealth: 80000 }, { health: -5, wealth: -40000 }),
  ev('startup_company', '开公司', '成立公司，可能大幅提升财富和粉丝。', 'startup', 25, 55, 35, 'cooldown', 3, 'delayed', 0, 2, 0.4, true, { wealth: -100000 }, { wealth: 600000, fans: 5000 }, { health: -10, wealth: -100000 }),
  ev('invest_stock', '投资股票', '收益受能力影响，也可能颗粒无收。', 'investment', 18, 60, 70, 'cooldown', 3, 'instant', 0, 0, 0.5, true, { wealth: -30000 }, { wealth: 60000 }, {}),
  ev('invest_real_estate', '投资房产', '偏中后期的财富管理选择。', 'investment', 30, 60, 45, 'cooldown', 3, 'delayed', 0, 2, 0.55, true, { wealth: -100000 }, { wealth: 300000 }, { wealth: -50000 }),
  ev('health_fitness', '健身', '规律运动，恢复健康。', 'health', 18, 60, 100, 'always', 0, 'instant', 0, 0, 1, false, {}, { health: 10 }, {}),
  ev('health_checkup', '体检', '及时发现问题，持续改善健康。', 'health', 30, 60, 65, 'cooldown', 2, 'lasting', 2, 0, 0.85, false, { wealth: -5000 }, { health: 8 }, {}),
  ev('health_travel', '旅游', '放松身心，健康提升但消耗财富。', 'health', 18, 60, 55, 'cooldown', 2, 'instant', 0, 0, 1, false, { wealth: -20000 }, { health: 15 }, {}),
  ev('traffic_short_video', '做短视频', '发布内容，增加粉丝。', 'traffic', 18, 60, 90, 'always', 0, 'instant', 0, 0, 1, false, {}, { fans: 10000 }, {}),
  ev('traffic_livestream', '直播带货', '粉丝达到门槛后尝试商业化。', 'traffic', 20, 60, 50, 'cooldown', 2, 'instant', 0, 0, 0.55, true, {}, { wealth: 100000, fans: 100000 }, { health: -5 }),
  ev('traffic_brand_deal', '洽谈品牌合作', '主动联系品牌方，争取商业合作机会。', 'traffic', 22, 60, 35, 'cooldown', 3, 'instant', 0, 0, 0.7, false, {}, { wealth: 300000, fans: 300000 }, {}),
  ev('rare_viral', '策划热点内容', '围绕热点策划内容，尝试爆发式传播。', 'traffic', 18, 60, 20, 'oncePerGame', 0, 'instant', 0, 0, 0.35, false, {}, { fans: 1000000 }, { fans: 10000 })
];

const EVENT_MAP = EVENTS.reduce((map, item) => {
  map[item.id] = item;
  return map;
}, {});

Object.assign(EVENT_MAP.work_overtime, { minHealth: 10 });
Object.assign(EVENT_MAP.work_promotion, { minAbility: 30 });
Object.assign(EVENT_MAP.study_mba, { minWealth: 100000, minAbility: 20 });
Object.assign(EVENT_MAP.startup_restaurant, { minAbility: 20 });
Object.assign(EVENT_MAP.startup_company, { minAbility: 50 });
Object.assign(EVENT_MAP.invest_stock, { minAbility: 10 });
Object.assign(EVENT_MAP.invest_real_estate, { minWealth: 300000, minAbility: 30 });
Object.assign(EVENT_MAP.health_travel, { minWealth: 20000 });
Object.assign(EVENT_MAP.traffic_livestream, { minFans: 100000 });
Object.assign(EVENT_MAP.traffic_brand_deal, { minFans: 1000000 });
Object.assign(EVENT_MAP.rare_viral, { minFans: 10000, talentId: 'internet_sense' });
Object.assign(EVENT_MAP.work_part_time, { isFallback: true });
Object.assign(EVENT_MAP.study_training, { isFallback: true });
Object.assign(EVENT_MAP.health_fitness, { isFallback: true });

const TALENTS = [
  ['strong_body', '强健体魄', 'initialHealth', '初始健康'],
  ['wealthy_family', '家境优渥', 'initialWealth', '初始财富'],
  ['gifted_mind', '天资聪颖', 'initialAbility', '初始能力'],
  ['born_traffic', '自带流量', 'initialFans', '初始粉丝'],
  ['workaholic', '工作狂', 'work', '工作收益'],
  ['startup_genius', '创业天才', 'startupSuccessRate', '创业成功率'],
  ['investment_master', '投资高手', 'investmentIncomeRate', '投资收益'],
  ['internet_sense', '网感达人', 'fansGrowthRate', '粉丝增长']
];

const TALENT_SHEET_SOURCES = getAssetSources('talentSheet');
const TALENT_ICON_RECTS = {
  strong_body: [0, 0, 128, 128],
  wealthy_family: [128, 0, 128, 128],
  gifted_mind: [256, 0, 128, 128],
  born_traffic: [384, 0, 128, 128],
  workaholic: [0, 128, 128, 128],
  startup_genius: [128, 128, 128, 128],
  investment_master: [256, 128, 128, 128],
  internet_sense: [384, 128, 128, 128]
};

const ATTRIBUTE_SHEET_SOURCES = getAssetSources('attributeSheet');
const ATTRIBUTE_ICON_RECTS = {
  health: [0, 0, 128, 128],
  wealth: [128, 0, 128, 128],
  ability: [256, 0, 128, 128],
  fans: [0, 128, 128, 128],
  delta_up: [128, 128, 128, 128],
  delta_down: [256, 128, 128, 128]
};

const MAX_TALENT_LEVEL = 10;

const ACHIEVEMENT_SHEET_SOURCES = getAssetSources('achievementSheet');
const HIDDEN_ACHIEVEMENT_BADGE_SOURCES = getAssetSources('hiddenAchievementBadge');
const ACHIEVEMENT_GALLERY_BG_SOURCES = getAssetSources('achievementGalleryBg');

const ACHIEVEMENT_NAMES = {
  first_million: '第一桶金',
  billionaire: '亿万富翁',
  business_giant: '商业巨鳄',
  wealth_legend: '财富传奇',
  wealth_peak: '财富巅峰',
  minor_fame: '小有名气',
  top_star: '顶流明星',
  national_idol: '全民偶像',
  super_influencer: '超级红人',
  traffic_king: '流量之王',
  grinder: '卷王',
  steel_body: '钢铁之躯',
  comeback_life: '逆袭人生',
  lifelong_learner: '终身学习',
  healthy_life: '身强体健',
  gambling_god: '赌神',
  chive_king: '韭菜王',
  overnight_fame: '一夜爆红',
  work_machine: '打工机器',
  hotspot_master: '热点操盘手'
};

const ACHIEVEMENT_DETAILS = {
  first_million: ['wealth', '财富达到100万', 100],
  billionaire: ['wealth', '财富达到1亿', 300],
  business_giant: ['wealth', '财富达到100亿', 800],
  wealth_legend: ['wealth', '财富达到1000亿', 1500],
  wealth_peak: ['wealth', '财富达到1万亿', 3000],
  minor_fame: ['fans', '粉丝达到10万', 100],
  top_star: ['fans', '粉丝达到1000万', 300],
  national_idol: ['fans', '粉丝达到1亿', 800],
  super_influencer: ['fans', '粉丝达到5亿', 1500],
  traffic_king: ['fans', '粉丝达到10亿', 3000],
  grinder: ['life', '能力达到100', 100],
  steel_body: ['life', '健康始终高于90', 200],
  comeback_life: ['life', '最低初始财富身份开局，结算财富达到100万', 500],
  lifelong_learner: ['life', '能力达到300', 500],
  healthy_life: ['life', '最终健康达到150', 500],
  gambling_god: ['hidden', '连续5次投资成功', 800],
  chive_king: ['hidden', '连续5次投资失败', 300],
  overnight_fame: ['hidden', '单回合粉丝增长100万', 800],
  work_machine: ['hidden', '完成加班事件', 300],
  hotspot_master: ['hidden', '完成策划热点内容事件且成功', 800]
};

const ACHIEVEMENT_CATEGORY_NAMES = {
  wealth: '财富类',
  fans: '粉丝类',
  life: '人生类',
  hidden: '隐藏类'
};

const ACHIEVEMENT_IDS = Object.keys(ACHIEVEMENT_NAMES);
const ACHIEVEMENT_BADGE_IDS = [
  'first_million',
  'billionaire',
  'business_giant',
  'wealth_legend',
  'wealth_peak',
  'minor_fame',
  'top_star',
  'national_idol',
  'super_influencer',
  'traffic_king',
  'grinder',
  'steel_body',
  'comeback_life',
  'lifelong_learner',
  'healthy_life',
  'gambling_god',
  'chive_king',
  'overnight_fame',
  'work_machine',
  'hotspot_master'
];
const ACHIEVEMENT_BADGE_RECTS = ACHIEVEMENT_BADGE_IDS.reduce((map, id, i) => {
  map[id] = [(i % 5) * 256, Math.floor(i / 5) * 256, 256, 256];
  return map;
}, {});
const HIDDEN_ACHIEVEMENTS = {
  gambling_god: true,
  chive_king: true,
  overnight_fame: true,
  work_machine: true,
  hotspot_master: true
};

function identity(id, name, health, wealth, ability, fans, category, value, trait) {
  return { id, name, baseHealth: health, baseWealth: wealth, baseAbility: ability, baseFans: fans, bonusEventCategory: category, bonusValue: value, trait };
}

function ev(id, title, description, category, minAge, maxAge, baseWeight, repeatRule, cooldownRounds, resultType, durationRounds, delayRounds, baseSuccessRate, successRateByAbility, cost, success, failure) {
  return { id, title, description, category, minAge, maxAge, baseWeight, repeatRule, cooldownRounds, resultType, durationRounds, delayRounds, baseSuccessRate, successRateByAbility, cost, success, failure };
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, Math.round(v)));
}

function money(v) {
  const n = Math.abs(Math.round(v || 0));
  const sign = v < 0 ? '-' : '';
  if (n >= 100000000) return sign + (n / 100000000).toFixed(1).replace('.0', '') + '亿';
  if (n >= 10000) return sign + (n / 10000).toFixed(n >= 100000 ? 0 : 1).replace('.0', '') + '万';
  return sign + n;
}

function statText(delta) {
  const out = [];
  if (delta.health) out.push(`健康${delta.health > 0 ? '+' : ''}${Math.round(delta.health)}`);
  if (delta.wealth) out.push(`财富${delta.wealth > 0 ? '+' : ''}${money(delta.wealth)}`);
  if (delta.ability) out.push(`能力${delta.ability > 0 ? '+' : ''}${Math.round(delta.ability)}`);
  if (delta.fans) out.push(`粉丝${delta.fans > 0 ? '+' : ''}${money(delta.fans)}`);
  return out.length ? out.join('  ') : '无明显变化';
}

function addDelta(a, b) {
  return {
    health: (a.health || 0) + (b.health || 0),
    wealth: (a.wealth || 0) + (b.wealth || 0),
    ability: (a.ability || 0) + (b.ability || 0),
    fans: (a.fans || 0) + (b.fans || 0)
  };
}

async function callCloud(name, data = {}) {
  const res = await wx.cloud.callFunction({ name, data });
  const body = res && res.result ? res.result : {};
  if (!body.success) {
    throw new Error(body.message || `${name} 调用失败`);
  }
  return body;
}

export default class Main {
  constructor() {
    this.buttons = [];
    this.notice = '';
    this.logLines = [];
    this.logScroll = 0;
    this.logBox = null;
    this.dragLog = null;
    this.toast = null;
    this.roundResultModal = null;
    this.achievementDetailModal = null;
    this.achievementFocusIndex = 0;
    this.achievementDrag = null;
    this.achievementGalleryExpanded = false;
    this.talentUpgradePending = null;
    this.talentUpgradeCelebration = null;
    this.setNotice('正在登录云函数...');
    this.mode = 'loading';
    this.user = null;
    this.run = null;
    this.openDataContext = wx.getOpenDataContext ? wx.getOpenDataContext() : null;
    this.leaderboardFrame = null;
    this.leaderboardSizeKey = '';
    this.roleSheetImage = null;
    this.roleSheetStatus = 'idle';
    this.talentSheetImage = null;
    this.talentSheetStatus = 'idle';
    this.attributeSheetImage = null;
    this.attributeSheetStatus = 'idle';
    this.achievementSheetImage = null;
    this.achievementSheetStatus = 'idle';
    this.hiddenAchievementBadgeImage = null;
    this.hiddenAchievementBadgeStatus = 'idle';
    this.achievementGalleryBgImage = null;
    this.achievementGalleryBgStatus = 'idle';
    wx.onTouchStart(this.onTouch.bind(this));
    wx.onTouchMove(this.onTouchMove.bind(this));
    wx.onTouchEnd(this.onTouchEnd.bind(this));
    wx.onTouchCancel(this.onTouchEnd.bind(this));
    wx.showShareMenu({menus: ['shareAppMessage', 'shareTimeline']});
    wx.onShareAppMessage(function () {
      return {
        title: '人生模拟小游戏联调示例',
        imageUrl: canvas.toTempFilePathSync({
          destWidth: 500,
          destHeight: 400
        })
      }
    })
    this.login();
    this.loop();
  }

  loadRoleSheet() {
    this.loadImage(ROLE_SHEET_SOURCES, 'roleSheetImage', 'roleSheetStatus');
  }

  loadTalentSheet() {
    this.loadImage(TALENT_SHEET_SOURCES, 'talentSheetImage', 'talentSheetStatus');
  }

  loadAttributeSheet() {
    this.loadImage(ATTRIBUTE_SHEET_SOURCES, 'attributeSheetImage', 'attributeSheetStatus');
  }

  loadAchievementSheet() {
    this.loadImage(ACHIEVEMENT_SHEET_SOURCES, 'achievementSheetImage', 'achievementSheetStatus');
  }

  loadAchievementGalleryBackground() {
    this.loadImage(ACHIEVEMENT_GALLERY_BG_SOURCES, 'achievementGalleryBgImage', 'achievementGalleryBgStatus');
  }

  loadAchievementAssets() {
    this.loadAchievementSheet();
    this.loadImage(HIDDEN_ACHIEVEMENT_BADGE_SOURCES, 'hiddenAchievementBadgeImage', 'hiddenAchievementBadgeStatus');
    this.loadAchievementGalleryBackground();
  }

  loadImage(srcOrSources, imageKey, statusKey) {
    if (this[statusKey] === 'loading' || this[statusKey] === 'ready') return;

    const sources = (Array.isArray(srcOrSources) ? srcOrSources : [srcOrSources]).filter(Boolean);
    const image = wx.createImage ? wx.createImage() : null;
    if (!image || !sources.length) {
      this[statusKey] = 'unsupported';
      return;
    }

    this[statusKey] = 'loading';
    image.onload = () => {
      this[imageKey] = image;
      this[statusKey] = 'ready';
    };
    let sourceIndex = 0;
    image.onerror = () => {
      sourceIndex += 1;
      if (sourceIndex < sources.length) {
        image.src = sources[sourceIndex];
        return;
      }
      this[statusKey] = 'failed';
      console.warn(`[LifeSimDemo] 美术资源加载失败：${sources.join(' -> ')}`);
    };
    image.src = sources[sourceIndex];
  }

  async login() {
    try {
      const res = await callCloud('login');
      this.user = res.user;
      this.mode = 'home';
      this.setNotice(res.isNewUser ? 'login 成功：新用户已创建。' : 'login 成功：用户数据已刷新。');
      this.refreshFriendLeaderboard();
    } catch (err) {
      this.mode = 'home';
      this.setNotice(`login 失败：${err.message}`);
      this.refreshFriendLeaderboard();
    }
  }

  shareGame() {
    if (!wx.shareAppMessage) {
      this.setNotice('当前环境不支持 wx.shareAppMessage。');
      return;
    }

    wx.shareAppMessage({
      title: '人生模拟小游戏联调示例',
      imageUrl: canvas.toTempFilePathSync({
        destWidth: 500,
        destHeight: 400
      })
    });
    this.setNotice('已调用 wx.shareAppMessage。');

    // wx.showShareImageMenu({
    //   needShowEntrance: true,
    //   path: canvas.toTempFilePathSync({
    //     destWidth: 500,
    //     destHeight: 400
    //   })
    // });
    // this.setNotice('已调用 wx.showShareImageMenu。');
  }

  async startRun() {
    this.loadRoleSheet();
    this.loadAttributeSheet();
    this.mode = 'loading';
    this.setNotice('正在调用 startLife...');
    try {
      const res = await callCloud('startLife');
      this.run = {
        runId: res.runId,
        seed: res.seed,
        configVersion: res.configVersion,
        adLimits: res.adLimits,
        rounds: [],
        reviveAds: [],
        doubleGoldAd: { used: false },
        selectedIdentityId: null
      };
      this.identityChoices = res.identityCandidates.map(item => ({ ...item, ...IDENTITIES[item.id] }));
      this.mode = 'identity';
      this.setNotice(res.reused ? 'startLife 成功：已复用当前对局。' : 'startLife 成功：已创建新对局。');
    } catch (err) {
      this.mode = 'home';
      this.setNotice(`startLife 失败：${err.message}`);
    }
  }

  selectIdentity(identityConfig) {
    this.identity = identityConfig;
    this.run.selectedIdentityId = identityConfig.id;
    this.age = 18;
    this.roundIndex = 0;
    this.attr = this.initialAttributes(identityConfig);
    this.bonus = this.buildBonus(identityConfig);
    this.pendingEffects = [];
    this.eventState = {
      shownEventIds: {},
      lastShownRoundByEventId: {}
    };
    this.refreshLeft = Number(this.run.adLimits.refreshMax || 3);
    this.reviveLeft = Number(this.run.adLimits.reviveMax || 1);
    this.setNotice(`选择身份：${identityConfig.name}，开始第 1 回合。`);
    this.prepareRound();
  }

  initialAttributes(identityConfig) {
    const b = this.buildBonus(identityConfig);
    return this.clampAttr({
      health: identityConfig.baseHealth * (1 + (b.initialHealth || 0)),
      wealth: identityConfig.baseWealth * (1 + (b.initialWealth || 0)),
      ability: identityConfig.baseAbility * (1 + (b.initialAbility || 0)),
      fans: identityConfig.baseFans * (1 + (b.initialFans || 0))
    });
  }

  buildBonus(identityConfig) {
    const bonus = { eventCategoryRates: {} };
    bonus.eventCategoryRates[identityConfig.bonusEventCategory] = Number(identityConfig.bonusValue || 0);
    const talents = (this.user && this.user.talents) || {};
    TALENTS.forEach(([id, , type]) => {
      const level = Number(talents[id] || 1);
      const value = Math.max(0, level - 1) * 0.05;
      if (!value) return;
      if (type === 'work') {
        bonus.eventCategoryRates.work = (bonus.eventCategoryRates.work || 0) + value;
      } else {
        bonus[type] = (bonus[type] || 0) + value;
      }
    });
    return bonus;
  }

  prepareRound() {
    this.prepareRoundInternal(false);
  }

  prepareRoundInternal(skipPendingEffects) {
    this.currentRound = null;

    if (this.roundIndex >= 43 || this.age > 60) {
      this.mode = 'readySettle';
      this.setNotice(`已完成 ${this.run.rounds.length} 条回合记录，可以提交 settleLife。`);
      return;
    }

    if (!skipPendingEffects) {
      const applied = this.applyPendingEffects(this.roundIndex);
      if (applied.length) {
        this.setNotice(applied.map(item => item.message).join('\n'));
        this.openRoundResultModal({
          title: '回合开始结算',
          category: applied[0].category,
          entries: applied.map(item => ({
            title: item.title,
            category: item.category,
            result: statText(item.delta)
          })),
          lines: [
            `年龄：${this.age} 岁`,
            `当前：健康 ${this.attr.health}  财富 ${money(this.attr.wealth)}`,
            `能力 ${this.attr.ability}  粉丝 ${money(this.attr.fans)}`
          ],
          afterClose: 'continueRoundStart'
        });
        return;
      }
    }

    if (this.attr.health <= 0) {
      this.mode = 'revive';
      this.setNotice(`健康归零：roundIndex=${this.roundIndex}，age=${this.age}。`);
      return;
    }

    const ids = this.getCandidateEvents(this.roundIndex, this.age, 0);
    this.currentRound = {
      roundIndex: this.roundIndex,
      age: this.age,
      candidateEventIds: ids,
      selectedEventId: null,
      usedRefresh: false
    };
    this.candidates = ids.map(id => EVENT_MAP[id]);
    this.mode = 'playing';
    this.setNotice(`生成候选事件：roundIndex=${this.roundIndex}，age=${this.age}，events=${ids.join(',')}`);
  }

  async refreshCandidates() {
    if (!this.currentRound || this.refreshLeft <= 0) {
      this.setNotice('刷新失败：本局刷新次数已用完，或当前没有可刷新的回合。');
      return;
    }
    this.mode = 'loading';
    this.setNotice(`正在申请 refresh 广告意图：roundIndex=${this.roundIndex}，age=${this.age}`);
    try {
      const intent = await callCloud('requestAdIntent', {
        runId: this.run.runId,
        adType: 'refresh',
        roundIndex: this.roundIndex,
        age: this.age
      });
      const before = this.currentRound.candidateEventIds.slice();
      const after = this.getCandidateEvents(this.roundIndex, this.age, 1, before);
      this.currentRound.usedRefresh = true;
      this.currentRound.refreshAdIntentId = intent.adIntentId;
      this.currentRound.beforeRefreshCandidateEventIds = before;
      this.currentRound.afterRefreshCandidateEventIds = after;
      this.currentRound.candidateEventIds = after;
      this.candidates = after.map(id => EVENT_MAP[id]);
      this.refreshLeft -= 1;
      this.mode = 'playing';
      this.setNotice(`refresh 成功。\n刷新前：${before.join(',')}\n刷新后：${after.join(',')}`);
    } catch (err) {
      this.mode = 'playing';
      this.setNotice(`refresh 失败：${err.message}`);
    }
  }

  chooseEvent(eventConfig) {
    if (this.roundResultModal || this.achievementDetailModal) return;
    this.currentRound.selectedEventId = eventConfig.id;
    this.recordShownEvents(
      this.currentRound.usedRefresh
        ? this.currentRound.beforeRefreshCandidateEventIds.concat(this.currentRound.afterRefreshCandidateEventIds)
        : this.currentRound.candidateEventIds,
      this.roundIndex
    );
    this.run.rounds.push({ ...this.currentRound });
    const result = this.applyEvent(eventConfig, this.roundIndex);
    this.setNotice(`选择事件：roundIndex=${this.roundIndex}，age=${this.age}，event=${eventConfig.id}\n结果：${result.success ? 'success' : 'fail'}，${statText(result.delta)}`);

    this.openRoundResultModal({
      title: result.success ? '本回合结算成功' : '本回合结算失败',
      eventTitle: eventConfig.title,
      category: eventConfig.category,
      lines: [
        `年龄：${this.age} 岁`,
        `事件：${eventConfig.title}`,
        `结果：${statText(result.delta)}`,
        `当前：健康 ${this.attr.health}  财富 ${money(this.attr.wealth)}`,
        `能力 ${this.attr.ability}  粉丝 ${money(this.attr.fans)}`
      ],
      afterClose: 'advanceRound'
    });
  }

  openRoundResultModal(options) {
    const now = Date.now();
    this.roundResultModal = {
      ...options,
      confirmLabel: '继续',
      createdAt: now,
      autoCloseAt: now + 3000
    };
  }

  closeRoundResultModal() {
    const modal = this.roundResultModal;
    if (!modal) return;
    this.roundResultModal = null;

    if (modal.afterClose === 'continueRoundStart') {
      this.prepareRoundInternal(true);
      return;
    }

    if (this.attr.health <= 0) {
      this.mode = 'revive';
      return;
    }

    this.roundIndex += 1;
    this.age += 1;
    this.prepareRound();
  }

  async revive() {
    if (this.reviveLeft <= 0) {
      this.settle(false);
      return;
    }
    this.mode = 'loading';
    this.setNotice(`正在申请 revive 广告意图：roundIndex=${this.roundIndex}，age=${this.age}`);
    try {
      const intent = await callCloud('requestAdIntent', {
        runId: this.run.runId,
        adType: 'revive',
        roundIndex: this.roundIndex,
        age: this.age
      });
      this.run.reviveAds.push({
        roundIndex: this.roundIndex,
        age: this.age,
        adIntentId: intent.adIntentId
      });
      this.attr.health = 50;
      this.reviveLeft -= 1;
      if (this.currentRound && this.currentRound.selectedEventId) {
        this.roundIndex += 1;
        this.age += 1;
      }
      this.prepareRound();
    } catch (err) {
      this.mode = 'revive';
      this.setNotice(`revive 失败：${err.message}`);
    }
  }

  async settle(useDoubleGold) {
    this.mode = 'loading';
    this.setNotice(useDoubleGold ? '正在申请 doubleGold 广告意图...' : `正在提交 settleLife：rounds=${this.run.rounds.length}`);
    try {
      if (useDoubleGold) {
        const intent = await callCloud('requestAdIntent', {
          runId: this.run.runId,
          adType: 'doubleGold'
        });
        this.run.doubleGoldAd = { used: true, adIntentId: intent.adIntentId };
        this.setNotice('doubleGold 广告意图创建成功。');
      }
      const result = await callCloud('settleLife', {
        runId: this.run.runId,
        selectedIdentityId: this.run.selectedIdentityId,
        rounds: this.run.rounds,
        reviveAds: this.run.reviveAds,
        doubleGoldAd: this.run.doubleGoldAd,
        clientResult: {
          finalAttributes: this.attr,
          age: this.age
        }
      });
      this.settlement = result;
      this.applyUserPatch(result.userPatch);
      if (result.newAchievements && result.newAchievements.length) this.loadAchievementSheet();
      this.mode = 'settlement';
      this.setNotice(`settleLife 成功：score=${result.score}，rank=${result.scoreRank}，finalGold=${result.finalGold}`);
      this.refreshFriendLeaderboard();
    } catch (err) {
      this.mode = 'readySettle';
      this.setNotice(`settleLife 失败：${err.message}`);
    }
  }

  setNotice(message) {
    if (!message) {
      this.notice = '';
      return;
    }

    this.notice = String(message);
    this.logLines = this.logLines.concat(this.notice.split('\n')).slice(-160);
    this.logScroll = 9999;
    console.log('[LifeSimDemo]', this.notice);
  }

  applyUserPatch(userPatch) {
    if (!userPatch) return;
    this.user = {
      ...(this.user || {}),
      ...userPatch
    };
  }

  refreshFriendLeaderboard() {
    if (!this.openDataContext || !this.openDataContext.postMessage) {
      this.setNotice('好友排行榜不可用：当前环境不支持 openDataContext。');
      return;
    }

    const frame = this.leaderboardFrame || { w: W - 48, h: 150 };
    this.openDataContext.postMessage({
      type: 'showFriendLeaderboard',
      key: 'wealth',
      width: Math.floor(frame.w),
      height: Math.floor(frame.h),
      pixelRatio: RENDER_SCALE
    });
  }

  async upgradeTalent(talentId) {
    const currentLevel = Number(this.user && this.user.talents ? this.user.talents[talentId] : 1) || 1;
    if (currentLevel >= MAX_TALENT_LEVEL) {
      this.noticeMaxTalent(talentId, currentLevel);
      return;
    }
    if (this.talentUpgradePending) {
      this.showToast('天赋升级处理中');
      return;
    }

    const talent = TALENTS.find(item => item[0] === talentId);
    const talentName = talent ? talent[1] : '天赋';
    this.talentUpgradePending = { talentId, startedAt: Date.now() };
    this.setNotice(`正在调用 upgradeTalent：talentId=${talentId}`);
    try {
      const res = await callCloud('upgradeTalent', { talentId });
      this.user.gold = res.gold;
      this.user.talents[talentId] = res.talentLevel;
      this.talentUpgradeCelebration = { talentId, level: res.talentLevel, startedAt: Date.now() };
      this.showToast(`${talentName}升级成功`);
      this.setNotice(`upgradeTalent 成功：${talentId} -> Lv${res.talentLevel}，gold=${res.gold}`);
    } catch (err) {
      this.showToast('升级失败，请稍后重试');
      this.setNotice(`upgradeTalent 失败：${err.message}`);
    } finally {
      if (this.talentUpgradePending && this.talentUpgradePending.talentId === talentId) {
        this.talentUpgradePending = null;
      }
    }
  }

  noticeMaxTalent(talentId, level) {
    const talent = TALENTS.find(item => item[0] === talentId);
    const name = talent ? talent[1] : talentId;
    this.mode = 'talents';
    this.showToast('已满级');
    this.setNotice(`${name} 已满级：Lv${level}，无需继续升级。`);
  }

  showToast(message) {
    this.toast = {
      message,
      createdAt: Date.now(),
      expiresAt: Date.now() + 1200
    };
  }

  autoPick() {
    if (this.mode !== 'playing') return;
    this.chooseEvent(this.candidates[0]);
  }

  async autoFinish() {
    while (this.mode === 'playing') {
      this.autoPick();
      if (this.roundResultModal) this.closeRoundResultModal();
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  }

  getCandidateEvents(roundIndex, age, refreshIndex = 0, previousIds = []) {
    const stable = { work: true, study: true, health: true };
    const eligible = this.shuffle(
      EVENTS.filter(item => this.isEventEligible(item, roundIndex, age)),
      this.run.seed,
      `event:${roundIndex}:${refreshIndex}:order`
    ).map(item => ({
      eventConfig: item,
      weight: this.getEventWeight(item, age)
    }));
    const selected = [];
    const categoryCounts = {};
    const canTake = item => item && (categoryCounts[item.category] || 0) < 2 && !selected.some(x => x.id === item.id);

    for (let i = 0; i < eligible.length && selected.length < 3; i += 1) {
      const blocked = {};
      selected.forEach(item => { blocked[item.id] = true; });
      const item = this.pickWeightedEvent(eligible, `event:${roundIndex}:${refreshIndex}:pick:${i}`, blocked);
      if (canTake(item)) {
        selected.push(item);
        categoryCounts[item.category] = (categoryCounts[item.category] || 0) + 1;
      }
    }

    if (!selected.some(item => stable[item.category])) {
      const stableEvent = eligible.map(item => item.eventConfig).find(item => stable[item.category] && canTake(item));
      if (stableEvent && selected.length) selected[selected.length - 1] = stableEvent;
    }

    if (selected.length < 3) {
      const fallback = this.shuffle(EVENTS.filter(item => item.isFallback), this.run.seed, `fallback:${roundIndex}:${refreshIndex}`);
      fallback.forEach(item => {
        if (selected.length < 3 && canTake(item)) {
          selected.push(item);
          categoryCounts[item.category] = (categoryCounts[item.category] || 0) + 1;
        }
      });
    }

    const ids = selected.slice(0, 3).map(item => item.id);
    const overlap = ids.filter(id => previousIds.includes(id)).length;
    if (refreshIndex > 0 && previousIds.length === ids.length && (ids.every((id, i) => id === previousIds[i]) || overlap > 1)) {
      return this.getCandidateEvents(roundIndex, age, refreshIndex + 1, previousIds);
    }
    return ids;
  }

  openTalents() {
    this.loadTalentSheet();
    this.loadAchievementGalleryBackground();
    this.mode = 'talents';
    this.setNotice('进入天赋升级页面。');
  }

  openAchievements() {
    this.loadAchievementAssets();
    this.mode = 'achievements';
    this.setNotice('进入成就图鉴页面。');
  }

  isEventEligible(item, roundIndex, age) {
    if (age < item.minAge || age > item.maxAge) return false;
    if (item.minHealth !== undefined && this.attr.health < Number(item.minHealth)) return false;
    if (item.minWealth !== undefined && this.attr.wealth < Number(item.minWealth)) return false;
    if (item.minAbility !== undefined && this.attr.ability < Number(item.minAbility)) return false;
    if (item.minFans !== undefined && this.attr.fans < Number(item.minFans)) return false;
    if (item.talentId && Number(((this.user && this.user.talents) || {})[item.talentId] || 0) <= 0) return false;
    if (item.repeatRule === 'oncePerGame' && this.eventState.shownEventIds[item.id]) return false;
    if (item.repeatRule === 'cooldown') {
      const lastRound = this.eventState.lastShownRoundByEventId[item.id];
      if (Number.isFinite(lastRound) && roundIndex - lastRound <= Number(item.cooldownRounds || 0)) return false;
    }
    if (item.resultType === 'lasting' && this.activeLastingCategories(roundIndex)[item.category]) return false;
    return true;
  }

  getEventWeight(item, age) {
    let weight = Number(item.baseWeight || 1);
    if (age < 30 && (item.category === 'study' || item.category === 'work')) weight += 15;
    else if (age >= 40 && age < 55 && (item.category === 'startup' || item.category === 'investment')) weight += 15;
    else if (age >= 55 && (item.category === 'health' || item.category === 'investment')) weight += 15;
    if (this.attr.health < 40 && item.category === 'health') weight += 30;
    if (this.attr.ability >= 100 && (item.category === 'startup' || item.category === 'investment')) weight += 20;
    if (this.attr.fans >= 100000 && item.category === 'traffic') weight += 20;
    if (this.identity && this.identity.bonusEventCategory === item.category) weight += 20;
    if (item.category === 'investment' && this.bonus.investmentIncomeRate) weight += 15;
    if (item.category === 'traffic' && this.bonus.fansGrowthRate) weight += 15;
    return Math.max(1, weight);
  }

  pickWeightedEvent(pool, salt, blocked) {
    const candidates = pool.filter(item => !blocked[item.eventConfig.id]);
    const total = candidates.reduce((sum, item) => sum + item.weight, 0);
    let cursor = seededRandom(this.run.seed, salt) * total;
    for (let i = 0; i < candidates.length; i += 1) {
      cursor -= candidates[i].weight;
      if (cursor <= 0) return candidates[i].eventConfig;
    }
    return candidates.length ? candidates[candidates.length - 1].eventConfig : null;
  }

  activeLastingCategories(roundIndex) {
    const result = {};
    this.pendingEffects.forEach(effect => {
      const eventConfig = EVENT_MAP[effect.eventId];
      if (effect.roundIndex >= roundIndex && eventConfig && eventConfig.resultType === 'lasting') {
        result[effect.category] = true;
      }
    });
    return result;
  }

  recordShownEvents(ids, roundIndex) {
    ids.forEach(id => {
      this.eventState.shownEventIds[id] = true;
      this.eventState.lastShownRoundByEventId[id] = roundIndex;
    });
  }

  shuffle(values, seed, salt) {
    return values.map((value, index) => ({
      value,
      sort: seededRandom(seed, `${salt}:${value.id}:${index}`)
    })).sort((a, b) => a.sort - b.sort).map(item => item.value);
  }

  applyPendingEffects(roundIndex) {
    const remaining = [];
    const applied = [];
    this.pendingEffects.forEach(effect => {
      if (effect.roundIndex !== roundIndex) {
        remaining.push(effect);
        return;
      }
      const before = { ...this.attr };
      this.attr = this.applyDelta(this.attr, effect.result, effect.category);
      const delta = this.diff(before, this.attr);
      const eventTitle = EVENT_MAP[effect.eventId].title;
      applied.push({
        title: eventTitle,
        category: effect.category,
        delta,
        message: `延迟/持续结算：${eventTitle}，${statText(delta)}`
      });
    });
    this.pendingEffects = remaining;
    return applied;
  }

  applyEvent(eventConfig, roundIndex) {
    const before = { ...this.attr };
    let next = this.applyDelta(this.attr, eventConfig.cost, eventConfig.category);
    const success = this.eventSuccess(eventConfig, before, roundIndex);
    const result = success ? eventConfig.success : eventConfig.failure;

    if (eventConfig.resultType === 'delayed') {
      this.pendingEffects.push({
        roundIndex: roundIndex + Number(eventConfig.delayRounds || 0) + 1,
        eventId: eventConfig.id,
        category: eventConfig.category,
        success,
        result
      });
    } else if (eventConfig.resultType === 'lasting') {
      if (success) {
        for (let offset = 1; offset <= Math.min(3, Number(eventConfig.durationRounds || 0)); offset += 1) {
          this.pendingEffects.push({
            roundIndex: roundIndex + offset,
            eventId: eventConfig.id,
            category: eventConfig.category,
            success,
            result
          });
        }
      } else {
        next = this.applyDelta(next, result, eventConfig.category);
      }
    } else {
      next = this.applyDelta(next, result, eventConfig.category);
    }

    this.attr = this.applyHealthDecay(this.clampAttr(next), this.age);
    return { success, delta: this.diff(before, this.attr) };
  }

  applyDelta(attr, delta, category) {
    const rate = Number((this.bonus.eventCategoryRates && this.bonus.eventCategoryRates[category]) || 0);
    const wealthMultiplier = 1 + (category === 'investment' ? (this.bonus.investmentIncomeRate || 0) : 0) + rate;
    const abilityMultiplier = 1 + rate;
    const fansMultiplier = 1 + (category === 'traffic' ? (this.bonus.fansGrowthRate || 0) : 0) + rate;
    const healthMultiplier = 1 + rate;
    const wealthRate = Number(delta.wealthRate || 0);
    const wealthRateCap = Number(delta.wealthRateCap || 0);
    const rawRateDelta = attr.wealth * wealthRate;
    const rateDelta = wealthRate > 0
      ? Math.min(rawRateDelta, wealthRateCap > 0 ? wealthRateCap : rawRateDelta)
      : Math.max(rawRateDelta, wealthRateCap > 0 ? -wealthRateCap : rawRateDelta);
    const wealth = (delta.wealth || 0) + rateDelta;
    return {
      health: attr.health + ((delta.health || 0) > 0 ? delta.health * healthMultiplier : (delta.health || 0)),
      wealth: attr.wealth + (wealth > 0 ? wealth * wealthMultiplier : wealth),
      ability: attr.ability + ((delta.ability || 0) > 0 ? delta.ability * abilityMultiplier : (delta.ability || 0)),
      fans: attr.fans + ((delta.fans || 0) > 0 ? delta.fans * fansMultiplier : (delta.fans || 0))
    };
  }

  applyHealthDecay(attr, age) {
    const decay = age >= 55 ? 3 : (age >= 40 ? 2 : 1);
    return this.clampAttr({ ...attr, health: attr.health - decay });
  }

  eventSuccess(eventConfig, attr, roundIndex) {
    let rate = Number(eventConfig.baseSuccessRate);
    if (!Number.isFinite(rate)) rate = eventConfig.successRateByAbility ? 0.35 : 1;
    if (eventConfig.successRateByAbility) {
      rate += attr.ability / 1000;
      if (eventConfig.category === 'startup') rate += this.bonus.startupSuccessRate || 0;
      if (eventConfig.category === 'investment') rate += this.bonus.investmentIncomeRate || 0;
    }
    rate += Number((this.bonus.eventCategoryRates && this.bonus.eventCategoryRates[eventConfig.category]) || 0);
    rate = Math.min(0.95, Math.max(0.05, rate));
    return seededRandom(this.run.seed, `success:${roundIndex}:${eventConfig.id}`) < rate;
  }

  clampAttr(attr) {
    return {
      health: clamp(attr.health, 0, 999),
      wealth: Math.round(attr.wealth),
      ability: clamp(attr.ability, 0, 999),
      fans: Math.round(attr.fans)
    };
  }

  diff(before, after) {
    return {
      health: after.health - before.health,
      wealth: after.wealth - before.wealth,
      ability: after.ability - before.ability,
      fans: after.fans - before.fans
    };
  }

  onTouch(evt) {
    const t = evt.touches[0];
    const hit = this.buttons.find(b => t.clientX >= b.x && t.clientX <= b.x + b.w && t.clientY >= b.y && t.clientY <= b.y + b.h);
    if (hit && !hit.disabled) {
      hit.onTap();
      return;
    }

    if (this.roundResultModal || this.achievementDetailModal) return;

    if (this.mode === 'achievements' && t.clientY >= 108 && t.clientY <= H - 92) {
      this.achievementDrag = {
        startX: t.clientX,
        startY: t.clientY,
        dx: 0,
        dy: 0
      };
      return;
    }

    if (this.logBox && t.clientX >= this.logBox.x && t.clientX <= this.logBox.x + this.logBox.w && t.clientY >= this.logBox.y && t.clientY <= this.logBox.y + this.logBox.h) {
      this.dragLog = {
        y: t.clientY,
        maxScroll: this.logBox.maxScroll,
        lineHeight: this.logBox.lineHeight
      };
    }
  }

  onTouchMove(evt) {
    if (this.achievementDrag && evt.touches.length) {
      const touch = evt.touches[0];
      this.achievementDrag.dx = touch.clientX - this.achievementDrag.startX;
      this.achievementDrag.dy = touch.clientY - this.achievementDrag.startY;
      return;
    }

    if (!this.dragLog || !evt.touches.length) return;
    const y = evt.touches[0].clientY;
    const delta = y - this.dragLog.y;
    this.dragLog.y = y;
    this.logScroll = Math.max(0, Math.min(this.dragLog.maxScroll, this.logScroll - delta / this.dragLog.lineHeight));
  }

  onTouchEnd() {
    if (this.achievementDrag) {
      const drag = this.achievementDrag;
      this.achievementDrag = null;
      if (Math.abs(drag.dx) > 44 && Math.abs(drag.dx) > Math.abs(drag.dy) * 1.25) {
        this.shiftAchievementFocus(drag.dx < 0 ? 1 : -1);
      } else if (Math.abs(drag.dx) < 12 && Math.abs(drag.dy) < 12 && this.isAchievementFocusHit(drag.startX, drag.startY)) {
        this.openAchievementDetail(ACHIEVEMENT_IDS[this.achievementFocusIndex]);
      }
    }
    this.dragLog = null;
  }

  loop() {
    this.render();
    requestAnimationFrame(this.loop.bind(this));
  }

  render() {
    this.buttons = [];
    ctx.clearRect(0, 0, W, H);
    this.bg();
    this.tickRoundResultModalAutoClose();
    if (this.mode === 'loading') this.drawLoading();
    if (this.mode === 'home') this.drawHome();
    if (this.mode === 'identity') this.drawIdentity();
    if (this.mode === 'playing') this.drawPlaying();
    if (this.mode === 'revive') this.drawRevive();
    if (this.mode === 'readySettle') this.drawReadySettle();
    if (this.mode === 'settlement') this.drawSettlement();
    if (this.mode === 'talents') this.drawTalents();
    if (this.mode === 'achievements') this.drawAchievements();
    if (this.roundResultModal) this.drawRoundResultModal();
    if (this.achievementDetailModal) this.drawAchievementDetailModal();
    this.drawToast();
  }

  tickRoundResultModalAutoClose() {
    const modal = this.roundResultModal;
    if (!modal || Date.now() < modal.autoCloseAt) return;
    this.closeRoundResultModal();
  }

  bg() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#EAF3FF');
    g.addColorStop(1, C.bg);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  drawLoading() {
    this.header('云函数测试', '请稍候');
    this.noticeBox(24, 120, W - 48, 90);
  }

  drawHome() {
    this.text('人生模拟', 28, 58, 30, C.text, 'bold');
    this.text('云函数联调 Demo', 30, 84, 14, C.sub);

    const summaryY = 104;
    this.card(24, summaryY, W - 48, 104);
    this.text(`金币 ${this.user ? this.user.gold : 0}`, 44, summaryY + 30, 18, C.gold, 'bold');
    const stats = this.user && this.user.stats ? this.user.stats : {};
    this.text(`已结算 ${stats.settledRuns || 0} 局`, 44, summaryY + 60, 15, C.sub);
    this.text(`最好财富 ${money(stats.bestWealth || 0)}  最好评分 ${stats.bestScore || 0}`, 44, summaryY + 86, 14, C.sub);

    const buttonY = summaryY + 122;
    const buttonW = (W - 76) / 2;
    this.button(32, buttonY, buttonW, 38, '开始人生', () => this.startRun(), C.green);
    this.button(44 + buttonW, buttonY, buttonW, 38, '天赋升级', () => this.openTalents(), C.blue);
    this.button(32, buttonY + 48, buttonW, 38, '成就图鉴', () => this.openAchievements(), C.gold);
    this.button(44 + buttonW, buttonY + 48, buttonW, 38, '分享游戏', () => this.shareGame(), C.pink);
    this.button(32, buttonY + 96, W - 64, 38, '重新登录', () => this.login(), C.dark);

    const leaderboardY = buttonY + 154;
    const leaderboardH = 132;
    this.drawFriendLeaderboard(24, leaderboardY, W - 48, leaderboardH);

    const logY = leaderboardY + leaderboardH + 14;
    const logH = Math.max(80, H - logY - 34);
    this.noticeBox(24, logY, W - 48, logH);
  }

  drawFriendLeaderboard(x, y, w, h) {
    this.card(x, y, w, h);
    this.text('好友财富榜', x + 16, y + 28, 17, C.text, 'bold');
    this.button(x + w - 88, y + 10, 68, 30, '刷新', () => {
      this.setNotice('刷新好友排行榜。');
      this.refreshFriendLeaderboard();
    }, C.blue);

    const contentX = x + 12;
    const contentY = y + 42;
    const contentW = w - 24;
    const contentH = h - 52;
    this.leaderboardFrame = { x: contentX, y: contentY, w: contentW, h: contentH };

    if (!this.openDataContext || !this.openDataContext.canvas) {
      this.text('当前环境不支持开放数据域。', contentX + 8, contentY + 34, 13, C.sub);
      return;
    }

    const sizeKey = `${Math.floor(contentW)}x${Math.floor(contentH)}@${RENDER_SCALE}`;
    if (this.leaderboardSizeKey !== sizeKey) {
      this.leaderboardSizeKey = sizeKey;
      this.refreshFriendLeaderboard();
    }

    ctx.drawImage(this.openDataContext.canvas, contentX, contentY, contentW, contentH);
  }

  drawIdentity() {
    this.header('选择身份', '本局 3 个候选');
    this.identityChoices.forEach((item, i) => {
      const y = 102 + i * 154;
      const cardX = 22;
      const cardW = W - 44;
      const cardH = 136;
      const portraitX = cardX + 12;
      const portraitY = y + 8;
      const portraitW = 84;
      const portraitH = 120;
      const buttonX = W - 96;
      const textX = portraitX + portraitW + 14;
      const textW = buttonX - textX - 16;
      const cat = CATEGORY[item.bonusEventCategory];

      this.card(cardX, y, cardW, cardH);
      this.roundRect(portraitX, portraitY, portraitW, portraitH, 8, 'rgba(244,247,251,0.88)');
      ctx.strokeStyle = 'rgba(221,229,239,0.72)';
      ctx.stroke();
      this.drawRoleIllustration(item.id, portraitX + 5, portraitY + 5, portraitW - 10, portraitH - 10, cat[1]);

      this.textFit(item.name, textX, y + 30, textW, 19, C.text, 'bold');
      this.text(cat[0], buttonX + 31, y + 31, 12, cat[1], 'bold', 'center');
      this.textFit(`健康 ${item.baseHealth}  财富 ${money(item.baseWealth)}`, textX, y + 60, textW, 14, C.sub);
      this.textFit(`能力 ${item.baseAbility}  粉丝 ${money(item.baseFans)}`, textX, y + 82, textW, 13, C.sub);
      this.textFit(item.trait, textX, y + 106, textW, 13, C.sub);
      this.button(buttonX, y + 90, 62, 32, '选择', () => this.selectIdentity(item), C.green);
    });
    this.back();
  }

  drawPlaying() {
    this.header(`${this.age}岁`, `第 ${this.roundIndex + 1}/43 回合  刷新剩余 ${this.refreshLeft}`);
    this.stats(22, 88);
    this.noticeBox(22, 178, W - 44, 58);
    this.candidates.forEach((item, i) => this.eventCard(item, 254 + i * 112));
    this.button(22, H - 116, W - 44, 42, '自动选择到结算前', () => this.autoFinish(), C.gold);
    this.button(22, H - 64, (W - 56) / 2, 42, '广告刷新', () => this.refreshCandidates(), C.blue);
    this.button(34 + (W - 56) / 2, H - 64, (W - 56) / 2, 42, '选第一个', () => this.autoPick(), C.green);
  }

  drawRevive() {
    this.header('健康归零', '测试 requestAdIntent: revive');
    this.stats(22, 96);
    this.noticeBox(24, 210, W - 48, 74);
    this.button(32, 322, W - 64, 50, '广告复活', () => this.revive(), C.green);
    this.button(32, 388, W - 64, 50, '不复活，提交结算', () => this.settle(false), C.dark);
  }

  drawReadySettle() {
    this.header('等待结算', `${this.run.rounds.length} 条回合记录`);
    this.stats(22, 96);
    this.noticeBox(24, 210, W - 48, 72);
    this.button(32, 320, W - 64, 50, '普通结算 settleLife', () => this.settle(false), C.green);
    this.button(32, 386, W - 64, 50, '广告双倍并结算', () => this.settle(true), C.gold);
  }

  drawSettlement() {
    const s = this.settlement || {};
    const a = s.finalAttributes || {};
    const newAchievements = s.newAchievements || [];
    this.header('服务端结算', `评分 ${s.score || 0}  等级 ${s.scoreRank || '-'}`);
    this.card(22, 96, W - 44, 258);
    this.text(`最终年龄 ${s.finalAge}`, 42, 136, 16, C.text, 'bold');
    this.text(`健康 ${a.health || 0}  财富 ${money(a.wealth || 0)}`, 42, 174, 16, C.sub);
    this.text(`能力 ${a.ability || 0}  粉丝 ${money(a.fans || 0)}`, 42, 208, 16, C.sub);
    this.text(`基础金币 ${s.baseGold || 0}  双倍 ${s.doubleGoldBonus || 0}`, 42, 250, 15, C.sub);
    this.text(`成就金币 ${s.achievementGold || 0}  到账 ${s.finalGold || 0}`, 42, 286, 18, C.green, 'bold');
    newAchievements.slice(0, 5).forEach((item, i) => {
      this.drawAchievementBadge(item.id, 42 + i * 48, 306, 38, true);
    });
    if (newAchievements.length > 5) {
      this.text(`+${newAchievements.length - 5}`, 42 + 5 * 48, 331, 14, C.gold, 'bold');
    }
    const ach = newAchievements.map(x => ACHIEVEMENT_NAMES[x.id] || x.name).join('、') || '无';
    this.notice = `新成就：${ach}`;
    this.noticeBox(22, 374, W - 44, 76);
    this.button(32, 470, W - 64, 50, '再来一局', () => this.startRun(), C.green);
    this.button(32, 536, W - 64, 50, '返回首页', () => { this.mode = 'home'; }, C.dark);
  }

  drawTalents() {
    this.drawTalentPageBackground();
    this.text('天赋升级', 28, 56, 28, '#5C3A12', 'bold');
    this.drawTalentCoin(32, 80);
    this.text(`金币 ${this.user ? this.user.gold : 0}`, 50, 85, 16, '#7B5630', 'bold');

    const talents = (this.user && this.user.talents) || {};
    const backY = H - 62;
    const listY = 108;
    const rowH = Math.max(48, Math.min(70, Math.floor((backY - listY - 42) / TALENTS.length)));
    const listH = rowH * TALENTS.length;
    const listX = 20;
    const listW = W - 40;
    let celebration = this.talentUpgradeCelebration;
    if (celebration && Date.now() - celebration.startedAt > 1500) {
      this.talentUpgradeCelebration = null;
      celebration = null;
    }

    this.roundRect(listX, listY, listW, listH, 8, 'rgba(255,252,247,0.92)');
    ctx.strokeStyle = 'rgba(207,148,62,0.58)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    TALENTS.forEach((item, i) => {
      const y = listY + i * rowH;
      const level = Number(talents[item[0]] || 1);
      const pending = this.talentUpgradePending;
      const isPending = Boolean(pending && pending.talentId === item[0]);
      const isCelebrating = Boolean(celebration && celebration.talentId === item[0]);
      const requestBusy = Boolean(pending);
      const iconSize = Math.min(48, rowH - 12);
      const iconY = y + (rowH - iconSize) / 2;
      const buttonX = W - 108;
      const buttonY = y + (rowH - 34) / 2;
      const textX = 94;
      const textW = buttonX - textX - 10;

      if (i > 0) {
        ctx.strokeStyle = 'rgba(207,148,62,0.3)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(listX + 12, y);
        ctx.lineTo(listX + listW - 12, y);
        ctx.stroke();
      }

      if (isPending) {
        this.drawTalentRequestGlow(listX + 2, y + 1, listW - 4, rowH - 2, pending.startedAt);
        this.drawTalentEnergyBorder(listX + 2, y + 1, listW - 4, rowH - 2, pending.startedAt);
      }
      if (isCelebrating) {
        this.drawTalentSuccessEffect(listX + 2, y + 1, listW - 4, rowH - 2, 34 + iconSize / 2, iconY + iconSize / 2, buttonX + 39, celebration.startedAt, false);
      }
      this.drawTalentIcon(item[0], 34, iconY, iconSize, item[1]);
      if (isPending) {
        this.drawTalentRequestOrbit(34 + iconSize / 2, iconY + iconSize / 2, iconSize / 2 + 5, pending.startedAt);
      }
      this.textFit(`${item[1]} Lv${level}`, textX, y + rowH * 0.42, textW, 17, '#4F3211', 'bold');
      this.textFit(`${item[3]} +${(level - 1) * 5}%`, textX, y + rowH * 0.72, textW, 13, '#8A6235');
      const isMaxLevel = level >= MAX_TALENT_LEVEL;
      this.drawTalentUpgradeButton(
        buttonX,
        buttonY,
        78,
        34,
        isPending ? `升级中${'.'.repeat(1 + Math.floor((Date.now() - pending.startedAt) / 320) % 3)}` : (isMaxLevel ? '满级' : `${level * 100}`),
        isMaxLevel ? () => this.noticeMaxTalent(item[0], level) : () => this.upgradeTalent(item[0]),
        isMaxLevel,
        isPending,
        requestBusy && !isPending,
        pending ? pending.startedAt : 0
      );
      if (isCelebrating) {
        this.drawTalentSuccessEffect(listX + 2, y + 1, listW - 4, rowH - 2, 34 + iconSize / 2, iconY + iconSize / 2, buttonX + 39, celebration.startedAt, true);
      }
    });
    this.drawGoldBackButton(backY);
  }

  drawTalentPageBackground() {
    this.drawAchievementGalleryBackground();
  }

  drawTalentCoin(centerX, centerY) {
    ctx.beginPath();
    ctx.arc(centerX, centerY, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#F2B635';
    ctx.fill();
    ctx.strokeStyle = '#A9680B';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(centerX, centerY, 6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,248,205,0.9)';
    ctx.lineWidth = 1;
    ctx.stroke();
    this.text('G', centerX, centerY + 4, 9, '#8F5706', 'bold', 'center');
  }

  drawTalentUpgradeButton(x, y, w, h, label, onTap, isMaxLevel, isLoading, isDisabled, startedAt) {
    const fill = isMaxLevel ? '#18263D' : '#D9911F';
    const border = isMaxLevel ? '#C89B4C' : '#FFE2A0';
    ctx.save();
    ctx.globalAlpha = isDisabled ? 0.5 : 1;
    if (isLoading) {
      const pulse = 0.18 + (Math.sin((Date.now() - startedAt) / 150) + 1) * 0.12;
      this.roundRect(x - 4, y - 4, w + 8, h + 8, 8, `rgba(255,204,77,${pulse})`);
      ctx.strokeStyle = `rgba(255,240,173,${Math.min(0.95, pulse + 0.34)})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    this.roundRect(x, y, w, h, 6, fill);
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    this.roundRect(x + 3, y + 3, w - 6, h - 6, 4, 'rgba(255,255,255,0.03)');
    ctx.strokeStyle = isMaxLevel ? 'rgba(255,221,151,0.45)' : 'rgba(255,244,203,0.72)';
    ctx.lineWidth = 1;
    ctx.stroke();

    if (isLoading) {
      const elapsed = Math.max(0, Date.now() - startedAt);
      const shineX = x - 36 + (elapsed / 7) % (w + 72);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + 2, y + 2, w - 4, h - 4);
      ctx.clip();
      const shine = ctx.createLinearGradient(shineX - 22, 0, shineX + 22, 0);
      shine.addColorStop(0, 'rgba(255,255,255,0)');
      shine.addColorStop(0.5, 'rgba(255,248,214,0.48)');
      shine.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = shine;
      ctx.fillRect(shineX - 22, y + 2, 44, h - 4);
      ctx.restore();
    }

    this.text(label, x + w / 2, y + h / 2 + 6, 16, '#FFF8E7', 'bold', 'center');
    ctx.restore();
    this.buttons.push({ x, y, w, h, onTap, disabled: isDisabled || isLoading });
  }

  drawTalentRequestGlow(x, y, w, h, startedAt) {
    const elapsed = Math.max(0, Date.now() - startedAt);
    const shineX = x - 80 + (elapsed / 6) % (w + 160);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    const glow = ctx.createLinearGradient(shineX - 70, 0, shineX + 70, 0);
    glow.addColorStop(0, 'rgba(255,219,133,0)');
    glow.addColorStop(0.5, 'rgba(255,219,133,0.28)');
    glow.addColorStop(1, 'rgba(255,219,133,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(shineX - 70, y, 140, h);
    ctx.restore();
  }

  drawTalentEnergyBorder(x, y, w, h, startedAt) {
    const elapsed = Math.max(0, Date.now() - startedAt);
    const pulse = 0.42 + (Math.sin(elapsed / 170) + 1) * 0.2;
    this.roundRect(x, y, w, h, 7, `rgba(255,209,91,${0.05 + pulse * 0.06})`);
    ctx.strokeStyle = `rgba(233,157,26,${pulse})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const travel = (elapsed / 4) % (w * 2 + h * 2);
    const points = [travel, (travel + w + h) % (w * 2 + h * 2)];
    points.forEach(distance => {
      let px;
      let py;
      if (distance < w) {
        px = x + distance;
        py = y;
      } else if (distance < w + h) {
        px = x + w;
        py = y + distance - w;
      } else if (distance < w * 2 + h) {
        px = x + w - (distance - w - h);
        py = y + h;
      } else {
        px = x;
        py = y + h - (distance - w * 2 - h);
      }
      const comet = ctx.createRadialGradient(px, py, 0, px, py, 10);
      comet.addColorStop(0, 'rgba(255,250,201,0.95)');
      comet.addColorStop(0.35, 'rgba(255,199,55,0.65)');
      comet.addColorStop(1, 'rgba(255,199,55,0)');
      ctx.fillStyle = comet;
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  drawTalentRequestOrbit(centerX, centerY, radius, startedAt) {
    const angle = Math.max(0, Date.now() - startedAt) / 240;
    ctx.save();
    ctx.strokeStyle = 'rgba(231,159,37,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, angle, angle + Math.PI * 1.25);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,239,169,0.72)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius + 4, -angle * 0.72, -angle * 0.72 + Math.PI * 0.9);
    ctx.stroke();

    for (let i = 0; i < 5; i += 1) {
      const particleAngle = (i % 2 ? -angle * 0.72 : angle) + i * Math.PI * 0.72;
      const particleRadius = radius + (i % 2) * 4;
      const px = centerX + Math.cos(particleAngle) * particleRadius;
      const py = centerY + Math.sin(particleAngle) * particleRadius;
      ctx.beginPath();
      ctx.arc(px, py, i === 0 ? 2.5 : 1.7, 0, Math.PI * 2);
      ctx.fillStyle = i === 0 ? '#FFF3B2' : '#E9A52D';
      ctx.fill();
    }
    ctx.restore();
  }

  drawTalentSuccessEffect(x, y, w, h, iconX, iconY, buttonX, startedAt, foreground) {
    const elapsed = Math.max(0, Date.now() - startedAt);
    const progress = Math.min(1, elapsed / 1400);
    const fade = Math.max(0, 1 - progress);

    ctx.save();
    if (!foreground) {
      const flash = ctx.createRadialGradient(iconX, iconY, 2, iconX, iconY, 94);
      flash.addColorStop(0, `rgba(255,250,205,${0.72 * fade})`);
      flash.addColorStop(0.32, `rgba(255,199,58,${0.36 * fade})`);
      flash.addColorStop(1, 'rgba(255,199,58,0)');
      ctx.fillStyle = flash;
      ctx.fillRect(x, y, w, h);

      for (let ring = 0; ring < 2; ring += 1) {
        const ringProgress = Math.max(0, Math.min(1, progress * 1.45 - ring * 0.22));
        ctx.beginPath();
        ctx.arc(iconX, iconY, 18 + ringProgress * 42, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(237,164,36,${(1 - ringProgress) * 0.72})`;
        ctx.lineWidth = ring === 0 ? 2.5 : 1.5;
        ctx.stroke();
      }
    } else {
      for (let i = 0; i < 14; i += 1) {
        const angle = i * Math.PI * 2 / 14 + (i % 3) * 0.13;
        const distance = 10 + progress * (30 + (i % 4) * 8);
        const px = iconX + Math.cos(angle) * distance;
        const py = iconY + Math.sin(angle) * distance * 0.72;
        ctx.globalAlpha = fade;
        ctx.fillStyle = i % 3 === 0 ? '#FFF5B5' : '#EAA62D';
        ctx.beginPath();
        ctx.arc(px, py, i % 3 === 0 ? 2.6 : 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = Math.min(1, fade * 1.7);
      this.text('+1', buttonX, y + h / 2 + 5 - progress * 22, 18, '#C67808', 'bold', 'center');
    }
    ctx.restore();
  }

  drawAchievements() {
    const achievements = (this.user && this.user.achievements) || {};
    const unlocked = ACHIEVEMENT_IDS.filter(id => achievements[id] && achievements[id].unlocked !== false);
    this.drawAchievementGalleryBackground();
    this.ensureAchievementFocus();

    this.text('成就图鉴', 28, 54, 27, '#5C3A12', 'bold');
    this.text('见证每一份成就，书写你的传奇之路', 28, 79, 12, '#7B5630');

    const focusId = ACHIEVEMENT_IDS[this.achievementFocusIndex];
    const focusState = this.getAchievementState(focusId);
    const layout = this.getAchievementLayout();
    const float = Math.sin(Date.now() / 420) * 5;
    const dragOffset = this.achievementDrag ? this.achievementDrag.dx / Math.max(160, W * 0.58) : 0;

    this.drawAchievementSpotlight(layout, float);
    this.drawAchievementCarousel(layout, dragOffset);
    this.drawAchievementBottomInfo(focusId, focusState, layout);
    this.drawAchievementFilmstrip(unlocked.length, layout);
    if (this.achievementGalleryExpanded) this.drawAchievementOverview(layout);

    this.drawAchievementArrow(27, layout.stageCenterY, -1);
    this.drawAchievementArrow(W - 27, layout.stageCenterY, 1);

    this.drawGoldBackButton(layout.backY);
  }

  getAchievementLayout() {
    const backY = H - 62;
    const stageY = Math.max(104, Math.floor(H * 0.145));
    const filmstripY = backY - 132;
    const infoY = Math.min(filmstripY - 166, Math.max(stageY + 268, Math.floor(H * 0.5)));
    const mainBadgeSize = Math.max(136, Math.min(184, infoY - stageY - 62));
    const stageCenterY = stageY + 26 + mainBadgeSize / 2;
    return { stageY, stageCenterY, mainBadgeSize, infoY, filmstripY, backY };
  }

  ensureAchievementFocus() {
    const max = ACHIEVEMENT_IDS.length - 1;
    if (!Number.isFinite(this.achievementFocusIndex)) this.achievementFocusIndex = 0;
    this.achievementFocusIndex = Math.max(0, Math.min(max, Math.round(this.achievementFocusIndex)));
  }

  shiftAchievementFocus(delta) {
    const max = ACHIEVEMENT_IDS.length - 1;
    this.achievementFocusIndex = Math.max(0, Math.min(max, this.achievementFocusIndex + delta));
  }

  isAchievementFocusHit(x, y) {
    const layout = this.getAchievementLayout();
    const halfFrame = layout.mainBadgeSize / 2 + 20;
    return x >= W / 2 - halfFrame && x <= W / 2 + halfFrame && y >= layout.stageY + 6 && y <= layout.stageY + 46 + layout.mainBadgeSize;
  }

  drawAchievementSpotlight(layout, float) {
    const { stageY, stageCenterY, mainBadgeSize } = layout;
    const centerX = W / 2;
    const glowRadius = mainBadgeSize * 0.86;
    const glow = ctx.createRadialGradient(centerX, stageCenterY + float, 18, centerX, stageCenterY + float, glowRadius);
    glow.addColorStop(0, 'rgba(255, 238, 170, 0.68)');
    glow.addColorStop(0.48, 'rgba(245, 184, 61, 0.24)');
    glow.addColorStop(1, 'rgba(245, 184, 61, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(centerX, stageCenterY + float, glowRadius, 0, Math.PI * 2);
    ctx.fill();

    this.roundRect(centerX - mainBadgeSize * 0.61, stageY + 42 + mainBadgeSize, mainBadgeSize * 1.22, 28, 8, 'rgba(245,184,61,0.24)');
    ctx.save();
    ctx.translate(centerX, stageY + 56 + mainBadgeSize);
    ctx.scale(1, 0.16);
    ctx.fillStyle = 'rgba(245, 184, 61, 0.32)';
    ctx.beginPath();
    ctx.arc(0, 0, mainBadgeSize * 0.64, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(255, 246, 204, 0.86)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(centerX, stageCenterY + float, mainBadgeSize * 0.51, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;

    for (let i = 0; i < 10; i += 1) {
      const a = Date.now() / 900 + i * 0.68;
      const r = mainBadgeSize * 0.57 + (i % 3) * 13;
      const x = centerX + Math.cos(a) * r;
      const y = stageCenterY + float + Math.sin(a) * r * 0.46;
      this.roundRect(x - 2, y - 2, 4, 4, 2, i % 2 ? 'rgba(255,255,255,0.86)' : 'rgba(245,184,61,0.8)');
    }
  }

  drawAchievementCarousel(layout, dragOffset) {
    const achievements = (this.user && this.user.achievements) || {};
    const centerX = W / 2;
    const { stageY, mainBadgeSize } = layout;
    const visible = [];

    for (let i = 0; i < ACHIEVEMENT_IDS.length; i += 1) {
      const offset = i - this.achievementFocusIndex + dragOffset;
      if (Math.abs(offset) > 1.45) continue;
      visible.push({ id: ACHIEVEMENT_IDS[i], index: i, offset, abs: Math.abs(offset) });
    }

    visible.sort((a, b) => b.abs - a.abs).forEach(item => {
      const { id, index, offset, abs } = item;

      const done = achievements[id] && achievements[id].unlocked !== false;
      const isCenter = abs < 0.22;
      const sideSize = Math.min(112, mainBadgeSize * 0.62) - Math.min(abs, 1) * 8;
      const size = isCenter ? mainBadgeSize : sideSize;
      const x = centerX + offset * mainBadgeSize * 0.5 - size / 2;
      const y = stageY + 26 + (isCenter ? 0 : (mainBadgeSize - size) / 2) + Math.sin(Date.now() / 420) * (isCenter ? 4 : 0);
      const alpha = isCenter ? 1 : 0.56;

      ctx.save();
      ctx.globalAlpha = alpha;
      if (isCenter) {
        this.roundRect(x - 20, y - 20, size + 40, size + 40, 8, 'rgba(255,252,246,0.96)');
        ctx.strokeStyle = 'rgba(225,157,49,0.82)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        this.roundRect(x - 16, y - 16, size + 32, size + 32, 7, 'rgba(255,255,255,0.16)');
        ctx.strokeStyle = 'rgba(255,221,157,0.72)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      this.drawAchievementBadge(id, x, y, size, done, isCenter);
      ctx.restore();

      if (!isCenter) {
        this.buttons.push({
          x: x - 10,
          y: y - 10,
          w: size + 20,
          h: size + 20,
          onTap: () => {
            this.achievementFocusIndex = index;
            this.achievementGalleryExpanded = false;
          }
        });
      }
    });
  }

  drawAchievementBottomInfo(achievementId, state, layout) {
    const detail = ACHIEVEMENT_DETAILS[achievementId] || ['hidden', '达成后揭晓', 0];
    const category = detail[0];
    const name = state.hiddenLocked ? '隐藏成就' : ACHIEVEMENT_NAMES[achievementId];
    const condition = state.hiddenLocked ? '达成后揭晓' : detail[1];
    const infoY = layout.infoY;

    const panelX = 28;
    const panelW = W - 56;
    this.roundRect(panelX, infoY, panelW, 148, 8, 'rgba(255,252,247,0.9)');
    ctx.strokeStyle = 'rgba(207,148,62,0.48)';
    ctx.stroke();
    this.text(name, W / 2, infoY + 35, 23, '#5C3A12', 'bold', 'center');
    this.text(`${ACHIEVEMENT_CATEGORY_NAMES[category] || '成就'} · ${state.done ? '已解锁' : '未解锁'}`, W / 2, infoY + 62, 13, state.done ? '#C98212' : '#9A6C35', 'bold', 'center');

    ctx.strokeStyle = 'rgba(207,148,62,0.34)';
    ctx.beginPath();
    ctx.moveTo(panelX + 28, infoY + 78);
    ctx.lineTo(panelX + panelW - 28, infoY + 78);
    ctx.stroke();

    const statusLabel = state.done ? '已解锁' : '未解锁';
    this.roundRect(panelX + 22, infoY + 91, 76, 28, 14, state.done ? 'rgba(245,184,61,0.24)' : 'rgba(194,138,65,0.16)');
    this.text(statusLabel, panelX + 60, infoY + 110, 13, state.done ? '#B76F00' : '#795632', 'bold', 'center');
    this.text('解锁条件：', panelX + 22, infoY + 137, 13, '#7B5630', 'bold');
    this.wrap(condition, panelX + 90, infoY + 137, panelW - 112, 13, '#684925', 17, 1);
  }

  drawAchievementFilmstrip(unlockedCount, layout) {
    const achievements = (this.user && this.user.achievements) || {};
    const y = layout.filmstripY;
    const panelX = 24;
    const panelW = W - 48;
    const visible = 7;
    const size = 32;
    const gap = Math.max(7, (panelW - 36 - visible * size) / (visible - 1));
    const start = Math.max(0, Math.min(ACHIEVEMENT_IDS.length - visible, this.achievementFocusIndex - 3));
    const totalW = visible * size + (visible - 1) * gap;
    const x0 = (W - totalW) / 2;

    this.roundRect(panelX, y, panelW, 112, 8, 'rgba(255,252,247,0.92)');
    ctx.strokeStyle = 'rgba(207,148,62,0.46)';
    ctx.stroke();

    for (let slot = 0; slot < visible; slot += 1) {
      const index = start + slot;
      if (index >= ACHIEVEMENT_IDS.length) return;
      const id = ACHIEVEMENT_IDS[index];
      const done = achievements[id] && achievements[id].unlocked !== false;
      const selected = index === this.achievementFocusIndex;
      const x = x0 + slot * (size + gap);
      const badgeY = y + 14;
      this.roundRect(x - 4, badgeY - 4, size + 8, size + 8, 6, selected ? 'rgba(245,184,61,0.68)' : 'rgba(255,255,255,0.56)');
      if (selected) {
        ctx.strokeStyle = 'rgba(222,146,27,0.82)';
        ctx.stroke();
      }
      this.drawAchievementBadge(id, x + (selected ? -1 : 2), badgeY + (selected ? -1 : 2), selected ? size + 2 : size - 4, done, selected);
      this.buttons.push({
        x: x - 6,
        y: badgeY - 6,
        w: size + 12,
        h: size + 12,
        onTap: () => { this.achievementFocusIndex = index; }
      });
    }

    this.text(`${this.achievementFocusIndex + 1}/${ACHIEVEMENT_IDS.length} · 已解锁 ${unlockedCount}`, panelX + 18, y + 91, 14, '#684925', 'bold');
    this.button(W - 102, y + 72, 70, 30, this.achievementGalleryExpanded ? '收起' : '全部', () => {
      this.achievementGalleryExpanded = !this.achievementGalleryExpanded;
    }, this.achievementGalleryExpanded ? '#8B6B43' : '#E5A128');
  }

  drawAchievementArrow(centerX, centerY, direction) {
    ctx.beginPath();
    ctx.arc(centerX, centerY, 20, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,252,247,0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(207,148,62,0.58)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    this.text(direction < 0 ? '<' : '>', centerX, centerY + 7, 24, '#C98212', 'bold', 'center');
    this.buttons.push({
      x: centerX - 24,
      y: centerY - 24,
      w: 48,
      h: 48,
      onTap: () => this.shiftAchievementFocus(direction)
    });
  }

  drawGoldBackButton(y) {
    const x = 24;
    const w = W - 48;
    this.roundRect(x, y, w, 42, 8, '#D98C20');
    ctx.strokeStyle = 'rgba(255,232,181,0.9)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    this.text('返回首页', W / 2, y + 28, 17, '#FFFFFF', 'bold', 'center');
    this.buttons.push({ x, y, w, h: 42, onTap: () => { this.mode = 'home'; } });
  }

  drawAchievementOverview(layout) {
    const achievements = (this.user && this.user.achievements) || {};
    const columns = 5;
    const size = 38;
    const gap = 12;
    const panelW = columns * size + (columns - 1) * gap + 32;
    const rows = Math.ceil(ACHIEVEMENT_IDS.length / columns);
    const panelH = rows * size + (rows - 1) * gap + 42;
    const x0 = (W - panelW) / 2;
    const y0 = Math.max(94, layout.filmstripY - panelH - 18);

    this.roundRect(x0, y0, panelW, panelH, 8, 'rgba(255,255,255,0.94)');
    ctx.strokeStyle = 'rgba(245,184,61,0.38)';
    ctx.stroke();
    this.text('全部成就', x0 + 16, y0 + 24, 14, C.text, 'bold');

    ACHIEVEMENT_IDS.forEach((id, index) => {
      const col = index % columns;
      const row = Math.floor(index / columns);
      const x = x0 + 16 + col * (size + gap);
      const y = y0 + 34 + row * (size + gap);
      const done = achievements[id] && achievements[id].unlocked !== false;
      const selected = index === this.achievementFocusIndex;
      this.roundRect(x - 4, y - 4, size + 8, size + 8, 6, selected ? 'rgba(245,184,61,0.82)' : 'rgba(244,247,251,0.74)');
      this.drawAchievementBadge(id, x, y, size, done, selected);
      this.buttons.push({
        x: x - 6,
        y: y - 6,
        w: size + 12,
        h: size + 12,
        onTap: () => {
          this.achievementFocusIndex = index;
          this.achievementGalleryExpanded = false;
        }
      });
    });
  }

  getAchievementState(achievementId) {
    const achievements = (this.user && this.user.achievements) || {};
    const done = achievements[achievementId] && achievements[achievementId].unlocked !== false;
    return {
      done,
      hiddenLocked: HIDDEN_ACHIEVEMENTS[achievementId] && !done
    };
  }

  drawAchievementGalleryBackground() {
    if (this.achievementGalleryBgImage && this.achievementGalleryBgStatus === 'ready') {
      this.drawImageCover(this.achievementGalleryBgImage, 0, 0, W, H);
      ctx.fillStyle = 'rgba(255, 248, 238, 0.18)';
      ctx.fillRect(0, 0, W, H);
      return;
    }

    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#FFF7E3');
    g.addColorStop(1, '#EAF3FF');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  openAchievementDetail(achievementId) {
    this.achievementDetailModal = { achievementId };
  }

  closeAchievementDetail() {
    this.achievementDetailModal = null;
  }

  drawAchievementDetailModal() {
    const modal = this.achievementDetailModal;
    if (!modal) return;

    const id = modal.achievementId;
    const achievements = (this.user && this.user.achievements) || {};
    const unlockedRecord = achievements[id];
    const done = unlockedRecord && unlockedRecord.unlocked !== false;
    const hiddenLocked = HIDDEN_ACHIEVEMENTS[id] && !done;
    const detail = ACHIEVEMENT_DETAILS[id] || ['hidden', '达成后揭晓', 0];
    const category = detail[0];
    const name = hiddenLocked ? '隐藏成就' : ACHIEVEMENT_NAMES[id];
    const condition = hiddenLocked ? '达成后揭晓' : detail[1];
    const rewardText = hiddenLocked ? '解锁后揭晓' : `${detail[2]} 金币`;
    const status = done ? '已解锁' : '未解锁';

    this.buttons = [];
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.fillRect(0, 0, W, H);

    const x = 28;
    const y = Math.max(96, Math.floor(H * 0.18));
    const w = W - 56;
    const h = 382;
    this.roundRect(x, y, w, h, 8, '#FFFFFF');
    ctx.strokeStyle = C.line;
    ctx.stroke();

    this.drawAchievementBadge(id, W / 2 - 54, y + 28, 108, done);
    this.text(name, W / 2, y + 164, 22, done ? C.text : C.sub, 'bold', 'center');
    this.text(`${ACHIEVEMENT_CATEGORY_NAMES[category] || '成就'} · ${status}`, W / 2, y + 190, 13, done ? C.gold : C.sub, 'bold', 'center');

    const infoX = x + 24;
    let lineY = y + 232;
    this.text('达成条件', infoX, lineY, 14, C.text, 'bold');
    this.wrap(condition, infoX, lineY + 24, w - 48, 15, C.sub, 21, 2);
    lineY += 76;

    this.text('奖励', infoX, lineY, 14, C.text, 'bold');
    this.text(rewardText, infoX, lineY + 26, 16, done ? C.gold : C.sub, 'bold');

    if (done && unlockedRecord.unlockedAt) {
      this.text(`解锁时间 ${this.formatDate(unlockedRecord.unlockedAt)}`, infoX, lineY + 54, 12, C.sub);
    }

    this.button(x + 24, y + h - 62, w - 48, 42, '关闭', () => this.closeAchievementDetail(), C.dark);
  }

  title(a, b) {
    this.text(a, 28, 76, 34, C.text, 'bold');
    this.text(b, 30, 108, 16, C.sub);
  }

  header(a, b) {
    this.text(a, 24, 48, 23, C.text, 'bold');
    this.text(b, 24, 74, 13, C.sub);
  }

  stats(x, y) {
    const data = [
      ['health', '健康', this.attr.health, C.red],
      ['wealth', '财富', money(this.attr.wealth), C.gold],
      ['ability', '能力', this.attr.ability, C.blue],
      ['fans', '粉丝', money(this.attr.fans), C.pink]
    ];
    data.forEach((d, i) => {
      const w = (W - 56) / 2;
      const px = x + (i % 2) * (w + 12);
      const py = y + Math.floor(i / 2) * 40;
      this.card(px, py, w, 32);
      this.drawAttributeIcon(d[0], px + 8, py + 6, 20, d[3]);
      this.text(d[1], px + 34, py + 21, 12, C.sub);
      this.text(String(d[2]), px + 76, py + 21, 14, d[3], 'bold');
    });
  }

  eventCard(item, y) {
    const cat = CATEGORY[item.category];
    const buttonX = W - 76;
    const textX = 86;
    const textW = buttonX - textX - 14;
    this.card(22, y, W - 44, 96);
    this.badge(38, y + 18, cat[2], cat[1]);
    this.textFit(item.title, textX, y + 28, textW - 52, 17, C.text, 'bold');
    this.text(cat[0], W - 82, y + 28, 13, cat[1], 'bold');
    this.wrap(item.description, textX, y + 52, textW, 14, C.sub, 18, 2);
    const expectedDelta = addDelta(item.cost, item.success);
    const expectedText = `预期 ${statText(expectedDelta)}`;
    const expectedPositive = ['health', 'wealth', 'ability', 'fans'].some(key => expectedDelta[key] > 0);
    const expectedNegative = ['health', 'wealth', 'ability', 'fans'].some(key => expectedDelta[key] < 0);
    this.drawAttributeIcon(expectedNegative && !expectedPositive ? 'delta_down' : 'delta_up', textX, y + 72, 16, expectedNegative && !expectedPositive ? C.red : C.green);
    this.textFit(expectedText, textX + 22, y + 84, textW - 22, 12, expectedNegative && !expectedPositive ? C.red : C.green);
    this.button(buttonX, y + 56, 42, 30, '选', () => this.chooseEvent(item), cat[1]);
  }

  tips(t) {
    this.wrap(t, 28, H - 170, W - 56, 13, C.sub, 18, 3);
  }

  noticeBox(x, y, w, h) {
    this.card(x, y, w, h);
    const lineHeight = 18;
    const lines = this.getLogRenderLines(w - 34, 13);
    const visible = Math.max(1, Math.floor((h - 20) / lineHeight));
    const maxScroll = Math.max(0, lines.length - visible);
    this.logScroll = Math.max(0, Math.min(maxScroll, this.logScroll));
    this.logBox = { x, y, w, h, lineHeight, maxScroll };

    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 10, y + 8, w - 26, h - 16);
    ctx.clip();
    ctx.font = '13px sans-serif';
    ctx.fillStyle = C.sub;
    ctx.textAlign = 'left';
    const start = Math.floor(this.logScroll);
    for (let i = 0; i < visible && start + i < lines.length; i += 1) {
      ctx.fillText(lines[start + i], x + 12, y + 22 + i * lineHeight);
    }
    ctx.restore();

    if (maxScroll > 0) {
      const trackX = x + w - 12;
      const trackY = y + 10;
      const trackH = h - 20;
      const thumbH = Math.max(18, trackH * visible / lines.length);
      const thumbY = trackY + (trackH - thumbH) * (this.logScroll / maxScroll);
      this.roundRect(trackX, trackY, 4, trackH, 2, '#E3E8F0');
      this.roundRect(trackX, thumbY, 4, thumbH, 2, C.blue);
    }
  }

  drawRoundResultModal() {
    const modal = this.roundResultModal;
    if (!modal) return;

    this.buttons = [];
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.fillRect(0, 0, W, H);

    const x = 30;
    const y = Math.max(104, Math.floor(H * 0.22));
    const w = W - 60;
    const entries = modal.entries || [];
    const h = Math.min(H - 150, entries.length ? 260 + entries.length * 34 : 286);
    this.roundRect(x, y, w, h, 8, '#FFFFFF');
    ctx.strokeStyle = C.line;
    ctx.stroke();

    const cat = CATEGORY[modal.category] || ['事件', C.blue, 'E'];
    this.badge(x + 20, y + 24, cat[2], cat[1]);
    this.text(modal.title, x + 72, y + 44, 20, C.text, 'bold');
    this.text(cat[0], x + 72, y + 70, 13, cat[1], 'bold');

    let lineY = y + 112;
    (modal.lines || []).slice(0, 1).forEach(line => {
      this.wrap(line, x + 22, lineY, w - 44, 15, C.sub, 20, 1);
      lineY += 28;
    });

    if (entries.length) {
      entries.forEach(entry => {
        const entryCat = CATEGORY[entry.category] || ['事件', C.blue, 'E'];
        this.roundRect(x + 22, lineY - 16, w - 44, 28, 6, '#F7FAFC');
        this.text(entry.title, x + 34, lineY + 4, 14, entryCat[1], 'bold');
        this.text(entry.result, x + w - 34, lineY + 4, 14, C.green, 'bold', 'right');
        lineY += 36;
      });
    } else {
      (modal.lines || []).slice(1).forEach((line, i) => {
        this.wrap(line, x + 22, lineY, w - 44, 15, i === 1 ? C.green : C.sub, 20, 1);
        lineY += 28;
      });
    }

    if (entries.length) {
      (modal.lines || []).slice(1).forEach(line => {
        this.wrap(line, x + 22, lineY + 2, w - 44, 14, C.sub, 19, 1);
        lineY += 24;
      });
    }

    const leftMs = Math.max(0, modal.autoCloseAt - Date.now());
    const leftSeconds = Math.ceil(leftMs / 1000);
    const label = `${modal.confirmLabel} ${leftSeconds}s`;
    this.button(x + 22, y + h - 60, w - 44, 42, label, () => this.closeRoundResultModal(), C.green);
  }

  drawToast() {
    if (!this.toast) return;
    const now = Date.now();
    if (now >= this.toast.expiresAt) {
      this.toast = null;
      return;
    }

    const progress = (now - this.toast.createdAt) / Math.max(1, this.toast.expiresAt - this.toast.createdAt);
    const y = 136 - Math.min(28, progress * 28);
    ctx.save();
    ctx.globalAlpha = progress > 0.75 ? Math.max(0, 1 - (progress - 0.75) / 0.25) : 1;
    ctx.font = 'bold 18px sans-serif';
    const text = String(this.toast.message);
    const w = Math.min(W - 72, Math.max(104, ctx.measureText(text).width + 44));
    const x = (W - w) / 2;
    this.roundRect(x, y, w, 42, 8, 'rgba(31, 41, 55, 0.92)');
    this.text(text, W / 2, y + 27, 18, '#FFFFFF', 'bold', 'center');
    ctx.restore();
  }

  getLogRenderLines(maxWidth, size) {
    const source = this.logLines.length ? this.logLines : [this.notice || ''];
    return source.flatMap(line => this.wrapToLines(line, maxWidth, size));
  }

  wrapToLines(text, maxWidth, size) {
    ctx.font = `${size}px sans-serif`;
    const result = [];
    let line = '';
    String(text || '').split('').forEach(ch => {
      const next = line + ch;
      if (ctx.measureText(next).width > maxWidth && line) {
        result.push(line);
        line = ch;
      } else {
        line = next;
      }
    });
    result.push(line || ' ');
    return result;
  }

  back() {
    this.button(24, H - 62, W - 48, 42, '返回首页', () => { this.mode = 'home'; }, C.dark);
  }

  button(x, y, w, h, label, onTap, color) {
    this.roundRect(x, y, w, h, 8, color);
    this.text(label, x + w / 2, y + h / 2 + 5, 14, '#FFFFFF', 'bold', 'center');
    this.buttons.push({ x, y, w, h, onTap });
  }

  card(x, y, w, h) {
    this.roundRect(x, y, w, h, 8, 'rgba(255,255,255,0.94)');
    ctx.strokeStyle = C.line;
    ctx.stroke();
  }

  drawRoleIllustration(identityId, x, y, w, h, fallbackColor) {
    const rect = ROLE_RECTS[identityId];
    if (this.roleSheetImage && this.roleSheetStatus === 'ready' && rect) {
      this.drawSheetImageContain(this.roleSheetImage, rect, x, y, w, h);
      return;
    }

    this.roundRect(x + 10, y + 18, w - 20, h - 36, 8, fallbackColor || C.blue);
    this.text((IDENTITIES[identityId] ? IDENTITIES[identityId].name : identityId).slice(0, 1), x + w / 2, y + h / 2 + 8, 22, '#FFFFFF', 'bold', 'center');
  }

  drawSheetImageContain(image, rect, x, y, w, h) {
    const sourceRatio = rect[2] / rect[3];
    const targetRatio = w / h;
    let dw = w;
    let dh = h;

    if (targetRatio > sourceRatio) {
      dw = h * sourceRatio;
    } else {
      dh = w / sourceRatio;
    }

    const dx = x + (w - dw) / 2;
    const dy = y + (h - dh) / 2;
    ctx.drawImage(image, rect[0], rect[1], rect[2], rect[3], dx, dy, dw, dh);
  }

  drawTalentIcon(talentId, x, y, size, name) {
    this.roundRect(x, y, size, size, 7, 'rgba(255,253,248,0.96)');
    ctx.strokeStyle = 'rgba(207,148,62,0.48)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const rect = TALENT_ICON_RECTS[talentId];
    if (this.talentSheetImage && this.talentSheetStatus === 'ready' && rect) {
      ctx.drawImage(this.talentSheetImage, rect[0], rect[1], rect[2], rect[3], x + 3, y + 3, size - 6, size - 6);
      return;
    }

    const colorMap = {
      strong_body: C.red,
      wealthy_family: C.gold,
      gifted_mind: C.blue,
      born_traffic: C.pink,
      workaholic: C.dark,
      startup_genius: C.green,
      investment_master: C.gold,
      internet_sense: C.pink
    };
    this.roundRect(x + 6, y + 6, size - 12, size - 12, 7, colorMap[talentId] || C.blue);
    this.text(String(name || talentId).slice(0, 1), x + size / 2, y + size / 2 + 6, 14, '#FFFFFF', 'bold', 'center');
  }

  drawAttributeIcon(iconId, x, y, size, fallbackColor) {
    const rect = ATTRIBUTE_ICON_RECTS[iconId];
    if (this.attributeSheetImage && this.attributeSheetStatus === 'ready' && rect) {
      ctx.drawImage(this.attributeSheetImage, rect[0], rect[1], rect[2], rect[3], x, y, size, size);
      return;
    }

    this.roundRect(x, y, size, size, Math.min(7, size / 4), fallbackColor || C.blue);
  }

  drawImageCover(image, x, y, w, h) {
    const iw = image.width || w;
    const ih = image.height || h;
    const scale = Math.max(w / iw, h / ih);
    const sw = w / scale;
    const sh = h / scale;
    const sx = Math.max(0, (iw - sw) / 2);
    const sy = Math.max(0, (ih - sh) / 2);
    ctx.drawImage(image, sx, sy, sw, sh, x, y, w, h);
  }

  drawAchievementBadge(achievementId, x, y, size, unlocked, emphasized) {
    const hiddenLocked = HIDDEN_ACHIEVEMENTS[achievementId] && !unlocked;
    if (hiddenLocked && this.hiddenAchievementBadgeImage && this.hiddenAchievementBadgeStatus === 'ready') {
      ctx.drawImage(this.hiddenAchievementBadgeImage, x, y, size, size);
      return;
    }

    if (hiddenLocked) {
      this.roundRect(x, y, size, size, Math.min(8, size / 4), '#64748B');
      this.text('?', x + size / 2, y + size / 2 + 5, Math.max(12, Math.floor(size * 0.42)), '#E2E8F0', 'bold', 'center');
      return;
    }

    const rect = ACHIEVEMENT_BADGE_RECTS[achievementId];
    if (this.achievementSheetImage && this.achievementSheetStatus === 'ready' && rect) {
      ctx.save();
      if (!unlocked) ctx.globalAlpha = emphasized ? 0.72 : 0.34;
      ctx.drawImage(this.achievementSheetImage, rect[0], rect[1], rect[2], rect[3], x, y, size, size);
      ctx.restore();
      return;
    }

    this.roundRect(x, y, size, size, Math.min(8, size / 4), unlocked ? C.gold : '#AEB8C7');
    this.text(unlocked ? '奖' : '?', x + size / 2, y + size / 2 + 5, Math.max(12, Math.floor(size * 0.38)), '#FFFFFF', 'bold', 'center');
  }

  formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    const pad = n => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  badge(x, y, label, color) {
    this.roundRect(x, y, 38, 38, 8, color);
    this.text(label, x + 19, y + 24, 13, '#fff', 'bold', 'center');
  }

  text(t, x, y, size, color, weight = 'normal', align = 'left') {
    ctx.font = `${weight} ${size}px sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(String(t), x, y);
  }

  textFit(t, x, y, maxWidth, size, color, weight = 'normal') {
    ctx.font = `${weight} ${size}px sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    let text = String(t || '');
    if (ctx.measureText(text).width > maxWidth) {
      while (text.length > 1 && ctx.measureText(`${text}...`).width > maxWidth) {
        text = text.slice(0, -1);
      }
      text = `${text}...`;
    }
    ctx.fillText(text, x, y);
  }

  wrap(t, x, y, maxWidth, size, color, lineHeight, maxLines) {
    ctx.font = `${size}px sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    let line = '';
    let lines = 0;
    String(t).split('').forEach(ch => {
      const next = line + ch;
      if (ctx.measureText(next).width > maxWidth && line && lines < maxLines) {
        ctx.fillText(line, x, y + lines * lineHeight);
        lines += 1;
        line = ch;
      } else {
        line = next;
      }
    });
    if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
  }

  roundRect(x, y, w, h, r, color) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
}

function seededRandom(seed, salt) {
  const bytes = sha256(`${seed}:${salt}`);
  return (((bytes[0] << 24) >>> 0) + (bytes[1] << 16) + (bytes[2] << 8) + bytes[3]) / 0x100000000;
}

function sha256(ascii) {
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  const words = [];
  const asciiBitLength = ascii.length * 8;
  let hash = sha256.h = sha256.h || [];
  let k = sha256.k = sha256.k || [];
  let primeCounter = k.length;
  const isComposite = {};

  for (let candidate = 2; primeCounter < 64; candidate += 1) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      primeCounter += 1;
    }
  }

  ascii += '\x80';
  while (ascii.length % 64 - 56) ascii += '\x00';
  for (let i = 0; i < ascii.length; i += 1) {
    const j = ascii.charCodeAt(i);
    words[i >> 2] |= j << ((3 - i) % 4) * 8;
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  hash = hash.slice(0, 8);
  for (let j = 0; j < words.length;) {
    const w = words.slice(j, j += 16);
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i += 1) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = hash[0];
      const e = hash[4];
      const temp1 = hash[7]
        + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
        + ((e & hash[5]) ^ ((~e) & hash[6]))
        + k[i]
        + (w[i] = i < 16 ? w[i] : (
          w[i - 16]
          + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
          + w[i - 7]
          + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
        ) | 0);
      const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
        + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash = [(temp1 + temp2) | 0].concat(hash);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }
    for (let i = 0; i < 8; i += 1) hash[i] = (hash[i] + oldHash[i]) | 0;
  }

  const result = [];
  for (let i = 0; i < 8; i += 1) {
    for (let j = 3; j + 1; j -= 1) result.push((hash[i] >> (j * 8)) & 255);
  }
  return result;
}

function rightRotate(value, amount) {
  return (value >>> amount) | (value << (32 - amount));
}
