import type { QueryClient } from "@tanstack/react-query";
import { authorizedRequest, validationMessages } from "../../api/auth.ts";
import { withUserAccess } from "../../auth/session.ts";
import text from "../../i18n/ru/posts.json" with { type: "json" };

export type UnreadPosts = {
    ids: number[];
    latest: { id: number; title: string; page: number } | null;
};

const key = (userId: number) => ["post-unread", userId] as const;
const roles = ["STUDENT", "TEACHER", "ADMIN"] as const;
const batchSize = 100;
const positive = (n: number) => Number.isSafeInteger(n) && n > 0;

function readStatus(value: UnreadPosts): UnreadPosts {
    const { ids, latest } = value ?? {};
    if (!Array.isArray(ids) || !ids.every(positive) || new Set(ids).size !== ids.length) {
        throw new Error(text.invalid);
    }
    if (!ids.length) {
        if (latest !== null) throw new Error(text.invalid);
        return { ids, latest };
    }
    if (!latest || latest.id !== ids[0] || !positive(latest.page)
        || typeof latest.title !== "string" || !latest.title.trim()) throw new Error(text.invalid);
    return { ids, latest };
}

export function unreadQuery(client: QueryClient, userId: number) {
    return {
        queryKey: key(userId), retry: false, gcTime: 0, refetchInterval: 30_000, refetchOnWindowFocus: "always" as const,
        queryFn: ({ signal }: { signal: AbortSignal }) => withUserAccess(client, userId, async access => {
            signal.throwIfAborted();
            const response = await authorizedRequest("unread", access, {
                scope: "posts", method: "GET", signal, allowMissing: true,
            });
            const data = await response.json().catch(() => null);
            signal.throwIfAborted();
            if (!response.ok) throw new Error(validationMessages(data?.detail)[0] || text.error);
            return readStatus(data);
        }, roles),
    };
}

export async function markPostsRead(client: QueryClient, userId: number, ids: number[]): Promise<void> {
    if (!Array.isArray(ids) || !ids.length) throw new Error(text.invalid);
    const unique = [...new Set(ids)];
    if (!unique.every(positive)) throw new Error(text.invalid);
    const queryKey = key(userId);
    let changed = false;
    try {
        for (let start = 0; start < unique.length; start += batchSize) {
            const batch = unique.slice(start, start + batchSize);
            const response = await withUserAccess(client, userId, access =>
                authorizedRequest("read", access, {
                    scope: "posts", method: "POST", allowMissing: true,
                    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: batch }),
                }), roles);
            if (response.status !== 204) {
                if (response.ok) throw new Error(text.invalid);
                const data = await response.json().catch(() => null);
                throw new Error(validationMessages(data?.detail)[0] || text.readError);
            }
            changed = true;
            // За время POST могли прийти новые посты. Удаляем из текущего списка только подтверждённые ID.
            await client.cancelQueries({ queryKey, exact: true });
            const confirmed = new Set(batch);
            client.setQueryData<UnreadPosts>(queryKey, current => current && ({
                ids: current.ids.filter(id => !confirmed.has(id)),
                latest: current.latest && !confirmed.has(current.latest.id) ? current.latest : null,
            }));
        }
    } finally {
        // Сведения о следующем непрочитанном посте берём с сервера и при частичном успехе.
        if (changed) void client.invalidateQueries({ queryKey, exact: true });
    }
}
