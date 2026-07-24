const cloud = require('wx-server-sdk')

const db = cloud.database()
const userCollection = db.collection('user')

/**
 * 获取当前用户的 openid
 * @param {object} event - 云函数 event 参数
 * @returns {string} openid
 */
function getOpenid(event = {}) {
    const wxContext = cloud.getWXContext()
    return wxContext.OPENID || event.uuid || ''
}

/**
 * 获取当前用户信息
 * @param {object} event - 云函数 event 参数
 * @returns {Promise<{wxContext, openid, user}>}
 */
async function getUser(event = {}) {
    const wxContext = cloud.getWXContext()
    const openid = getOpenid(event)

    if (!openid) {
        return {
            wxContext,
            openid: '',
            user: null,
        }
    }

    const result = await userCollection
        .where({openid})
        .limit(1)
        .get()

    return {
        wxContext,
        openid,
        user: result.data[0] || null,
    }
}

module.exports = {
    getOpenid,
    getUser,
}
