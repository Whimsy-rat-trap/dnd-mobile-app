export interface ClassLevel {
    className: string;
    level: number;
    /** Подкласс, выбранный для этого класса (Eldritch Knight и тп) */
    subclass?: string;
}

export type ConditionId =
    | 'blinded'
    | 'charmed'
    | 'deafened'
    | 'frightened'
    | 'grappled'
    | 'incapacitated'
    | 'invisible'
    | 'paralyzed'
    | 'petrified'
    | 'poisoned'
    | 'prone'
    | 'restrained'
    | 'stunned'
    | 'unconscious';

export interface ActiveCondition {
    conditionId: ConditionId;
    /** Free-form label: 'Menacing Attack', 'Hold Person', etc. */
    source?: string;
    /** Free-form notes: 'DC 15 WIS save at end of turn'. */
    notes?: string;
}

export interface Character {
    id: string;
    /** Версия схемы на момент сохранения. Управляется context/migrations.ts. */
    schemaVersion: number;
    name: string;
    /** @deprecated Основной класс теперь используют classLevels[0].className */
    class: string;
    /** @deprecated Все классы теперь используют classLevels.map(cl => cl.className) */
    classes: string[];
    /** @deprecated Подклассы основного класса теперь используют classLevels[0].subclass */
    subclass?: string;
    level: number;
    classLevels: ClassLevel[];
    /** Режим прокачки: xp (по опыту) или milestone (по решению DM). */
    levelingMode?: 'xp' | 'milestone';
    /** Разрешено ли DM заменять ASI на фит. */
    allowFeatInsteadOfASI?: boolean;
    /** История бросков HP при level up (по одному на каждый уровень, начиная с 2-го). */
    hpRolls?: Array<{
        classLevel: number;
        className: string;
        method: 'roll' | 'average';
        roll?: number;
        conMod: number;
        gained: number;
    }>;
    /** История ASI / Feat по уровням. */
    abilityScoreImprovements?: Array<{
        classLevel: number;
        className: string;
        type: 'asi' | 'feat';
        bonuses?: Partial<Record<'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha', number>>;
        featId?: string;
        featName?: string;
    }>;
    race: string;
    subrace?: string;
    background: string;
    hp: number;
    maxHp: number;
    tempHp: number;
    exp: number;
    ac?: number;
    speed?: number;
    status: 'active' | 'dead' | 'archived';
    created: string;
    lastUsed: string;
    died?: string;
    archived?: string;
    abilities: {
        str: number;
        dex: number;
        con: number;
        int: number;
        wis: number;
        cha: number;
    };
    skills: { name: string; attribute: string; proficient: boolean }[];
    savingThrowProficiencies: string[];
    toolProficiencies: { name: string; attribute: string; proficient: boolean }[];
    size: string;
    creatureType: string;
    languages: string[];
    inventory: InventoryItem[];
    spells: Spell[];
    quests: Quest[];
    /**
     * @deprecated Кампании теперь хранятся в Campaign.characterIds.
     * Оставлено для обратной совместимости, использовать не рекомендеутся
     */
    campaigns: Campaign[];
    feats: Feat[];
    currency: {
        gp: number;
        sp: number;
        cp: number;
    };
    diceLogs: Record<
        number,
        Array<{
            result: number;
            timestamp: number;
            /** For d20 with advantage/disadvantage. */
            mode?: 'normal' | 'advantage' | 'disadvantage';
            /** The rejected d20 roll (only set when mode is adv/disadv). */
            alternate?: number;
        }>
    >;
    // Death Saving Throws
    deathSuccesses: number;
    deathFailures: number;
    isStable: boolean;
    /** Active conditions (5e standard status effects). */
    conditions?: ActiveCondition[];
    /** Exhaustion level 0–6. 0 means no exhaustion. */
    exhaustionLevel?: number;
    activeConcentrationSpellId?: string | null;
    /** Сколько слотов потрачено на каждом уровне (индекс 0 = 1-й уровень, 8 = 9-й). */
    usedSpellSlots?: number[];
    /** Сколько слотов Pact Magic потрачено (для Warlock). */
    usedPactSlots?: number;
    /** Сколько hit dice каждого размера потрачено. Ключ — количество граней (6, 8, 10, 12). */
    hitDiceUsed?: Record<number, number>;
    /** Есть ли у персонажа Inspiration (можно потратить на reroll d20). */
    inspiration?: boolean;
    /** Pact Boon, выбранный Warlock'ом (Pact of the Chain/Blade/Tome). */
    pactBoon?: 'chain' | 'blade' | 'tome';
    /** Известные Eldritch Invocations (по id из ELDRITCH_INVOCATIONS). */
    knownInvocations?: string[];
    /** Сколько использований каждого классового ресурса потрачено. Ключ — id ресурса. */
    classResourcesUsed?: Record<string, number>;
    /** id известных Battle Master maneuvers. */
    knownManeuvers?: string[];
    /** id известных Metamagic options (Sorcerer). */
    knownMetamagic?: string[];
    /** id PartialRecoveryFeature, использованных с последнего cooldown-rest. */
    partialRecoveryUsed?: string[];
}

export interface InventoryItem {
    id: string;
    name: string;
    type:
        | 'weapon'
        | 'armor'
        | 'potion'
        | 'scroll'
        | 'ring'
        | 'wand'
        | 'shield'
        | 'natural weapon'
        | 'other';
    rarity: 'common' | 'uncommon' | 'rare' | 'very rare' | 'legendary';
    description: string;
    equipped: boolean;
    /** Whether the item requires attunement to unlock its magical properties. */
    attunement?: boolean;
    /** Whether the character is currently attuned to this item. */
    attuned?: boolean;
    damageDice?: string;
    damageType?: string;
    healingDice?: string;
    uses?: { current: number; max: number };
    baseAC?: number;
    acBonus?: number;
    dexModifierAllowed?: boolean;
    maxDexBonus?: number;
    strengthRequirement?: number;
    stealthDisadvantage?: boolean;
    currency?: { gp: number; sp: number; cp: number };
}

export interface Spell {
    id: string;
    name: string;
    level: number;
    school: string;
    castingTime: string;
    range: string;
    components: string;
    description: string;
    prepared: boolean;
    isCustom?: boolean;
    isRacial?: boolean;
    source?:
        | 'race'
        | 'subrace'
        | 'subclass'
        | 'magical-secrets'
        | 'pact-of-tome'
        | 'book-of-ancient-secrets';
    element?: string;
    requiresConcentration?: boolean;
    classes?: string[];
    diceRoll?: string;
    damageRoll?: string;
    damageType?: string;
    /** Можно ли кастовать как ритуал (не тратит слот). */
    isRitual?: boolean;
    isAlwaysPrepared?: boolean;
    /** Изучено через Magical Secrets (Bard: Lore L6 + base Bard L10/14/18). */
    isMagicalSecret?: boolean;
    /** Кантрип, взятый через Pact of the Tome (Warlock 3+). */
    isPactOfTome?: boolean;
    /** Ритуал, записанный в Book of Ancient Secrets (Warlock invocation). */
    isBookOfAncientSecrets?: boolean;
}

export interface Quest {
    id: string;
    name: string;
    description: string;
    status: 'active' | 'completed' | 'failed';
    rewardType?: 'text' | 'item' | 'currency';
    rewardText?: string;
    rewardItemId?: string; // ID предмета из LibraryItem или custom
    rewardCurrency?: {
        gp: number;
        sp: number;
        cp: number;
    };
    rewardVisibleToPlayers?: boolean; // true – видна всем, false – только DM
}

export interface Campaign {
    id: string;
    name: string;
    description: string;
    status: 'active' | 'paused' | 'ended';
    dm?: string;
    players?: number;
    sessions?: number;
    lastPlayed?: string;
    characterIds: string[];
}

export interface Feat {
    id: string;
    name: string;
    description: string;
    source: 'background' | 'class' | 'race' | 'subrace' | 'custom' | 'level' | 'quest' | 'other';
    prerequisite?: string;
    damageDice?: string;
    damageType?: string;
    /** Уровень, на котором получен фит (для source: 'level'). */
    gainedAtLevel?: number;
    /** Доп. инфа: название квеста, кто дал и т.д. */
    sourceDetail?: string;
}
