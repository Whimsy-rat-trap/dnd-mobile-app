import { Character, Spell } from '../types/Character';
import { getXpToNextLevel, computeHpGain, LevelUpPayload } from '../utils/leveling';
import { MAX_CHARACTER_LEVEL, MAX_ABILITY_SCORE } from '../constants/gameRules';
import { GENERAL_FEATS } from '../constants/generalFeats';
import { ALL_SPELLS } from '../constants/spells';
import { newId } from '../utils/id';

export const useCharacterLeveling = (
    getCharacter: (id: string) => Character | undefined,
    updateCharacter: (id: string, data: Partial<Character>) => void
) => {
    const applyLevelUp = (characterId: string, payload: LevelUpPayload): boolean => {
        const char = getCharacter(characterId);
        if (!char) return false;
        if (char.level >= MAX_CHARACTER_LEVEL) return false;

        if (char.levelingMode !== 'milestone' && payload.consumeXp !== false) {
            if (char.exp < getXpToNextLevel(char.level)) return false;
        }

        let newClassLevels;
        let targetClassName: string;
        let newClassLevel: number;

        if (payload.isNewClass && payload.newClassName) {
            targetClassName = payload.newClassName;
            newClassLevel = 1;
            newClassLevels = [
                ...char.classLevels,
                { className: targetClassName, level: 1, subclass: payload.subclass || '' },
            ];
        } else {
            const cl = char.classLevels?.[payload.classIndex];
            if (!cl) return false;
            targetClassName = cl.className;
            newClassLevel = cl.level + 1;
            newClassLevels = char.classLevels.map((c, i) =>
                i === payload.classIndex
                    ? { ...c, level: newClassLevel, subclass: payload.subclass || c.subclass }
                    : c
            );
        }

        const newTotalLevel = newClassLevels.reduce((s, c) => s + c.level, 0);

        const conMod = Math.floor((char.abilities.con - 10) / 2);
        const { gain: hpGain, usedRoll } = computeHpGain(
            targetClassName,
            conMod,
            payload.hp.method,
            payload.hp.roll
        );

        let newMaxHp = char.maxHp + hpGain;
        let retroactiveHp = 0; // For feats like Tough

        const newHpRolls = [
            ...(char.hpRolls || []),
            {
                classLevel: newClassLevel,
                className: targetClassName,
                method: payload.hp.method,
                roll: usedRoll,
                conMod,
                gained: hpGain,
            },
        ];

        let newAbilities = char.abilities;
        let newFeats = char.feats;
        let newAsiHistory = char.abilityScoreImprovements || [];

        if (payload.asi) {
            if (payload.asi.type === 'asi' && payload.asi.bonuses) {
                newAbilities = { ...char.abilities };
                for (const [key, val] of Object.entries(payload.asi.bonuses)) {
                    const k = key as keyof typeof newAbilities;
                    if (typeof val === 'number' && val > 0) {
                        newAbilities[k] = Math.min(MAX_ABILITY_SCORE, newAbilities[k] + val);
                    }
                }
                newAsiHistory = [
                    ...newAsiHistory,
                    {
                        classLevel: newClassLevel,
                        className: targetClassName,
                        type: 'asi',
                        bonuses: payload.asi.bonuses,
                    },
                ];
            } else if (payload.asi.type === 'feat' && payload.asi.featId) {
                const catalogFeat = GENERAL_FEATS.find((f) => f.id === payload.asi!.featId);
                if (catalogFeat) {
                    newFeats = [
                        ...char.feats,
                        {
                            id: `level-${Date.now()}-${catalogFeat.id}`,
                            name: catalogFeat.name,
                            description: catalogFeat.description,
                            source: 'level',
                            gainedAtLevel: newClassLevel,
                        },
                    ];
                    newAsiHistory = [
                        ...newAsiHistory,
                        {
                            classLevel: newClassLevel,
                            className: targetClassName,
                            type: 'feat',
                            featId: catalogFeat.id,
                            featName: catalogFeat.name,
                        },
                    ];

                    // Apply retroactive HP for the Tough feat
                    if (catalogFeat.id === 'tough') {
                        retroactiveHp = newTotalLevel * 2;
                        newMaxHp += retroactiveHp;
                    }
                }
            }
        }

        const newHp = Math.min(char.hp + hpGain + retroactiveHp, newMaxHp);

        let newExp = char.exp;
        if (char.levelingMode !== 'milestone' && payload.consumeXp !== false) {
            newExp = char.exp - getXpToNextLevel(char.level);
        }

        const newLearnedSpells: Spell[] = [];
        const allNewSpellNames = [
            ...(payload.cantripsToLearn || []),
            ...(payload.spellsToLearn || []),
        ];

        for (const name of allNewSpellNames) {
            const spellData = ALL_SPELLS.find((s) => s.name.toLowerCase() === name.toLowerCase());
            if (spellData) {
                newLearnedSpells.push({
                    ...spellData,
                    id: newId('learned'),
                    prepared: true,
                    isCustom: false,
                });
            }
        }

        updateCharacter(characterId, {
            classLevels: newClassLevels,
            level: newTotalLevel,
            maxHp: newMaxHp,
            hp: newHp,
            hpRolls: newHpRolls,
            abilities: newAbilities,
            feats: newFeats,
            abilityScoreImprovements: newAsiHistory,
            exp: newExp,
            spells:
                newLearnedSpells.length > 0 ? [...char.spells, ...newLearnedSpells] : char.spells,

            // Keep deprecated string fields in sync for backward compatibility
            class: newClassLevels[0]?.className || 'Fighter',
            classes: newClassLevels.map((c) => c.className),
        });

        return true;
    };

    return { applyLevelUp };
};
