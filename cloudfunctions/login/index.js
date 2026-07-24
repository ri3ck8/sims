const cloud = require('wx-server-sdk')

cloud.init({env: cloud.DYNAMIC_CURRENT_ENV})
const {getUser} = require('./common/user')
const {
    getInitialGold,
    normalizeTalents,
    normalizeAchievements,
    normalizeStats,
    normalizeLife,
    normalizeUser,
} = require('./common/game')

const db = cloud.database()
const userCollection = db.collection('user')

exports.main = async (event = {}, context) => {
    const {wxContext, openid, user: existingUser} = await getUser(event)

    if (!openid) {
        return {
            success: false,
            message: 'openid not found',
        }
    }

    if (existingUser) {
        const normalizedUser = normalizeUser(existingUser)
        const patch = {}

        if (typeof existingUser.gold !== 'number') {
            patch.gold = normalizedUser.gold
        }
        if (!existingUser.talents) {
            patch.talents = normalizedUser.talents
        }
        if (!existingUser.achievements) {
            patch.achievements = normalizedUser.achievements
        }
        if (!existingUser.stats) {
            patch.stats = normalizedUser.stats
        }
        if (!existingUser.life) {
            patch.life = normalizeLife()
        }

        if (Object.keys(patch).length > 0) {
            patch.updatedAt = db.serverDate()
            await userCollection.doc(existingUser._id).update({data: patch})
        }

        return {
            success: true,
            isNewUser: false,
            user: {
                ...normalizedUser,
                ...patch,
            },
        }
    }

    const now = db.serverDate()
    const user = {
        openid,
        appid: wxContext.APPID,
        unionid: wxContext.UNIONID,
        nickname: 'Player',
        avatarUrl: '',
        gold: getInitialGold(),
        talents: normalizeTalents(),
        achievements: normalizeAchievements(),
        stats: normalizeStats(),
        life: normalizeLife(),
        createdAt: now,
        updatedAt: now,
    }

    const addResult = await userCollection.add({
        data: user,
    })

    return {
        success: true,
        isNewUser: true,
        user: {
            _id: addResult._id,
            ...user,
        },
    }
}
