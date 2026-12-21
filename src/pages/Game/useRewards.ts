import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { gameApi, rewardsKey } from "./api";

export function useRewards(userId: number, enabled: boolean) {
    const client = useQueryClient();
    const { data, refetch } = useQuery({
        queryKey: rewardsKey(userId), queryFn: ({ signal }) => gameApi(client, userId).rewards(signal),
        enabled, refetchInterval: 30000, refetchOnWindowFocus: "always", retry: false,
    });
    useEffect(() => {
        if (!enabled) return;
        // React Query отслеживает видимость вкладки. Окно может оставаться видимым и без фокуса.
        const focus = () => { void refetch({ cancelRefetch: false }); };
        window.addEventListener("focus", focus);
        return () => window.removeEventListener("focus", focus);
    }, [enabled, refetch]);
    return data;
}
