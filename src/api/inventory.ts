import type { QueryClient } from "@tanstack/react-query";
import { withUserAccess } from "../auth/session.ts";
import { companionNames, type CompanionKind } from "../components/ItemCard/companion.ts";
import { displayItem, gameCategories, validateItemFields } from "../components/ItemCard/item.ts";
import { inventory as text, items } from "../i18n/index.ts";
import { baseBagSlots, fits, fixedSlots, isCell, occupiedSlots, type Entry, type Slot } from "../pages/Inventory/slots.ts";
import { authorizedRequest, validationMessages } from "./auth.ts";
import { userImage } from "./userImage.ts";

export type Transfer = { id: number; operation: "EQUIP" | "PACK" | "TAKE"; discard?: false };
export type InventoryCommand = { id: number; slot: Entry["slot"]; discard?: false } | { id: number; discard: true } | Transfer;
export type CompanionInventory = {
    kind: CompanionKind | "";
    items: Entry[];
    pending_loot: boolean;
    equip: number[];
    pack: number[];
    take: number[];
};

type Inventory = { items: Entry[]; in_battle?: boolean; bag_slots?: number; companion?: CompanionInventory };

function readInventory(data: Inventory): Inventory {
    if (!Array.isArray(data?.items) || (data.in_battle !== undefined && typeof data.in_battle !== "boolean")) {
        throw new Error(text.invalid);
    }
    const { items: entries, bag_slots: capacity = baseBagSlots } = data;
    if (!Number.isSafeInteger(capacity) || capacity < baseBagSlots || capacity > baseBagSlots + Math.floor((2 ** 31 - 1) / 10)) {
        throw new Error(text.invalid);
    }
    const hero = readEntries(entries, capacity);
    const { companion } = data;
    if (companion !== undefined) {
        if (!companion || !Array.isArray(companion.items) || typeof companion.pending_loot !== "boolean" ||
            !(companion.kind === "" || Object.keys(companionNames).includes(companion.kind))) throw new Error(text.invalid);
        const held = readEntries(companion.items, 2);
        const hasBag = companion.kind === "SKELETON" || companion.kind === "ENT";
        const allowed = (options: number[], ids: Set<number>) => Array.isArray(options)
            && options.every(id => ids.has(id)) && (!options.length || (!data.in_battle && !companion.pending_loot));
        if (!allowed(companion.take, held) || !allowed(companion.pack, hero) || !allowed(companion.equip, hero)
            || (companion.kind !== "SKELETON" && companion.equip.length)
            || (!hasBag && (companion.pack.length || (companion.kind && held.size)))
            || companion.items.some(entry => entry.destinations.length || entry.bag_ranges
                || (!isCell(entry.slot) && (companion.kind === "ENT"
                    || (entry.slot !== "right_hand" && entry.slot !== "left_hand"))))) {
            throw new Error(text.invalid);
        }
    }
    return data;
}

function readEntries(entries: Entry[], capacity: number) {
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
    return ids;
}

export function inventoryRequest(client: QueryClient, userId: number, command?: InventoryCommand, signal?: AbortSignal) {
    return withUserAccess(client, userId, async access => {
        const discard = command?.discard === true;
        const transfer = command && "operation" in command;
        const response = await authorizedRequest(transfer ? "companion" : discard ? "discard" : command ? "move" : "", access, {
            scope: "inventory", signal, allowMissing: true,
            ...(command && {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify(transfer ? { id: command.id, operation: command.operation }
                    : command.discard ? { id: command.id } : { id: command.id, slot: command.slot }),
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

export function inventoryImage(client: QueryClient, userId: number, id: number, signal: AbortSignal, companion = false) {
    return userImage(client, userId, "inventory", `${companion ? "companion/" : ""}${id}/image`, signal);
}
