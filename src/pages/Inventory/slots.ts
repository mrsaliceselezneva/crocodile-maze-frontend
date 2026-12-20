import type { GameItem } from "../../components/ItemCard/item.ts";
import { inventory as text, items } from "../../i18n/index.ts";

export const hands = ["right_hand", "left_hand"] as const;
export const pockets = ["pocket_1", "pocket_2"] as const;
export const equipment = ["armor", "accessory"] as const;
export const cells = ["bag_1", "bag_2", "bag_3", "bag_4", "bag_5", "bag_6"] as const;
export const slots = [...hands, ...pockets, ...equipment, ...cells];

export type Slot = typeof slots[number];
export type Cell = typeof cells[number];
export type Entry = { id: number; slot: Slot; item: GameItem; destinations: Slot[] };

export function slotLabel(slot: Slot) {
    return isCell(slot) ? text.cell.replace("{number}", slot.slice(4)) : text.slots[slot];
}

export function secondHalf(slot: Slot): Slot | undefined {
    if (slot === "right_hand") return "left_hand";
    if (isCell(slot)) return cells[cells.indexOf(slot) + 1];
}

export function isCell(slot: Slot): slot is Cell {
    return slot.startsWith("bag_");
}

export function atHand(slot: Slot) {
    return slot === "right_hand" || slot === "left_hand";
}

export function occupiedSlots({ slot, item }: Pick<Entry, "item" | "slot">): readonly Slot[] {
    if (item.size === "LARGE") {
        if (atHand(slot)) return hands;
        if (isCell(slot)) {
            const start = cells.indexOf(slot);
            return cells.slice(start, start + 2);
        }
    }
    return [slot];
}

export function fits(item: GameItem, slot: Slot) {
    if (isCell(slot)) return item.size === "SMALL" || slot !== "bag_6";
    if (atHand(slot)) return item.category === "WEAPON";
    if (slot === "armor") return item.category === "ARMOR";
    if (slot === "accessory") return item.category === "ACCESSORY";
    return item.size === "SMALL";
}

export function occupants(entries: Entry[], slot: Slot) {
    return entries.filter(entry => occupiedSlots(entry).includes(slot));
}

export function firstFreeCell(entries: Entry[], item: GameItem) {
    return cells.find(slot => fits(item, slot) &&
        occupiedSlots({ slot, item }).every(cell => !occupants(entries, cell).length));
}

export function exchangedItems(entries: Entry[], moving: Entry, slot: Slot) {
    const target = occupiedSlots({ slot, item: moving.item });
    const displaced = entries.filter(entry => entry.id !== moving.id &&
        occupiedSlots(entry).some(cell => target.includes(cell)));
    if (pockets.some(p => p === slot) && moving.item.category === "CONSUMABLE"
        && displaced.length === 1 && displaced[0].item.category === "CONSUMABLE") return [];
    return displaced;
}

export function itemStat({ category, damage, defense, effects }: GameItem) {
    if (category === "WEAPON") return text.damage.replace("{value}", String(damage));
    if (category === "ARMOR") return text.defense.replace("{value}", String(defense));
    const effect = effects[0];
    if (!effect) return category && items.categories[category];
    const label = Object.prototype.hasOwnProperty.call(items.effects, effect.code)
        ? items.effects[effect.code as keyof typeof items.effects] : items.unknownEffect;
    return label + " " + (effect.value > 0 ? "+" : "") + effect.value;
}
