import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Combatant } from '../types/Combat';
import { newId } from '../utils/id';

interface CombatContextType {
    combatants: Combatant[];
    isActive: boolean;
    currentTurnIndex: number;
    round: number;
    startCombat: (initialCombatants: Combatant[]) => void;
    endCombat: () => void;
    nextTurn: () => void;
    updateCombatantHp: (id: string, delta: number) => void;
    removeCombatant: (id: string) => void;
    addCombatant: (combatant: Omit<Combatant, 'id'>) => void;
    updateInitiative: (id: string, initiative: number) => void;
}

const CombatContext = createContext<CombatContextType | undefined>(undefined);
const STORAGE_KEY = 'dnd_combat_state';

export const CombatProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [combatants, setCombatants] = useState<Combatant[]>([]);
    const [isActive, setIsActive] = useState(false);
    const [currentTurnIndex, setCurrentTurnIndex] = useState(0);
    const [round, setRound] = useState(1);

    useEffect(() => {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                setCombatants(parsed.combatants || []);
                setIsActive(parsed.isActive || false);
                setCurrentTurnIndex(parsed.currentTurnIndex || 0);
                setRound(parsed.round || 1);
            } catch (e) {
                console.error('Failed to parse combat state', e);
            }
        }
    }, []);

    useEffect(() => {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ combatants, isActive, currentTurnIndex, round })
        );
    }, [combatants, isActive, currentTurnIndex, round]);

    const startCombat = (initialCombatants: Combatant[]) => {
        const sorted = [...initialCombatants].sort((a, b) => b.initiative - a.initiative);
        setCombatants(sorted);
        setIsActive(true);
        setCurrentTurnIndex(0);
        setRound(1);
    };

    const endCombat = () => {
        setIsActive(false);
        setCombatants([]);
        setCurrentTurnIndex(0);
        setRound(1);
    };

    const nextTurn = () => {
        if (combatants.length === 0) return;
        if (currentTurnIndex + 1 >= combatants.length) {
            setCurrentTurnIndex(0);
            setRound((r) => r + 1);
        } else {
            setCurrentTurnIndex((i) => i + 1);
        }
    };

    const updateCombatantHp = (id: string, delta: number) => {
        setCombatants((prev) =>
            prev.map((c) => {
                if (c.id !== id) return c;

                if (delta < 0) {
                    const damage = -delta;
                    const tempHp = c.tempHp ?? 0;
                    const absorbed = Math.min(tempHp, damage);
                    const newTemp = tempHp - absorbed;
                    const remaining = damage - absorbed;
                    const newHp = Math.max(0, c.hp - remaining);
                    return { ...c, hp: newHp, tempHp: newTemp };
                }

                return { ...c, hp: Math.min(c.maxHp, c.hp + delta) };
            })
        );
    };

    const removeCombatant = (id: string) => {
        setCombatants((prev) => prev.filter((c) => c.id !== id));
    };

    const addCombatant = (combatant: Omit<Combatant, 'id'>) => {
        const newC = { ...combatant, id: newId('combatant') };
        setCombatants((prev) => [...prev, newC].sort((a, b) => b.initiative - a.initiative));
    };

    const updateInitiative = (id: string, initiative: number) => {
        setCombatants((prev) =>
            prev
                .map((c) => (c.id === id ? { ...c, initiative } : c))
                .sort((a, b) => b.initiative - a.initiative)
        );
    };

    return (
        <CombatContext.Provider
            value={{
                combatants,
                isActive,
                currentTurnIndex,
                round,
                startCombat,
                endCombat,
                nextTurn,
                updateCombatantHp,
                removeCombatant,
                addCombatant,
                updateInitiative,
            }}
        >
            {children}
        </CombatContext.Provider>
    );
};

export const useCombat = () => {
    const context = useContext(CombatContext);
    if (!context) throw new Error('useCombat must be used within a CombatProvider');
    return context;
};
