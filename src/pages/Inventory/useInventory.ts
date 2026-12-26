import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { inventoryImage, inventoryRequest, type InventoryCommand, type Transfer } from "@/api/inventory";
import { useItemPicture } from "@/components/ItemCard/useItemPicture";
import { inventory as text } from "@/i18n";
import { refreshStudentStats } from "../Game/api";
import { baseBagSlots, canMove, slotLabel, type Entry, type Slot } from "./slots";

export function useInventoryPicture(userId: number, entry: Entry, companion = false) {
    const client = useQueryClient();
    const image = useItemPicture([companion ? "companion-image" : "inventory-image", userId, entry.id], !!entry.item.image,
        signal => inventoryImage(client, userId, entry.id, signal, companion));
    return { ...entry.item, image: image.url };
}

export function useInventory(userId: number) {
    const client = useQueryClient();
    const queryKey = ["inventory", userId];
    const gameKey = ["game", userId];
    const sending = useRef(false);
    const [selectedId, select] = useState<number>();
    const [announcement, announce] = useState("");
    const query = useQuery({
        queryKey,
        queryFn: ({ signal }) => inventoryRequest(client, userId, undefined, signal),
        retry: false,
        networkMode: "always",
    });
    const entries = query.data?.items ?? [];
    const capacity = query.data?.bag_slots ?? baseBagSlots;
    const inBattle = query.data?.in_battle === true;
    const selected = entries.find(entry => entry.id === selectedId);
    const mutation = useMutation({
        mutationFn: (command: InventoryCommand) => inventoryRequest(client, userId, command),
        networkMode: "always",
        retry: false,
        onMutate: () => client.cancelQueries({ queryKey }),
        onSuccess: async (inventory, command) => {
            await client.cancelQueries({ queryKey });
            client.setQueryData(queryKey, inventory);
            void client.invalidateQueries({ queryKey: gameKey });
            void refreshStudentStats(client, userId);
            select(undefined);
            if ("operation" in command) {
                const take = command.operation === "TAKE";
                client.removeQueries({ queryKey: [take ? "companion-image" : "inventory-image", userId, command.id] });
                announce(take ? text.companion.taken : text.companion.given);
                return;
            }
            if (command.discard) {
                void client.invalidateQueries({ queryKey, refetchType: "none" });
                client.removeQueries({ queryKey: ["inventory-image", userId, command.id] });
                announce(text.discarded);
                return;
            }
            const moved = inventory.items.find(entry => entry.id === command.id);
            if (moved) {
                const label = slotLabel(moved.slot, moved.item.size === "LARGE");
                announce(text.moved.replace("{slot}", label).replace("{name}", () => moved.item.name));
            }
        },
        onError: (_, command) => {
            if (command.discard || "operation" in command) void client.invalidateQueries({ queryKey: gameKey });
            return client.invalidateQueries({ queryKey });
        },
        onSettled: () => { sending.current = false; },
    });

    function inspect(id?: number) {
        if (mutation.isPending) return;
        mutation.reset();
        select(id);
    }

    function submit(command: InventoryCommand, onSuccess?: () => void) {
        if (inBattle || sending.current || mutation.isPending) return;
        sending.current = true;
        mutation.mutate(command, { onSuccess });
    }

    function move(entry: Entry, slot: Slot) {
        if (canMove(entry, slot)) submit({ id: entry.id, slot });
    }

    function discard(entry: Entry) {
        if (entry === selected) submit({ id: entry.id, discard: true });
    }

    function transfer(command: Transfer, done?: () => void) {
        submit(command, done);
    }

    return { entries, capacity, inBattle, selected, inspect, move, discard, query, announcement, transfer,
        companion: query.data?.companion,
        busy: mutation.isPending, error: mutation.error };
}
