import type { QueryClient } from "@tanstack/react-query";
import { authorizedRequest, validationMessages } from "../../api/auth.ts";
import { userImage } from "../../api/userImage.ts";
import { sessionQuery, withUserAccess, type Session } from "../../auth/session.ts";
import text from "../../i18n/ru/game.json" with { type: "json" };
import type { Action, Direction, Queue, Run, SquadCommand, StudentStats, Upgrade } from "./model.ts";

export class BusyCellError extends Error {}

export const rewardsKey = (userId: number) => ["solutions", userId];
export const studentStatsKey = (userId: number) => ["student-stats", userId];
// У одного назначения разные прохождения для ученика и для взрослого после смены роли.
export const gameScope = (userId: number, personal: boolean) =>
    personal ? ["game", userId, "personal"] : ["game", userId];

// При закрытии страницы используем только текущий токен. Повтор с новой ревизией мог бы отменить другой ход.
export async function cancelPendingMove(client: QueryClient, userId: number, run: Run) {
    const proposal = run.squad?.proposal;
    if (!proposal || proposal.direction === "OPEN" || !proposal.confirmed.includes(userId)
        || run.finished_at || run.closed) return;
    const session = client.getQueryData<Session>(sessionQuery.queryKey);
    if (!session?.access || session.user.id !== userId) return;
    await authorizedRequest(`${run.id}/squad`, session.access, {
        scope: "game", method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CANCEL", revision: run.revision }),
    }).catch(() => undefined);
}

export async function refreshStudentStats(client: QueryClient, userId: number) {
    // У профиля и у отдельной карты разные запросы, но баллы развития общие.
    const queryKey = studentStatsKey(userId);
    await client.cancelQueries({ queryKey });
    await client.invalidateQueries({ queryKey });
}

export type Rewards = {
    steps: number;
    coins: number;
    points: number;
    handle: string;
    solved: number;
    multiplier_tenths: number;
    remainder_tenths: number;
    streak: number;
    record_days: number;
    yesterday: number;
    earned: number | null;
    settled_day: string | null;
    last_sync: string | null;
    pending: boolean;
    error: string;
    active: boolean;
};

// В профиле и шапке показываем один остаток, даже если изменился только баланс развития.
export function updateRewardPoints(client: QueryClient, userId: number, points: number) {
    client.setQueryData<Rewards>(rewardsKey(userId), current =>
        current && current.points !== points ? { ...current, points } : undefined,
    );
}

export function gameApi(client: QueryClient, userId: number) {
    function request<T>(path: string, signal?: AbortSignal, body?: object, query?: URLSearchParams): Promise<T> {
        return withUserAccess(client, userId, async access => {
            const response = await authorizedRequest(path, access, {
                scope: "game", signal, query, allowMissing: true,
                ...(body && {
                    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
                }),
            });
            const data = await response.json().catch(() => null);
            signal?.throwIfAborted();
            if (!response.ok || !data) {
                const message = validationMessages(data?.detail)[0] || validationMessages(data?.item_id)[0]
                    || validationMessages(data?.sword_id)[0] || validationMessages(data?.shield_id)[0]
                    || validationMessages(data?.confirmed)[0]
                    || validationMessages(data?.offer_index)[0] || validationMessages(data?.discard_ids)[0]
                    || validationMessages(data?.student_id)[0] || validationMessages(data?.action)[0]
                    || validationMessages(data?.note)[0]
                    || validationMessages(data?.revision)[0];
                if (response.status === 409 && data?.code === "busy_cell") throw new BusyCellError(message);
                throw new Error(message || text.error);
            }
            if (data.guidance) data.guidance.receivedAt = Date.now();
            return data;
        });
    }
    const statsQuery = (assignmentId?: number) => assignmentId
        ? new URLSearchParams({ assignment_id: String(assignmentId) }) : undefined;
    return {
        queue: (signal: AbortSignal) => request<Queue>("", signal),
        start: (id: number, signal: AbortSignal) => request<Run>(`${id}/start`, signal, {}),
        game: (id: number, signal: AbortSignal) => request<Run>(String(id), signal),
        move: (id: number, direction: Direction, revision: number) =>
            request<Run>(`${id}/move`, undefined, { direction, revision }),
        squad: (id: number, command: SquadCommand, revision: number) =>
            request<Run>(`${id}/squad`, undefined, {
                revision, action: command.squad,
                ...((command.squad === "INVITE" || command.squad === "REVOKE" || command.squad === "ELECT"
                    || command.squad === "OFFER") && { student_id: command.student_id }),
                ...((command.squad === "OFFER" || command.squad === "RECEIVE" || command.squad === "REFUSE"
                    || command.squad === "WITHDRAW") && { item_id: command.item_id }),
                ...(command.squad === "NOTE" && { note: command.note }),
            }),
        action: (id: number, command: Action, revision: number) =>
            request<Run>(`${id}/action`, undefined, {
                revision, action: command.action,
                ...(["PITCH", "RAISE", "SUMMON", "GUIDANCE", "USE", "ATTACK", "CAST", "GUARD", "SWAP", "TAKE", "LEAVE", "BUY"].includes(command.action) && "item_id" in command
                    && { item_id: command.item_id }),
                ...(command.action === "FORGE" && {
                    item_id: command.item_id, sword_id: command.sword_id, shield_id: command.shield_id, confirmed: command.confirmed,
                }),
                ...(command.action === "TAKE" && { discard_ids: command.discard_ids }),
                ...(command.action === "BUY" && { offer_index: command.offer_index }),
                ...(command.action === "SWAP" && { hand_id: command.hand_id }),
            }),
        enemyImage: (id: number, signal: AbortSignal) => userImage(client, userId, "game", `${id}/enemy-image`, signal),
        offerImage: (id: number, itemId: number, signal: AbortSignal) =>
            userImage(client, userId, "game", `${id}/offer-image/${itemId}`, signal),
        rewards: (signal: AbortSignal) => request<Rewards>("rewards", signal),
        stats: (signal: AbortSignal, assignmentId?: number) =>
            request<StudentStats>("stats", signal, undefined, statsQuery(assignmentId)),
        upgrade: (stat: Upgrade, revision: number, assignmentId?: number) =>
            request<StudentStats>("stats", undefined, { stat, revision }, statsQuery(assignmentId)),
    };
}
