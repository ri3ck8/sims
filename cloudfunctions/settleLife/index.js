const cloud = require('wx-server-sdk')

cloud.init({env: cloud.DYNAMIC_CURRENT_ENV})

const {getUser} = require('./common/user')
const {
    START_AGE,
    END_AGE,
    TOTAL_ROUNDS,
    DEFAULT_AD_LIMITS,
    identities,
    events,
    normalizeUser,
    getInitialAttributes,
    getReviveHealth,
    buildBonusMap,
    getCandidateEvents,
    sameIds,
    applyEvent,
    applyPendingEffects,
    applyHealthDecay,
    getActiveLastingCategories,
    recordShownEvents,
    parseAdCount,
    calculateScore,
    getScoreRank,
    calculateBaseGold,
    getNewAchievements,
} = require('./common/game')

const db = cloud.database()
const userCollection = db.collection('user')
const adIntentCollection = db.collection('ad_intent')

const LEADERBOARD_KEYS = {
    wealth: 'wealth',
}
const MAX_WXGAME_SCORE = 2147483647

function fail(message, extra = {}) {
    return {
        success: false,
        message,
        ...extra,
    }
}

function getDisplayedCandidateIds(round) {
    if (round.usedRefresh) {
        return round.afterRefreshCandidateEventIds || round.candidateEventIds || []
    }

    return round.candidateEventIds || []
}

function getDoubleGoldUsed(doubleGoldAd) {
    return Boolean(doubleGoldAd && typeof doubleGoldAd === 'object' && doubleGoldAd.used)
}

function getAdIntentExpiresTime(expiresAt) {
    if (!expiresAt) {
        return 0
    }

    if (expiresAt instanceof Date) {
        return expiresAt.getTime()
    }

    if (typeof expiresAt === 'number') {
        return expiresAt
    }

    if (typeof expiresAt === 'string') {
        return Date.parse(expiresAt) || 0
    }

    return Number(expiresAt) || 0
}

function buildEventRecord(outcome, roundIndex, age) {
    return {
        roundIndex,
        age,
        eventId: outcome.eventId,
        category: outcome.category,
        result: outcome.result,
        attributeDelta: outcome.attributeDelta,
    }
}

function buildLeaderboardStorage(score, attributes, scoreRank, finalAge, runId) {
    const updateTime = Math.floor(Date.now() / 1000)
    const wealthScore = Math.min(
        MAX_WXGAME_SCORE,
        Math.max(0, Math.floor(Number(attributes.wealth || 0)))
    )

    return {
        key: LEADERBOARD_KEYS.wealth,
        value: JSON.stringify({
            wxgame: {
                score: wealthScore,
                update_time: updateTime,
            },
            detail: {
                score,
                scoreRank,
                finalAge,
                health: attributes.health,
                wealth: attributes.wealth,
                ability: attributes.ability,
                fans: attributes.fans,
                runId,
            },
        }),
    }
}

async function reportLeaderboard(openid, result, runId) {
    const storage = buildLeaderboardStorage(
        result.score,
        result.finalAttributes,
        result.scoreRank,
        result.finalAge,
        runId
    )

    try {
        const response = await cloud.openapi.storage.setUserStorage({
            openid,
            kvList: [storage],
        })
        const rawErrorCode = response && response.errcode !== undefined
            ? response.errcode
            : response && response.errCode !== undefined
                ? response.errCode
                : 0
        const errcode = Number(rawErrorCode)
        const uploaded = errcode === 0

        return {
            uploaded,
            key: storage.key,
            ...(!uploaded ? {errorCode: String(rawErrorCode)} : {}),
        }
    } catch (error) {
        const rawErrorCode = error && (
            error.errCode !== undefined
                ? error.errCode
                : error.errcode !== undefined
                    ? error.errcode
                    : error.code
        )

        return {
            uploaded: false,
            key: storage.key,
            errorCode: rawErrorCode !== undefined
                ? String(rawErrorCode)
                : 'LEADERBOARD_UPLOAD_FAILED',
        }
    }
}

exports.main = async (event = {}) => {
    const {openid, user: rawUser} = await getUser(event)

    if (!rawUser) {
        return fail('用户不存在，请先登录')
    }

    if (!event.runId) {
        return fail('缺少对局ID')
    }

    const user = normalizeUser(rawUser)
    const run = user.life || {}

    if (run.runId !== event.runId) {
        return fail('对局不存在')
    }

    if (run.status !== 'started') {
        return fail('对局正在结算或状态不合法')
    }

    const selectedIdentity = identities[event.selectedIdentityId]
    const candidateIdentityIds = Array.isArray(run.identityCandidateIds)
        ? run.identityCandidateIds
        : (run.identityCandidates || []).map((identity) => identity.id)

    if (!selectedIdentity || !candidateIdentityIds.includes(event.selectedIdentityId)) {
        return fail('开局身份不在本局候选身份中')
    }

    const rounds = Array.isArray(event.rounds) ? event.rounds : []
    const reviveAds = Array.isArray(event.reviveAds) ? event.reviveAds : []
    const reviveAdCount = reviveAds.length
    const doubleGoldAdCount = getDoubleGoldUsed(event.doubleGoldAd) ? 1 : parseAdCount(event.doubleGoldAd)
    const verifiedAdIntents = []
    const verifiedAdIntentIds = new Set()

    async function verifyAdIntent(adIntentId, adType, roundIndex, age) {
        if (!adIntentId) {
            return fail('广告意图ID不存在')
        }

        if (verifiedAdIntentIds.has(adIntentId)) {
            return fail('广告意图重复使用')
        }

        const adIntentResult = await adIntentCollection
            .where({
                adIntentId,
                openid,
                runId: event.runId,
            })
            .limit(1)
            .get()
        const adIntent = adIntentResult.data[0]

        if (!adIntent) {
            return fail('广告意图不存在')
        }

        if (adIntent.status !== 'pending') {
            return fail('广告意图已使用或已失效')
        }

        if (adIntent.adType !== adType) {
            return fail('广告意图类型不匹配')
        }

        if (adType !== 'doubleGold') {
            if (Number(adIntent.roundIndex) !== Number(roundIndex) || Number(adIntent.age) !== Number(age)) {
                return fail('广告意图回合不匹配')
            }
        }

        if (getAdIntentExpiresTime(adIntent.expiresAt) <= Date.now()) {
            return fail('广告意图已过期')
        }

        verifiedAdIntentIds.add(adIntentId)
        verifiedAdIntents.push(adIntent)
        return null
    }

    if (doubleGoldAdCount > DEFAULT_AD_LIMITS.doubleGoldMax) {
        return fail('结算双倍金币次数超过限制')
    }

    if (reviveAdCount > DEFAULT_AD_LIMITS.reviveMax) {
        return fail('复活广告次数超过限制')
    }

    const bonus = buildBonusMap(selectedIdentity, user.talents)
    let attributes = getInitialAttributes(selectedIdentity, user.talents)
    let endedEarly = false
    let finalAge = START_AGE
    let refreshCount = 0
    let reviveUsed = 0
    let minHealth = attributes.health
    let investmentSuccessStreak = 0
    let investmentFailStreak = 0
    let maxInvestmentSuccessStreak = 0
    let maxInvestmentFailStreak = 0
    let maxFansGainInOneRound = 0
    let maxHealth = attributes.health
    let maxWealth = attributes.wealth
    let maxAbility = attributes.ability
    let maxFans = attributes.fans
    let minWealth = attributes.wealth
    let pendingEffects = []
    let eventState = {
        shownEventIds: new Set(),
        lastShownRoundByEventId: {},
        activeLastingCategories: new Set(),
    }
    const eventRecords = []

    function recordAttributesSnapshot() {
        minHealth = Math.min(minHealth, attributes.health)
        maxHealth = Math.max(maxHealth, attributes.health)
        maxWealth = Math.max(maxWealth, attributes.wealth)
        maxAbility = Math.max(maxAbility, attributes.ability)
        maxFans = Math.max(maxFans, attributes.fans)
        minWealth = Math.min(minWealth, attributes.wealth)
    }

    function recordOutcome(outcome) {
        recordAttributesSnapshot()
        minHealth = Math.min(minHealth, outcome.healthAfter)
        maxFansGainInOneRound = Math.max(maxFansGainInOneRound, outcome.fansGain)

        if (outcome.investmentSuccess === true) {
            investmentSuccessStreak += 1
            investmentFailStreak = 0
        } else if (outcome.investmentSuccess === false) {
            investmentFailStreak += 1
            investmentSuccessStreak = 0
        }

        maxInvestmentSuccessStreak = Math.max(maxInvestmentSuccessStreak, investmentSuccessStreak)
        maxInvestmentFailStreak = Math.max(maxInvestmentFailStreak, investmentFailStreak)
    }

    if (rounds.length === 0 || rounds.length > TOTAL_ROUNDS) {
        return fail('回合数量不合法')
    }

    for (let index = 0; index < rounds.length; index += 1) {
        const round = rounds[index] || {}
        const roundIndex = Number(round.roundIndex)
        const expectedRoundIndex = Number.isFinite(roundIndex) ? roundIndex : index
        const age = START_AGE + index

        if (expectedRoundIndex !== index || Number(round.age) !== age) {
            return fail('回合序号或年龄不合法', {roundIndex: index})
        }

        const pendingApplied = applyPendingEffects(attributes, pendingEffects, bonus, index)
        attributes = pendingApplied.attributes
        pendingEffects = pendingApplied.pendingEffects

        for (const outcome of pendingApplied.outcomes) {
            recordOutcome(outcome)
            if (outcome.recordEvent) {
                eventRecords.push(buildEventRecord(outcome, index, age))
            }
        }

        if (attributes.health <= 0) {
            if (reviveUsed < reviveAdCount) {
                const adError = await verifyAdIntent(reviveAds[reviveUsed] && reviveAds[reviveUsed].adIntentId, 'revive', index, age)
                if (adError) {
                    return adError
                }

                reviveUsed += 1
                attributes.health = getReviveHealth()
                minHealth = Math.min(minHealth, attributes.health)
            } else {
                endedEarly = true
                finalAge = age
                break
            }
        }

        eventState.activeLastingCategories = getActiveLastingCategories(pendingEffects, index)
        const candidateOptions = {
            attributes,
            selectedIdentity,
            selectedIdentityId: event.selectedIdentityId,
            userTalents: user.talents,
            bonus,
            eventState,
        }
        const serverCandidates = getCandidateEvents(run.seed, index, age, 0, [], candidateOptions)

        if (round.usedRefresh) {
            refreshCount += 1

            if (refreshCount > DEFAULT_AD_LIMITS.refreshMax) {
                return fail('刷新次数超过每局限制')
            }

            const adError = await verifyAdIntent(round.refreshAdIntentId, 'refresh', index, age)
            if (adError) {
                return adError
            }

            if (!sameIds(round.beforeRefreshCandidateEventIds || [], serverCandidates)) {
                return fail('刷新前候选事件与服务器复算不一致', {roundIndex: index})
            }

            const refreshedCandidates = getCandidateEvents(run.seed, index, age, 1, serverCandidates, candidateOptions)
            const overlapCount = refreshedCandidates.filter((id) => serverCandidates.includes(id)).length

            if (sameIds(refreshedCandidates, serverCandidates) || overlapCount > 1) {
                return fail('刷新候选事件不符合规则', {roundIndex: index})
            }

            if (!sameIds(round.afterRefreshCandidateEventIds || [], refreshedCandidates)) {
                return fail('刷新后候选事件与服务器复算不一致', {roundIndex: index})
            }

            if (round.candidateEventIds && !sameIds(round.candidateEventIds, refreshedCandidates)) {
                return fail('候选事件与服务器复算不一致', {roundIndex: index})
            }
        } else if (!sameIds(round.candidateEventIds || [], serverCandidates)) {
            return fail('候选事件与服务器复算不一致', {roundIndex: index})
        }

        const displayedCandidates = getDisplayedCandidateIds(round)
        eventState = recordShownEvents(
            eventState,
            round.usedRefresh ? serverCandidates.concat(displayedCandidates) : displayedCandidates,
            index
        )

        if (!displayedCandidates.includes(round.selectedEventId)) {
            return fail('选择事件不在候选列表中', {roundIndex: index})
        }

        const eventConfig = events[round.selectedEventId]

        if (!eventConfig) {
            return fail('选择事件不存在', {roundIndex: index})
        }

        const applied = applyEvent(attributes, eventConfig, bonus, run.seed, index)
        attributes = applied.attributes
        pendingEffects = pendingEffects.concat(applied.pendingEffects)

        recordOutcome(applied.outcome)
        if (applied.outcome.recordEvent) {
            eventRecords.push(buildEventRecord(applied.outcome, index, age))
        }

        attributes = applyHealthDecay(attributes, age)
        recordAttributesSnapshot()

        if (attributes.health <= 0) {
            if (reviveUsed < reviveAdCount) {
                const adError = await verifyAdIntent(reviveAds[reviveUsed] && reviveAds[reviveUsed].adIntentId, 'revive', index, age)
                if (adError) {
                    return adError
                }

                reviveUsed += 1
                attributes.health = getReviveHealth()
                minHealth = Math.min(minHealth, attributes.health)
            } else {
                endedEarly = true
                finalAge = age
                break
            }
        }

        finalAge = age
    }

    if (!endedEarly && finalAge < END_AGE && rounds.length < TOTAL_ROUNDS) {
        return fail('未完成对局且未触发提前结束')
    }

    if (reviveUsed < reviveAdCount) {
        return fail('复活时机不合法')
    }

    if (doubleGoldAdCount > 0) {
        const adError = await verifyAdIntent(event.doubleGoldAd && event.doubleGoldAd.adIntentId, 'doubleGold')
        if (adError) {
            return adError
        }
    }

    const score = calculateScore(attributes)
    const scoreRank = getScoreRank(score)
    const baseGold = calculateBaseGold(attributes, score, endedEarly)
    const doubleGoldBonus = doubleGoldAdCount > 0 ? baseGold : 0
    const now = db.serverDate()
    const lowestIdentityWealth = Math.min(...Object.values(identities).map((identity) => Number(identity.baseWealth || 0)))
    const newAchievements = getNewAchievements(user.achievements, attributes, {
        minHealth,
        minWealth,
        maxHealth,
        maxWealth,
        maxAbility,
        maxFans,
        selectedIdentity,
        lowestIdentityWealth,
        maxInvestmentSuccessStreak,
        maxInvestmentFailStreak,
        maxFansGainInOneRound,
        eventRecords,
    })
    const achievementGold = newAchievements.reduce((sum, achievement) => sum + Number(achievement.rewardGold || 0), 0)
    const finalGold = baseGold + doubleGoldBonus + achievementGold
    const nextAchievements = {...user.achievements}

    for (const achievement of newAchievements) {
        nextAchievements[achievement.id] = {
            unlocked: true,
            unlockedAt: now,
        }
    }

    const previousBestWealth = Number(user.stats.bestWealth || 0)
    const previousBestScore = Number(user.stats.bestScore || 0)
    const previousBestFans = Number(user.stats.bestFans || 0)
    const wealthImproved = attributes.wealth > previousBestWealth
    const nextStats = {
        ...user.stats,
        totalRuns: Number(user.stats.totalRuns || 0) + 1,
        settledRuns: Number(user.stats.settledRuns || 0) + 1,
        bestWealth: Math.max(previousBestWealth, attributes.wealth),
        bestFans: Math.max(previousBestFans, attributes.fans),
        bestScore: Math.max(previousBestScore, score),
        totalAdViews: Number(user.stats.totalAdViews || 0) + refreshCount + reviveUsed + doubleGoldAdCount,
        reviveAdCount: Number(user.stats.reviveAdCount || 0) + reviveUsed,
        refreshAdCount: Number(user.stats.refreshAdCount || 0) + refreshCount,
        doubleGoldAdCount: Number(user.stats.doubleGoldAdCount || 0) + doubleGoldAdCount,
    }
    const leaderboardChange = {
        wealthImproved,
        scoreImproved: score > previousBestScore,
        upload: wealthImproved ? {
            uploaded: false,
            key: LEADERBOARD_KEYS.wealth,
            pending: true,
        } : {
            uploaded: false,
            key: LEADERBOARD_KEYS.wealth,
            skipped: true,
            reason: 'notBestWealth',
        },
        uploadPersisted: false,
    }
    const result = {
        finalAge,
        finalAttributes: attributes,
        score,
        scoreRank,
        baseGold,
        doubleGoldBonus,
        achievementGold,
        finalGold,
        newAchievements,
        leaderboardChange,
        endedEarly,
    }
    const userPatch = {
        gold: user.gold + finalGold,
        talents: user.talents,
        achievements: nextAchievements,
        stats: nextStats,
        life: {
            status: 'none',
        },
    }

    const lockResult = await userCollection
        .where({
            openid,
            'life.runId': event.runId,
            'life.status': 'started',
        })
        .update({
            data: {
                'life.status': 'settling',
                'life.settlingAt': now,
            },
        })

    if (!lockResult.stats || lockResult.stats.updated < 1) {
        return fail('对局已结算或正在结算')
    }

    await Promise.all(verifiedAdIntents.map((adIntent) => adIntentCollection.doc(adIntent._id).update({
        data: {
            status: 'used',
            usedAt: now,
        },
    })))

    await userCollection.doc(user._id).update({
        data: {
            gold: userPatch.gold,
            achievements: userPatch.achievements,
            stats: userPatch.stats,
            life: userPatch.life,
            updatedAt: now,
        },
    })

    if (wealthImproved) {
        const leaderboardUpload = await reportLeaderboard(openid, result, event.runId)
        result.leaderboardChange.upload = leaderboardUpload
    }

    return {
        success: true,
        ...result,
        userPatch,
    }
}
