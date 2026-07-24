const cloud = require('wx-server-sdk')

cloud.init({env: cloud.DYNAMIC_CURRENT_ENV})

const {getUser} = require('./common/user')
const {
    normalizeUser,
    getTalentUpgradeCost,
    getMaxTalentLevel,
    getTalentLevelConfig,
} = require('./common/game')

const db = cloud.database()
const userCollection = db.collection('user')

exports.main = async (event = {}) => {
    const {user: rawUser} = await getUser(event)
    const talentId = event.talentId

    if (!rawUser) {
        return {
            success: false,
            message: '用户不存在，请先登录',
        }
    }

    if (!getTalentLevelConfig(talentId, 1)) {
        return {
            success: false,
            message: '天赋ID不存在',
        }
    }

    const user = normalizeUser(rawUser)
    const currentLevel = user.talents[talentId] || 1
    const maxLevel = getMaxTalentLevel(talentId)

    if (currentLevel >= maxLevel) {
        return {
            success: false,
            message: '天赋已达到最高等级',
        }
    }

    const cost = getTalentUpgradeCost(talentId, currentLevel)

    if (user.gold < cost) {
        return {
            success: false,
            message: '金币不足',
            gold: user.gold,
            needGold: cost,
        }
    }

    const nextLevel = currentLevel + 1
    const nextGold = user.gold - cost
    const nextTalents = {
        ...user.talents,
        [talentId]: nextLevel,
    }

    await userCollection.doc(user._id).update({
        data: {
            gold: nextGold,
            talents: nextTalents,
            updatedAt: db.serverDate(),
        },
    })

    return {
        success: true,
        gold: nextGold,
        talentId,
        talentLevel: nextLevel,
    }
}
