import type { QueryClient } from "@tanstack/react-query";
import { authorizedRequest, validationMessages } from "../../api/auth.ts";
import { withUserAccess } from "../../auth/session.ts";
import text from "../../i18n/ru/invitations.json" with { type: "json" };

export type Invitation = {
    id: number;
    group_id: number;
    group_name: string;
    teacher: { id: number; username: string; first_name: string; last_name: string };
};

const key = (userId: number) => ["invitations", userId];
const validId = (id: number) => Number.isSafeInteger(id) && id > 0;

function readInvitations(rows: Invitation[]): Invitation[] {
    if (!Array.isArray(rows)) throw new Error(text.error);
    const seen = new Set<number>();
    for (const row of rows) {
        const teacher = row?.teacher;
        if (!row || !validId(row.id) || seen.has(row.id) || !validId(row.group_id)
            || typeof row.group_name !== "string" || !row.group_name.trim()
            || !teacher || !validId(teacher.id) || typeof teacher.username !== "string" || !teacher.username.trim()
            || typeof teacher.first_name !== "string" || typeof teacher.last_name !== "string") {
            throw new Error(text.error);
        }
        seen.add(row.id);
    }
    return rows;
}

export function invitationsQuery(client: QueryClient, userId: number) {
    return {
        queryKey: key(userId), retry: false, gcTime: 0, refetchInterval: 15_000, refetchOnWindowFocus: "always" as const,
        queryFn: ({ signal }: { signal: AbortSignal }) => withUserAccess(client, userId, async access => {
            const response = await authorizedRequest("invitations", access, { scope: "game", allowMissing: true, signal });
            const data = await response.json().catch(() => null);
            signal.throwIfAborted();
            if (!response.ok) throw new Error(validationMessages(data?.detail)[0] || text.error);
            return readInvitations(data);
        }, ["STUDENT"]),
    };
}

export async function answerInvitation(client: QueryClient, userId: number, id: number, accept: boolean) {
    if (!validId(id) || typeof accept !== "boolean") throw new Error(text.answerError);
    const queryKey = key(userId);
    try {
        const response = await withUserAccess(client, userId, access =>
            authorizedRequest("invitations/" + id, access, {
                scope: "game", method: "POST", allowMissing: true,
                headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accept }),
            }), ["STUDENT"]);
        if (response.status !== 204 && response.status !== 404) {
            const data = await response.json().catch(() => null);
            throw new Error(validationMessages(data?.detail)[0] || validationMessages(data?.accept)[0] || text.answerError);
        }
        // Запрос списка, начатый до ответа, уже не должен вернуть карточку и счётчик.
        await client.cancelQueries({ queryKey });
        client.setQueryData<Invitation[]>(queryKey, rows => rows?.filter(row => row.id !== id));
        if (response.status === 404) throw new Error(text.gone);
    } finally {
        // Другой сеанс мог ответить первым. Перечитываем также очередь доступных лабиринтов.
        void client.invalidateQueries({ queryKey });
        void client.invalidateQueries({ queryKey: ["game", userId, "list"] });
    }
}
