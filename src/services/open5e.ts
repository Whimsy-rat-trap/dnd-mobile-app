import { Spell } from '../types/Character';

// Описываем только те поля, которые нам нужны из ответа API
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

/**
 * Преобразует ответ Open5e API в формат Spell, используемый в приложении.
 */
export const mapOpen5eSpellToSpell = (apiSpell: Open5eSpell): Spell => {
    // Собираем компоненты (V, S, M)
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
        isCustom: false, // Это не кастомное, а импортированное
        requiresConcentration: apiSpell.concentration,
        isRitual: apiSpell.ritual,
        damageRoll: apiSpell.damage_roll || undefined,
        damageType: apiSpell.damage_types?.[0]?.name,
        classes: apiSpell.classes?.map((c) => c.name),
        element: undefined, // Open5e не всегда даёт "element", но даёт "damage_types"
    };
};

/**
 * Загружает список заклинаний с Open5e API.
 * @param params Параметры запроса, например { level: 3, search: 'fire' }
 */
export const fetchOpen5eSpells = async (params: {
    search?: string;
    level?: number;
    school?: string;
}): Promise<Spell[]> => {
    const query = new URLSearchParams();
    if (params.search) query.append('name__icontains', params.search);
    if (params.level !== undefined) query.append('level', String(params.level));
    if (params.school) query.append('school__key', params.school.toLowerCase());

    const response = await fetch(`${API_BASE}?${query.toString()}`);
    if (!response.ok) {
        throw new Error(`Open5e API error: ${response.status} ${response.statusText}`);
    }

    const data: Open5eResponse = await response.json();
    return data.results.map(mapOpen5eSpellToSpell);
};
