import type { QueryClient } from "@tanstack/react-query";
import { withUserAccess } from "../auth/session.ts";
import { displayItem, validateItemFields } from "../components/ItemCard/item.ts";
import { inventory as text, items } from "../i18n/index.ts";
import { fits, occupants, slots, type Entry } from "../pages/Inventory/slots.ts";
import { authorizedRequest, validationMessages } from "./auth.ts";
import { userImage } from "./userImage.ts";

export type Move = Pick<Entry, "id" | "slot">;

type Inventory = { items: Entry[]; in_battle?: boolean };

function readInventory(data: Inventory): Inventory {
    if (!Array.isArray(data?.items) || (data.in_battle !== undefined && typeof data.in_battle !== "boolean")) {
        throw new Error(text.invalid);
    }
    const entries = data.items;
    const ids = new Set<number>();
    for (const entry of entries) {
        if (!entry || !Number.isSafeInteger(entry.id) || entry.id < 1 || ids.has(entry.id)
            || !slots.includes(entry.slot) || !Array.isArray(entry.destinations)
            || entry.destinations.some(slot => !slots.includes(slot))) throw new Error(text.invalid);
        ids.add(entry.id);
        validateItemFields(entry.item);
        const item = displayItem(entry.item);
        if (!entry.item.category || (item.category && !Object.keys(items.categories).includes(item.category))
            || !Object.keys(items.rarities).includes(item.rarity)
            || !fits(item, entry.slot)) throw new Error(text.invalid);
        entry.item = item;
    }
    for (const slot of slots) {
        if (occupants(entries, slot).length > 1) throw new Error(text.invalid);
    }
    return data;
}

export function inventoryRequest(client: QueryClient, userId: number, move?: Move, signal?: AbortSignal) {
    return withUserAccess(client, userId, async access => {
        const response = await authorizedRequest(move ? "move" : "", access, {
            scope: "inventory", signal, allowMissing: true,
            ...(move && {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id: move.id, slot: move.slot }),
            }),
        });
        const data = await response.json().catch(() => null);
        signal?.throwIfAborted();
        if (!response.ok) {
            const message = validationMessages(data?.detail)[0] || validationMessages(data?.slot)[0];
            throw new Error(message || (move ? text.moveError : text.loadError));
        }
        return readInventory(data);
    });
}

export function inventoryImage(client: QueryClient, userId: number, id: number, signal: AbortSignal) {
    return userImage(client, userId, "inventory", `${id}/image`, signal);
}
