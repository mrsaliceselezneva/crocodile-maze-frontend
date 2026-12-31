import { items as text } from "../../i18n/index.ts";
import { validAllowedStats, validStat, type Stat } from "../combatStats.ts";

// Встроенные зелья и палатка не входят в редактируемый каталог.
export const gameCategories = { ...text.categories, CONSUMABLE: text.potion, TENT: text.tent };
export type MagicEffect = keyof typeof text.magicDescriptions;
type SpecialSpell = Exclude<MagicEffect, "FIRE" | "COLD" | "THUNDER" | "POISON">;
export const guidanceStats = { size: "LARGE", rarity: "LEGENDARY", mana_cost: 5 } as const;

export function spellOnly(effect?: MagicEffect | ""): effect is SpecialSpell {
    return !!effect && !["FIRE", "COLD", "THUNDER", "POISON"].includes(effect);
}

export function automaticSpell(effect?: MagicEffect | "") {
    return spellOnly(effect) && effect !== "DRAIN";
}

export function usesBlood(effect?: MagicEffect | "") {
    return effect === "RAISE" || effect === "DRAIN" || effect === "BONE";
}

export function magicHint(effect: MagicEffect) {
    const reduction = effect === "COLD" || effect === "WEAKNESS" || effect === "SILENCE" || effect === "CURSE";
    return text.magicDescriptions[effect] + (reduction ? " " + text.noStacking : "");
}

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
    mana_cost?: number;
    magic_effect?: MagicEffect | "";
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
    if (item.category === "SPELL") return ["intellect"];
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
    return item.category === "CONSUMABLE" || item.category === "SPELL" ? "QUICK" : item.action_type;
}

export function actionHint(item: Pick<GameItem, "category" | "action_type" | "magic_effect">) {
    if (item.magic_effect === "GUIDANCE") return text.outOfCombat;
    if (item.category === "SPELL") return text.spellAction;
    return item.category === "CONSUMABLE" ? text.potionAction : text.actionHints[item.action_type];
}

// В сохранённых вещах встречаются категории и редкости из ранних версий каталога.
export function displayItem<T extends GameItem>(item: T): T {
    const category = ["KEY", "OTHER"].includes(item.category) ? "" : item.category;
    const rarity = item.magic_effect !== "GUIDANCE" && ["EPIC", "LEGENDARY"].includes(item.rarity) ? "RARE" : item.rarity;
    return { ...item, category, rarity, action_type: itemAction(item) };
}

export function hasDefense(category: GameItem["category"]) {
    return category === "ARMOR" || category === "SHIELD";
}

export function hasDamage(category: GameItem["category"]) {
    return category === "WEAPON" || category === "SPELL";
}

export function validMagic({ category, magic_effect = "", mana_cost = 0, size, rarity }:
    Pick<GameItem, "category" | "magic_effect" | "mana_cost" | "size" | "rarity">) {
    if (typeof magic_effect !== "string" || !Object.prototype.hasOwnProperty.call(text.magicEffects, magic_effect)) return false;
    if (magic_effect === "GUIDANCE") return category === "SPELL" && mana_cost === guidanceStats.mana_cost
        && size === guidanceStats.size && rarity === guidanceStats.rarity;
    if (category === "SPELL") return magic_effect === "FORGED" ? mana_cost === 0 : validStat(mana_cost);
    if (!magic_effect) return mana_cost === 0;
    return !spellOnly(magic_effect) && (category === "WEAPON" || hasDefense(category)) && validStat(mana_cost);
}

export function magicLabel({ magic_effect, mana_cost }: Pick<GameItem, "mana_cost" | "magic_effect">) {
    if (magic_effect === "FORGED") return text.magicEffects.FORGED + " · " + text.freeForge;
    if (!mana_cost) return "";
    const cost = text.manaCost.replace("{value}", String(mana_cost));
    if (magic_effect === "GUIDANCE") return cost;
    return magic_effect ? text.magicEffects[magic_effect] + " · " + cost
        + (usesBlood(magic_effect) ? " · " + text.bloodCost : "") : cost;
}

export function sizeHint({ category, size }: Pick<GameItem, "category" | "size">) {
    if (category === "TENT") return text.tentSize;
    if (category === "SPELL") return text.spellHints[size];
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
        || !validMagic(item) || (automaticSpell(item.magic_effect) ? item.damage !== 0 :
            hasDamage(item.category) ? !validStat(item.damage) : item.damage !== null)
        || (item.allowed_stats !== undefined && !validAllowedStats(item.allowed_stats, hasDamage(item.category)))
        || (item.category === "SPELL" && (item.allowed_stats?.length !== 1 || item.allowed_stats[0] !== "intellect"
            || item.action_type !== "QUICK" || item.effects?.length !== 0))
        || (hasDefense(item.category) ? !validStat(item.defense) : item.defense !== null)
        || (item.image !== null && typeof item.image !== "string")
        || !Array.isArray(item.effects) || item.effects.some(effect =>
            !effect || typeof effect.code !== "string" || !codePattern.test(effect.code) || !Number.isFinite(effect.value))) {
        throw new Error(text.invalidResponse);
    }
}
