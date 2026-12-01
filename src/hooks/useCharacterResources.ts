import { Character } from '../types/Character';
import { getClassResourceState } from '../utils/classResources';
import {
    SORCERY_POINT_SLOT_COSTS,
    MAX_CONVERTIBLE_SPELL_LEVEL,
    getClassResourceDefinition,
} from '../constants/classResources';
import { getNonPactSpellSlots, getUsedSpellSlots } from '../utils/spellcasting';
import { PARTIAL_RECOVERY_FEATURES } from '../constants/partialRecovery';
import { canUsePartialRecovery, getPartialRecoveryBudget } from '../utils/partialRecovery';
import { getKnownManeuversLimit } from '../utils/maneuvers';
import { getManeuverById } from '../constants/maneuvers';
import { getKnownMetamagicLimit } from '../utils/metamagic';
import { getMetamagicById } from '../constants/metamagic';

export const useCharacterResources = (
    getCharacter: (id: string) => Character | undefined,
    updateCharacter: (id: string, data: Partial<Character>) => void
) => {
    const spendClassResource = (
        characterId: string,
        resourceId: string,
        amount: number = 1
    ): boolean => {
        const char = getCharacter(characterId);
        if (!char || amount <= 0) return false;

        const state = getClassResourceState(char, resourceId);
        if (!state || state.availableUses < amount) return false;

        updateCharacter(characterId, {
            classResourcesUsed: {
                ...(char.classResourcesUsed || {}),
                [resourceId]: state.usedUses + amount,
            },
        });
        return true;
    };

    const restoreClassResource = (characterId: string, resourceId: string, amount: number = 1) => {
        const char = getCharacter(characterId);
        if (!char || amount <= 0 || !getClassResourceDefinition(resourceId)) return;

        const usedMap = char.classResourcesUsed || {};
        const newUsed = Math.max(0, (usedMap[resourceId] || 0) - amount);
        updateCharacter(characterId, { classResourcesUsed: { ...usedMap, [resourceId]: newUsed } });
    };

    const learnManeuver = (characterId: string, maneuverId: string): boolean => {
        const char = getCharacter(characterId);
        if (!char || !getManeuverById(maneuverId)) return false;

        const known = char.knownManeuvers || [];
        const limit = getKnownManeuversLimit(char);
        if (known.includes(maneuverId) || limit === 0 || known.length >= limit) return false;

        updateCharacter(characterId, { knownManeuvers: [...known, maneuverId] });
        return true;
    };

    const forgetManeuver = (characterId: string, maneuverId: string) => {
        const char = getCharacter(characterId);
        if (!char) return;
        updateCharacter(characterId, {
            knownManeuvers: (char.knownManeuvers || []).filter((id) => id !== maneuverId),
        });
    };

    const learnMetamagic = (characterId: string, metamagicId: string): boolean => {
        const char = getCharacter(characterId);
        if (!char || !getMetamagicById(metamagicId)) return false;

        const known = char.knownMetamagic || [];
        const limit = getKnownMetamagicLimit(char);
        if (known.includes(metamagicId) || limit === 0 || known.length >= limit) return false;

        updateCharacter(characterId, { knownMetamagic: [...known, metamagicId] });
        return true;
    };

    const forgetMetamagic = (characterId: string, metamagicId: string) => {
        const char = getCharacter(characterId);
        if (!char) return;
        updateCharacter(characterId, {
            knownMetamagic: (char.knownMetamagic || []).filter((id) => id !== metamagicId),
        });
    };

    const createSpellSlotFromSorceryPoints = (characterId: string, level: number): boolean => {
        const char = getCharacter(characterId);
        if (!char || level < 1 || level > MAX_CONVERTIBLE_SPELL_LEVEL) return false;
        const cost = SORCERY_POINT_SLOT_COSTS[level];
        const spState = getClassResourceState(char, 'sorcery-points');
        if (!cost || !spState || spState.availableUses < cost) return false;

        const totals = getNonPactSpellSlots(char);
        const used = getUsedSpellSlots(char);
        const idx = level - 1;

        if ((totals[idx] || 0) === 0 || (used[idx] || 0) <= 0) return false;

        const newUsedSlots = [...used];
        newUsedSlots[idx] -= 1;

        updateCharacter(characterId, {
            classResourcesUsed: {
                ...(char.classResourcesUsed || {}),
                'sorcery-points': spState.usedUses + cost,
            },
            usedSpellSlots: newUsedSlots,
        });
        return true;
    };

    const convertSpellSlotToSorceryPoints = (characterId: string, level: number): boolean => {
        const char = getCharacter(characterId);
        if (!char || level < 1 || level > MAX_CONVERTIBLE_SPELL_LEVEL) return false;

        const spState = getClassResourceState(char, 'sorcery-points');
        if (!spState) return false;

        const totals = getNonPactSpellSlots(char);
        const used = getUsedSpellSlots(char);
        const idx = level - 1;

        if ((totals[idx] || 0) === 0 || (used[idx] || 0) >= (totals[idx] || 0)) return false;

        const gained = level;
        if (spState.availableUses + gained > spState.maxUses) return false;

        const newUsedSlots = [...used];
        newUsedSlots[idx] += 1;

        updateCharacter(characterId, {
            classResourcesUsed: {
                ...(char.classResourcesUsed || {}),
                'sorcery-points': Math.max(0, spState.usedUses - gained),
            },
            usedSpellSlots: newUsedSlots,
        });
        return true;
    };

    const applyPartialRecoveryFeature = (
        characterId: string,
        featureId: string,
        payload?: Array<{ level: number; count: number }>
    ): boolean => {
        const char = getCharacter(characterId);
        if (!char) return false;

        const feature = PARTIAL_RECOVERY_FEATURES.find((f) => f.id === featureId);
        if (!feature || !canUsePartialRecovery(char, feature).can) return false;

        if (feature.target.type === 'resource') {
            const amount = getPartialRecoveryBudget(char, feature.target, feature.className);
            const usedMap = char.classResourcesUsed || {};
            const currentUsed = usedMap[feature.target.resourceId] || 0;
            if (amount <= 0 || currentUsed === 0) return false;

            updateCharacter(characterId, {
                classResourcesUsed: {
                    ...usedMap,
                    [feature.target.resourceId]: Math.max(0, currentUsed - amount),
                },
                partialRecoveryUsed: [...(char.partialRecoveryUsed || []), feature.id],
            });
            return true;
        }

        if (feature.target.type === 'spell-slots' && payload && payload.length > 0) {
            const budget = getPartialRecoveryBudget(char, feature.target, feature.className);
            const totals = getNonPactSpellSlots(char);
            const used = getUsedSpellSlots(char);
            const newUsed = [...used];
            let totalBudget = 0;

            for (const item of payload) {
                const idx = item.level - 1;
                if (item.level < 1 || item.level > feature.target.maxSlotLevel || item.count < 1)
                    return false;
                if ((totals[idx] || 0) === 0 || (used[idx] || 0) < item.count) return false;
                totalBudget += item.level * item.count;
                newUsed[idx] -= item.count;
            }

            if (totalBudget === 0 || totalBudget > budget) return false;

            updateCharacter(characterId, {
                usedSpellSlots: newUsed,
                partialRecoveryUsed: [...(char.partialRecoveryUsed || []), feature.id],
            });
            return true;
        }

        return false;
    };

    return {
        spendClassResource,
        restoreClassResource,
        learnManeuver,
        forgetManeuver,
        learnMetamagic,
        forgetMetamagic,
        createSpellSlotFromSorceryPoints,
        convertSpellSlotToSorceryPoints,
        applyPartialRecoveryFeature,
    };
};
