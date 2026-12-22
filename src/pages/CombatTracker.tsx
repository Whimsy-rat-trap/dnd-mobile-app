import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCombat } from '../context/CombatContext';
import { useCharacters } from '../context/CharacterContext';
import { getModifier } from '../utils/characterUtils';
import { fetchOpen5eMonsters, PAGE_SIZE } from '../services/open5eMonsters';
import { Combatant } from '../types/Combat';
import Modal from '../components/Modal';
import './CombatTracker.css';

const CombatTracker: React.FC = () => {
    const navigate = useNavigate();
    const {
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
    } = useCombat();

    const { currentCharacterId, getCharacter } = useCharacters();

    const [showAddModal, setShowAddModal] = useState(false);
    const [newMonster, setNewMonster] = useState({ name: '', hp: 10, ac: 10, initiative: 10 });

    // Open5e states
    const [showImportModal, setShowImportModal] = useState(false);
    const [importSearch, setImportSearch] = useState('');
    const [importResults, setImportResults] = useState<Combatant[]>([]);
    const [importTotal, setImportTotal] = useState(0);
    const [isImportLoading, setIsImportLoading] = useState(false);
    const [importError, setImportError] = useState<string | null>(null);

    const character = currentCharacterId ? getCharacter(currentCharacterId) : undefined;

    const handleAddCharacter = () => {
        if (!character) return;
        const dexMod = getModifier(character.abilities.dex);
        const initRoll = Math.floor(Math.random() * 20) + 1;
        addCombatant({
            name: character.name,
            initiative: initRoll + dexMod,
            hp: character.hp,
            maxHp: character.maxHp,
            tempHp: character.tempHp || 0,
            ac: character.ac || 10,
            isPlayer: true,
            characterId: character.id,
        });
        setShowAddModal(false);
    };

    const handleAddMonster = () => {
        addCombatant({
            name: newMonster.name || 'Monster',
            initiative: newMonster.initiative,
            hp: newMonster.hp,
            maxHp: newMonster.hp,
            ac: newMonster.ac,
            isPlayer: false,
        });
        setShowAddModal(false);
        setNewMonster({ name: '', hp: 10, ac: 10, initiative: 10 });
    };

    const runImportSearch = async (offset: number, append: boolean) => {
        setIsImportLoading(true);
        setImportError(null);
        if (!append) {
            // Clears stale results while loading a fresh ones
            setImportResults([]);
            setImportTotal(0);
        }
        try {
            const { results, count } = await fetchOpen5eMonsters(importSearch, offset);
            setImportTotal(count);
            setImportResults((prev) => (append ? [...prev, ...results] : results));
        } catch (err) {
            setImportError(err instanceof Error ? err.message : 'Failed to fetch monsters');
        } finally {
            setIsImportLoading(false);
        }
    };

    const handleImportSearch = () => runImportSearch(0, false);
    const handleLoadMore = () => runImportSearch(importResults.length, true);

    const handleImportMonster = (monster: Combatant) => {
        addCombatant({
            name: monster.name,
            initiative: monster.initiative,
            hp: monster.hp,
            maxHp: monster.maxHp,
            ac: monster.ac,
            isPlayer: false,
        });
        setShowImportModal(false);
        setImportResults([]);
        setImportTotal(0);
        setImportSearch('');
    };

    const hasMore = importResults.length < importTotal;

    return (
        <div className="ct-page">
            <header className="ct-header">
                <button className="ct-back-btn" onClick={() => navigate('/dashboard')}>
                    ←
                </button>
                <div className="ct-title">Combat Tracker</div>
                {isActive && <div className="ct-round">Round {round}</div>}
            </header>

            <div className="ct-content">
                {!isActive ? (
                    <div className="ct-setup">
                        <h3>Setup Combat</h3>
                        <p>Add combatants to begin.</p>
                        <button className="ct-add-btn" onClick={() => setShowAddModal(true)}>
                            + Add Combatant
                        </button>

                        {combatants.length > 0 && (
                            <div className="ct-list">
                                {combatants.map((c) => (
                                    <div key={c.id} className="ct-item">
                                        <span>{c.name}</span>
                                        <div className="ct-item-info">
                                            <span>
                                                Init: {c.initiative} · HP: {c.hp}
                                                {(c.tempHp ?? 0) > 0 && (
                                                    <span className="ct-temp-hp"> +{c.tempHp}</span>
                                                )}
                                                /{c.maxHp}
                                            </span>
                                            <button
                                                className="ct-remove-btn"
                                                onClick={() => removeCombatant(c.id)}
                                            >
                                                ✕
                                            </button>
                                        </div>
                                    </div>
                                ))}
                                <button
                                    className="ct-start-btn"
                                    onClick={() => startCombat(combatants)}
                                >
                                    Start Combat
                                </button>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="ct-active-list">
                        {combatants.map((c, idx) => (
                            <div
                                key={c.id}
                                className={`ct-item ${idx === currentTurnIndex ? 'ct-active-turn' : ''}`}
                            >
                                <div className="ct-item-info">
                                    <div className="ct-item-name">
                                        {c.name} {c.isPlayer && '(PC)'}
                                    </div>
                                    <div className="ct-item-stats">
                                        Init: {c.initiative} | AC: {c.ac}
                                    </div>
                                </div>
                                <div className="ct-item-hp">
                                    <button onClick={() => updateCombatantHp(c.id, -5)}>-5</button>
                                    <span>
                                        {c.hp}
                                        {(c.tempHp ?? 0) > 0 && (
                                            <span className="ct-temp-hp"> +{c.tempHp}</span>
                                        )}
                                        {' / '}
                                        {c.maxHp}
                                    </span>
                                    <button onClick={() => updateCombatantHp(c.id, 5)}>+5</button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {isActive && (
                <div className="ct-footer">
                    <button className="ct-end-btn" onClick={endCombat}>
                        End Combat
                    </button>
                    <button className="ct-next-btn" onClick={nextTurn}>
                        Next Turn
                    </button>
                </div>
            )}

            {/* Manual Add Modal */}
            <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)}>
                <div className="ct-modal">
                    <h3>Add Combatant</h3>
                    {character && (
                        <button type="button" className="ct-modal-btn" onClick={handleAddCharacter}>
                            Add {character.name} (Roll Init)
                        </button>
                    )}

                    <div className="ct-divider">OR Add Monster</div>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            handleAddMonster();
                        }}
                    >
                        <input
                            placeholder="Name"
                            value={newMonster.name}
                            onChange={(e) => setNewMonster({ ...newMonster, name: e.target.value })}
                        />
                        <div className="ct-row">
                            <input
                                type="number"
                                placeholder="HP"
                                value={newMonster.hp}
                                onChange={(e) =>
                                    setNewMonster({ ...newMonster, hp: Number(e.target.value) })
                                }
                            />
                            <input
                                type="number"
                                placeholder="AC"
                                value={newMonster.ac}
                                onChange={(e) =>
                                    setNewMonster({ ...newMonster, ac: Number(e.target.value) })
                                }
                            />
                            <input
                                type="number"
                                placeholder="Init"
                                value={newMonster.initiative}
                                onChange={(e) =>
                                    setNewMonster({
                                        ...newMonster,
                                        initiative: Number(e.target.value),
                                    })
                                }
                            />
                        </div>
                        <button type="submit" className="ct-modal-btn apply">
                            Add Monster
                        </button>
                    </form>
                    <button
                        type="button"
                        className="ct-modal-btn"
                        onClick={() => setShowImportModal(true)}
                        style={{
                            marginTop: '8px',
                            background: 'transparent',
                            border: '1px solid var(--color-primary)',
                        }}
                    >
                        Search Open5e Bestiary
                    </button>
                </div>
            </Modal>

            {/* Open5e Import Modal */}
            <Modal isOpen={showImportModal} onClose={() => setShowImportModal(false)}>
                <div className="ct-import-modal">
                    <h3>Import Monsters from Open5e</h3>
                    <div className="ct-import-search">
                        <input
                            type="text"
                            placeholder="Search monsters (e.g., goblin)"
                            value={importSearch}
                            onChange={(e) => setImportSearch(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleImportSearch()}
                            disabled={isImportLoading}
                        />
                        <button onClick={handleImportSearch} disabled={isImportLoading}>
                            {isImportLoading ? (
                                <>
                                    <span className="ct-spinner" /> Searching...
                                </>
                            ) : (
                                'Search'
                            )}
                        </button>
                    </div>
                    {importError && <div className="ct-import-error">{importError}</div>}
                    {importResults.length > 0 && !isImportLoading && (
                        <div className="ct-import-count">
                            Found {importTotal} monster{importTotal === 1 ? '' : 's'} · showing{' '}
                            {importResults.length}
                        </div>
                    )}
                    <div className="ct-import-results">
                        {isImportLoading && importResults.length === 0 && (
                            <p className="ct-import-empty">Searching…</p>
                        )}
                        {importResults.length === 0 && !isImportLoading && (
                            <p className="ct-import-empty">
                                {importSearch
                                    ? 'No monsters found.'
                                    : 'Enter a search term to find monsters.'}
                            </p>
                        )}
                        {importResults.map((monster) => (
                            <div key={monster.id} className="ct-import-item">
                                <div className="ct-import-item-info">
                                    <span className="ct-import-item-name">{monster.name}</span>
                                    <span className="ct-import-item-stats">
                                        HP: {monster.hp} | AC: {monster.ac}
                                    </span>
                                </div>
                                <button
                                    className="ct-import-add-btn"
                                    onClick={() => handleImportMonster(monster)}
                                >
                                    Add
                                </button>
                            </div>
                        ))}
                    </div>
                    {hasMore && !isImportLoading && (
                        <button className="ct-import-more" onClick={handleLoadMore}>
                            Load {Math.min(PAGE_SIZE, importTotal - importResults.length)} more
                        </button>
                    )}
                </div>
            </Modal>
        </div>
    );
};

export default CombatTracker;
