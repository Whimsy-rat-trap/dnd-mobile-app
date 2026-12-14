import { Combatant } from '../types/Combat';
import { newId } from '../utils/id';

interface Open5eMonster {
    key: string;
    name: string;
    armor_class: number;
    hit_points: number;
    initiative_bonus: number;
}

interface Open5eResponse {
    count: number;
    results: Open5eMonster[];
}

const API_BASE = 'https://api.open5e.com/v2/creatures/';

export const PAGE_SIZE = 20;

export interface MonsterFetchResult {
    results: Combatant[];
    count: number;
}

export const mapOpen5eMonsterToCombatant = (monster: Open5eMonster): Combatant => {
    return {
        id: newId('monster'),
        name: monster.name,
        initiative: monster.initiative_bonus,
        hp: monster.hit_points,
        maxHp: monster.hit_points,
        ac: monster.armor_class,
        isPlayer: false,
    };
};

export const fetchOpen5eMonsters = async (
    search: string,
    offset = 0,
    limit = PAGE_SIZE
): Promise<MonsterFetchResult> => {
    const query = new URLSearchParams();
    if (search.trim()) query.append('name__icontains', search.trim());
    query.append('limit', String(limit));
    query.append('offset', String(offset));

    const response = await fetch(`${API_BASE}?${query.toString()}`);
    if (!response.ok) {
        throw new Error(`Open5e API error: ${response.status} ${response.statusText}`);
    }

    const data: Open5eResponse = await response.json();
    return {
        results: data.results.map(mapOpen5eMonsterToCombatant),
        count: data.count,
    };
};
