import type { Entry } from "../Inventory/slots";
import type { MagicEffect } from "../../components/ItemCard/item";
import type { CardAction } from "./model";

export type Card = {
    command: CardAction;
    speed: number;
    source: string;
    title: string;
    effect: string;
    hint: string;
    entry?: Entry;
    reason?: string;
    manaCost?: number;
    magic?: MagicEffect | "";
    inactive?: boolean;
    potionResource?: "health" | "mana";
};

export function cardKey({ command }: Card): string {
    const id = command.action === "SWAP" ? command.item_id + "-" + command.hand_id
        : "item_id" in command ? command.item_id : "";
    return command.action + id;
}

// Список приходит заново после хода и может поменять порядок при загрузке инвентаря.
export function selectedIndex(cards: Card[], selected: string) {
    const index = cards.findIndex(card => cardKey(card) === selected);
    return index >= 0 ? index : Math.max(0, cards.findIndex(card => !card.reason));
}

// Раскладываем карты кольцом. Обе стороны занимают одинаковую ширину даже при чётном числе карт.
export function fanPlace(index: number, current: number, count: number) {
    const left = Math.floor((count - 1) / 2);
    const offset = (index - current + count + left) % count - left;
    const sideCount = offset < 0 ? left : count - left - 1;
    return { offset, sideCount, angle: sideCount ? 14 * offset / sideCount : 0 };
}

export function moveSelection(key: string, index: number, count: number) {
    switch (key) {
        case "ArrowLeft": return (index + count - 1) % count;
        case "ArrowRight": return (index + 1) % count;
        case "Home": return 0;
        case "End": return count - 1;
    }
}

export function swipeKey(dx: number, dy: number) {
    if (Math.abs(dx) >= 30 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        return dx < 0 ? "ArrowRight" : "ArrowLeft";
    }
}
