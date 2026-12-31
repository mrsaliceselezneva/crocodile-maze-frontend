import { gameCategories, hasDamage, hasDefense, automaticSpell, type GameItem } from "../../components/ItemCard/item.ts";
import { inventory as text, items } from "../../i18n/index.ts";

export const hands = ["right_hand", "left_hand"] as const;
export const pockets = ["pocket_1", "pocket_2"] as const;
export const equipment = ["armor_1", "armor_2", "armor_3"] as const;
export const armorSlots = { HELMET: "armor_3", BODY: "armor_1", BOOTS: "armor_2" } as const;
export const baseBagSlots = 3;
export const book = ["spell_1", "spell_2", "spell_3", "spell_4"] as const;
export const fixedSlots = [...pockets, ...hands, ...equipment, ...book];

export type Cell = `bag_${number}`;
export type Slot = typeof fixedSlots[number] | Cell;
export type Page = typeof book[number];
export type Entry = { id: number; slot: Slot; item: GameItem; destinations: Slot[]; bag_ranges?: [number, number][] };

export function cellNumber(cell: Cell) {
    return Number(cell.slice(4));
}

export function canMove(entry: Entry, slot: Slot) {
    if (entry.destinations.includes(slot)) return true;
    if (!isCell(slot) || !entry.bag_ranges) return false;
    const index = cellNumber(slot);
    return entry.bag_ranges.some(([start, end]) => start <= index && index <= end);
}

export function slotLabel(slot: Slot, large = false) {
    if (isPage(slot)) {
        const page = slot.slice(6);
        return text.page.replace("{number}", large ? page + "–" + (Number(page) + 1) : page);
    }
    if (large) {
        if (atHand(slot)) return text.bothHands;
        if (isCell(slot)) {
            const start = cellNumber(slot);
            return text.pair.replace("{start}", String(start)).replace("{end}", String(start + 1));
        }
        if (isArmor(slot)) return slot === armorSlots.HELMET ? text.armorHelmet : text.bothArmor;
    }
    return isCell(slot) ? text.cell.replace("{number}", slot.slice(4)) : text.slots[slot];
}

export function secondHalf(slot: Slot): Slot | undefined {
    if (slot === "right_hand") return "left_hand";
    if (slot === "armor_1") return "armor_2";
    if (slot === "armor_3") return "armor_1";
    if (isCell(slot)) return `bag_${cellNumber(slot) + 1}`;
    if (isPage(slot)) return book[book.indexOf(slot) + 1];
}

export function isPage(slot: Slot): slot is Page {
    return book.some(page => page === slot);
}

export function isCell(slot: Slot): slot is Cell {
    return typeof slot === "string" && /^bag_[1-9]\d*$/.test(slot);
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

export function fits(item: GameItem, slot: Slot, capacity = baseBagSlots) {
    if (item.category === "SPELL") return isPage(slot) && (item.size === "SMALL" || slot !== "spell_4");
    if (isPage(slot)) return false;
    if (item.category === "TENT" && (item.size !== "LARGE" || !isCell(slot))) return false;
    if (isCell(slot)) return cellNumber(slot) + (item.size === "LARGE" ? 1 : 0) <= capacity;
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

// Первое свободное место начинается с 1 или сразу после вещи. Для обмена нужны
// занятые ячейки и их левые соседи (начало пары). Пустые промежутки не перебираем.
export function bagCandidates(entries: Entry[], capacity: number): Cell[] {
    const indices = new Set([1]);
    for (const { slot, item } of entries) {
        if (!isCell(slot)) continue;
        const index = cellNumber(slot);
        const last = index + (item.size === "LARGE" ? 1 : 0);
        if (index > 1) indices.add(index - 1);
        indices.add(index);
        indices.add(last);
        if (last < capacity) indices.add(last + 1);
    }
    return [...indices].sort((a, b) => a - b).map(index => `bag_${index}` as const);
}

export function firstFreeCell(entries: Entry[], item: GameItem, capacity = baseBagSlots) {
    const used = new Set(entries.flatMap(occupiedSlots));
    return [...bagCandidates(entries, capacity), ...pockets].find(slot => fits(item, slot, capacity) &&
        occupiedSlots({ slot, item }).every(cell => !used.has(cell)));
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
    if (magic_effect === "GUIDANCE") return items.guidanceTime;
    if (automaticSpell(magic_effect)) return items.noRoll;
    if (hasDamage(category)) return damageLabel(damage ?? 0);
    if (hasDefense(category)) return text.defense.replace("{value}", String(defense));
    const effect = effects[0];
    if (!effect) return category && gameCategories[category];
    const label = Object.prototype.hasOwnProperty.call(items.effects, effect.code)
        ? items.effects[effect.code as keyof typeof items.effects] : items.unknownEffect;
    return label + " " + (effect.value > 0 ? "+" : "") + effect.value;
}
