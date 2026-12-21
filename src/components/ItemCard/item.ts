import { items as text } from "../../i18n/index.ts";
import { validAllowedStats, validStat, type Stat } from "../combatStats.ts";

// Палатку продаёт только торговец, в редактор каталога она не попадает.
export const gameCategories = { ...text.categories, TENT: text.tent };
export type Category = keyof typeof text.categories;
export type Rarity = keyof typeof text.rarities;
export type ItemEffect = { code: string; value: number };
export type ArmorPart = keyof typeof text.armorParts;

export type GameItem = {
    name: string;
    description: string;
    category: keyof typeof gameCategories | "";
    rarity: Rarity;
    image: string | null;
    illustration?: string | null;
    armor_part?: ArmorPart | "";
    size: keyof typeof text.sizes;
    action_type: keyof typeof text.actionTypes;
    damage: number | null;
    allowed_stats: Stat[];
    defense: number | null;
    effects: ItemEffect[];
};

export const codePattern = /^[a-zA-Z0-9_-]{1,64}$/;

// В снимках старых предметов ещё нет списка характеристик для удара.
export function weaponStats(item: Pick<GameItem, "category" | "allowed_stats" | "illustration" | "name">): Stat[] {
    if (item.category !== "WEAPON") return [];
    if (item.allowed_stats !== undefined) return [...item.allowed_stats];
    const words = item.name.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [];
    for (const key of [item.illustration?.toLowerCase(), ...words]) {
        if (key === "bow" || key === "лук") return ["dexterity"];
        if (key === "dagger" || key === "кинжал") return ["strength", "dexterity"];
        if (key === "staff" || key === "посох") return ["intellect"];
    }
    return ["strength"];
}

// В старых снимках зелья могли требовать два действия.
export function itemAction(item: Pick<GameItem, "category" | "action_type">) {
    return item.category === "CONSUMABLE" ? "QUICK" : item.action_type;
}

export function actionHint(item: Pick<GameItem, "category" | "action_type">) {
    return item.category === "CONSUMABLE" ? text.potionAction : text.actionHints[item.action_type];
}

// В сохранённых вещах встречаются категории и редкости из ранних версий каталога.
export function displayItem<T extends GameItem>(item: T): T {
    const category = ["KEY", "OTHER"].includes(item.category) ? "" : item.category;
    const rarity = ["EPIC", "LEGENDARY"].includes(item.rarity) ? "RARE" : item.rarity;
    return { ...item, category, rarity, action_type: itemAction(item) };
}

export function hasDefense(category: GameItem["category"]) {
    return category === "ARMOR" || category === "SHIELD";
}

export function sizeHint({ category, size }: Pick<GameItem, "category" | "size">) {
    if (category === "TENT") return text.tentSize;
    if (category === "WEAPON") return text.weaponHints[size];
    if (category === "SHIELD") return text.shieldHints[size];
    if (category === "ARMOR") return text.armorHints[size];
    if (category === "CONSUMABLE") return text.potionHints[size];
    return text.sizeHints[size];
}

export function validArmorPart({ category, armor_part: part, size }: Pick<GameItem, "category" | "armor_part" | "size">) {
    if (part === undefined || part === "") return true;
    return category === "ARMOR" && (part === "BODY" || (size === "SMALL" && (part === "BOOTS" || part === "HELMET")));
}

export function validateItemFields(item: GameItem) {
    if (!item || typeof item.name !== "string"
        || !item.name.trim() || typeof item.description !== "string" || !validArmorPart(item)
        || !Object.keys(text.sizes).includes(item.size) || !Object.keys(text.actionTypes).includes(item.action_type)
        || (item.category === "WEAPON" ? !validStat(item.damage) : item.damage !== null)
        || (item.allowed_stats !== undefined && !validAllowedStats(item.allowed_stats, item.category === "WEAPON"))
        || (hasDefense(item.category) ? !validStat(item.defense) : item.defense !== null)
        || (item.image !== null && typeof item.image !== "string")
        || !Array.isArray(item.effects) || item.effects.some(effect =>
            !effect || typeof effect.code !== "string" || !codePattern.test(effect.code) || !Number.isFinite(effect.value))) {
        throw new Error(text.invalidResponse);
    }
}
