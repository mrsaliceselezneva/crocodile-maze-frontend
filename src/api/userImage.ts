import type { QueryClient } from "@tanstack/react-query";
import { withUserAccess } from "../auth/session.ts";
import { items } from "../i18n/index.ts";
import { authorizedRequest } from "./auth.ts";

export function userImage(client: QueryClient, userId: number, scope: "inventory" | "game",
    path: string, signal: AbortSignal) {
    return withUserAccess(client, userId, async access => {
        const response = await authorizedRequest(path, access, {
            scope, signal, allowMissing: true, headers: { Accept: "image/*" },
        });
        if (!response.ok) throw new Error(items.imageFailed);
        const blob = await response.blob();
        signal.throwIfAborted();
        if (!blob.size || !/^image\/(png|jpeg|webp)$/.test(blob.type)) throw new Error(items.imageFailed);
        return blob;
    });
}
