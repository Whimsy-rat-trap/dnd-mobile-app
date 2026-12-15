import { Spell } from '../types/Character';

interface Open5eSpell {
    key: string;
    name: string;
    level: number;
    school: { name: string };
    casting_time: string;
    range_text: string;
    verbal: boolean;
    somatic: boolean;
    material: boolean;
    material_specified: string;
    desc: string;
    concentration: boolean;
    ritual: boolean;
    damage_roll?: string | null;
    damage_types?: { name: string }[];
    classes?: { name: string }[];
}

interface Open5eResponse {
    count: number;
    results: Open5eSpell[];
}

const API_BASE = 'https://api.open5e.com/v2/spells/';

/** Page size for paginated results. */
export const SPELL_PAGE_SIZE = 20;

export interface SpellFetchResult {
    results: Spell[];
    count: number;
}

export const mapOpen5eSpellToSpell = (apiSpell: Open5eSpell): Spell => {
    const components: string[] = [];
    if (apiSpell.verbal) components.push('V');
    if (apiSpell.somatic) components.push('S');
    if (apiSpell.material) components.push(`M (${apiSpell.material_specified || 'material'})`);

    return {
        id: `open5e-${apiSpell.key}`,
        name: apiSpell.name,
        level: apiSpell.level,
        school: apiSpell.school?.name || 'Unknown',
        castingTime: apiSpell.casting_time,
        range: apiSpell.range_text,
        components: components.join(', '),
        description: apiSpell.desc,
        prepared: false,
        isCustom: false,
        requiresConcentration: apiSpell.concentration,
        isRitual: apiSpell.ritual,
        damageRoll: apiSpell.damage_roll || undefined,
        damageType: apiSpell.damage_types?.[0]?.name,
        classes: apiSpell.classes?.map((c) => c.name),
        element: undefined,
    };
};

export const fetchOpen5eSpells = async (
    params: { search?: string; level?: number; school?: string },
    offset = 0,
    limit = SPELL_PAGE_SIZE
): Promise<SpellFetchResult> => {
    const query = new URLSearchParams();
    if (params.search) query.append('name__icontains', params.search);
    if (params.level !== undefined) query.append('level', String(params.level));
    if (params.school) query.append('school__key', params.school.toLowerCase());
    query.append('limit', String(limit));
    query.append('offset', String(offset));

    const response = await fetch(`${API_BASE}?${query.toString()}`);
    if (!response.ok) {
        throw new Error(`Open5e API error: ${response.status} ${response.statusText}`);
    }

    const data: Open5eResponse = await response.json();
    return {
        results: data.results.map(mapOpen5eSpellToSpell),
        count: data.count,
    };
};
