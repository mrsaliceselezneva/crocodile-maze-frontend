import type { QueryClient } from "@tanstack/react-query";
import { withUserAccess } from "../auth/session.ts";
import { validateItemFields } from "../components/ItemCard/item.ts";
import { inventory as text, items } from "../i18n/index.ts";
import { fits, occupants, pockets, slots, type Entry } from "../pages/Inventory/slots.ts";
import { authorizedRequest, validationMessages } from "./auth.ts";

export type Move = Pick<Entry, "id" | "slot">;

function readInventory(data: { items: Entry[] }): Entry[] {
    if (!Array.isArray(data?.items)) throw new Error(text.invalid);
    const entries = data.items;
    const ids = new Set<number>();
    for (const entry of entries) {
        if (!entry || !Number.isSafeInteger(entry.id) || entry.id < 1 || ids.has(entry.id)
            || !slots.includes(entry.slot) || !Array.isArray(entry.destinations)
            || entry.destinations.some(slot => !slots.includes(slot))) throw new Error(text.invalid);
        ids.add(entry.id);
        validateItemFields(entry.item);
        const { item } = entry;
        if (!Object.keys(items.categories).includes(item.category) || !Object.keys(items.rarities).includes(item.rarity)
            || !fits(item, entry.slot)) throw new Error(text.invalid);
    }
    for (const slot of slots) {
        const content = occupants(entries, slot);
        if (content.length > 1 && !(pockets.some(p => p === slot) && content.length === 2 &&
            content.every(entry => entry.item.category === "CONSUMABLE"))) throw new Error(text.invalid);
    }
    return entries;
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
    return withUserAccess(client, userId, async access => {
        const response = await authorizedRequest(`${id}/image`, access, {
            scope: "inventory", signal, allowMissing: true, headers: { Accept: "image/*" },
        });
        if (!response.ok) throw new Error(items.imageFailed);
        const blob = await response.blob();
        if (!blob.size || !/^image\/(png|jpeg|webp)$/.test(blob.type)) throw new Error(items.imageFailed);
        return blob;
    });
}
