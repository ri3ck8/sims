// 云函数入口文件
const cloud = require('wx-server-sdk')

cloud.init({env: cloud.DYNAMIC_CURRENT_ENV}) // 使用当前云环境

const {getUser} = require('./common/user')

// 云函数入口函数
exports.main = async (event) => {
    // 获取当前用户
    const {openid, user} = await getUser(event)

    // 用户不存在，返回错误信息
    if (!user) {
        return {
            success: false,
            errMsg: '用户不存在，请先登录',
        }
    }

    // 服务器收到请求的时间戳
    const serverTimestamp = Date.now()

    // 客户端发起请求时的时间戳
    const clientTimestamp = event && Object.prototype.hasOwnProperty.call(event, 'clientTimestamp')
        ? Number(event.clientTimestamp)
        : null

    // 客户端发起到服务器收到的通信耗时（单位 ms）
    const latency = Number.isFinite(clientTimestamp)
        ? serverTimestamp - clientTimestamp
        : null

    console.log('currentTime time sync:', {
        serverTimestamp,
        clientTimestamp,
        latency,
    })

    return {
        success: true,
        openid,
        clientTimestamp,
        serverTimestamp,
        latency,
    }
}
