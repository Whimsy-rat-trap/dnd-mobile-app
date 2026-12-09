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

export const mapOpen5eMonsterToCombatant = (monster: Open5eMonster): Combatant => {
    return {
        id: newId('monster'),
        name: monster.name,
        initiative: monster.initiative_bonus, // Use as base modifier
        hp: monster.hit_points,
        maxHp: monster.hit_points,
        ac: monster.armor_class,
        isPlayer: false,
    };
};

export const fetchOpen5eMonsters = async (search: string): Promise<Combatant[]> => {
    const query = new URLSearchParams();
    query.append('name__icontains', search);
    query.append('limit', '20'); // Limit for performance

    const response = await fetch(`${API_BASE}?${query.toString()}`);
    if (!response.ok) {
        throw new Error(`Open5e API error: ${response.status} ${response.statusText}`);
    }

    const data: Open5eResponse = await response.json();
    return data.results.map(mapOpen5eMonsterToCombatant);
};
