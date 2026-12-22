import React, { useState, useEffect, useCallback } from 'react';
import { rollD20, RollMode, D20RollResult } from '../utils/diceUtils';
import './DiceRoller.css';

interface DiceRollerProps {
    sides: number;
    onRoll?: (result: number, rollData?: D20RollResult) => void;
    label?: string;
    disabled?: boolean;
    initialResult?: number;
    autoRoll?: boolean;
    displayOnly?: boolean;
    rerollAvailable?: boolean;
    onRerollRequest?: () => boolean;
    /** d20 only: advantage/disadvantage mode. Ignored for other sides. */
    mode?: RollMode;
}

const DiceRoller: React.FC<DiceRollerProps> = ({
    sides,
    onRoll,
    label,
    disabled,
    initialResult,
    autoRoll,
    displayOnly,
    rerollAvailable,
    onRerollRequest,
    mode = 'normal',
}) => {
    const [result, setResult] = useState<number | null>(initialResult ?? null);
    const [d20Result, setD20Result] = useState<D20RollResult | null>(null);
    const [spinning, setSpinning] = useState(false);

    const performRoll = useCallback(
        (reroll: boolean) => {
            const finalize = () => {
                if (initialResult !== undefined && !reroll) {
                    setResult(initialResult);
                    setSpinning(false);
                    onRoll?.(initialResult);
                    return;
                }
                if (sides === 20 && mode !== 'normal') {
                    const d20Res = rollD20(mode, 0);
                    setD20Result(d20Res);
                    setResult(d20Res.chosen);
                    setSpinning(false);
                    onRoll?.(d20Res.chosen, d20Res);
                    return;
                }
                const res = Math.floor(Math.random() * sides) + 1;
                setResult(res);
                setSpinning(false);
                onRoll?.(res);
            };
            setTimeout(finalize, 800);
        },
        [initialResult, sides, mode, onRoll]
    );

    const roll = useCallback(() => {
        if (spinning || disabled) return;
        setSpinning(true);
        setResult(null);
        setD20Result(null);
        performRoll(false);
    }, [spinning, disabled, performRoll]);

    useEffect(() => {
        if (autoRoll && !spinning && result === null) {
            const timer = setTimeout(() => roll(), 100);
            return () => clearTimeout(timer);
        }
    }, [autoRoll, spinning, result, roll]);

    useEffect(() => {
        if (initialResult !== undefined) setResult(initialResult);
    }, [initialResult]);

    const handleReroll = () => {
        if (!onRerollRequest || spinning || disabled) return;
        const ok = onRerollRequest();
        if (!ok) return;
        if (displayOnly) return;
        setSpinning(true);
        setResult(null);
        setD20Result(null);
        performRoll(true);
    };

    const showBothRolls = sides === 20 && d20Result !== null && mode !== 'normal';
    const altRoll =
        showBothRolls && d20Result
            ? (d20Result.rolls.find((r) => r !== d20Result.chosen) ?? null)
            : null;

    const displayText = result !== null ? result : sides === 20 ? '20' : `D${sides}`;
    const showReroll = Boolean(
        rerollAvailable &&
        onRerollRequest &&
        sides === 20 &&
        result !== null &&
        !spinning &&
        !disabled
    );

    const modeClass = sides === 20 && mode !== 'normal' ? `dice-mode-${mode}` : '';

    return (
        <div className="dice-roller-component">
            {label && <span className="dice-label">{label}</span>}
            {!displayOnly ? (
                <button
                    className={`dice-btn dice-${sides} ${spinning ? 'spinning' : ''} ${modeClass}`}
                    onClick={roll}
                    disabled={spinning || disabled}
                >
                    {showBothRolls && d20Result ? (
                        <span className="dice-pair">
                            <span className="dice-chosen">{d20Result.chosen}</span>
                            {altRoll !== null && <span className="dice-alt">{altRoll}</span>}
                        </span>
                    ) : (
                        <span>{displayText}</span>
                    )}
                </button>
            ) : (
                <div
                    className={`dice-btn dice-${sides} ${spinning ? 'spinning' : ''} ${modeClass}`}
                    style={{ cursor: 'default' }}
                >
                    <span>{displayText}</span>
                </div>
            )}
            {showReroll && (
                <button
                    type="button"
                    className="dice-inspiration-reroll"
                    onClick={handleReroll}
                    title="Reroll with Inspiration"
                >
                    <span className="dice-inspiration-star">✦</span>
                    <span>Reroll</span>
                </button>
            )}
        </div>
    );
};

export default DiceRoller;
