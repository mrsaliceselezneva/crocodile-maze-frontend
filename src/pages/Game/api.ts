import type { QueryClient } from "@tanstack/react-query";
import { authorizedRequest, validationMessages } from "../../api/auth.ts";
import { userImage } from "../../api/userImage.ts";
import { withUserAccess } from "../../auth/session.ts";
import text from "../../i18n/ru/game.json" with { type: "json" };
import type { Action, Direction, Queue, Run } from "./model.ts";

export type Rewards = {
    handle: string;
    solved: number;
    multiplier_tenths: number;
    remainder_tenths: number;
    streak: number;
    today: number;
    last_sync: string | null;
    pending: boolean;
    retry_after: number;
    error: string;
    active: boolean;
};

export function gameApi(client: QueryClient, userId: number) {
    function request<T>(path: string, signal?: AbortSignal, body?: object): Promise<T> {
        return withUserAccess(client, userId, async access => {
            const response = await authorizedRequest(path, access, {
                scope: "game", signal, allowMissing: true,
                ...(body && {
                    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
                }),
            });
            const data = await response.json().catch(() => null);
            signal?.throwIfAborted();
            if (!response.ok || !data) {
                const message = validationMessages(data?.detail)[0] || validationMessages(data?.item_id)[0]
                    || validationMessages(data?.action)[0] || validationMessages(data?.revision)[0];
                throw new Error(message || text.error);
            }
            return data;
        });
    }
    return {
        queue: (signal: AbortSignal) => request<Queue>("", signal),
        game: (id: number, signal: AbortSignal) => request<Run>(String(id), signal),
        move: (id: number, direction: Direction, revision: number) =>
            request<Run>(`${id}/move`, undefined, { direction, revision }),
        action: (id: number, command: Action, revision: number) =>
            request<Run>(`${id}/action`, undefined, {
                revision, action: command.action, ...(command.action !== "OPEN" && { item_id: command.item_id }),
            }),
        enemyImage: (id: number, signal: AbortSignal) => userImage(client, userId, "game", `${id}/enemy-image`, signal),
        offerImage: (id: number, itemId: number, signal: AbortSignal) =>
            userImage(client, userId, "game", `${id}/offer-image/${itemId}`, signal),
        rewards: (signal: AbortSignal) => request<Rewards>("rewards", signal),
        sync: () => request<Rewards>("rewards/sync", undefined, {}),
    };
}
