import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminRequest, type AdminPage } from "@/api/admin";
import { admin } from "@/i18n";
import type { Monster } from "../monsters/model";

type Option = Pick<Monster, "id" | "name" | "kind" | "drop_item_name" | "drop_item_available" | "drop_chance">;

export function useMazeMonsters(userId: number) {
    const client = useQueryClient();
    return useQuery({
        queryKey: ["admin-monsters", userId, "maze-options"],
        queryFn: async ({ signal }) => {
            const options: Option[] = [];
            // Список каталога разбит на страницы, редактору нужны все доступные виды.
            for (let page = 1; ; page++) {
                const query = new URLSearchParams({
                    page: String(page), page_size: "100", ordering: "name", is_active: "true", is_archived: "false",
                });
                const data = await adminRequest<AdminPage<Option>>(client, userId, "monsters", { query, signal });
                for (const { id, name, kind, drop_item_name, drop_item_available, drop_chance } of data.results) {
                    if (!Number.isSafeInteger(id) || id < 1 || typeof name !== "string" || !name.trim()
                        || (kind !== "MONSTER" && kind !== "MIMIC")) {
                        throw new Error(admin.invalid);
                    }
                    options.push({ id, name, kind, drop_item_name, drop_item_available, drop_chance });
                }
                if (!data.results.length || options.length >= data.count) return options;
            }
        },
        // После настройки мимика в соседней вкладке обновляем варианты без перезагрузки карты.
        refetchOnWindowFocus: true,
        staleTime: 0,
        retry: false,
        networkMode: "always",
    });
}
