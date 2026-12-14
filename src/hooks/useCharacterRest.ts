import { Character } from '../types/Character';
import { CLASS_RESOURCES } from '../constants/classResources';
import { getClassLevelFor, resolveRecharge, isResourceApplicable } from '../utils/classResources';
import { AUTO_REST_RECOVERY, PARTIAL_RECOVERY_FEATURES } from '../constants/partialRecovery';
import { getPartialRecoveryBudget } from '../utils/partialRecovery';
import { rollHitDie, restoreHitDiceOnLongRest, HitDieRollResult } from '../utils/hitDice';
import { SPELL_SLOT_LEVELS_COUNT } from '../constants/gameRules';

export const useCharacterRest = (
    getCharacter: (id: string) => Character | undefined,
    updateCharacter: (id: string, data: Partial<Character>) => void
) => {
    const spendHitDie = (characterId: string, sides: number): HitDieRollResult | null => {
        const char = getCharacter(characterId);
        if (!char || char.status === 'dead') return null;

        const result = rollHitDie(char, sides);
        if (!result) return null;

        const usedMap = char.hitDiceUsed || {};
        updateCharacter(characterId, {
            hitDiceUsed: { ...usedMap, [sides]: (usedMap[sides] || 0) + 1 },
        });
        return result;
    };

    const restoreHitDie = (characterId: string, sides: number) => {
        const char = getCharacter(characterId);
        if (!char) return;
        const usedMap = char.hitDiceUsed || {};
        const current = usedMap[sides] || 0;
        if (current === 0) return;
        updateCharacter(characterId, {
            hitDiceUsed: { ...usedMap, [sides]: current - 1 },
        });
    };

    const longRest = (characterId: string) => {
        const char = getCharacter(characterId);
        // Dead characters cannot benefit from rests — prevents accidental resurrection.
        if (!char || char.status === 'dead') return;

        const newResourcesUsed: Record<string, number> = { ...(char.classResourcesUsed || {}) };
        for (const def of CLASS_RESOURCES) {
            if (isResourceApplicable(char, def) && newResourcesUsed[def.id]) {
                newResourcesUsed[def.id] = 0;
            }
        }

        // Exhaustion is lethal at level 6; do not auto-clear it via rest.
        const currentExhaustion = char.exhaustionLevel || 0;
        const newExhaustion = currentExhaustion >= 6 ? 6 : Math.max(0, currentExhaustion - 1);

        updateCharacter(characterId, {
            usedSpellSlots: Array(SPELL_SLOT_LEVELS_COUNT).fill(0),
            usedPactSlots: 0,
            hitDiceUsed: restoreHitDiceOnLongRest(char),
            hp: char.maxHp,
            tempHp: 0,
            deathSuccesses: 0,
            deathFailures: 0,
            isStable: false,
            classResourcesUsed: newResourcesUsed,
            partialRecoveryUsed: [],
            exhaustionLevel: newExhaustion,
        });
    };

    const shortRest = (characterId: string) => {
        const char = getCharacter(characterId);
        // Dead characters cannot benefit from rests.
        if (!char || char.status === 'dead') return;

        const newResourcesUsed: Record<string, number> = { ...(char.classResourcesUsed || {}) };
        for (const def of CLASS_RESOURCES) {
            if (!isResourceApplicable(char, def)) continue;
            const recharge = resolveRecharge(def.recharge, getClassLevelFor(char, def.className));
            if (recharge === 'short' && newResourcesUsed[def.id]) newResourcesUsed[def.id] = 0;
        }

        for (const auto of AUTO_REST_RECOVERY) {
            if (auto.restType !== 'short') continue;
            const classLevel = getClassLevelFor(char, auto.className);
            if (classLevel < auto.minClassLevel) continue;
            if (
                auto.subclass &&
                !(char.classLevels || []).some(
                    (cl) => cl.className === auto.className && cl.subclass === auto.subclass
                )
            ) {
                continue;
            }

            if (auto.target.type === 'resource') {
                const amount = getPartialRecoveryBudget(char, auto.target, auto.className);
                newResourcesUsed[auto.target.resourceId] = Math.max(
                    0,
                    (newResourcesUsed[auto.target.resourceId] || 0) - amount
                );
            }
        }

        const newPartialUsed = (char.partialRecoveryUsed || []).filter(
            (id) => PARTIAL_RECOVERY_FEATURES.find((f) => f.id === id)?.cooldown !== 'short'
        );

        updateCharacter(characterId, {
            usedPactSlots: 0,
            classResourcesUsed: newResourcesUsed,
            partialRecoveryUsed: newPartialUsed,
        });
    };

    return { spendHitDie, restoreHitDie, longRest, shortRest };
};
