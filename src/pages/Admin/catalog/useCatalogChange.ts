import { useMutation, useQueryClient } from "@tanstack/react-query";
import { adminRequest } from "@/api/admin";
import { useToast } from "@/components/Controls/useToast";
import { items, monsters } from "@/i18n";
import type { CatalogResource } from "./requests";

export type CatalogChange = {
    item: { id: number; is_active?: boolean };
    action: "archive" | "restore" | "remove" | "activate";
};

export function useCatalogChange(resource: CatalogResource, userId: number) {
    const client = useQueryClient();
    const notify = useToast();
    const text = resource === "items" ? items : monsters;

    function refresh() {
        const queries = [client.invalidateQueries({ queryKey: ["admin-monsters", userId] })];
        if (resource === "items") queries.push(client.invalidateQueries({ queryKey: ["admin-items", userId] }));
        return Promise.all(queries);
    }

    const change = useMutation({
        retry: false,
        networkMode: "always",
        mutationFn: async ({ item, action }: CatalogChange) => {
            const path = `${resource}/${item.id}/`;
            if (action === "remove") {
                await adminRequest(client, userId, path + "permanent", { method: "DELETE" });
                return;
            }
            if (action !== "activate") await adminRequest(client, userId, path + action, { method: "POST" });
            if (action === "activate" || (action === "restore" && "is_active" in item)) {
                try {
                    await adminRequest(client, userId, path, { method: "PATCH", body: { is_active: true } });
                } catch (error) {
                    if (action === "restore") throw new Error(text.restorePartial);
                    throw error;
                }
            }
        },
        onSuccess: (_, { action }) => notify(action === "activate" ? monsters.activateDone : text[`${action}Done`]),
        onError: error => notify(error.message, "error"),
        onSettled: refresh,
    });

    return { change, refresh };
}
