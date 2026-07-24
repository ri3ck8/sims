const cloud = require('wx-server-sdk')

cloud.init({env: cloud.DYNAMIC_CURRENT_ENV})

const {getUser} = require('./common/user')
const {
    CONFIG_VERSION,
    DEFAULT_AD_LIMITS,
    createRunId,
    createSeed,
    identities,
    normalizeUser,
    pickIdentityCandidates,
} = require('./common/game')

const db = cloud.database()
const userCollection = db.collection('user')
const LIFE_TTL_MS = 24 * 60 * 60 * 1000

function getTime(value) {
    if (!value) {
        return 0
    }

    if (value instanceof Date) {
        return value.getTime()
    }

    if (typeof value === 'number') {
        return value
    }

    if (typeof value === 'string') {
        return Date.parse(value) || 0
    }

    return Number(value) || 0
}

function getIdentityCandidatesByIds(identityCandidateIds = []) {
    return identityCandidateIds
        .map((identityId) => identities[identityId])
        .filter(Boolean)
}

function isActiveLife(life) {
    return life && life.status === 'started' && Date.now() - getTime(life.startedAt) < LIFE_TTL_MS
}

exports.main = async (event = {}) => {
    const {openid, user: rawUser} = await getUser(event)

    if (!rawUser) {
        return {
            success: false,
            message: '用户不存在，请先登录',
        }
    }

    const user = normalizeUser(rawUser)
    const currentLife = user.life

    if (currentLife.status === 'settling') {
        return {
            success: false,
            message: '当前对局正在结算',
        }
    }

    if (isActiveLife(currentLife)) {
        return {
            success: true,
            runId: currentLife.runId,
            seed: currentLife.seed,
            configVersion: currentLife.configVersion,
            identityCandidates: getIdentityCandidatesByIds(currentLife.identityCandidateIds),
            adLimits: currentLife.adLimits || DEFAULT_AD_LIMITS,
            reused: true,
        }
    }

    const seed = createSeed()
    const runId = createRunId()
    const identityCandidates = pickIdentityCandidates(seed)
    const identityCandidateIds = identityCandidates.map((identity) => identity.id)
    const now = db.serverDate()

    await userCollection.doc(user._id).update({
        data: {
            life: {
                status: 'started',
                runId,
                seed,
                configVersion: CONFIG_VERSION,
                identityCandidateIds,
                adLimits: DEFAULT_AD_LIMITS,
                startedAt: now,
            },
            updatedAt: now,
        },
    })

    return {
        success: true,
        runId,
        seed,
        configVersion: CONFIG_VERSION,
        identityCandidates,
        adLimits: DEFAULT_AD_LIMITS,
    }
}
