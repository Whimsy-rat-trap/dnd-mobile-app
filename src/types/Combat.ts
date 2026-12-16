export interface Combatant {
    id: string;
    name: string;
    initiative: number;
    hp: number;
    maxHp: number;
    tempHp?: number;
    ac: number;
    isPlayer: boolean;
    characterId?: string;
}
