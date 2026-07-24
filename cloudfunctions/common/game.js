const crypto = require('crypto')

const initialConfig = require('./config/initial.json')
const identities = require('./config/identities.json')
const talents = require('./config/talents.json')
const events = require('./config/events.json')
const achievements = require('./config/achievements.json')
const ads = require('./config/ads.json')

const START_AGE = 18
const END_AGE = 60
const TOTAL_ROUNDS = END_AGE - START_AGE + 1
const CONFIG_VERSION = 'v0.1'
const STABLE_EVENT_CATEGORIES = new Set(['work', 'study', 'health'])

const DEFAULT_AD_LIMITS = {
    refreshMax: Number(ads.refresh_candidates && ads.refresh_candidates.maxPerRun) || 3,
    reviveMax: Number(ads.revive_health && ads.revive_health.maxPerRun) || 1,
    doubleGoldMax: Number(ads.settlement_double && ads.settlement_double.maxPerRun) || 1,
}

const DEFAULT_STATS = {
    totalRuns: 0,
    settledRuns: 0,
    bestWealth: 0,
    bestFans: 0,
    bestScore: 0,
    totalAdViews: 0,
    reviveAdCount: 0,
    refreshAdCount: 0,
    doubleGoldAdCount: 0,
}

const DEFAULT_LIFE = {
    status: 'none',
}

const talentLevelConfigs = Object.values(talents).reduce((result, config) => {
    const talentId = config.talentId || config.id
    if (!result[talentId]) {
        result[talentId] = []
    }

    result[talentId].push(config)
    return result
}, {})

Object.values(talentLevelConfigs).forEach((configs) => {
    configs.sort((left, right) => Number(left.level || 1) - Number(right.level || 1))
})

function createSeed() {
    return crypto.randomBytes(16).toString('hex')
}

function createRunId() {
    const now = Date.now().toString(36)
    return `run_${now}_${crypto.randomBytes(10).toString('hex')}`
}

function getTalentIds() {
    return Object.keys(talentLevelConfigs)
}

function getTalentLevelConfig(talentId, level) {
    const configs = talentLevelConfigs[talentId] || []
    const targetLevel = Number(level || 1)
    return configs.find((config) => Number(config.level || 1) === targetLevel) || null
}

function getMaxTalentLevel(talentId) {
    const configs = talentLevelConfigs[talentId] || []
    return configs.reduce((maxLevel, config) => Math.max(maxLevel, Number(config.level || 1)), 1)
}

function normalizeTalents(userTalents = {}) {
    return getTalentIds().reduce((result, talentId) => {
        const level = Number(userTalents[talentId])
        const maxLevel = getMaxTalentLevel(talentId)
        const normalizedLevel = Number.isFinite(level) && level > 0 ? Math.floor(level) : 1
        result[talentId] = Math.min(maxLevel, normalizedLevel)
        return result
    }, {})
}

function normalizeAchievements(userAchievements = {}) {
    return userAchievements && typeof userAchievements === 'object' ? userAchievements : {}
}

function normalizeStats(stats = {}) {
    return {
        ...DEFAULT_STATS,
        ...(stats && typeof stats === 'object' ? stats : {}),
    }
}

function normalizeLife(life = {}) {
    if (!life || typeof life !== 'object') {
        return {...DEFAULT_LIFE}
    }

    if (life.status === 'started' || life.status === 'settling') {
        return life
    }

    return {...DEFAULT_LIFE}
}

function normalizeUser(user) {
    if (!user) {
        return null
    }

    return {
        ...user,
        gold: Number.isFinite(Number(user.gold)) ? Number(user.gold) : getInitialGold(),
        talents: normalizeTalents(user.talents),
        achievements: normalizeAchievements(user.achievements),
        stats: normalizeStats(user.stats),
        life: normalizeLife(user.life),
    }
}

function getInitialGold() {
    return Number(initialConfig.default && initialConfig.default.initialGold) || 0
}

function getReviveHealth() {
    return Number(ads.revive_health && ads.revive_health.value) || 50
}

function getTalentUpgradeCost(talentId, currentLevel) {
    const nextLevelConfig = getTalentLevelConfig(talentId, Number(currentLevel || 1) + 1)
    return nextLevelConfig ? Number(nextLevelConfig.unlockCost || 0) : 0
}

function seededRandom(seed, salt) {
    const hash = crypto.createHash('sha256').update(`${seed}:${salt}`).digest()
    const value = hash.readUInt32BE(0)
    return value / 0x100000000
}

function shuffledValues(values, seed, salt) {
    return values
        .map((value, index) => ({
            value,
            sort: seededRandom(seed, `${salt}:${value.id || value}:${index}`),
        }))
        .sort((a, b) => a.sort - b.sort)
        .map((item) => item.value)
}

function pickIdentityCandidates(seed) {
    return shuffledValues(Object.values(identities), seed, 'identity').slice(0, 3)
}

function clampAttributes(attributes) {
    return {
        health: Math.max(0, Math.min(999, Math.round(attributes.health))),
        wealth: Math.round(attributes.wealth),
        ability: Math.max(0, Math.min(999, Math.round(attributes.ability))),
        fans: Math.round(attributes.fans),
    }
}

function buildBonusMap(identity, userTalents) {
    const bonus = {
        eventCategoryRates: {},
    }

    if (identity && identity.bonusEventCategory) {
        const category = String(identity.bonusEventCategory).trim()
        bonus.eventCategoryRates[category] = (bonus.eventCategoryRates[category] || 0) + Number(identity.bonusValue || 0)
    } else if (identity && identity.bonusType) {
        bonus[identity.bonusType] = (bonus[identity.bonusType] || 0) + Number(identity.bonusValue || 0)
    }

    for (const talentId of getTalentIds()) {
        const level = userTalents[talentId] || 1
        const talent = getTalentLevelConfig(talentId, level)

        if (!talent) {
            continue
        }

        const bonusValue = Number(talent.bonusValue || 0)

        if (talent.bonusEventCategory) {
            const category = String(talent.bonusEventCategory).trim()
            bonus.eventCategoryRates[category] = (bonus.eventCategoryRates[category] || 0) + bonusValue
        } else if (talent.bonusType) {
            bonus[talent.bonusType] = (bonus[talent.bonusType] || 0) + bonusValue
        }
    }

    return bonus
}

function getEventCategoryRate(bonus, category) {
    return Number((bonus.eventCategoryRates && bonus.eventCategoryRates[category]) || 0)
}

function getInitialAttributes(identity, userTalents) {
    const bonus = buildBonusMap(identity, userTalents)

    return clampAttributes({
        health: Number(identity.baseHealth || 0) * (1 + (bonus.initialHealth || 0)),
        wealth: Number(identity.baseWealth || 0) * (1 + (bonus.initialWealth || 0)),
        ability: Number(identity.baseAbility || 0) * (1 + (bonus.initialAbility || 0)),
        fans: Number(identity.baseFans || 0) * (1 + (bonus.initialFans || 0)),
    })
}

function getHealthDecay(age) {
    if (age >= 55) {
        return 3
    }

    if (age >= 40) {
        return 2
    }

    return 1
}

function applyHealthDecay(attributes, age) {
    return clampAttributes({
        ...attributes,
        health: Number(attributes.health || 0) - getHealthDecay(age),
    })
}

function getEventStateValue(eventState, key, fallback) {
    return eventState && eventState[key] !== undefined ? eventState[key] : fallback
}

function hasAttributeRequirement(eventConfig, attributes, key) {
    const minValue = eventConfig[`min${key}`]
    const maxValue = eventConfig[`max${key}`]
    const actualValue = Number(attributes[key.toLowerCase()] || 0)

    if (minValue !== undefined && minValue !== '' && actualValue < Number(minValue)) {
        return false
    }

    if (maxValue !== undefined && maxValue !== '' && actualValue > Number(maxValue)) {
        return false
    }

    return true
}

function isEventEligible(eventConfig, age, options = {}) {
    const attributes = options.attributes || {}
    const userTalents = options.userTalents || {}
    const selectedIdentityId = options.selectedIdentityId
    const eventState = options.eventState || {}
    const hasAttributes = Boolean(options.attributes)
    const hasUserTalents = Boolean(options.userTalents)
    const minAge = Number(eventConfig.minAge || START_AGE)
    const maxAge = Number(eventConfig.maxAge || END_AGE)

    if (age < minAge || age > maxAge) {
        return false
    }

    if (hasAttributes && (
        !hasAttributeRequirement(eventConfig, attributes, 'Health') ||
        !hasAttributeRequirement(eventConfig, attributes, 'Wealth') ||
        !hasAttributeRequirement(eventConfig, attributes, 'Ability') ||
        !hasAttributeRequirement(eventConfig, attributes, 'Fans')
    )) {
        return false
    }

    if (selectedIdentityId && eventConfig.identityId && eventConfig.identityId !== selectedIdentityId) {
        return false
    }

    if (hasUserTalents && eventConfig.talentId && Number(userTalents[eventConfig.talentId] || 0) <= 0) {
        return false
    }

    const shownEventIds = getEventStateValue(eventState, 'shownEventIds', new Set())
    const lastShownRoundByEventId = getEventStateValue(eventState, 'lastShownRoundByEventId', {})
    const repeatRule = eventConfig.repeatRule || 'always'

    if (repeatRule === 'oncePerGame' && shownEventIds.has(eventConfig.id)) {
        return false
    }

    if (repeatRule === 'cooldown') {
        const lastRound = lastShownRoundByEventId[eventConfig.id]
        const cooldownRounds = Number(eventConfig.cooldownRounds || 0)

        if (Number.isFinite(lastRound) && Number(options.roundIndex) - Number(lastRound) <= cooldownRounds) {
            return false
        }
    }

    const activeLastingCategories = getEventStateValue(eventState, 'activeLastingCategories', new Set())
    if (eventConfig.resultType === 'lasting' && activeLastingCategories.has(eventConfig.category)) {
        return false
    }

    return true
}

function getEligibleEvents(age, options = {}) {
    return Object.values(events).filter((eventConfig) => isEventEligible(eventConfig, age, options))
}

function getEventWeight(eventConfig, age, attributes = {}, selectedIdentity = null, bonus = {}) {
    let weight = Number(eventConfig.baseWeight || 1)

    if (age < 30 && (eventConfig.category === 'study' || eventConfig.category === 'work')) {
        weight += 15
    } else if (age >= 40 && age < 55 && (eventConfig.category === 'startup' || eventConfig.category === 'investment')) {
        weight += 15
    } else if (age >= 55 && (eventConfig.category === 'health' || eventConfig.category === 'investment')) {
        weight += 15
    }

    if (Number(attributes.health || 0) < 40 && eventConfig.category === 'health') {
        weight += 30
    }

    if (Number(attributes.ability || 0) >= 100 && (eventConfig.category === 'startup' || eventConfig.category === 'investment')) {
        weight += 20
    }

    if (Number(attributes.fans || 0) >= 100000 && eventConfig.category === 'traffic') {
        weight += 20
    }

    if (selectedIdentity && selectedIdentity.bonusEventCategory === eventConfig.category) {
        weight += 20
    }

    if (eventConfig.category === 'investment' && bonus.investmentIncomeRate) {
        weight += 15
    }

    if (eventConfig.category === 'traffic' && bonus.fansGrowthRate) {
        weight += 15
    }

    return Math.max(1, weight)
}

function pickWeightedEvent(pool, seed, salt, excludedIds = new Set()) {
    const candidates = pool.filter((item) => !excludedIds.has(item.eventConfig.id))

    if (candidates.length === 0) {
        return null
    }

    const totalWeight = candidates.reduce((sum, item) => sum + item.weight, 0)
    let cursor = seededRandom(seed, salt) * totalWeight

    for (const item of candidates) {
        cursor -= item.weight
        if (cursor <= 0) {
            return item.eventConfig
        }
    }

    return candidates[candidates.length - 1].eventConfig
}

function getCandidateEvents(seed, roundIndex, age, refreshIndex = 0, previousIds = [], options = {}) {
    const eligibleEvents = getEligibleEvents(age, {
        ...options,
        roundIndex,
    })
    const bonus = options.bonus || {}
    const eligible = shuffledValues(eligibleEvents, seed, `event:${roundIndex}:${refreshIndex}:order`)
        .map((eventConfig) => ({
            eventConfig,
            weight: getEventWeight(eventConfig, age, options.attributes, options.selectedIdentity, bonus),
        }))
    const selected = []
    const categoryCounts = {}

    function canTake(eventConfig) {
        if (!eventConfig) {
            return false
        }

        const count = categoryCounts[eventConfig.category] || 0
        return count < 2 && !selected.some((item) => item.id === eventConfig.id)
    }

    for (let pickIndex = 0; pickIndex < eligible.length && selected.length < 3; pickIndex += 1) {
        if (selected.length >= 3) {
            break
        }

        const blockedIds = new Set(selected.map((item) => item.id))
        const eventConfig = pickWeightedEvent(eligible, seed, `event:${roundIndex}:${refreshIndex}:pick:${pickIndex}`, blockedIds)

        if (canTake(eventConfig)) {
            selected.push(eventConfig)
            categoryCounts[eventConfig.category] = (categoryCounts[eventConfig.category] || 0) + 1
        }
    }

    if (!selected.some((eventConfig) => STABLE_EVENT_CATEGORIES.has(eventConfig.category))) {
        const stableEvent = eligible
            .map((item) => item.eventConfig)
            .find((eventConfig) => STABLE_EVENT_CATEGORIES.has(eventConfig.category) && canTake(eventConfig))
        if (stableEvent && selected.length > 0) {
            selected[selected.length - 1] = stableEvent
        }
    }

    if (selected.length < 3) {
        const fallbackEvents = shuffledValues(Object.values(events).filter((eventConfig) => eventConfig.isFallback), seed, `fallback:${roundIndex}:${refreshIndex}`)
        for (const eventConfig of fallbackEvents) {
            if (selected.length >= 3) {
                break
            }

            if (canTake(eventConfig)) {
                selected.push(eventConfig)
                categoryCounts[eventConfig.category] = (categoryCounts[eventConfig.category] || 0) + 1
            }
        }
    }

    const ids = selected.slice(0, 3).map((eventConfig) => eventConfig.id)

    if (
        refreshIndex > 0 &&
        previousIds.length === ids.length &&
        (
            ids.every((id, index) => id === previousIds[index]) ||
            ids.filter((id) => previousIds.includes(id)).length > 1
        )
    ) {
        return getCandidateEvents(seed, roundIndex, age, refreshIndex + 1, previousIds, options)
    }

    return ids
}

function sameIds(left = [], right = []) {
    return Array.isArray(left) &&
        Array.isArray(right) &&
        left.length === right.length &&
        left.every((id, index) => id === right[index])
}

function applyDelta(attributes, delta, bonus, category) {
    const next = {...attributes}
    const eventCategoryRate = getEventCategoryRate(bonus, category)
    const wealthMultiplier = 1 +
        (category === 'work' ? (bonus.workIncomeRate || 0) : 0) +
        (category === 'investment' ? (bonus.investmentIncomeRate || 0) : 0) +
        eventCategoryRate
    const abilityMultiplier = 1 + (category === 'study' ? (bonus.studyIncomeRate || 0) : 0) + eventCategoryRate
    const fansMultiplier = 1 + (category === 'traffic' ? (bonus.fansGrowthRate || 0) : 0) + eventCategoryRate
    const healthMultiplier = 1 + eventCategoryRate
    const wealthRate = Number(delta.wealthRate || 0)
    const wealthRateCap = Number(delta.wealthRateCap || 0)
    const rawRateDelta = Number(attributes.wealth || 0) * wealthRate
    const rateDelta = wealthRate > 0
        ? Math.min(rawRateDelta, wealthRateCap > 0 ? wealthRateCap : rawRateDelta)
        : Math.max(rawRateDelta, wealthRateCap > 0 ? -wealthRateCap : rawRateDelta)
    const wealth = Number(delta.wealth || 0) + rateDelta
    const ability = Number(delta.ability || 0)
    const fans = Number(delta.fans || 0)
    const health = Number(delta.health || 0)

    next.wealth += wealth > 0 ? wealth * wealthMultiplier : wealth
    next.ability += ability > 0 ? ability * abilityMultiplier : ability
    next.fans += fans > 0 ? fans * fansMultiplier : fans
    next.health += health > 0 ? health * healthMultiplier : health

    return next
}

function getEventCost(eventConfig) {
    return {
        health: Number(eventConfig.costHealth || 0),
        wealth: Number(eventConfig.costWealth || 0),
        ability: Number(eventConfig.costAbility || 0),
        fans: Number(eventConfig.costFans || 0),
    }
}

function getEventResult(eventConfig, success) {
    const prefix = success ? 'success' : 'failure'
    return {
        health: Number(eventConfig[`${prefix}Health`] || 0),
        wealth: Number(eventConfig[`${prefix}Wealth`] || 0),
        wealthRate: Number(eventConfig[`${prefix}WealthRate`] || 0),
        wealthRateCap: Number(eventConfig[`${prefix}WealthRateCap`] || 0),
        ability: Number(eventConfig[`${prefix}Ability`] || 0),
        fans: Number(eventConfig[`${prefix}Fans`] || 0),
    }
}

function getEventSuccess(eventConfig, attributes, bonus, seed, roundIndex) {
    const eventCategoryRate = getEventCategoryRate(bonus, eventConfig.category)
    let rate = Number(eventConfig.baseSuccessRate)

    if (!Number.isFinite(rate)) {
        rate = eventConfig.successRateByAbility ? 0.35 : 1
    }

    if (eventConfig.successRateByAbility) {
        rate += attributes.ability / 1000

        if (eventConfig.category === 'startup') {
            rate += bonus.startupSuccessRate || 0
        }

        if (eventConfig.category === 'investment') {
            rate += bonus.investmentIncomeRate || 0
        }
    }

    rate = Math.min(0.95, Math.max(0.05, rate + eventCategoryRate))
    return seededRandom(seed, `success:${roundIndex}:${eventConfig.id}`) < rate
}

function buildOutcome(attributes, nextAttributes, eventConfig, success, includeInvestmentResult = true) {
    const outcome = {
        eventId: eventConfig.id,
        category: eventConfig.category,
        result: success ? 'success' : 'fail',
        attributeDelta: {
            health: Math.round(nextAttributes.health - attributes.health),
            wealth: Math.round(nextAttributes.wealth - attributes.wealth),
            ability: Math.round(nextAttributes.ability - attributes.ability),
            fans: Math.round(nextAttributes.fans - attributes.fans),
        },
        investmentSuccess: includeInvestmentResult && eventConfig.category === 'investment' ? success : null,
        fansGain: Math.max(0, Math.round(nextAttributes.fans - attributes.fans)),
        healthBefore: attributes.health,
        healthAfter: nextAttributes.health,
        recordEvent: true,
    }

    return outcome
}

function applyEvent(attributes, eventConfig, bonus, seed, roundIndex) {
    let next = applyDelta(attributes, getEventCost(eventConfig), bonus, eventConfig.category)
    const success = getEventSuccess(eventConfig, attributes, bonus, seed, roundIndex)
    const pendingEffects = []
    const result = getEventResult(eventConfig, success)
    let resolvedAttributes = next

    if (eventConfig.resultType === 'delayed') {
        pendingEffects.push({
            roundIndex: roundIndex + Number(eventConfig.delayRounds || 0) + 1,
            eventId: eventConfig.id,
            category: eventConfig.category,
            success,
            result,
        })
    } else if (eventConfig.resultType === 'lasting') {
        const durationRounds = Math.min(3, Math.max(0, Number(eventConfig.durationRounds || 0)))

        if (success) {
            for (let offset = 1; offset <= durationRounds; offset += 1) {
                pendingEffects.push({
                    roundIndex: roundIndex + offset,
                    eventId: eventConfig.id,
                    category: eventConfig.category,
                    success,
                    result,
                })
            }
        } else {
            resolvedAttributes = applyDelta(next, result, bonus, eventConfig.category)
        }
    } else {
        resolvedAttributes = applyDelta(next, result, bonus, eventConfig.category)
    }

    const resultPayload = {
        attributes: clampAttributes(resolvedAttributes),
        pendingEffects,
        outcome: buildOutcome(
            attributes,
            resolvedAttributes,
            eventConfig,
            success,
            eventConfig.resultType !== 'delayed' && !(eventConfig.resultType === 'lasting' && success)
        ),
    }

    if (eventConfig.resultType === 'delayed') {
        resultPayload.outcome.recordEvent = false
    }

    return resultPayload
}

function applyPendingEffects(attributes, pendingEffects, bonus, roundIndex) {
    let next = {...attributes}
    const outcomes = []
    const remainingEffects = []

    for (const effect of pendingEffects) {
        if (effect.roundIndex !== roundIndex) {
            remainingEffects.push(effect)
            continue
        }

        const before = next
        next = applyDelta(next, effect.result, bonus, effect.category)
        const eventConfig = events[effect.eventId] || {category: effect.category}
        outcomes.push(buildOutcome(before, next, eventConfig, effect.success))
    }

    return {
        attributes: clampAttributes(next),
        pendingEffects: remainingEffects,
        outcomes,
    }
}

function getActiveLastingCategories(pendingEffects = [], roundIndex) {
    return new Set(
        pendingEffects
            .filter((effect) => effect.roundIndex >= roundIndex && events[effect.eventId] && events[effect.eventId].resultType === 'lasting')
            .map((effect) => effect.category)
    )
}

function recordShownEvents(eventState, eventIds, roundIndex) {
    const nextState = {
        shownEventIds: new Set(eventState && eventState.shownEventIds ? Array.from(eventState.shownEventIds) : []),
        lastShownRoundByEventId: {
            ...((eventState && eventState.lastShownRoundByEventId) || {}),
        },
        activeLastingCategories: eventState && eventState.activeLastingCategories ? eventState.activeLastingCategories : new Set(),
    }

    for (const eventId of eventIds || []) {
        nextState.shownEventIds.add(eventId)
        nextState.lastShownRoundByEventId[eventId] = roundIndex
    }

    return nextState
}

function parseAdCount(value) {
    if (Array.isArray(value)) {
        return value.length
    }

    if (typeof value === 'boolean') {
        return value ? 1 : 0
    }

    if (value && typeof value === 'object') {
        return value.used ? 1 : 0
    }

    const count = Number(value || 0)
    return Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0
}

function calculateScore(attributes) {
    const healthScore = Math.min(100, attributes.health) * 0.1
    const wealthScore = Math.min(100, Math.log10(Math.max(1, attributes.wealth)) * 12) * 0.5
    const abilityScore = Math.min(100, attributes.ability) * 0.2
    const fansScore = Math.min(100, Math.log10(Math.max(1, attributes.fans)) * 15) * 0.2
    return Math.round(healthScore + wealthScore + abilityScore + fansScore)
}

function getScoreRank(score) {
    if (score >= 95) return 'SSS'
    if (score >= 85) return 'SS'
    if (score >= 75) return 'S'
    if (score >= 60) return 'A'
    if (score >= 45) return 'B'
    return 'C'
}

function calculateBaseGold(attributes, score, endedEarly) {
    const wealthGold = Math.max(0, Math.floor(Math.log10(Math.max(1, attributes.wealth)) * 80))
    const fansGold = Math.max(0, Math.floor(Math.log10(Math.max(1, attributes.fans)) * 30))
    const scoreGold = score * 10
    return Math.max(0, Math.floor((wealthGold + fansGold + scoreGold) * (endedEarly ? 0.5 : 1)))
}

function compareAchievementValue(actualValue, operator, expectedValue) {
    switch (operator) {
        case 'gte':
            return actualValue >= expectedValue
        case 'lte':
            return actualValue <= expectedValue
        case 'eq':
            return actualValue === expectedValue
        default:
            return false
    }
}

function getAchievementSnapshot(attributes, meta) {
    return {
        health: attributes.health,
        wealth: attributes.wealth,
        ability: attributes.ability,
        fans: attributes.fans,
        maxHealth: meta.maxHealth,
        maxWealth: meta.maxWealth,
        maxAbility: meta.maxAbility,
        maxFans: meta.maxFans,
        minHealth: meta.minHealth,
        minWealth: meta.minWealth,
        singleRoundFansGainMax: meta.maxFansGainInOneRound,
        investmentSuccessStreakMax: meta.maxInvestmentSuccessStreak,
        investmentFailStreakMax: meta.maxInvestmentFailStreak,
        healthAlwaysAbove: meta.minHealth > Number(meta.healthAlwaysAboveValue || 90),
        lowWealthMillionaire: Boolean(
            meta.selectedIdentity &&
            Number(meta.selectedIdentity.baseWealth || 0) === Number(meta.lowestIdentityWealth || 0) &&
            attributes.wealth >= 1000000
        ),
    }
}

function normalizeConditionValue(value) {
    if (value === 'true') return true
    if (value === 'false') return false
    return value
}

function getNewAchievements(userAchievements, attributes, meta) {
    const snapshot = getAchievementSnapshot(attributes, meta)
    const eventRecords = Array.isArray(meta.eventRecords) ? meta.eventRecords : []

    return Object.values(achievements)
        .filter((achievement) => !userAchievements[achievement.id])
        .filter((achievement) => {
            if (achievement.conditionType === 'attribute') {
                const actualValue = snapshot[achievement.conditionKey]

                if (actualValue === undefined) {
                    return false
                }

                const expectedValue = normalizeConditionValue(achievement.conditionValue)
                return compareAchievementValue(actualValue, achievement.conditionOperator, expectedValue)
            }

            if (achievement.conditionType === 'specialEvent') {
                return eventRecords.some((record) => {
                    if (record.eventId !== achievement.eventId) {
                        return false
                    }

                    if (!achievement.eventResult) {
                        return true
                    }

                    if (achievement.eventResult === 'completed') {
                        return true
                    }

                    return record.result === achievement.eventResult
                })
            }

            return false
        })
        .map((achievement) => ({
            id: achievement.id,
            name: achievement.name,
            category: achievement.category,
            hidden: Boolean(achievement.hidden),
            conditionType: achievement.conditionType,
            rewardGold: Number(achievement.rewardGold || 0),
        }))
}

module.exports = {
    START_AGE,
    END_AGE,
    TOTAL_ROUNDS,
    CONFIG_VERSION,
    DEFAULT_AD_LIMITS,
    DEFAULT_STATS,
    DEFAULT_LIFE,
    achievements,
    ads,
    createRunId,
    createSeed,
    identities,
    talents,
    events,
    getTalentIds,
    getTalentLevelConfig,
    getMaxTalentLevel,
    normalizeTalents,
    normalizeAchievements,
    normalizeStats,
    normalizeLife,
    normalizeUser,
    getInitialGold,
    getReviveHealth,
    getHealthDecay,
    applyHealthDecay,
    getTalentUpgradeCost,
    pickIdentityCandidates,
    getInitialAttributes,
    buildBonusMap,
    getCandidateEvents,
    sameIds,
    applyEvent,
    applyPendingEffects,
    getActiveLastingCategories,
    recordShownEvents,
    parseAdCount,
    calculateScore,
    getScoreRank,
    calculateBaseGold,
    getNewAchievements,
}
