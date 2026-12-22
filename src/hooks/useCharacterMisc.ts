import { Character, Quest, Campaign, Feat, ConditionId } from '../types/Character';
import { newId } from '../utils/id';
import { MAX_EXHAUSTION_LEVEL } from '../constants/gameRules';

export const useCharacterMisc = (
    getCharacter: (id: string) => Character | undefined,
    updateCharacter: (id: string, data: Partial<Character>) => void
) => {
    const addQuestToCharacter = (characterId: string, quest: Omit<Quest, 'id'>) => {
        const char = getCharacter(characterId);
        if (char)
            updateCharacter(characterId, {
                quests: [...char.quests, { ...quest, id: newId('quest') }],
            });
    };
    const removeQuestFromCharacter = (characterId: string, questId: string) => {
        const char = getCharacter(characterId);
        if (char)
            updateCharacter(characterId, { quests: char.quests.filter((q) => q.id !== questId) });
    };
    const updateQuest = (characterId: string, questId: string, updates: Partial<Quest>) => {
        const char = getCharacter(characterId);
        if (char)
            updateCharacter(characterId, {
                quests: char.quests.map((q) => (q.id === questId ? { ...q, ...updates } : q)),
            });
    };

    const addCampaignToCharacter = (characterId: string, campaign: Omit<Campaign, 'id'>) => {
        const char = getCharacter(characterId);
        if (char)
            updateCharacter(characterId, {
                campaigns: [...char.campaigns, { ...campaign, id: newId('campaign') }],
            });
    };
    const removeCampaignFromCharacter = (characterId: string, campaignId: string) => {
        const char = getCharacter(characterId);
        if (char)
            updateCharacter(characterId, {
                campaigns: char.campaigns.filter((c) => c.id !== campaignId),
            });
    };
    const updateCampaign = (
        characterId: string,
        campaignId: string,
        updates: Partial<Campaign>
    ) => {
        const char = getCharacter(characterId);
        if (char)
            updateCharacter(characterId, {
                campaigns: char.campaigns.map((c) =>
                    c.id === campaignId ? { ...c, ...updates } : c
                ),
            });
    };

    const addDiceLog = (
        characterId: string,
        sides: number,
        result: number,
        meta?: { mode?: 'normal' | 'advantage' | 'disadvantage'; alternate?: number }
    ) => {
        const char = getCharacter(characterId);
        if (!char) return;
        const logs = char.diceLogs || {};
        const entry = {
            result,
            timestamp: Date.now(),
            ...(meta ?? {}),
        };
        updateCharacter(characterId, {
            diceLogs: { ...logs, [sides]: [...(logs[sides] || []), entry] },
        });
    };

    const addFeat = (characterId: string, feat: Omit<Feat, 'id'>) => {
        const char = getCharacter(characterId);
        if (char)
            updateCharacter(characterId, {
                feats: [...char.feats, { ...feat, id: newId('custom') }],
            });
    };
    const removeFeat = (characterId: string, featId: string) => {
        const char = getCharacter(characterId);
        if (char)
            updateCharacter(characterId, { feats: char.feats.filter((f) => f.id !== featId) });
    };

    const grantInspiration = (characterId: string) =>
        updateCharacter(characterId, { inspiration: true });
    const spendInspiration = (characterId: string): boolean => {
        const char = getCharacter(characterId);
        if (!char?.inspiration) return false;
        updateCharacter(characterId, { inspiration: false });
        return true;
    };

    const addCondition = (
        characterId: string,
        conditionId: ConditionId,
        source?: string,
        notes?: string
    ) => {
        const char = getCharacter(characterId);
        if (!char) return;
        const existing = (char.conditions || []).find((c) => c.conditionId === conditionId);
        if (existing) {
            updateCharacter(characterId, {
                conditions: (char.conditions || []).map((c) =>
                    c.conditionId === conditionId
                        ? { ...c, source: source ?? c.source, notes: notes ?? c.notes }
                        : c
                ),
            });
        } else {
            updateCharacter(characterId, {
                conditions: [...(char.conditions || []), { conditionId, source, notes }],
            });
        }
    };
    const removeCondition = (characterId: string, conditionId: ConditionId) => {
        const char = getCharacter(characterId);
        if (char)
            updateCharacter(characterId, {
                conditions: (char.conditions || []).filter((c) => c.conditionId !== conditionId),
            });
    };

    const setExhaustionLevel = (characterId: string, level: number) => {
        const clamped = Math.max(0, Math.min(MAX_EXHAUSTION_LEVEL, Math.round(level)));
        const char = getCharacter(characterId);
        if (!char) return;

        const updates: Partial<Character> = { exhaustionLevel: clamped };

        if (clamped >= MAX_EXHAUSTION_LEVEL && char.status !== 'dead') {
            updates.status = 'dead';
            updates.hp = 0;
            updates.isStable = false;
            updates.deathSuccesses = 0;
            updates.deathFailures = 0;
            if (!char.died) {
                updates.died = new Date().toISOString().split('T')[0];
            }
        }

        updateCharacter(characterId, updates);
    };

    return {
        addQuestToCharacter,
        removeQuestFromCharacter,
        updateQuest,
        addCampaignToCharacter,
        removeCampaignFromCharacter,
        updateCampaign,
        addDiceLog,
        addFeat,
        removeFeat,
        grantInspiration,
        spendInspiration,
        addCondition,
        removeCondition,
        setExhaustionLevel,
    };
};
