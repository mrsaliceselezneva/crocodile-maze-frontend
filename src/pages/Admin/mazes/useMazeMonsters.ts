import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminRequest, type AdminPage } from "@/api/admin";
import { readMonster, type Monster } from "../monsters/model";

export function useMazeMonsters(userId: number) {
    const client = useQueryClient();
    return useQuery({
        queryKey: ["admin-monsters", userId, "maze-catalog"],
        queryFn: async ({ signal }) => {
            // Сохраняем полные данные со всех страниц каталога, чтобы при выборе
            // клетки показывать характеристики без отдельного запроса за монстром.
            const options: Monster[] = [];
            for (let page = 1; ; page++) {
                const query = new URLSearchParams({
                    page: String(page), page_size: "100", ordering: "name", is_active: "true", is_archived: "false",
                });
                const data = await adminRequest<AdminPage<Monster>>(client, userId, "monsters", { query, signal });
                options.push(...data.results.map(readMonster));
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
