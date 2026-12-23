import React, { createContext, useContext, ReactNode } from 'react';
import {
    Character,
    InventoryItem,
    Spell,
    Quest,
    Campaign,
    Feat,
    ConditionId,
} from '../types/Character';
import { Currency } from '../utils/currencyUtils';
import { HitDieRollResult } from '../utils/hitDice';
import { LevelUpPayload } from '../utils/leveling';

import { useCharacterCrud } from '../hooks/useCharacterCrud';
import { useCharacterInventory, getAttunementCount } from '../hooks/useCharacterInventory';
import { useCharacterSpells } from '../hooks/useCharacterSpells';
import { useCharacterResources } from '../hooks/useCharacterResources';
import { useCharacterRest } from '../hooks/useCharacterRest';
import { useCharacterLeveling } from '../hooks/useCharacterLeveling';
import { useCharacterMisc } from '../hooks/useCharacterMisc';

// Re-export for backward compatibility
export { getAttunementCount };

export interface CharacterContextType {
    characters: Character[];
    currentCharacterId: string | null;
    concentrationCheck: { spellId: string; dc: number; conMod: number } | null;
    lastDeletedCharacter: Character | null;
    undoDeleteCharacter: () => boolean;
    addCharacter: (character: Omit<Character, 'id'>) => void;
    updateCharacter: (id: string, data: Partial<Character>) => void;
    deleteCharacter: (id: string) => void;
    applyLevelUp: (characterId: string, payload: LevelUpPayload) => boolean;
    getCharacter: (id: string) => Character | undefined;
    setCurrentCharacterId: (id: string | null) => void;
    addItemToInventory: (
        characterId: string,
        item: Omit<InventoryItem, 'id'> & { id?: string }
    ) => void;
    removeItemFromInventory: (characterId: string, itemId: string) => InventoryItem | null;
    restoreItem: (characterId: string, item: InventoryItem) => void;
    updateItemInInventory: (
        characterId: string,
        itemId: string,
        updates: Partial<InventoryItem>
    ) => void;
    addSpellToCharacter: (characterId: string, spell: Omit<Spell, 'id'>) => void;
    addSpellsToCharacter: (characterId: string, spells: Spell[]) => void;
    removeSpellFromCharacter: (characterId: string, spellId: string) => Spell | null;
    restoreSpell: (characterId: string, spell: Spell) => void;
    updateSpell: (characterId: string, spellId: string, updates: Partial<Spell>) => void;
    addQuestToCharacter: (characterId: string, quest: Omit<Quest, 'id'>) => void;
    removeQuestFromCharacter: (characterId: string, questId: string) => void;
    updateQuest: (characterId: string, questId: string, updates: Partial<Quest>) => void;
    restoreQuest: (characterId: string, quest: Quest) => void;
    addCampaignToCharacter: (characterId: string, campaign: Omit<Campaign, 'id'>) => void;
    removeCampaignFromCharacter: (characterId: string, campaignId: string) => void;
    updateCampaign: (characterId: string, campaignId: string, updates: Partial<Campaign>) => void;
    addDiceLog: (
        characterId: string,
        sides: number,
        result: number,
        meta?: { mode?: 'normal' | 'advantage' | 'disadvantage'; alternate?: number }
    ) => void;
    startConcentration: (characterId: string, spellId: string) => void;
    endConcentration: (characterId: string) => void;
    makeConcentrationCheck: (characterId: string, damage: number) => void;
    resolveConcentrationCheck: (characterId: string, success: boolean) => void;
    addFeat: (characterId: string, feat: Omit<Feat, 'id'>) => void;
    removeFeat: (characterId: string, featId: string) => void;
    updateCurrency: (characterId: string, currency: Currency) => void;
    addCurrency: (characterId: string, amount: Currency) => void;
    subtractCurrency: (characterId: string, amount: Currency) => { ok: boolean; result: Currency };
    spendSpellSlot: (characterId: string, level: number) => boolean;
    restoreSpellSlot: (characterId: string, level: number) => void;
    spendPactSlot: (characterId: string) => boolean;
    restorePactSlot: (characterId: string) => void;
    spendHitDie: (characterId: string, sides: number) => HitDieRollResult | null;
    restoreHitDie: (characterId: string, sides: number) => void;
    longRest: (characterId: string) => void;
    shortRest: (characterId: string) => void;
    grantInspiration: (characterId: string) => void;
    spendInspiration: (characterId: string) => boolean;
    addCondition: (
        characterId: string,
        conditionId: ConditionId,
        source?: string,
        notes?: string
    ) => void;
    removeCondition: (characterId: string, conditionId: ConditionId) => void;
    setExhaustionLevel: (characterId: string, level: number) => void;
    spendClassResource: (characterId: string, resourceId: string, amount?: number) => boolean;
    restoreClassResource: (characterId: string, resourceId: string, amount?: number) => void;
    learnManeuver: (characterId: string, maneuverId: string) => boolean;
    forgetManeuver: (characterId: string, maneuverId: string) => void;
    learnMetamagic: (characterId: string, metamagicId: string) => boolean;
    forgetMetamagic: (characterId: string, metamagicId: string) => void;
    createSpellSlotFromSorceryPoints: (characterId: string, level: number) => boolean;
    convertSpellSlotToSorceryPoints: (characterId: string, level: number) => boolean;
    toggleAttunement: (characterId: string, itemId: string) => boolean;
    applyPartialRecoveryFeature: (
        characterId: string,
        featureId: string,
        payload?: Array<{ level: number; count: number }>
    ) => boolean;
}

const CharacterContext = createContext<CharacterContextType | undefined>(undefined);

export const CharacterProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const crud = useCharacterCrud();
    const inventory = useCharacterInventory(crud.getCharacter, crud.updateCharacter);
    const spells = useCharacterSpells(crud.getCharacter, crud.updateCharacter);
    const resources = useCharacterResources(crud.getCharacter, crud.updateCharacter);
    const rest = useCharacterRest(crud.getCharacter, crud.updateCharacter);
    const leveling = useCharacterLeveling(crud.getCharacter, crud.updateCharacter);
    const misc = useCharacterMisc(crud.getCharacter, crud.updateCharacter);

    const value: CharacterContextType = {
        ...crud,
        ...inventory,
        ...spells,
        ...resources,
        ...rest,
        ...leveling,
        ...misc,
    };

    return <CharacterContext.Provider value={value}>{children}</CharacterContext.Provider>;
};

export const useCharacters = () => {
    const context = useContext(CharacterContext);
    if (!context) {
        throw new Error('useCharacters must be used within a CharacterProvider');
    }
    return context;
};
