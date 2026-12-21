import { gameCategories, hasDefense, type GameItem } from "../../components/ItemCard/item.ts";
import { inventory as text, items } from "../../i18n/index.ts";

export const hands = ["right_hand", "left_hand"] as const;
export const pockets = ["pocket_1", "pocket_2"] as const;
export const equipment = ["armor_1", "armor_2", "armor_3"] as const;
export const armorSlots = { HELMET: "armor_3", BODY: "armor_1", BOOTS: "armor_2" } as const;
export const cells = ["bag_1", "bag_2", "bag_3"] as const;
export const slots = [...hands, ...pockets, ...equipment, ...cells];

export type Slot = typeof slots[number];
export type Cell = typeof cells[number];
export type Entry = { id: number; slot: Slot; item: GameItem; destinations: Slot[] };

export function slotLabel(slot: Slot, large = false) {
    if (large) {
        if (atHand(slot)) return text.bothHands;
        if (isCell(slot)) return slot === "bag_2" ? text.lastPair : text.firstPair;
        if (isArmor(slot)) return text.bothArmor;
    }
    return isCell(slot) ? text.cell.replace("{number}", slot.slice(4)) : text.slots[slot];
}

export function secondHalf(slot: Slot): Slot | undefined {
    if (slot === "right_hand") return "left_hand";
    if (slot === "armor_1") return "armor_2";
    if (slot === "bag_1") return "bag_2";
    if (slot === "bag_2") return "bag_3";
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
        if (isArmor(slot)) return [armorSlots.BODY, armorSlots.BOOTS];
        if (slot === "bag_1") return ["bag_1", "bag_2"];
        if (slot === "bag_2") return ["bag_2", "bag_3"];
    }
    return [slot];
}

export function fits(item: GameItem, slot: Slot) {
    if (item.category === "TENT") return item.size === "LARGE" && (slot === "bag_1" || slot === "bag_2");
    if (isCell(slot)) return item.size === "SMALL" || slot !== "bag_3";
    if (atHand(slot)) return item.category === "WEAPON" || item.category === "SHIELD";
    if (isArmor(slot)) {
        if (item.category !== "ARMOR" || (item.armor_part && armorSlots[item.armor_part] !== slot)) return false;
        if (item.size === "SMALL") return true;
        return slot === armorSlots.BODY || (!item.armor_part && slot === armorSlots.BOOTS);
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

export function exchangedItems(entries: Entry[], moving: Entry, slot: Slot) {
    const target = occupiedSlots({ slot, item: moving.item });
    return entries.filter(entry => entry.id !== moving.id &&
        occupiedSlots(entry).some(cell => target.includes(cell)));
}

const plural = new Intl.PluralRules("ru");
export function damageLabel(value: number) {
    return (plural.select(value) === "one" ? text.damageOne : text.damage).replace("{value}", String(value));
}

export function itemStat({ category, damage, defense, effects }: GameItem) {
    if (category === "WEAPON") return damageLabel(damage ?? 0);
    if (hasDefense(category)) return text.defense.replace("{value}", String(defense));
    const effect = effects[0];
    if (!effect) return category && gameCategories[category];
    const label = Object.prototype.hasOwnProperty.call(items.effects, effect.code)
        ? items.effects[effect.code as keyof typeof items.effects] : items.unknownEffect;
    return label + " " + (effect.value > 0 ? "+" : "") + effect.value;
}
