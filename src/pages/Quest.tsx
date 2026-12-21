import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCharacters } from '../context/CharacterContext';
import { useItems } from '../context/ItemContext';
import Modal from '../components/Modal';
import SearchBar from '../components/SearchBar';
import FilterModal, { FilterField } from '../components/FilterModal';
import { ALL_ITEMS } from '../constants/items';
import { formatCurrency, resolveItemCurrency } from '../utils/currencyUtils';
import { useToast } from '../context/ToastContext';
import './Quest.css';

type StatusFilter = 'all' | 'active' | 'completed' | 'failed';
type RewardType = 'text' | 'item' | 'currency';

const Quest: React.FC = () => {
    const navigate = useNavigate();
    const {
        currentCharacterId,
        getCharacter,
        addQuestToCharacter,
        removeQuestFromCharacter,
        updateQuest,
        restoreQuest,
        addCurrency,
        addItemToInventory,
    } = useCharacters();
    const toast = useToast();
    const { customItems } = useItems();
    const character = currentCharacterId ? getCharacter(currentCharacterId) : undefined;

    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
    const [showFilterModal, setShowFilterModal] = useState(false);
    const [showAddModal, setShowAddModal] = useState(false);
    const [editingQuestId, setEditingQuestId] = useState<string | null>(null);

    const [questName, setQuestName] = useState('');
    const [questDescription, setQuestDescription] = useState('');
    const [questStatus, setQuestStatus] = useState<'active' | 'completed' | 'failed'>('active');
    const [rewardType, setRewardType] = useState<RewardType>('text');
    const [rewardText, setRewardText] = useState('');
    const [rewardItemId, setRewardItemId] = useState('');
    const [rewardCurrency, setRewardCurrency] = useState({ gp: 0, sp: 0, cp: 0 });
    const [rewardVisible, setRewardVisible] = useState(false);

    const [showItemSelector, setShowItemSelector] = useState(false);
    const [itemSearchQuery, setItemSearchQuery] = useState('');

    const allItems = [...ALL_ITEMS, ...customItems];

    if (!character) {
        return (
            <div className="quest-page">
                <div className="quest-empty-state">
                    <p>No character selected. Please go to Dashboard and select one.</p>
                    <button className="quest-btn-primary" onClick={() => navigate('/dashboard')}>
                        Go to Dashboard
                    </button>
                </div>
            </div>
        );
    }

    const handleBack = () => navigate(-1);

    const filteredQuests = character.quests.filter((quest) => {
        const matchesSearch =
            quest.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            quest.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (quest.rewardText &&
                quest.rewardText.toLowerCase().includes(searchQuery.toLowerCase()));
        const matchesStatus = statusFilter === 'all' || quest.status === statusFilter;
        return matchesSearch && matchesStatus;
    });

    const resetForm = () => {
        setQuestName('');
        setQuestDescription('');
        setQuestStatus('active');
        setRewardType('text');
        setRewardText('');
        setRewardItemId('');
        setRewardCurrency({ gp: 0, sp: 0, cp: 0 });
        setRewardVisible(false);
        setEditingQuestId(null);
    };

    const handleEdit = (questId: string) => {
        const quest = character.quests.find((q) => q.id === questId);
        if (!quest) return;
        setEditingQuestId(questId);
        setQuestName(quest.name);
        setQuestDescription(quest.description);
        setQuestStatus(quest.status);
        setRewardType(quest.rewardType || 'text');
        setRewardText(quest.rewardText || '');
        setRewardItemId(quest.rewardItemId || '');
        setRewardCurrency(quest.rewardCurrency || { gp: 0, sp: 0, cp: 0 });
        setRewardVisible(quest.rewardVisibleToPlayers ?? false);
        setShowAddModal(true);
    };

    const handleSaveQuest = () => {
        if (!questName.trim()) {
            toast.error('Please enter a quest name.');
            return;
        }

        if (rewardType === 'item' && !rewardItemId) {
            toast.error('Please select an item reward.');
            return;
        }
        if (
            rewardType === 'currency' &&
            rewardCurrency.gp === 0 &&
            rewardCurrency.sp === 0 &&
            rewardCurrency.cp === 0
        ) {
            toast.error('Please enter a currency reward amount.');
            return;
        }

        const questData: any = {
            name: questName.trim(),
            description: questDescription.trim(),
            status: questStatus,
            rewardType,
            rewardVisibleToPlayers: rewardVisible,
        };

        if (rewardType === 'text') questData.rewardText = rewardText.trim() || undefined;
        else if (rewardType === 'item') questData.rewardItemId = rewardItemId;
        else if (rewardType === 'currency') questData.rewardCurrency = { ...rewardCurrency };

        if (editingQuestId) {
            updateQuest(character.id, editingQuestId, questData);
            toast.success('Quest updated.');
        } else {
            addQuestToCharacter(character.id, questData);
            toast.success('Quest added.');
        }

        resetForm();
        setShowAddModal(false);
    };

    /**
     * Начисляет награду за завершённый квест.
     * - Currency: addCurrency из контекста (с автонормализацией 10 sp → 1 gp и т.п.).
     * - Item: addItemToInventory. Если предмет — это деньги (поле currency
     *   или валюта из описания), контекст сам направит их в кошелёк.
     */
    const awardQuestReward = (quest: (typeof character.quests)[0]) => {
        if (quest.rewardType === 'currency' && quest.rewardCurrency) {
            const reward = quest.rewardCurrency;
            if (!reward.gp && !reward.sp && !reward.cp) return;

            addCurrency(character.id, reward);
            toast.success(`Reward collected: ${formatCurrency(reward)}`);
            return;
        }

        if (quest.rewardType === 'item' && quest.rewardItemId) {
            const item = allItems.find((i) => i.id === quest.rewardItemId);
            if (!item) return;

            const money = resolveItemCurrency(item);
            if (money) {
                addCurrency(character.id, money);
                toast.success(`Reward collected: ${formatCurrency(money)}`);
                return;
            }

            addItemToInventory(character.id, {
                name: item.name,
                type: item.type,
                rarity: item.rarity,
                description: item.description,
                equipped: false,
                damageDice: item.damageDice,
                damageType: item.damageType,
                healingDice: item.healingDice,
                uses: item.uses,
                baseAC: item.baseAC,
                acBonus: item.acBonus,
                dexModifierAllowed: item.dexModifierAllowed,
                maxDexBonus: item.maxDexBonus,
                strengthRequirement: item.strengthRequirement,
                stealthDisadvantage: item.stealthDisadvantage,
                currency: item.currency,
            });
            toast.success(`Item "${item.name}" added to inventory.`);
        }
    };

    const handleStatusChange = (questId: string, newStatus: 'active' | 'completed' | 'failed') => {
        const quest = character.quests.find((q) => q.id === questId);
        if (!quest) return;

        const wasCompleted = quest.status === 'completed';
        const becomingCompleted = newStatus === 'completed';

        // Начисляем награду только при первом переходе в completed
        if (!wasCompleted && becomingCompleted) {
            awardQuestReward(quest);
        }

        updateQuest(character.id, questId, { status: newStatus });
    };

    const handleDelete = (questId: string, questName: string) => {
        const quest = character.quests.find((q) => q.id === questId);
        if (!quest) return;

        removeQuestFromCharacter(character.id, questId);
        toast.undo(`Quest "${questName}" deleted.`, () => {
            restoreQuest(character.id, quest);
        });
    };

    const handleSelectItem = (itemId: string) => {
        setRewardItemId(itemId);
        setShowItemSelector(false);
    };

    const filterFields: FilterField[] = [
        {
            key: 'status',
            label: 'Status',
            type: 'select',
            options: [
                { value: '', label: 'All' },
                { value: 'active', label: 'Active' },
                { value: 'completed', label: 'Completed' },
                { value: 'failed', label: 'Failed' },
            ],
        },
    ];

    const handleFilterChange = (newFilters: Record<string, any>) => {
        if (newFilters.status) {
            setStatusFilter(newFilters.status as StatusFilter);
        } else {
            setStatusFilter('all');
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'active':
                return '#34d399';
            case 'completed':
                return '#60a5fa';
            case 'failed':
                return '#ef4444';
            default:
                return '#9ca3af';
        }
    };

    const getItemName = (itemId: string) => {
        const item = allItems.find((i) => i.id === itemId);
        return item ? item.name : 'Unknown Item';
    };

    const renderReward = (quest: any) => {
        if (!quest.rewardType) return null;
        let rewardDisplay = '';

        if (quest.rewardType === 'text' && quest.rewardText) {
            rewardDisplay = quest.rewardText;
        } else if (quest.rewardType === 'item' && quest.rewardItemId) {
            rewardDisplay = `Item: ${getItemName(quest.rewardItemId)}`;
        } else if (quest.rewardType === 'currency' && quest.rewardCurrency) {
            rewardDisplay = formatCurrency(quest.rewardCurrency);
        } else {
            return null;
        }

        return (
            <div className="quest-item-reward">
                <span className="quest-reward-label">Reward: </span>
                <span className="quest-reward-text">{rewardDisplay}</span>
                {!quest.rewardVisibleToPlayers && (
                    <span className="quest-reward-dm-only"> (DM only)</span>
                )}
            </div>
        );
    };

    return (
        <div className="quest-page">
            <header className="quest-header">
                <button className="quest-back-btn" onClick={handleBack}>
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
                <div className="quest-header-info">
                    <div className="quest-title">Quests</div>
                    <div className="quest-subtitle">{character.name}</div>
                </div>
                <button
                    className="quest-btn-add"
                    onClick={() => {
                        resetForm();
                        setShowAddModal(true);
                    }}
                >
                    + Add Quest
                </button>
            </header>

            <div className="quest-content">
                <div className="quest-controls">
                    <SearchBar
                        value={searchQuery}
                        onChange={setSearchQuery}
                        placeholder="Search quests..."
                        onFilterClick={() => setShowFilterModal(true)}
                    />
                    <div className="quest-filter-buttons">
                        <button
                            className={`quest-filter-btn ${statusFilter === 'all' ? 'active' : ''}`}
                            onClick={() => setStatusFilter('all')}
                        >
                            All
                        </button>
                        <button
                            className={`quest-filter-btn ${statusFilter === 'active' ? 'active' : ''}`}
                            onClick={() => setStatusFilter('active')}
                        >
                            Active
                        </button>
                        <button
                            className={`quest-filter-btn ${statusFilter === 'completed' ? 'active' : ''}`}
                            onClick={() => setStatusFilter('completed')}
                        >
                            Completed
                        </button>
                        <button
                            className={`quest-filter-btn ${statusFilter === 'failed' ? 'active' : ''}`}
                            onClick={() => setStatusFilter('failed')}
                        >
                            Failed
                        </button>
                    </div>
                </div>

                <div className="quest-list">
                    {filteredQuests.length === 0 ? (
                        <div className="quest-empty">No quests match your filters.</div>
                    ) : (
                        filteredQuests.map((quest) => (
                            <div key={quest.id} className="quest-item">
                                <div className="quest-item-header">
                                    <span className="quest-item-name">{quest.name}</span>
                                    <span
                                        className="quest-item-status"
                                        style={{ color: getStatusColor(quest.status) }}
                                    >
                                        {quest.status}
                                    </span>
                                </div>
                                <div className="quest-item-description">{quest.description}</div>
                                {renderReward(quest)}
                                <div className="quest-item-actions">
                                    <select
                                        value={quest.status}
                                        onChange={(e) =>
                                            handleStatusChange(quest.id, e.target.value as any)
                                        }
                                        className="quest-status-select"
                                        style={{ borderColor: getStatusColor(quest.status) }}
                                    >
                                        <option value="active">Active</option>
                                        <option value="completed">Completed</option>
                                        <option value="failed">Failed</option>
                                    </select>
                                    <button
                                        className="quest-edit-btn"
                                        onClick={() => handleEdit(quest.id)}
                                    >
                                        ✎
                                    </button>
                                    <button
                                        className="quest-delete-btn"
                                        onClick={() => handleDelete(quest.id, quest.name)}
                                    >
                                        ✕
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {showFilterModal && (
                <FilterModal
                    isOpen={showFilterModal}
                    onClose={() => setShowFilterModal(false)}
                    filters={{ status: statusFilter === 'all' ? '' : statusFilter }}
                    onFilterChange={handleFilterChange}
                    fields={filterFields}
                    onReset={() => setStatusFilter('all')}
                    title="Filter Quests"
                />
            )}

            <Modal
                isOpen={showAddModal}
                onClose={() => {
                    resetForm();
                    setShowAddModal(false);
                }}
            >
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        handleSaveQuest();
                    }}
                >
                    <h3>{editingQuestId ? 'Edit Quest' : 'Add New Quest'}</h3>
                    <div className="quest-add-form">
                        <div className="quest-form-group">
                            <label>Quest Name *</label>
                            <input
                                type="text"
                                value={questName}
                                onChange={(e) => setQuestName(e.target.value)}
                                placeholder="e.g., Defeat the Dragon"
                            />
                        </div>
                        <div className="quest-form-group">
                            <label>Description</label>
                            <textarea
                                value={questDescription}
                                onChange={(e) => setQuestDescription(e.target.value)}
                                placeholder="Describe the quest..."
                                rows={3}
                            />
                        </div>
                        <div className="quest-form-group">
                            <label>Status</label>
                            <select
                                value={questStatus}
                                onChange={(e) => setQuestStatus(e.target.value as any)}
                            >
                                <option value="active">Active</option>
                                <option value="completed">Completed</option>
                                <option value="failed">Failed</option>
                            </select>
                        </div>

                        <div className="quest-form-group quest-reward-type-group">
                            <label>Reward Type</label>
                            <div className="quest-reward-type-options">
                                <label className="quest-reward-option">
                                    <input
                                        type="radio"
                                        value="text"
                                        checked={rewardType === 'text'}
                                        onChange={() => setRewardType('text')}
                                    />
                                    Text
                                </label>
                                <label className="quest-reward-option">
                                    <input
                                        type="radio"
                                        value="item"
                                        checked={rewardType === 'item'}
                                        onChange={() => setRewardType('item')}
                                    />
                                    Item
                                </label>
                                <label className="quest-reward-option">
                                    <input
                                        type="radio"
                                        value="currency"
                                        checked={rewardType === 'currency'}
                                        onChange={() => setRewardType('currency')}
                                    />
                                    Currency
                                </label>
                            </div>
                        </div>

                        {rewardType === 'text' && (
                            <div className="quest-form-group">
                                <label>Reward Description</label>
                                <input
                                    type="text"
                                    value={rewardText}
                                    onChange={(e) => setRewardText(e.target.value)}
                                    placeholder="e.g., A magical sword, information, etc."
                                />
                            </div>
                        )}

                        {rewardType === 'item' && (
                            <div className="quest-form-group">
                                <label>Select Item</label>
                                <div className="quest-item-selector">
                                    <input
                                        type="text"
                                        value={rewardItemId ? getItemName(rewardItemId) : ''}
                                        placeholder="Click to select item"
                                        readOnly
                                        onClick={() => setShowItemSelector(true)}
                                    />
                                    <button
                                        type="button"
                                        className="quest-select-item-btn"
                                        onClick={() => setShowItemSelector(true)}
                                    >
                                        Browse
                                    </button>
                                </div>
                            </div>
                        )}

                        {rewardType === 'currency' && (
                            <div className="quest-form-group quest-currency-group">
                                <label>Currency Reward</label>
                                <div className="quest-currency-inputs">
                                    <div className="quest-currency-input">
                                        <label>GP</label>
                                        <input
                                            type="number"
                                            min="0"
                                            value={rewardCurrency.gp}
                                            onChange={(e) =>
                                                setRewardCurrency((prev) => ({
                                                    ...prev,
                                                    gp: Math.max(0, Number(e.target.value)),
                                                }))
                                            }
                                        />
                                    </div>
                                    <div className="quest-currency-input">
                                        <label>SP</label>
                                        <input
                                            type="number"
                                            min="0"
                                            value={rewardCurrency.sp}
                                            onChange={(e) =>
                                                setRewardCurrency((prev) => ({
                                                    ...prev,
                                                    sp: Math.max(0, Number(e.target.value)),
                                                }))
                                            }
                                        />
                                    </div>
                                    <div className="quest-currency-input">
                                        <label>CP</label>
                                        <input
                                            type="number"
                                            min="0"
                                            value={rewardCurrency.cp}
                                            onChange={(e) =>
                                                setRewardCurrency((prev) => ({
                                                    ...prev,
                                                    cp: Math.max(0, Number(e.target.value)),
                                                }))
                                            }
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="quest-form-group">
                            <label className="quest-checkbox-label">
                                <input
                                    type="checkbox"
                                    checked={rewardVisible}
                                    onChange={(e) => setRewardVisible(e.target.checked)}
                                />
                                Visible to players
                            </label>
                            <span className="quest-hint">
                                If unchecked, reward will be marked as "DM only"
                            </span>
                        </div>
                    </div>
                    <div className="quest-modal-actions">
                        <button
                            className="quest-modal-btn cancel"
                            onClick={() => {
                                resetForm();
                                setShowAddModal(false);
                            }}
                        >
                            Cancel
                        </button>
                        <button type="submit" className="quest-modal-btn apply">
                            {editingQuestId ? 'Update' : 'Add'}
                        </button>
                    </div>
                </form>
            </Modal>

            <Modal isOpen={showItemSelector} onClose={() => setShowItemSelector(false)}>
                <h3>Select Reward Item</h3>
                <div className="quest-item-selector-modal">
                    <SearchBar
                        value={itemSearchQuery}
                        onChange={setItemSearchQuery}
                        placeholder="Search items..."
                    />
                    <div className="quest-item-list">
                        {allItems
                            .filter((item) =>
                                item.name.toLowerCase().includes(itemSearchQuery.toLowerCase())
                            )
                            .map((item) => (
                                <div
                                    key={item.id}
                                    className="quest-item-option"
                                    onClick={() => handleSelectItem(item.id)}
                                >
                                    <span className="quest-item-option-name">{item.name}</span>
                                    <span className="quest-item-option-type">{item.type}</span>
                                    <span className="quest-item-option-rarity">{item.rarity}</span>
                                </div>
                            ))}
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default Quest;
