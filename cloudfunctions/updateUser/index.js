const cloud = require('wx-server-sdk')

cloud.init({env: cloud.DYNAMIC_CURRENT_ENV})

const {getUser} = require('./common/user')

const db = cloud.database()
const userCollection = db.collection('user')

exports.main = async (event = {}) => {
    const {user} = await getUser(event)

    if (!user) {
        return {
            success: false,
            message: '用户不存在，请先登录',
        }
    }

    const data = {}

    if (Object.prototype.hasOwnProperty.call(event, 'nickname')) {
        data.nickname = String(event.nickname || '').trim().slice(0, 24) || 'Player'
    }

    if (Object.prototype.hasOwnProperty.call(event, 'avatarUrl')) {
        data.avatarUrl = String(event.avatarUrl || '').trim()
    }

    if (Object.keys(data).length === 0) {
        return {
            success: false,
            message: '没有可更新的字段',
        }
    }

    data.updatedAt = db.serverDate()

    await userCollection.doc(user._id).update({data})

    return {
        success: true,
        user: data,
    }
}
