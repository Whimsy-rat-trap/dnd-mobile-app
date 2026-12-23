import { InventoryItem, Character } from '../types/Character';
import { newId } from '../utils/id';
import {
    Currency,
    EMPTY_CURRENCY,
    addCurrency,
    subtractCurrency,
    normalizeCurrency,
    resolveItemCurrency,
} from '../utils/currencyUtils';
import { MAX_ATTUNEMENT_SLOTS } from '../constants/gameRules';

export const getAttunementCount = (character: Character): number =>
    character.inventory.filter((i) => i.attuned).length;

export const useCharacterInventory = (
    getCharacter: (id: string) => Character | undefined,
    updateCharacter: (id: string, data: Partial<Character>) => void
) => {
    const addItemToInventory = (
        characterId: string,
        item: Omit<InventoryItem, 'id'> & { id?: string }
    ) => {
        const char = getCharacter(characterId);
        if (!char) return;

        const money = resolveItemCurrency(item);
        if (money) {
            updateCharacter(characterId, {
                currency: addCurrency(char.currency || EMPTY_CURRENCY, money),
            });
            return;
        }

        const newItem: InventoryItem = { ...item, id: item.id || newId('item') };
        updateCharacter(characterId, { inventory: [...char.inventory, newItem] });
    };

    const removeItemFromInventory = (characterId: string, itemId: string): InventoryItem | null => {
        const char = getCharacter(characterId);
        if (!char || !itemId) return null;
        const item = char.inventory.find((i) => i.id === itemId);
        if (!item) return null;
        updateCharacter(characterId, { inventory: char.inventory.filter((i) => i.id !== itemId) });
        return item;
    };

    const restoreItem = (characterId: string, item: InventoryItem) => {
        const char = getCharacter(characterId);
        if (!char) return;
        if (char.inventory.some((i) => i.id === item.id)) return;
        updateCharacter(characterId, { inventory: [...char.inventory, item] });
    };

    const updateItemInInventory = (
        characterId: string,
        itemId: string,
        updates: Partial<InventoryItem>
    ) => {
        const char = getCharacter(characterId);
        if (!char || !itemId) return;
        updateCharacter(characterId, {
            inventory: char.inventory.map((i) => (i.id === itemId ? { ...i, ...updates } : i)),
        });
    };

    const toggleAttunement = (characterId: string, itemId: string): boolean => {
        const char = getCharacter(characterId);
        if (!char) return false;
        const item = char.inventory.find((i) => i.id === itemId);
        if (!item || !item.attunement) return false;

        if (item.attuned) {
            updateItemInInventory(characterId, itemId, { attuned: false });
            return true;
        }

        if (getAttunementCount(char) >= MAX_ATTUNEMENT_SLOTS) return false;
        updateItemInInventory(characterId, itemId, { attuned: true });
        return true;
    };

    const updateCurrency = (characterId: string, currency: Currency) => {
        updateCharacter(characterId, { currency: normalizeCurrency(currency) });
    };

    const addCurrencyAction = (characterId: string, amount: Currency) => {
        const char = getCharacter(characterId);
        if (!char) return;
        updateCharacter(characterId, {
            currency: addCurrency(char.currency || EMPTY_CURRENCY, amount),
        });
    };

    const subtractCurrencyAction = (
        characterId: string,
        amount: Currency
    ): { ok: boolean; result: Currency } => {
        const char = getCharacter(characterId);
        if (!char) return { ok: false, result: EMPTY_CURRENCY };
        const { result, ok } = subtractCurrency(char.currency || EMPTY_CURRENCY, amount);
        if (ok) updateCharacter(characterId, { currency: result });
        return { ok, result };
    };

    return {
        addItemToInventory,
        removeItemFromInventory,
        updateItemInInventory,
        toggleAttunement,
        updateCurrency,
        addCurrency: addCurrencyAction,
        subtractCurrency: subtractCurrencyAction,
        restoreItem,
    };
};
