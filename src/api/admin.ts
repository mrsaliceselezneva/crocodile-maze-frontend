import type { QueryClient } from "@tanstack/react-query";
import { withUserAccess } from "../auth/session.ts";
import { admin, errors } from "../i18n/index.ts";
import { authorizedRequest, validationMessages } from "./auth.ts";

export type AdminPage<T> = { count: number; results: T[] };

// Доступ к каталогу монстров для учителя ограничен чтением шаблонов в редакторе.
function rolesFor(path: string, method: string, query?: URLSearchParams) {
    if (/^groups\/\d+\/students\/\d+\/grants$/.test(path)
        || (method !== "POST" && /^groups\/\d+\/steps$/.test(path))) return ["ADMIN"] as const;
    const shared = /^(groups|mazes)(\/|$)/.test(path) || (method === "GET" && (
        (path === "monsters" && query?.get("is_active") === "true") || /^monsters\/\d+(\/image)?$/.test(path)
    ));
    return shared ? ["ADMIN", "TEACHER"] as const : ["ADMIN"] as const;
}

type Options = {
    method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
    body?: object | FormData;
    signal?: AbortSignal;
    query?: URLSearchParams;
};

export class AdminApiError extends Error {
    readonly fields: Record<string, string[]>;
    readonly status?: number;

    constructor(message: string, fields: Record<string, string[]> = {}, status?: number) {
        super(message);
        this.fields = fields;
        this.status = status;
    }
}

function messagesFor(value: unknown): string[] {
    if (value && typeof value === "object") return Object.values(value).flatMap(messagesFor);
    return validationMessages(value);
}

function apiError(response: Response, data: unknown, path: string) {
    const { status } = response;
    if (status === 404) return new AdminApiError(/\/\d+(\/|$)/.test(path) ? admin.missing : admin.unavailable, {}, status);
    if (status === 413) return new AdminApiError(admin.large, {}, status);
    if (!data || typeof data !== "object" || status >= 500) return new AdminApiError(admin.error, {}, status);

    const fields: Record<string, string[]> = {};
    const general: string[] = [];
    for (const [field, raw] of Object.entries(data)) {
        const messages = messagesFor(raw);
        if (!messages.length) continue;
        if (field === "non_field_errors" || field === "detail") general.push(...messages);
        else fields[field] = messages;
    }
    return new AdminApiError(general.join(" ") || (Object.keys(fields).length ? errors.invalidFields : admin.error), fields, status);
}

export function adminRequest<T>(
    client: QueryClient, adminId: number, path: string, { method = "GET", signal, body, query }: Options = {},
): Promise<T> {
    return withUserAccess(client, adminId, async access => {
        const response = await authorizedRequest(path.replace(/\/$/, ""), access, {
            scope: "admin", allowMissing: true, method, signal, query,
            ...(!body ? {} : body instanceof FormData ? { body } : {
                body: JSON.stringify(body), headers: { "Content-Type": "application/json" },
            }),
        });
        if (method !== "GET" && response.status === 204) return undefined as T;
        const data = await response.json().catch(() => null);
        signal?.throwIfAborted();
        if (!response.ok) throw apiError(response, data, path);
        if (!data || typeof data !== "object" || Array.isArray(data)) throw new AdminApiError(admin.invalid);
        if (method === "GET" && !path.replace(/\/$/, "").includes("/") &&
            (!Number.isSafeInteger(data.count) || data.count < 0 ||
            !Array.isArray(data.results) || data.count < data.results.length)) {
            throw new AdminApiError(admin.invalid);
        }
        return data as T;
    }, rolesFor(path.replace(/\/$/, ""), method, query));
}

export function adminImage(client: QueryClient, adminId: number, path: string, signal?: AbortSignal): Promise<Blob> {
    return withUserAccess(client, adminId, async access => {
        const response = await authorizedRequest(path.replace(/\/$/, ""), access, {
            scope: "admin", allowMissing: true, signal, headers: { Accept: "image/*" },
        });
        if (!response.ok) throw apiError(response, await response.json().catch(() => null), path);
        const blob = await response.blob();
        if (!blob.size || !/^image\/(png|jpeg|webp)$/.test(blob.type)) throw new AdminApiError(admin.invalid);
        return blob;
    }, rolesFor(path.replace(/\/$/, ""), "GET"));
}
