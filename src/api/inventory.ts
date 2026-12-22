import type { QueryClient } from "@tanstack/react-query";
import { withUserAccess } from "../auth/session.ts";
import { displayItem, gameCategories, validateItemFields } from "../components/ItemCard/item.ts";
import { inventory as text, items } from "../i18n/index.ts";
import { baseBagSlots, fits, fixedSlots, isCell, occupiedSlots, type Entry, type Slot } from "../pages/Inventory/slots.ts";
import { authorizedRequest, validationMessages } from "./auth.ts";
import { userImage } from "./userImage.ts";

export type InventoryCommand = { id: number; slot: Entry["slot"]; discard?: false } | { id: number; discard: true };

type Inventory = { items: Entry[]; in_battle?: boolean; bag_slots?: number };

function readInventory(data: Inventory): Inventory {
    if (!Array.isArray(data?.items) || (data.in_battle !== undefined && typeof data.in_battle !== "boolean")) {
        throw new Error(text.invalid);
    }
    const { items: entries, bag_slots: capacity = baseBagSlots } = data;
    if (!Number.isSafeInteger(capacity) || capacity < baseBagSlots || capacity > baseBagSlots + Math.floor((2 ** 31 - 1) / 10)) {
        throw new Error(text.invalid);
    }
    const ids = new Set<number>();
    const occupied = new Set<Slot>();
    for (const entry of entries) {
        if (!entry || !Number.isSafeInteger(entry.id) || entry.id < 1 || ids.has(entry.id)
            || !Array.isArray(entry.destinations)) throw new Error(text.invalid);
        ids.add(entry.id);
        validateItemFields(entry.item);
        const item = displayItem(entry.item);
        const ranges = entry.bag_ranges;
        if (!entry.item.category || (item.category && !Object.keys(gameCategories).includes(item.category))
            || !Object.keys(items.rarities).includes(item.rarity)
            || !fits(item, entry.slot, capacity)
            || entry.destinations.some(slot => isCell(slot) ? !fits(item, slot, capacity) : !fixedSlots.includes(slot))) {
            throw new Error(text.invalid);
        }
        if (ranges !== undefined && (!Array.isArray(ranges) || ranges.some(range =>
            !Array.isArray(range) || range.length !== 2 || !range.every(Number.isSafeInteger) ||
            range[0] < 1 || range[0] > range[1] || !fits(item, `bag_${range[1]}`, capacity)))) {
            throw new Error(text.invalid);
        }
        entry.item = item;
        for (const slot of occupiedSlots(entry)) {
            if (occupied.has(slot)) throw new Error(text.invalid);
            occupied.add(slot);
        }
    }
    return data;
}

export function inventoryRequest(client: QueryClient, userId: number, command?: InventoryCommand, signal?: AbortSignal) {
    return withUserAccess(client, userId, async access => {
        const discard = command?.discard === true;
        const response = await authorizedRequest(discard ? "discard" : command ? "move" : "", access, {
            scope: "inventory", signal, allowMissing: true,
            ...(command && {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify(command.discard ? { id: command.id } : { id: command.id, slot: command.slot }),
            }),
        });
        const data = await response.json().catch(() => null);
        signal?.throwIfAborted();
        if (!response.ok) {
            const message = validationMessages(data?.detail)[0] || validationMessages(data?.slot)[0]
                || validationMessages(data?.id)[0];
            throw new Error(message || (discard ? text.discardError : command ? text.moveError : text.loadError));
        }
        return readInventory(data);
    });
}

export function inventoryImage(client: QueryClient, userId: number, id: number, signal: AbortSignal) {
    return userImage(client, userId, "inventory", `${id}/image`, signal);
}
