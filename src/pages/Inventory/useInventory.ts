import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { inventoryImage, inventoryRequest, type Move } from "@/api/inventory";
import { useItemPicture } from "@/components/ItemCard/useItemPicture";
import { inventory as text } from "@/i18n";
import { slotLabel, type Entry, type Slot } from "./slots";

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
    const entries = query.data?.items ?? [];
    const inBattle = query.data?.in_battle === true;
    const selected = entries.find(entry => entry.id === selectedId);
    const mutation = useMutation({
        mutationFn: (command: Move) => inventoryRequest(client, userId, command),
        networkMode: "always",
        retry: false,
        onMutate: () => client.cancelQueries({ queryKey }),
        onSuccess: async (inventory, { id }) => {
            await client.cancelQueries({ queryKey });
            client.setQueryData(queryKey, inventory);
            void client.invalidateQueries({ queryKey: ["game", userId] });
            select(undefined);
            const moved = inventory.items.find(entry => entry.id === id);
            if (moved) {
                const label = slotLabel(moved.slot, moved.item.size === "LARGE");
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
        if (!inBattle && !mutation.isPending && entry.destinations.includes(slot)) mutation.mutate({ id: entry.id, slot });
    }

    return { entries, inBattle, selected, inspect, move, query, announcement, busy: mutation.isPending, error: mutation.error };
}
