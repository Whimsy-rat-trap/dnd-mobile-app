import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useCharacters } from '../context/CharacterContext';
import { useSpells } from '../context/SpellContext';
import { ALL_SPELLS } from '../constants/spells';
import { CASTING_TIMES, COMPONENT_OPTIONS, RANGES, ELEMENTS } from '../constants/spellOptions';
import { DND_CLASSES } from '../constants/classes';
import { PACT_BOON_OPTIONS } from '../constants/eldritchInvocations';
import SpellCard from '../components/SpellCard';
import SearchBar from '../components/SearchBar';
import FilterModal, { FilterField } from '../components/FilterModal';
import Modal from '../components/Modal';
import { getElementFromSpell, SCHOOLS } from '../utils/spellUtils';
import {
    getSpellsAvailableToCharacter,
    getMaxMagicalSecretsForCharacter,
    getUsedMagicalSecretsCount,
    getMagicalSecretsCandidates,
    getWarlockLevel,
    hasPactOfTheTome,
    hasBookOfAncientSecrets,
    hasInvocation,
    getPactOfTomeCantripsUsed,
    getPactOfTomeCantripCandidates,
    canAddPactOfTomeCantrip,
    PACT_OF_TOME_CANTRIP_LIMIT,
    getBookOfAncientSecretsUsed,
    getBookOfAncientSecretsCandidates,
    BOOK_OF_ANCIENT_SECRETS_INITIAL_SLOTS,
    getMaxBookOfAncientSecretsRitualLevel,
} from '../utils/classSpellUtils';
import { Spell } from '../types/Character';
import { fetchOpen5eSpells, SPELL_PAGE_SIZE } from '../services/open5e';
import './SpellsLibrary.css';

type LibraryTab = 'all' | 'available' | 'magical-secrets' | 'pact-of-tome' | 'ancient-secrets';

const SpellsLibrary: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const {
        currentCharacterId,
        getCharacter,
        addSpellToCharacter,
        removeSpellFromCharacter,
        updateCharacter,
        addSpellsToCharacter,
    } = useCharacters();
    const { customSpells, addCustomSpell, updateCustomSpell } = useSpells();
    const character = currentCharacterId ? getCharacter(currentCharacterId) : undefined;

    const [searchQuery, setSearchQuery] = useState('');
    const [showFilterModal, setShowFilterModal] = useState(false);
    const [tab, setTab] = useState<LibraryTab>('all');
    const [filters, setFilters] = useState({
        level: '',
        school: '',
        element: '',
        type: '',
        components: [] as string[],
        concentration: '',
        class: '',
    });

    const [showCreateModal, setShowCreateModal] = useState(false);
    const [editingSpellId, setEditingSpellId] = useState<string | null>(null);
    const [newSpell, setNewSpell] = useState({
        name: '',
        level: 0,
        school: SCHOOLS[0] || 'Abjuration',
        castingTime: CASTING_TIMES[0],
        range: RANGES[0],
        components: [] as string[],
        description: '',
        element: ELEMENTS[0],
    });

    // Open5e Import State
    const [showImportModal, setShowImportModal] = useState(false);
    const [importSearch, setImportSearch] = useState('');
    const [importResults, setImportResults] = useState<Spell[]>([]);
    const [importTotal, setImportTotal] = useState(0);
    const [isImportLoading, setIsImportLoading] = useState(false);
    const [importError, setImportError] = useState<string | null>(null);

    // Сброс таба при смене персонажа
    useEffect(() => {
        if (!character && tab !== 'all') setTab('all');
    }, [character, tab]);

    // Открытие модалки по ?create=true
    useEffect(() => {
        const params = new URLSearchParams(location.search);
        if (params.get('create') === 'true') {
            setShowCreateModal(true);
            navigate('/spells', { replace: true });
        }
    }, [location, navigate]);

    const isWarlock = character ? getWarlockLevel(character) > 0 : false;
    const hasTome = character ? hasPactOfTheTome(character) : false;
    const hasBook = character ? hasBookOfAncientSecrets(character) : false;

    // === Available ===
    const availableSpellNames = useMemo(() => {
        if (!character) return new Set<string>();
        return new Set(getSpellsAvailableToCharacter(character).map((s) => s.name.toLowerCase()));
    }, [character]);

    // === Magical Secrets ===
    const msMax = character ? getMaxMagicalSecretsForCharacter(character) : 0;
    const msUsed = character ? getUsedMagicalSecretsCount(character) : 0;
    const msCandidates = useMemo(() => {
        if (!character || msMax === 0) return new Set<string>();
        return new Set(getMagicalSecretsCandidates(character).map((s) => s.name.toLowerCase()));
    }, [character, msMax]);

    // === Pact of the Tome ===
    const tomeUsed = character ? getPactOfTomeCantripsUsed(character) : 0;
    const tomeCandidates = useMemo(() => {
        if (!character || !hasTome) return new Set<string>();
        return new Set(getPactOfTomeCantripCandidates(character).map((s) => s.name.toLowerCase()));
    }, [character, hasTome]);

    // === Book of Ancient Secrets ===
    const ancientUsed = character ? getBookOfAncientSecretsUsed(character) : 0;
    const ancientMaxLevel = character ? getMaxBookOfAncientSecretsRitualLevel(character) : 0;
    const ancientCandidates = useMemo(() => {
        if (!character || !hasBook) return new Set<string>();
        return new Set(
            getBookOfAncientSecretsCandidates(character).map((s) => s.name.toLowerCase())
        );
    }, [character, hasBook]);

    const handlePactBoonChange = (value: string) => {
        if (!character) return;
        const newBoon = value === '' ? undefined : (value as 'chain' | 'blade' | 'tome');
        const newInvocations =
            newBoon === 'tome'
                ? character.knownInvocations || []
                : (character.knownInvocations || []).filter(
                      (id) => id !== 'book-of-ancient-secrets'
                  );
        updateCharacter(character.id, {
            pactBoon: newBoon,
            knownInvocations: newInvocations,
        });
    };

    const handleToggleBookOfAncientSecrets = () => {
        if (!character) return;
        const current = character.knownInvocations || [];
        const has = current.includes('book-of-ancient-secrets');
        const next = has
            ? current.filter((id) => id !== 'book-of-ancient-secrets')
            : [...current, 'book-of-ancient-secrets'];
        updateCharacter(character.id, { knownInvocations: next });
    };

    const resetForm = () => {
        setNewSpell({
            name: '',
            level: 0,
            school: SCHOOLS[0] || 'Abjuration',
            castingTime: CASTING_TIMES[0],
            range: RANGES[0],
            components: [],
            description: '',
            element: ELEMENTS[0],
        });
        setEditingSpellId(null);
    };

    const handleEditSpell = (spellId: string) => {
        const spell = customSpells.find((s) => s.id === spellId);
        if (!spell) return;
        setEditingSpellId(spellId);
        setNewSpell({
            name: spell.name,
            level: spell.level,
            school: spell.school,
            castingTime: spell.castingTime,
            range: spell.range,
            components: spell.components.split(', ').filter((c) => c.trim() !== ''),
            description: spell.description,
            element: spell.element || ELEMENTS[0],
        });
        setShowCreateModal(true);
    };

    const toggleComponent = (comp: string) => {
        setNewSpell((prev) => {
            const current = prev.components;
            return current.includes(comp)
                ? { ...prev, components: current.filter((c) => c !== comp) }
                : { ...prev, components: [...current, comp] };
        });
    };

    const removeComponent = (comp: string) => {
        setNewSpell((prev) => ({ ...prev, components: prev.components.filter((c) => c !== comp) }));
    };

    const handleFilterChange = (newFilters: Record<string, any>) => {
        setFilters(newFilters as any);
    };

    const filterFields: FilterField[] = [
        {
            key: 'level',
            label: 'Level',
            type: 'select',
            options: [
                { value: '', label: 'All' },
                { value: '0', label: 'Cantrip' },
                ...Array.from({ length: 9 }, (_, i) => ({
                    value: String(i + 1),
                    label: `Level ${i + 1}`,
                })),
            ],
        },
        {
            key: 'school',
            label: 'School',
            type: 'select',
            options: [{ value: '', label: 'All' }, ...SCHOOLS.map((s) => ({ value: s, label: s }))],
        },
        {
            key: 'element',
            label: 'Element',
            type: 'select',
            options: [
                { value: '', label: 'All' },
                ...ELEMENTS.map((e) => ({ value: e, label: e })),
            ],
        },
        {
            key: 'type',
            label: 'Type',
            type: 'select',
            options: [
                { value: '', label: 'All' },
                { value: 'standard', label: 'Standard' },
                { value: 'custom', label: 'Custom' },
            ],
        },
        {
            key: 'components',
            label: 'Components',
            type: 'tags',
            options: COMPONENT_OPTIONS.map((c) => ({ value: c, label: c })),
        },
        {
            key: 'concentration',
            label: 'Concentration',
            type: 'select',
            options: [
                { value: '', label: 'All' },
                { value: 'true', label: 'Requires Concentration' },
                { value: 'false', label: 'Does Not Require' },
            ],
        },
        {
            key: 'class',
            label: 'Class',
            type: 'select',
            options: [
                { value: '', label: 'All' },
                ...DND_CLASSES.map((cls) => ({ value: cls, label: cls })),
            ],
        },
    ];

    const allSpells = [
        ...ALL_SPELLS.map((s, index) => ({
            ...s,
            id: `std-${index}`,
            isCustom: false,
            prepared: false,
        })),
        ...customSpells,
    ];

    const filteredSpells = allSpells.filter((spell) => {
        const matchesSearch =
            spell.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            spell.school.toLowerCase().includes(searchQuery.toLowerCase()) ||
            spell.description.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesLevel = !filters.level || spell.level === Number(filters.level);
        const matchesSchool = !filters.school || spell.school === filters.school;
        const matchesElement =
            !filters.element ||
            (spell.element || getElementFromSpell(spell) || '').toLowerCase() ===
                filters.element.toLowerCase();
        const matchesType =
            !filters.type ||
            (filters.type === 'custom' && spell.isCustom) ||
            (filters.type === 'standard' && !spell.isCustom);
        const matchesComponents =
            filters.components.length === 0 ||
            filters.components.every((comp) => spell.components.includes(comp));
        const matchesConcentration =
            !filters.concentration ||
            (filters.concentration === 'true' && spell.requiresConcentration === true) ||
            (filters.concentration === 'false' && spell.requiresConcentration !== true);
        const matchesClass =
            !filters.class ||
            (spell.classes && spell.classes.includes(filters.class)) ||
            !spell.classes;

        let matchesTab = true;
        if (tab === 'available') {
            matchesTab = !!character && availableSpellNames.has(spell.name.toLowerCase());
        } else if (tab === 'magical-secrets') {
            matchesTab = !!character && msCandidates.has(spell.name.toLowerCase());
        } else if (tab === 'pact-of-tome') {
            matchesTab = !!character && tomeCandidates.has(spell.name.toLowerCase());
        } else if (tab === 'ancient-secrets') {
            matchesTab = !!character && ancientCandidates.has(spell.name.toLowerCase());
        }

        return (
            matchesSearch &&
            matchesLevel &&
            matchesSchool &&
            matchesElement &&
            matchesType &&
            matchesComponents &&
            matchesConcentration &&
            matchesClass &&
            matchesTab
        );
    });

    const handleAddSpell = (
        spellData: any,
        mode: 'normal' | 'magical-secret' | 'pact-of-tome' | 'ancient-secret' = 'normal'
    ) => {
        if (!character) return;
        if (character.spells.some((s) => s.name === spellData.name)) return;

        const base = {
            ...spellData,
            isCustom: spellData.isCustom || false,
            element: spellData.element || undefined,
        };

        if (mode === 'magical-secret') {
            if (msUsed >= msMax) return;
            addSpellToCharacter(character.id, {
                ...base,
                prepared: true,
                isMagicalSecret: true,
                source: 'magical-secrets',
            });
            return;
        }

        if (mode === 'pact-of-tome') {
            if (tomeUsed >= PACT_OF_TOME_CANTRIP_LIMIT) return;
            addSpellToCharacter(character.id, {
                ...base,
                prepared: true,
                isPactOfTome: true,
                source: 'pact-of-tome',
            });
            return;
        }

        if (mode === 'ancient-secret') {
            addSpellToCharacter(character.id, {
                ...base,
                prepared: true,
                isBookOfAncientSecrets: true,
                source: 'book-of-ancient-secrets',
            });
            return;
        }

        addSpellToCharacter(character.id, { ...base, prepared: false });
    };

    const handleRemoveSpell = (spellName: string) => {
        if (!character) return;
        const spell = character.spells.find((s) => s.name === spellName);
        if (spell) removeSpellFromCharacter(character.id, spell.id);
    };

    const handleBack = () => navigate(-1);

    const handleSaveSpell = () => {
        const nameTrimmed = newSpell.name.trim();
        if (!nameTrimmed) {
            alert('Please enter a spell name.');
            return;
        }
        if (!newSpell.description.trim()) {
            alert('Please enter a spell description.');
            return;
        }

        const isEditing = editingSpellId !== null;
        const allSpellNames = [
            ...ALL_SPELLS.map((s) => s.name.toLowerCase()),
            ...customSpells.filter((s) => s.id !== editingSpellId).map((s) => s.name.toLowerCase()),
        ];
        if (allSpellNames.includes(nameTrimmed.toLowerCase())) {
            alert('A spell with this name already exists.');
            return;
        }

        const spellData = {
            name: nameTrimmed,
            level: newSpell.level,
            school: newSpell.school,
            castingTime: newSpell.castingTime,
            range: newSpell.range,
            components: newSpell.components.length > 0 ? newSpell.components.join(', ') : '',
            description: newSpell.description,
            element: newSpell.element === 'None' ? undefined : newSpell.element,
            isCustom: true,
            prepared: false,
        };

        if (isEditing) {
            const { isCustom, prepared, ...updateData } = spellData;
            updateCustomSpell(editingSpellId, updateData);
        } else {
            addCustomSpell(spellData);
        }

        setShowCreateModal(false);
        resetForm();
    };

    // Open5e Handlers
    const runImportSearch = async (offset: number, append: boolean) => {
        setIsImportLoading(true);
        setImportError(null);
        try {
            const { results, count } = await fetchOpen5eSpells({ search: importSearch }, offset);
            setImportTotal(count);
            setImportResults((prev) => (append ? [...prev, ...results] : results));
        } catch (err) {
            setImportError(err instanceof Error ? err.message : 'Failed to fetch spells');
        } finally {
            setIsImportLoading(false);
        }
    };

    const handleImportSearch = () => runImportSearch(0, false);

    const handleLoadMore = () => runImportSearch(importResults.length, true);

    const handleImportSpells = (spellsToImport: Spell[]) => {
        if (!character) return;
        addSpellsToCharacter(character.id, spellsToImport);
        setShowImportModal(false);
        setImportResults([]);
        setImportTotal(0);
        setImportSearch('');
    };

    const hasMore = importResults.length < importTotal;

    return (
        <div className="sl-page">
            <header className="sl-header">
                <button className="sl-back-btn" onClick={handleBack}>
                    <svg
                        width="20"
                        height="20"
                        viewBox="0 0 20 20"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                    >
                        <path
                            d="M17.5 10C17.5 10.1658 17.4342 10.3247 17.3169 10.4419C17.1997 10.5592 17.0408 10.625 16.875 10.625H4.6336L9.19219 15.1828C9.25026 15.2409 9.29632 15.3098 9.32775 15.3857C9.35918 15.4616 9.37535 15.5429 9.37535 15.625C9.37535 15.7071 9.35918 15.7884 9.32775 15.8643C9.29632 15.9402 9.25026 16.0091 9.19219 16.0672C9.13412 16.1253 9.06518 16.1713 8.98931 16.2027C8.91344 16.2342 8.83213 16.2503 8.75 16.2503C8.66788 16.2503 8.58656 16.2342 8.51069 16.2027C8.43482 16.1713 8.36588 16.1253 8.30782 16.0672L2.68282 10.4422C2.62471 10.3841 2.57861 10.3152 2.54715 10.2393C2.5157 10.1635 2.49951 10.0821 2.49951 10C2.49951 9.91787 2.5157 9.83654 2.54715 9.76066C2.57861 9.68479 2.62471 9.61586 2.68282 9.55781L8.30782 3.93281C8.42509 3.81554 8.58415 3.74965 8.75 3.74965C8.91586 3.74965 9.07492 3.81554 9.19219 3.93281C9.30947 4.05009 9.37535 4.20915 9.37535 4.375C9.37535 4.54085 9.30947 4.69991 9.19219 4.81719L4.6336 9.375H16.875C17.0408 9.375 17.1997 9.44085 17.3169 9.55806C17.4342 9.67527 17.5 9.83424 17.5 10Z"
                            fill="#9CA3AF"
                        />
                    </svg>
                </button>
                <div className="sl-header-info">
                    <div className="sl-title">Spells Library</div>
                    <div className="sl-subtitle">
                        {character
                            ? `Adding to ${character.name}`
                            : 'Select a character to add spells'}
                    </div>
                </div>
                <div className="sl-header-actions">
                    <button
                        className="sl-btn-import"
                        onClick={() => setShowImportModal(true)}
                        disabled={!character}
                        title={!character ? 'Select a character first' : 'Import from Open5e'}
                    >
                        Import from Open5e
                    </button>
                    <button
                        className="sl-btn-create-spell"
                        onClick={() => {
                            resetForm();
                            setShowCreateModal(true);
                        }}
                    >
                        + Create Spell
                    </button>
                </div>
            </header>

            <div className="sl-content">
                <SearchBar
                    value={searchQuery}
                    onChange={setSearchQuery}
                    placeholder="Search spells..."
                    onFilterClick={() => setShowFilterModal(true)}
                />

                {/* Warlock Configuration (Pact Boon + Book of Ancient Secrets invocation) */}
                {character && isWarlock && (
                    <div className="sl-warlock-options">
                        <div className="sl-warlock-title">Warlock Options</div>
                        <div className="sl-warlock-row">
                            <label className="sl-warlock-label">Pact Boon:</label>
                            <select
                                className="sl-warlock-select"
                                value={character.pactBoon || ''}
                                onChange={(e) => handlePactBoonChange(e.target.value)}
                            >
                                <option value="">— None —</option>
                                {PACT_BOON_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                        {character.pactBoon === 'tome' && getWarlockLevel(character) >= 3 && (
                            <label className="sl-warlock-checkbox">
                                <input
                                    type="checkbox"
                                    checked={hasInvocation(character, 'book-of-ancient-secrets')}
                                    onChange={handleToggleBookOfAncientSecrets}
                                />
                                <span>Book of Ancient Secrets (invocation)</span>
                            </label>
                        )}
                    </div>
                )}

                {/* Tabs */}
                <div className="sl-availability-toggle sl-tabs">
                    <button
                        type="button"
                        className={`sl-avail-btn ${tab === 'all' ? 'sl-avail-active' : ''}`}
                        onClick={() => setTab('all')}
                    >
                        All Spells
                    </button>
                    <button
                        type="button"
                        className={`sl-avail-btn ${tab === 'available' ? 'sl-avail-active' : ''}`}
                        onClick={() => setTab('available')}
                        disabled={!character}
                    >
                        Available{character ? ` to ${character.name}` : ''}
                    </button>
                    {msMax > 0 && (
                        <button
                            type="button"
                            className={`sl-avail-btn sl-avail-secrets ${tab === 'magical-secrets' ? 'sl-avail-active' : ''}`}
                            onClick={() => setTab('magical-secrets')}
                        >
                            Magical Secrets ({msUsed}/{msMax})
                        </button>
                    )}
                    {hasTome && (
                        <button
                            type="button"
                            className={`sl-avail-btn sl-avail-tome ${tab === 'pact-of-tome' ? 'sl-avail-active' : ''}`}
                            onClick={() => setTab('pact-of-tome')}
                        >
                            Tome Cantrips ({tomeUsed}/{PACT_OF_TOME_CANTRIP_LIMIT})
                        </button>
                    )}
                    {hasBook && (
                        <button
                            type="button"
                            className={`sl-avail-btn sl-avail-ancient ${tab === 'ancient-secrets' ? 'sl-avail-active' : ''}`}
                            onClick={() => setTab('ancient-secrets')}
                        >
                            Ancient Secrets ({ancientUsed})
                        </button>
                    )}
                </div>

                {tab === 'ancient-secrets' && (
                    <div className="sl-ancient-info">
                        Rituals (level ≤ {ancientMaxLevel}). {BOOK_OF_ANCIENT_SECRETS_INITIAL_SLOTS}{' '}
                        initial are free; more can be inscribed from scrolls found during
                        adventures.
                    </div>
                )}

                <div className="sl-list">
                    {filteredSpells.map((spell) => {
                        const bookSpell = character?.spells.find((s) => s.name === spell.name);
                        const inBook = !!bookSpell;
                        const isCustom = spell.isCustom || false;

                        // Определяем, как это заклинание можно добавить в текущем табе
                        let addMode:
                            'normal' | 'magical-secret' | 'pact-of-tome' | 'ancient-secret' =
                            'normal';
                        let canAdd = !!character && !inBook;

                        if (tab === 'magical-secrets') {
                            canAdd = msUsed < msMax && msCandidates.has(spell.name.toLowerCase());
                            addMode = 'magical-secret';
                        } else if (tab === 'pact-of-tome') {
                            const { can } = canAddPactOfTomeCantrip(character!);
                            canAdd = can && tomeCandidates.has(spell.name.toLowerCase());
                            addMode = 'pact-of-tome';
                        } else if (tab === 'ancient-secrets') {
                            canAdd = ancientCandidates.has(spell.name.toLowerCase());
                            addMode = 'ancient-secret';
                        } else if (tab === 'available') {
                            canAdd = !!character && !inBook;
                        }

                        return (
                            <SpellCard
                                key={spell.id}
                                spell={spell}
                                showAddButton={canAdd}
                                onAdd={() => handleAddSpell(spell, addMode)}
                                showRemoveButton={
                                    !!character && inBook && !bookSpell?.isAlwaysPrepared
                                }
                                onRemove={() => handleRemoveSpell(spell.name)}
                                isCustom={isCustom}
                                showEdit={isCustom}
                                onEdit={() => handleEditSpell(spell.id)}
                                requiresConcentration={spell.requiresConcentration || false}
                                showAttackButton={false}
                            />
                        );
                    })}
                </div>

                {tab === 'magical-secrets' && msUsed >= msMax && (
                    <div className="sl-limit-notice">
                        All {msMax} Magical Secrets used. Remove one to swap.
                    </div>
                )}
                {tab === 'pact-of-tome' && tomeUsed >= PACT_OF_TOME_CANTRIP_LIMIT && (
                    <div className="sl-limit-notice sl-limit-tome">
                        All 3 Pact of the Tome cantrips chosen. Remove one to swap.
                    </div>
                )}
                {tab === 'ancient-secrets' &&
                    ancientUsed > BOOK_OF_ANCIENT_SECRETS_INITIAL_SLOTS && (
                        <div className="sl-limit-notice sl-limit-ancient">
                            You have more than the initial 2 rituals — ensure your DM allowed those
                            from scrolls.
                        </div>
                    )}
            </div>

            {showFilterModal && (
                <FilterModal
                    isOpen={showFilterModal}
                    onClose={() => setShowFilterModal(false)}
                    filters={filters}
                    onFilterChange={handleFilterChange}
                    fields={filterFields}
                    onReset={() =>
                        setFilters({
                            level: '',
                            school: '',
                            element: '',
                            type: '',
                            components: [],
                            concentration: '',
                            class: '',
                        })
                    }
                    title="Filter Spells"
                />
            )}

            <Modal
                isOpen={showCreateModal}
                onClose={() => {
                    setShowCreateModal(false);
                    resetForm();
                }}
            >
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        handleSaveSpell();
                    }}
                >
                    <h3>{editingSpellId ? 'Edit Custom Spell' : 'Create Custom Spell'}</h3>
                    <div className="sl-create-form">
                        <div className="sl-form-group">
                            <label>Spell Name *</label>
                            <input
                                type="text"
                                value={newSpell.name}
                                onChange={(e) => setNewSpell({ ...newSpell, name: e.target.value })}
                                placeholder="Enter spell name"
                            />
                        </div>
                        <div className="sl-form-group">
                            <label>Level</label>
                            <select
                                value={newSpell.level}
                                onChange={(e) =>
                                    setNewSpell({ ...newSpell, level: Number(e.target.value) })
                                }
                            >
                                {Array.from({ length: 10 }, (_, i) => i).map((lvl) => (
                                    <option key={lvl} value={lvl}>
                                        {lvl === 0 ? 'Cantrip' : `Level ${lvl}`}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="sl-form-group">
                            <label>School</label>
                            <select
                                value={newSpell.school}
                                onChange={(e) =>
                                    setNewSpell({ ...newSpell, school: e.target.value })
                                }
                            >
                                {SCHOOLS.map((s) => (
                                    <option key={s} value={s}>
                                        {s}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="sl-form-group">
                            <label>Casting Time</label>
                            <select
                                value={newSpell.castingTime}
                                onChange={(e) =>
                                    setNewSpell({ ...newSpell, castingTime: e.target.value })
                                }
                            >
                                {CASTING_TIMES.map((t) => (
                                    <option key={t} value={t}>
                                        {t}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="sl-form-group">
                            <label>Range</label>
                            <select
                                value={newSpell.range}
                                onChange={(e) =>
                                    setNewSpell({ ...newSpell, range: e.target.value })
                                }
                            >
                                {RANGES.map((r) => (
                                    <option key={r} value={r}>
                                        {r}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="sl-form-group">
                            <label>Components</label>
                            <div className="sl-component-selector">
                                <div className="sl-component-tags">
                                    {newSpell.components.map((comp) => (
                                        <span key={comp} className="sl-component-tag">
                                            {comp}
                                            <button
                                                type="button"
                                                className="sl-component-remove"
                                                onClick={() => removeComponent(comp)}
                                            >
                                                ✕
                                            </button>
                                        </span>
                                    ))}
                                </div>
                                <div className="sl-component-options">
                                    {COMPONENT_OPTIONS.map((comp) => (
                                        <button
                                            key={comp}
                                            type="button"
                                            className={`sl-component-option-btn ${newSpell.components.includes(comp) ? 'sl-active' : ''}`}
                                            onClick={() => toggleComponent(comp)}
                                        >
                                            {comp}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                        <div className="sl-form-group">
                            <label>Element</label>
                            <select
                                value={newSpell.element}
                                onChange={(e) =>
                                    setNewSpell({ ...newSpell, element: e.target.value })
                                }
                            >
                                {ELEMENTS.map((el) => (
                                    <option key={el} value={el}>
                                        {el}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="sl-form-group">
                            <label>Description *</label>
                            <textarea
                                value={newSpell.description}
                                onChange={(e) =>
                                    setNewSpell({ ...newSpell, description: e.target.value })
                                }
                                placeholder="Enter spell description"
                                rows={3}
                            />
                        </div>
                    </div>
                    <div className="modal-actions">
                        <button
                            type="button"
                            className="modal-btn cancel"
                            onClick={() => {
                                setShowCreateModal(false);
                                resetForm();
                            }}
                        >
                            Cancel
                        </button>
                        <button type="submit" className="modal-btn apply">
                            {editingSpellId ? 'Update' : 'Create'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Open5e Import Modal */}
            <Modal isOpen={showImportModal} onClose={() => setShowImportModal(false)}>
                <div className="sl-import-modal-content">
                    <h3>Import Spells from Open5e (SRD)</h3>
                    <div className="sl-import-search">
                        <input
                            type="text"
                            placeholder="Search spells (e.g., fireball)"
                            value={importSearch}
                            onChange={(e) => setImportSearch(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleImportSearch()}
                        />
                        <button onClick={handleImportSearch} disabled={isImportLoading}>
                            {isImportLoading ? 'Searching...' : 'Search'}
                        </button>
                    </div>
                    {importError && <div className="sl-import-error">{importError}</div>}
                    <Modal isOpen={showImportModal} onClose={() => setShowImportModal(false)}>
                        <div className="sl-import-modal-content">
                            <h3>Import Spells from Open5e (SRD)</h3>
                            <div className="sl-import-search">
                                <input
                                    type="text"
                                    placeholder="Search spells (e.g., fireball)"
                                    value={importSearch}
                                    onChange={(e) => setImportSearch(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && handleImportSearch()}
                                />
                                <button onClick={handleImportSearch} disabled={isImportLoading}>
                                    {isImportLoading ? '...' : 'Search'}
                                </button>
                            </div>
                            {importError && <div className="sl-import-error">{importError}</div>}
                            {importResults.length > 0 && (
                                <div className="sl-import-count">
                                    Showing {importResults.length} of {importTotal}
                                </div>
                            )}
                            <div className="sl-import-results">
                                {importResults.length === 0 && !isImportLoading && (
                                    <p className="sl-import-empty">
                                        {importSearch
                                            ? 'No spells found.'
                                            : 'Enter a search term to find spells.'}
                                    </p>
                                )}
                                {importResults.map((spell) => (
                                    <div key={spell.id} className="sl-import-item">
                                        <div className="sl-import-item-info">
                                            <span className="sl-import-item-name">
                                                {spell.name}
                                            </span>
                                            <span className="sl-import-item-level">
                                                {spell.level === 0
                                                    ? 'Cantrip'
                                                    : `Level ${spell.level}`}
                                            </span>
                                        </div>
                                        <button
                                            className="sl-import-add-btn"
                                            onClick={() => handleImportSpells([spell])}
                                        >
                                            Import
                                        </button>
                                    </div>
                                ))}
                            </div>
                            {hasMore && !isImportLoading && (
                                <button className="sl-import-more" onClick={handleLoadMore}>
                                    Load{' '}
                                    {Math.min(SPELL_PAGE_SIZE, importTotal - importResults.length)}{' '}
                                    more
                                </button>
                            )}
                        </div>
                    </Modal>
                </div>
            </Modal>
        </div>
    );
};

export default SpellsLibrary;
