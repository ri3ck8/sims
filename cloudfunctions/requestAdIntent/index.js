const cloud = require('wx-server-sdk')

cloud.init({env: cloud.DYNAMIC_CURRENT_ENV})

const crypto = require('crypto')
const {getUser} = require('./common/user')

const db = cloud.database()
const adIntentCollection = db.collection('ad_intent')

const AD_TYPES = new Set(['refresh', 'revive', 'doubleGold'])
const INTENT_TTL_MS = 10 * 60 * 1000

function fail(message) {
    return {
        success: false,
        message,
    }
}

function createAdIntentId() {
    const now = Date.now().toString(36)
    return `ad_${now}_${crypto.randomBytes(10).toString('hex')}`
}

function hasRoundBinding(adType) {
    return adType === 'refresh' || adType === 'revive'
}

exports.main = async (event = {}) => {
    const {openid, user} = await getUser(event)

    if (!user) {
        return fail('用户不存在，请先登录')
    }

    const runId = String(event.runId || '').trim()
    const adType = String(event.adType || '').trim()

    if (!runId) {
        return fail('缺少对局ID')
    }

    if (!AD_TYPES.has(adType)) {
        return fail('广告类型不合法')
    }

    const roundIndex = hasRoundBinding(adType) ? Number(event.roundIndex) : null
    const age = hasRoundBinding(adType) ? Number(event.age) : null

    if (hasRoundBinding(adType) && (!Number.isInteger(roundIndex) || !Number.isInteger(age))) {
        return fail('广告意图创建时机不合法')
    }

    const life = user.life || {}

    if (life.runId !== runId) {
        return fail('对局不存在')
    }

    if (life.status !== 'started') {
        return fail('对局已结算或状态不合法')
    }

    const adIntentId = createAdIntentId()
    const now = new Date()
    const expiresAt = new Date(now.getTime() + INTENT_TTL_MS)

    await adIntentCollection.add({
        data: {
            adIntentId,
            openid,
            runId,
            adType,
            roundIndex,
            age,
            status: 'pending',
            expiresAt,
            usedAt: null,
            createdAt: db.serverDate(),
        },
    })

    return {
        success: true,
        adIntentId,
        adType,
        runId,
        roundIndex,
        age,
        expiresAt,
    }
}
