import { useState } from 'react';
import { Character, Spell } from '../types/Character';
import { newId } from '../utils/id';
import { getNonPactSpellSlots, getUsedSpellSlots, getPactMagicInfo } from '../utils/spellcasting';

export const useCharacterSpells = (
    getCharacter: (id: string) => Character | undefined,
    updateCharacter: (id: string, data: Partial<Character>) => void
) => {
    const [concentrationCheck, setConcentrationCheck] = useState<{
        spellId: string;
        dc: number;
        conMod: number;
    } | null>(null);

    const addSpellToCharacter = (characterId: string, spell: Omit<Spell, 'id'>) => {
        const char = getCharacter(characterId);
        if (!char) return;
        updateCharacter(characterId, {
            spells: [
                ...char.spells,
                { ...spell, id: newId('spell'), prepared: spell.prepared || false },
            ],
        });
    };

    const removeSpellFromCharacter = (characterId: string, spellId: string): Spell | null => {
        const char = getCharacter(characterId);
        if (!char) return null;
        const spell = char.spells.find((s) => s.id === spellId);
        if (!spell) return null;
        updateCharacter(characterId, { spells: char.spells.filter((s) => s.id !== spellId) });
        return spell;
    };

    const restoreSpell = (characterId: string, spell: Spell) => {
        const char = getCharacter(characterId);
        if (!char) return;
        if (char.spells.some((s) => s.id === spell.id)) return;
        updateCharacter(characterId, { spells: [...char.spells, spell] });
    };

    const updateSpell = (characterId: string, spellId: string, updates: Partial<Spell>) => {
        const char = getCharacter(characterId);
        if (!char) return;
        updateCharacter(characterId, {
            spells: char.spells.map((s) => (s.id === spellId ? { ...s, ...updates } : s)),
        });
    };

    const spendSpellSlot = (characterId: string, level: number): boolean => {
        const char = getCharacter(characterId);
        if (!char) return false;
        const idx = level - 1;
        if (idx < 0 || idx > 8) return false;

        const total = getNonPactSpellSlots(char);
        const used = getUsedSpellSlots(char);

        if (total[idx] === 0 || used[idx] >= total[idx]) return false;

        const newUsed = [...used];
        newUsed[idx] += 1;
        updateCharacter(characterId, { usedSpellSlots: newUsed });
        return true;
    };

    const restoreSpellSlot = (characterId: string, level: number) => {
        const char = getCharacter(characterId);
        if (!char) return;
        const idx = level - 1;
        if (idx < 0 || idx > 8) return;

        const used = getUsedSpellSlots(char);
        if (used[idx] === 0) return;

        const newUsed = [...used];
        newUsed[idx] -= 1;
        updateCharacter(characterId, { usedSpellSlots: newUsed });
    };

    const spendPactSlot = (characterId: string): boolean => {
        const char = getCharacter(characterId);
        if (!char) return false;
        const pact = getPactMagicInfo(char);
        if (!pact || pact.available <= 0) return false;
        updateCharacter(characterId, { usedPactSlots: (char.usedPactSlots || 0) + 1 });
        return true;
    };

    const restorePactSlot = (characterId: string) => {
        const char = getCharacter(characterId);
        if (!char) return;
        const current = char.usedPactSlots || 0;
        if (current === 0) return;
        updateCharacter(characterId, { usedPactSlots: current - 1 });
    };

    const startConcentration = (characterId: string, spellId: string) => {
        updateCharacter(characterId, { activeConcentrationSpellId: spellId });
    };

    const endConcentration = (characterId: string) => {
        updateCharacter(characterId, { activeConcentrationSpellId: null });
    };

    const makeConcentrationCheck = (characterId: string, damage: number) => {
        const char = getCharacter(characterId);
        if (!char || !char.activeConcentrationSpellId) return;
        const dc = Math.max(10, Math.floor(damage / 2));
        const conMod = Math.floor((char.abilities.con - 10) / 2);
        setConcentrationCheck({ spellId: char.activeConcentrationSpellId, dc, conMod });
    };

    const resolveConcentrationCheck = (characterId: string, success: boolean) => {
        if (!success) endConcentration(characterId);
        setConcentrationCheck(null);
    };

    /**
     * Добавляет несколько заклинаний сразу (используется при импорте из Open5e).
     * Пропускает заклинания, которые уже есть у персонажа.
     */
    const addSpellsToCharacter = (characterId: string, spells: Spell[]) => {
        const char = getCharacter(characterId);
        if (!char) return;

        // Normalize: trim + lowercase so "Fireball", "fireball", " Fireball " are treated as one.
        const normalize = (name: string) => name.trim().toLowerCase();

        const existingNames = new Set(char.spells.map((s) => normalize(s.name)));
        const seenInBatch = new Set<string>();

        const newSpells = spells
            .filter((s) => {
                const key = normalize(s.name);
                if (existingNames.has(key)) return false;
                if (seenInBatch.has(key)) return false;
                seenInBatch.add(key);
                return true;
            })
            .map((s) => ({ ...s, id: newId('spell') }));

        if (newSpells.length > 0) {
            updateCharacter(characterId, { spells: [...char.spells, ...newSpells] });
        }
    };

    return {
        concentrationCheck,
        addSpellToCharacter,
        removeSpellFromCharacter,
        updateSpell,
        addSpellsToCharacter,
        spendSpellSlot,
        restoreSpellSlot,
        spendPactSlot,
        restorePactSlot,
        startConcentration,
        endConcentration,
        makeConcentrationCheck,
        resolveConcentrationCheck,
        restoreSpell,
    };
};
