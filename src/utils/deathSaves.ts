import { Character } from '../types/Character';

export const rollDeathSave = (
    character: Character,
    updateCharacter: (id: string, data: Partial<Character>) => void,
    addDiceLog: (id: string, sides: number, result: number) => void
) => {
    if (character.isStable || character.status === 'dead') return;

    const roll = Math.floor(Math.random() * 20) + 1;
    let newSuccesses: number = character.deathSuccesses || 0;
    let newFailures: number = character.deathFailures || 0;
    let newStatus: 'active' | 'dead' | 'archived' = character.status;
    let newIsStable: boolean = character.isStable || false;

    if (roll === 20) {
        updateCharacter(character.id, {
            hp: 1,
            deathSuccesses: 0,
            deathFailures: 0,
            isStable: true,
            status: 'active',
        });
        addDiceLog(character.id, 20, roll);
        return;
    }

    if (roll === 1) {
        newFailures += 2;
    } else if (roll >= 10) {
        newSuccesses += 1;
    } else {
        newFailures += 1;
    }

    if (newSuccesses >= 3) {
        newIsStable = true;
        newSuccesses = 3;
    }
    if (newFailures >= 3) {
        updateCharacter(character.id, {
            deathSuccesses: 3,
            deathFailures: 3,
            isStable: newIsStable,
            status: 'dead',
            died: new Date().toISOString().split('T')[0],
        });
        addDiceLog(character.id, 20, roll);
        return;
    }

    updateCharacter(character.id, {
        deathSuccesses: newSuccesses,
        deathFailures: newFailures,
        isStable: newIsStable,
        status: newStatus,
    });
    addDiceLog(character.id, 20, roll);
};
