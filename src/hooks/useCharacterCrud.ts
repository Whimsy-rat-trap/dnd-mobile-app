import { useState, useEffect, useRef } from 'react';
import { Character, Quest } from '../types/Character';
import { migrate } from '../context/migrations';
import { newId } from '../utils/id';
import { DEFAULT_SKILLS } from '../constants/skills';
import { CURRENT_SCHEMA_VERSION } from '../constants/schema';
import { normalizeCurrency, EMPTY_CURRENCY } from '../utils/currencyUtils';
import { SPELL_SLOT_LEVELS_COUNT, UNDO_TIMEOUT_MS } from '../constants/gameRules';
import {
    addNaturalWeaponsToCharacter,
    addRacialSpellsToCharacter,
    updateFeatsForCharacter,
    addSubclassSpellsToCharacter,
    recalculateCharacterStats,
} from '../utils/characterSync';

const STORAGE_KEY = 'dnd_characters';

interface DeletedSnapshot {
    character: Character;
    index: number;
}

export const useCharacterCrud = () => {
    const [characters, setCharacters] = useState<Character[]>(() => {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) return [];
        try {
            const parsed = JSON.parse(stored);
            if (!Array.isArray(parsed)) return [];
            return parsed.filter((c: any) => c != null).map((c: any) => migrate(c));
        } catch (e) {
            console.error('Failed to parse characters from localStorage', e);
            return [];
        }
    });

    const [currentCharacterId, setCurrentCharacterId] = useState<string | null>(null);
    const [lastDeletedCharacter, setLastDeletedCharacter] = useState<Character | null>(null);
    const deletedSnapshotRef = useRef<DeletedSnapshot | null>(null);
    const undoTimerRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
        };
    }, []);

    useEffect(() => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(characters));
    }, [characters]);

    const initialSubclassSyncDone = useRef(false);
    useEffect(() => {
        if (initialSubclassSyncDone.current) return;
        initialSubclassSyncDone.current = true;

        setCharacters((prev) => {
            let changed = false;
            const next = prev.map((c) => {
                const synced = addSubclassSpellsToCharacter(c);
                if (synced.spells.length !== c.spells.length) changed = true;
                return changed ? synced : c;
            });
            return changed ? next : prev;
        });
    }, []);

    const getCharacter = (id: string) => characters.find((char) => char.id === id);

    const updateCharacter = (id: string, data: Partial<Character>) => {
        setCharacters((prev) =>
            prev.map((char) => {
                if (char.id !== id) return char;
                let updated = { ...char, ...data };

                updated.currency = normalizeCurrency(updated.currency || EMPTY_CURRENCY);
                if (data.classLevels !== undefined)
                    updated.subclass = data.classLevels[0]?.subclass || '';

                if (
                    data.race !== undefined ||
                    data.subrace !== undefined ||
                    data.class !== undefined ||
                    data.background !== undefined
                ) {
                    updated = addNaturalWeaponsToCharacter(updated);
                    updated = addRacialSpellsToCharacter(updated);
                    updated = updateFeatsForCharacter(updated);
                }
                if (data.classLevels !== undefined || data.class !== undefined) {
                    updated = addSubclassSpellsToCharacter(updated);
                }
                if (data.inventory !== undefined || data.abilities !== undefined) {
                    updated = recalculateCharacterStats(updated);
                }

                if (updated.hp > updated.maxHp) {
                    updated.hp = updated.maxHp;
                }

                return updated;
            })
        );
    };

    const addCharacter = (character: Omit<Character, 'id'>) => {
        let newCharacter: Character = {
            ...character,
            id: newId(),
            schemaVersion: CURRENT_SCHEMA_VERSION,
            class: character.class || character.classLevels?.[0]?.className || 'Fighter',
            classes: character.classes ||
                character.classLevels?.map((cl) => cl.className) || ['Fighter'],
            level:
                character.level ||
                character.classLevels?.reduce((sum, cl) => sum + cl.level, 0) ||
                1,
            classLevels: character.classLevels || [
                {
                    className: character.class || 'Fighter',
                    level: character.level || 1,
                    subclass: '',
                },
            ],
            skills:
                character.skills && character.skills.length > 0
                    ? character.skills
                    : DEFAULT_SKILLS.map((s) => ({ ...s })),
            toolProficiencies:
                character.toolProficiencies?.map((tool: any) => ({
                    name: tool.name || tool,
                    attribute: tool.attribute || 'DEX',
                    proficient: tool.proficient !== undefined ? tool.proficient : true,
                })) || [],
            diceLogs: character.diceLogs || {},
            deathSuccesses: character.deathSuccesses ?? 0,
            deathFailures: character.deathFailures ?? 0,
            isStable: character.isStable ?? false,
            languages: character.languages || [],
            size: character.size || 'Medium',
            creatureType: character.creatureType || 'Humanoid',
            subrace: character.subrace || '',
            savingThrowProficiencies: character.savingThrowProficiencies || [],
            activeConcentrationSpellId: null,
            inspiration: false,
            feats: character.feats || [],
            currency: normalizeCurrency(character.currency || EMPTY_CURRENCY),
            usedSpellSlots: Array(SPELL_SLOT_LEVELS_COUNT).fill(0),
            usedPactSlots: 0,
            hitDiceUsed: {},
        };

        newCharacter.inventory = newCharacter.inventory.map((item) => ({
            ...item,
            id: item.id || newId('item'),
        }));
        newCharacter = addNaturalWeaponsToCharacter(newCharacter);
        newCharacter = addRacialSpellsToCharacter(newCharacter);
        newCharacter = updateFeatsForCharacter(newCharacter);
        newCharacter = addSubclassSpellsToCharacter(newCharacter);
        newCharacter = recalculateCharacterStats(newCharacter);

        setCharacters((prev) => [...prev, newCharacter]);
        setCurrentCharacterId(newCharacter.id);
    };

    const deleteCharacter = (id: string) => {
        const index = characters.findIndex((c) => c.id === id);
        if (index === -1) return;

        if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);

        const character = characters[index];
        deletedSnapshotRef.current = { character, index };
        setLastDeletedCharacter(character);

        undoTimerRef.current = window.setTimeout(() => {
            deletedSnapshotRef.current = null;
            setLastDeletedCharacter(null);
            undoTimerRef.current = null;
        }, UNDO_TIMEOUT_MS);

        setCharacters((prev) => prev.filter((c) => c.id !== id));
        if (currentCharacterId === id) setCurrentCharacterId(null);
    };

    const undoDeleteCharacter = (): boolean => {
        const snapshot = deletedSnapshotRef.current;
        if (!snapshot) return false;

        if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);

        setCharacters((prev) => {
            const next = [...prev];
            next.splice(Math.min(snapshot.index, next.length), 0, snapshot.character);
            return next;
        });

        deletedSnapshotRef.current = null;
        setLastDeletedCharacter(null);
        return true;
    };

    const restoreQuest = (characterId: string, quest: Quest) => {
        setCharacters((prev) =>
            prev.map((char) => {
                if (char.id !== characterId) return char;
                if (char.quests.some((q) => q.id === quest.id)) return char;
                return { ...char, quests: [...char.quests, quest] };
            })
        );
    };

    return {
        characters,
        currentCharacterId,
        setCurrentCharacterId,
        lastDeletedCharacter,
        undoDeleteCharacter,
        getCharacter,
        updateCharacter,
        addCharacter,
        deleteCharacter,
        restoreQuest,
    };
};
