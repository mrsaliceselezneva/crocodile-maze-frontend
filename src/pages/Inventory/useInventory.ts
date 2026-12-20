import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { inventoryImage, inventoryRequest, type Move } from "@/api/inventory";
import { useItemPicture } from "@/components/ItemCard/useItemPicture";
import { inventory as text } from "@/i18n";
import { atHand, slotLabel, type Entry, type Slot } from "./slots";

export function useInventoryPicture(userId: number, entry: Entry) {
    const client = useQueryClient();
    const image = useItemPicture(["inventory-image", userId, entry.id], !!entry.item.image,
        signal => inventoryImage(client, userId, entry.id, signal));
    return { ...entry.item, image: image.url };
}

export function useInventory(userId: number) {
    const client = useQueryClient();
    const queryKey = ["inventory", userId];
    const [selectedId, select] = useState<number>();
    const [announcement, announce] = useState("");
    const query = useQuery({
        queryKey,
        queryFn: ({ signal }) => inventoryRequest(client, userId, undefined, signal),
        retry: false,
        networkMode: "always",
    });
    const entries = query.data ?? [];
    const selected = entries.find(entry => entry.id === selectedId);
    const mutation = useMutation({
        mutationFn: (command: Move) => inventoryRequest(client, userId, command),
        networkMode: "always",
        retry: false,
        onMutate: () => client.cancelQueries({ queryKey }),
        onSuccess: async (items, { id }) => {
            await client.cancelQueries({ queryKey });
            client.setQueryData(queryKey, items);
            select(undefined);
            const moved = items.find(entry => entry.id === id);
            if (moved) {
                const label = atHand(moved.slot) && moved.item.size === "LARGE" ? text.bothHands : slotLabel(moved.slot);
                announce(text.moved.replace("{slot}", label).replace("{name}", () => moved.item.name));
            }
        },
        onError: () => client.invalidateQueries({ queryKey }),
    });

    function inspect(id?: number) {
        if (mutation.isPending) return;
        mutation.reset();
        select(id);
    }

    function move(entry: Entry, slot: Slot) {
        if (!mutation.isPending && entry.destinations.includes(slot)) mutation.mutate({ id: entry.id, slot });
    }

    return { entries, selected, inspect, move, query, announcement, busy: mutation.isPending, error: mutation.error };
}
