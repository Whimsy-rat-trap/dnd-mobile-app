import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useCharacters } from '../../context/CharacterContext';
import SearchBar from '../SearchBar';
import FilterModal, { FilterField } from '../FilterModal';
import CharacterSelectCard from './CharacterSelectCard';
import CreateModePopup from '../CreateModePopup';
import UndoToast from '../UndoToast';
import { DND_CLASSES } from '../../constants/classes';
import { DND_RACES } from '../../constants/races';
import { SUBCLASSES } from '../../constants/subclasses';
import { MAX_CHARACTER_LEVEL } from '../../constants/gameRules';

const CharacterSelectionView: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const {
        characters,
        setCurrentCharacterId,
        deleteCharacter,
        undoDeleteCharacter,
        lastDeletedCharacter,
    } = useCharacters();

    const safeCharacters = useMemo(() => (characters || []).filter((c) => c != null), [characters]);

    const [showCreatePopup, setShowCreatePopup] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [showFilterModal, setShowFilterModal] = useState(false);

    const [filters, setFilters] = useState({
        class: '',
        subclass: '',
        race: '',
        subrace: '',
        level: { min: 1, max: MAX_CHARACTER_LEVEL },
        alive: 'all' as 'all' | 'alive' | 'dead',
        createdAfter: '',
        createdBefore: '',
        lastUsedAfter: '',
        lastUsedBefore: '',
        status: 'all' as 'all' | 'active' | 'archived',
    });

    useEffect(() => {
        const params = new URLSearchParams(location.search);
        if (params.get('create') === 'true') {
            setShowCreatePopup(true);
            navigate('/dashboard', { replace: true });
        }
    }, [location, navigate]);

    const handleFilterChange = (newFilters: Record<string, any>) => {
        if (newFilters.class !== filters.class) newFilters.subclass = '';
        setFilters(newFilters as any);
    };

    const filterFields: FilterField[] = useMemo(() => {
        let subclassOptions: { value: string; label: string }[] = [{ value: '', label: 'All' }];
        if (filters.class && SUBCLASSES[filters.class]) {
            subclassOptions = [
                ...subclassOptions,
                ...SUBCLASSES[filters.class].map((s) => ({ value: s, label: s })),
            ];
        }
        const subraceOptions = Array.from(
            new Set(safeCharacters.flatMap((c) => (c && c.subrace ? [c.subrace] : [])))
        ).map((s) => ({ value: s, label: s }));

        return [
            {
                key: 'class',
                label: 'Class',
                type: 'select',
                options: [
                    { value: '', label: 'All' },
                    ...DND_CLASSES.map((c) => ({ value: c, label: c })),
                ],
            },
            { key: 'subclass', label: 'Subclass', type: 'select', options: subclassOptions },
            {
                key: 'race',
                label: 'Race',
                type: 'select',
                options: [
                    { value: '', label: 'All' },
                    ...DND_RACES.map((r) => ({ value: r, label: r })),
                ],
            },
            {
                key: 'subrace',
                label: 'Subrace',
                type: 'select',
                options: [{ value: '', label: 'All' }, ...subraceOptions],
            },
            { key: 'level', label: 'Level Range', type: 'range', min: 1, max: MAX_CHARACTER_LEVEL },
            {
                key: 'alive',
                label: 'Alive',
                type: 'select',
                options: [
                    { value: 'all', label: 'All' },
                    { value: 'alive', label: 'Alive' },
                    { value: 'dead', label: 'Dead' },
                ],
            },
            { key: 'createdAfter', label: 'Created After', type: 'date' },
            { key: 'createdBefore', label: 'Created Before', type: 'date' },
            { key: 'lastUsedAfter', label: 'Last Used After', type: 'date' },
            { key: 'lastUsedBefore', label: 'Last Used Before', type: 'date' },
            {
                key: 'status',
                label: 'Status',
                type: 'select',
                options: [
                    { value: 'all', label: 'All' },
                    { value: 'active', label: 'Active' },
                    { value: 'archived', label: 'Archived' },
                ],
            },
        ];
    }, [filters.class, safeCharacters]);

    const filteredCharacters = useMemo(() => {
        return safeCharacters.filter((char) => {
            if (!char) return false;
            const matchesSearch = char.name.toLowerCase().includes(searchQuery.toLowerCase());
            const matchesClass =
                !filters.class ||
                char.class === filters.class ||
                (char.classes && char.classes.includes(filters.class));
            const matchesSubclass = !filters.subclass || char.subclass === filters.subclass;
            const matchesRace = !filters.race || char.race === filters.race;
            const matchesSubrace = !filters.subrace || char.subrace === filters.subrace;
            const matchesLevel =
                char.level >= (filters.level?.min || 1) &&
                char.level <= (filters.level?.max || MAX_CHARACTER_LEVEL);
            const matchesAlive =
                filters.alive === 'all' ||
                (filters.alive === 'alive' && char.status !== 'dead') ||
                (filters.alive === 'dead' && char.status === 'dead');
            const matchesCreatedAfter =
                !filters.createdAfter || new Date(char.created) >= new Date(filters.createdAfter);
            const matchesCreatedBefore =
                !filters.createdBefore || new Date(char.created) <= new Date(filters.createdBefore);
            const matchesLastUsedAfter =
                !filters.lastUsedAfter ||
                new Date(char.lastUsed) >= new Date(filters.lastUsedAfter);
            const matchesLastUsedBefore =
                !filters.lastUsedBefore ||
                new Date(char.lastUsed) <= new Date(filters.lastUsedBefore);
            const matchesStatus = filters.status === 'all' || char.status === filters.status;
            return (
                matchesSearch &&
                matchesClass &&
                matchesSubclass &&
                matchesRace &&
                matchesSubrace &&
                matchesLevel &&
                matchesAlive &&
                matchesCreatedAfter &&
                matchesCreatedBefore &&
                matchesLastUsedAfter &&
                matchesLastUsedBefore &&
                matchesStatus
            );
        });
    }, [safeCharacters, searchQuery, filters]);

    const handleDeleteCharacter = (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        deleteCharacter(id);
    };

    return (
        <div className="db-page">
            <div className="db-header">
                <div className="db-header-top">
                    <span className="db-title">Arcane Realms</span>
                    <button
                        className="db-back-to-hub-btn"
                        onClick={() => navigate('/hub')}
                        title="Back to Hub"
                    >
                        ← Hub
                    </button>
                </div>
                <div className="db-subtitle">Select a character to begin</div>
            </div>
            <div className="db-dashboard-content">
                <SearchBar
                    value={searchQuery}
                    onChange={setSearchQuery}
                    placeholder="Search characters..."
                    onFilterClick={() => setShowFilterModal(true)}
                />
                <div className="db-character-select-grid">
                    {filteredCharacters.map((char) => {
                        const needsDeathSave =
                            char.hp === 0 && char.status !== 'dead' && !char.isStable;
                        return (
                            <CharacterSelectCard
                                key={char.id}
                                character={char}
                                onClick={() => setCurrentCharacterId(char.id)}
                                needsDeathSave={needsDeathSave}
                                onDelete={(e) => handleDeleteCharacter(char.id, e)}
                            />
                        );
                    })}
                    <div
                        className="db-character-select-card db-add-card"
                        onClick={() => setShowCreatePopup(true)}
                        style={{ cursor: 'pointer' }}
                    >
                        <div className="db-add-card-content">
                            <svg
                                width="24"
                                height="24"
                                viewBox="0 0 24 24"
                                fill="none"
                                xmlns="http://www.w3.org/2000/svg"
                            >
                                <path
                                    d="M13 14.0002H16V16.0002H13V19.0002H11V16.0002H8V14.0002H11V11.0002H13V14.0002ZM24 6.00024V23.0002H0V4.00024C0 3.20459 0.31607 2.44153 0.87868 1.87892C1.44129 1.31631 2.20435 1.00024 3 1.00024H8.236L12.236 3.00024H21C21.7956 3.00024 22.5587 3.31631 23.1213 3.87892C23.6839 4.44153 24 5.20459 24 6.00024ZM2 4.00024V7.00024H22V6.00024C22 5.73503 21.8946 5.48067 21.7071 5.29314C21.5196 5.1056 21.2652 5.00024 21 5.00024H11.764L7.764 3.00024H3C2.73478 3.00024 2.48043 3.1056 2.29289 3.29314C2.10536 3.48067 2 3.73503 2 4.00024ZM22 21.0002V9.00024H2V21.0002H22Z"
                                    fill="#34D399"
                                />
                            </svg>
                            <span className="db-add-card-label">Create New Character</span>
                        </div>
                    </div>
                </div>
            </div>

            <FilterModal
                isOpen={showFilterModal}
                onClose={() => setShowFilterModal(false)}
                filters={filters}
                onFilterChange={handleFilterChange}
                fields={filterFields}
                onReset={() =>
                    setFilters({
                        class: '',
                        subclass: '',
                        race: '',
                        subrace: '',
                        level: { min: 1, max: MAX_CHARACTER_LEVEL },
                        alive: 'all',
                        createdAfter: '',
                        createdBefore: '',
                        lastUsedAfter: '',
                        lastUsedBefore: '',
                        status: 'all',
                    })
                }
                title="Filter Characters"
            />
            {showCreatePopup && (
                <CreateModePopup
                    onSelect={(mode) => {
                        setShowCreatePopup(false);
                        navigate(`/characters/new?mode=${mode}`);
                    }}
                    onClose={() => setShowCreatePopup(false)}
                />
            )}
            {lastDeletedCharacter && (
                <UndoToast
                    message={`Character "${lastDeletedCharacter.name}" deleted.`}
                    onAction={undoDeleteCharacter}
                />
            )}
        </div>
    );
};

export default CharacterSelectionView;
