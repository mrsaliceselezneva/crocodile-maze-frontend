import { gameCategories, hasDamage, hasDefense, spellOnly, type GameItem } from "../../components/ItemCard/item.ts";
import { inventory as text, items } from "../../i18n/index.ts";

export const hands = ["right_hand", "left_hand"] as const;
export const pockets = ["pocket_1", "pocket_2"] as const;
export const equipment = ["armor_1", "armor_2", "armor_3"] as const;
export const armorSlots = { HELMET: "armor_3", BODY: "armor_1", BOOTS: "armor_2" } as const;
export const cells = ["bag_1", "bag_2", "bag_3"] as const;
export const book = ["spell_1", "spell_2", "spell_3", "spell_4"] as const;
export const slots = [...hands, ...pockets, ...equipment, ...cells, ...book];

export type Slot = typeof slots[number];
export type Cell = typeof cells[number];
export type Page = typeof book[number];
export type Entry = { id: number; slot: Slot; item: GameItem; destinations: Slot[] };

export function slotLabel(slot: Slot, large = false) {
    if (isPage(slot)) {
        const page = slot.slice(6);
        return text.page.replace("{number}", large ? page + "–" + (Number(page) + 1) : page);
    }
    if (large) {
        if (atHand(slot)) return text.bothHands;
        if (isCell(slot)) return slot === "bag_2" ? text.lastPair : text.firstPair;
        if (isArmor(slot)) return slot === armorSlots.HELMET ? text.armorHelmet : text.bothArmor;
    }
    return isCell(slot) ? text.cell.replace("{number}", slot.slice(4)) : text.slots[slot];
}

export function secondHalf(slot: Slot): Slot | undefined {
    if (slot === "right_hand") return "left_hand";
    if (slot === "armor_1") return "armor_2";
    if (slot === "armor_3") return "armor_1";
    if (slot === "bag_1") return "bag_2";
    if (slot === "bag_2") return "bag_3";
    if (isPage(slot)) return book[book.indexOf(slot) + 1];
}

export function isPage(slot: Slot): slot is Page {
    return book.some(page => page === slot);
}

export function isCell(slot: Slot): slot is Cell {
    return slot === "bag_1" || slot === "bag_2" || slot === "bag_3";
}

function atHand(slot: Slot) {
    return slot === "right_hand" || slot === "left_hand";
}

function isArmor(slot: Slot) {
    return slot === "armor_1" || slot === "armor_2" || slot === "armor_3";
}

export function occupiedSlots({ slot, item }: Pick<Entry, "item" | "slot">): readonly Slot[] {
    if (item.size === "LARGE") {
        if (atHand(slot)) return hands;
        if (isArmor(slot)) return slot === armorSlots.HELMET
            ? [armorSlots.HELMET, armorSlots.BODY] : [armorSlots.BODY, armorSlots.BOOTS];
        const second = secondHalf(slot);
        if (second) return [slot, second];
    }
    return [slot];
}

export function fits(item: GameItem, slot: Slot) {
    if (item.category === "SPELL") return isPage(slot) && (item.size === "SMALL" || slot !== "spell_4");
    if (isPage(slot)) return false;
    if (item.category === "TENT") return item.size === "LARGE" && (slot === "bag_1" || slot === "bag_2");
    if (isCell(slot)) return item.size === "SMALL" || slot !== "bag_3";
    if (atHand(slot)) return item.category === "WEAPON" || item.category === "SHIELD";
    if (isArmor(slot)) {
        if (item.category !== "ARMOR") return false;
        if (item.size === "SMALL") return !item.armor_part || armorSlots[item.armor_part] === slot;
        return !item.armor_part || (item.armor_part === "BODY" && slot !== armorSlots.BOOTS);
    }
    return (slot === "pocket_1" || slot === "pocket_2") && item.size === "SMALL";
}

export function occupants(entries: Entry[], slot: Slot) {
    return entries.filter(entry => occupiedSlots(entry).includes(slot));
}

export function firstFreeCell(entries: Entry[], item: GameItem) {
    return [...cells, ...pockets].find(slot => fits(item, slot) &&
        occupiedSlots({ slot, item }).every(cell => !occupants(entries, cell).length));
}

export function blockers(entries: Entry[], item: GameItem, slot: Slot) {
    // Надетый тяжёлый доспех может освободить боковую ячейку, заняв противоположную.
    if ((item.armor_part === "HELMET" || item.armor_part === "BOOTS") && slot === armorSlots[item.armor_part]
        && occupants(entries, slot).some(other => other.item.size === "LARGE")) {
        return occupants(entries, slot === armorSlots.HELMET ? armorSlots.BOOTS : armorSlots.HELMET);
    }
    const target = occupiedSlots({ slot, item });
    return entries.filter(entry => occupiedSlots(entry).some(cell => target.includes(cell)));
}

export function exchangedItems(entries: Entry[], moving: Entry, slot: Slot) {
    return blockers(entries.filter(entry => entry.id !== moving.id), moving.item, slot);
}

const plural = new Intl.PluralRules("ru");
export function damageLabel(value: number) {
    return (plural.select(value) === "one" ? text.damageOne : text.damage).replace("{value}", String(value));
}

export function itemStat({ category, damage, defense, effects, magic_effect }: GameItem) {
    if (spellOnly(magic_effect)) return items.noRoll;
    if (hasDamage(category)) return damageLabel(damage ?? 0);
    if (hasDefense(category)) return text.defense.replace("{value}", String(defense));
    const effect = effects[0];
    if (!effect) return category && gameCategories[category];
    const label = Object.prototype.hasOwnProperty.call(items.effects, effect.code)
        ? items.effects[effect.code as keyof typeof items.effects] : items.unknownEffect;
    return label + " " + (effect.value > 0 ? "+" : "") + effect.value;
}
