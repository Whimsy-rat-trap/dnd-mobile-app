import { Character } from '../types/Character';
import { getNaturalWeapons } from './racialFeatures';
import { getRacialSpells } from '../constants/racialSpells';
import { getFeatsForCharacter } from '../constants/feats';
import { getSubclassAlwaysPreparedSpells } from './classSpellUtils';
import { recalculateAC } from './armorUtils';

export const addNaturalWeaponsToCharacter = (character: Character): Character => {
    const naturalWeapons = getNaturalWeapons(character.race, character.subrace);
    if (naturalWeapons.length === 0) return character;

    const filteredInventory = character.inventory.filter((item) => item.type !== 'natural weapon');
    const newNaturalWeapons = naturalWeapons.map((w) => ({
        ...w,
        id: `natural-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    }));
    return { ...character, inventory: [...filteredInventory, ...newNaturalWeapons] };
};

export const addRacialSpellsToCharacter = (character: Character): Character => {
    const racialSpellData = getRacialSpells(character.race, character.subrace);
    if (racialSpellData.length === 0) return character;

    const nonRacialSpells = character.spells.filter((s) => !s.isRacial);
    const newRacialSpells = racialSpellData.map((data, index) => ({
        ...data,
        id: `racial-${Date.now()}-${index}`,
        prepared: true,
        isRacial: true,
        isCustom: false,
        source: 'race' as const,
        requiresConcentration: data.requiresConcentration ?? false,
    }));

    return { ...character, spells: [...nonRacialSpells, ...newRacialSpells] };
};

export const updateFeatsForCharacter = (character: Character): Character => {
    const autoFeats = getFeatsForCharacter(
        character.class,
        character.race,
        character.subrace,
        character.background
    );
    const customFeats = character.feats.filter(
        (f) =>
            f.source === 'custom' ||
            f.source === 'level' ||
            f.source === 'quest' ||
            f.source === 'other'
    );
    const allFeats = [...autoFeats, ...customFeats];
    const uniqueFeats = allFeats.filter(
        (feat, index, self) => index === self.findIndex((f) => f.id === feat.id)
    );
    return { ...character, feats: uniqueFeats };
};

export const addSubclassSpellsToCharacter = (character: Character): Character => {
    const target = new Map<string, { spell: any; sourceClass: string; sourceSubclass: string }>();
    for (const cl of character.classLevels || []) {
        if (!cl.subclass) continue;
        const spells = getSubclassAlwaysPreparedSpells(cl.className, cl.subclass, cl.level);
        for (const spell of spells) {
            const key = spell.name.toLowerCase();
            if (target.has(key)) continue;
            target.set(key, { spell, sourceClass: cl.className, sourceSubclass: cl.subclass });
        }
    }

    const kept: typeof character.spells = [];
    const promote: Map<string, (typeof character.spells)[number]> = new Map();

    for (const s of character.spells) {
        const lower = s.name.toLowerCase();
        if (s.isRacial) {
            kept.push(s);
            target.delete(lower);
            continue;
        }
        if (target.has(lower)) {
            promote.set(lower, s);
            continue;
        }
        if (s.isAlwaysPrepared) continue;
        kept.push(s);
    }

    const rebuilt: typeof character.spells = [];
    for (const [key, { spell, sourceClass, sourceSubclass }] of target) {
        const existing = promote.get(key);
        if (existing) {
            rebuilt.push({
                ...existing,
                prepared: true,
                isAlwaysPrepared: true,
                isMagicalSecret: false,
                source: 'subclass',
            });
        } else {
            rebuilt.push({
                ...spell,
                id: `subclass-${sourceClass}-${sourceSubclass}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                prepared: true,
                isCustom: false,
                isRacial: false,
                isAlwaysPrepared: true,
                source: 'subclass',
                requiresConcentration: spell.requiresConcentration ?? false,
            });
        }
    }

    return { ...character, spells: [...kept, ...rebuilt] };
};

export const recalculateCharacterStats = (character: Character): Character => {
    return { ...character, ac: recalculateAC(character) };
};
