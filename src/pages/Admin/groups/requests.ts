import type { QueryClient } from "@tanstack/react-query";
import { adminRequest, type AdminPage } from "../../../api/admin.ts";
import { mazeLabel } from "../../../api/mazeName.ts";
import text from "../../../i18n/ru/groups.json" with { type: "json" };
import { readSummary, type MazeSummary } from "../mazes/model.ts";
import { creatorHandle } from "../person.ts";
import { readAdminUser, type AdminUser } from "../users/users.ts";
import {
    batchLimit, fullName, maxSteps, pageParams, readGroup, resources,
    type Candidate, type Filter, type Group, type PickKind, type Resource,
} from "./model.ts";

type GrantEntry = {
    request_id: string;
    student_id: number;
    administrator: string | null;
    source: keyof typeof text.grantSources;
    detail: string;
    group_id: number | null;
    group_name: string | null;
    created_at: string | null;
    resource: Uppercase<Resource>;
    amount: number;
};

export type HistoryFilter = { page: number; size: number; resource?: Resource; source: "ALL" | "AUTO" | "MANUAL" };

function validAdjustment(amount: number) {
    return Number.isSafeInteger(amount) && amount !== 0 && Math.abs(amount) <= maxSteps;
}

export async function grantHistory(
    client: QueryClient, userId: number, groupId: number, studentId: number, filter: HistoryFilter, signal: AbortSignal,
) {
    const query = new URLSearchParams({ page: String(filter.page), page_size: String(filter.size), source: filter.source });
    if (filter.resource) query.set("resource", filter.resource.toUpperCase());
    const path = "groups/" + groupId + "/students/" + studentId + "/grants";
    const page = await adminRequest<AdminPage<GrantEntry>>(client, userId, path, { query, signal });
    if (!Array.isArray(page.results) || !Number.isSafeInteger(page.count) || page.count < page.results.length
        || page.results.length > filter.size) throw new Error(text.invalid);
    const ids = new Set<string>();
    const results = page.results.map(row => {
        const resource = resources.find(key => key.toUpperCase() === row?.resource);
        const manual = row?.source === "MANUAL";
        if (!resource || (filter.resource && filter.resource !== resource) || row.student_id !== studentId
            || typeof row.request_id !== "string" || !row.request_id || ids.has(row.request_id)
            || (manual ? !validAdjustment(row.amount) : !Number.isSafeInteger(row.amount) || row.amount < 1)
            || !Object.keys(text.grantSources).includes(row.source) || typeof row.detail !== "string"
            || (filter.source !== "ALL" && manual !== (filter.source === "MANUAL"))
            || (row.created_at === null ? row.source !== "CODEFORCES" || !row.detail.trim()
                : typeof row.created_at !== "string" || !Number.isFinite(Date.parse(row.created_at)))
            || (manual ? typeof row.administrator !== "string" || !row.administrator.trim() : row.administrator !== null)
            || (row.group_id === null ? row.group_name !== null
                : !Number.isSafeInteger(row.group_id) || row.group_id < 1
                    || typeof row.group_name !== "string" || !row.group_name.trim())) throw new Error(text.invalid);
        ids.add(row.request_id);
        return { ...row, resource };
    });
    return { count: page.count, results };
}

export async function candidates(
    client: QueryClient, userId: number, kind: PickKind | "teachers", filter: Filter, signal: AbortSignal, mine = false,
): Promise<AdminPage<Candidate>> {
    const query = pageParams(filter);
    if (kind !== "mazes") {
        const role = kind === "teachers" ? "TEACHER" : "STUDENT";
        query.set("role", role);
        query.set("is_active", "true");
        query.set("ordering", "last_name");
        const page = await adminRequest<AdminPage<AdminUser>>(client, userId, "users", { query, signal });
        const results = page.results.map(readAdminUser).map(student => {
            if (student.role !== role) throw new Error(text.invalid);
            return { id: student.id, title: fullName(student), subtitle: student.username, avatar: student.avatar };
        });
        return { count: page.count, results };
    }
    query.set("status", "READY,IN_USE");
    if (mine) query.set("mine", "true");
    const page = await adminRequest<AdminPage<MazeSummary>>(client, userId, "mazes", { query, signal });
    const results = page.results.map(readSummary).map(maze => {
        if (maze.status === "DRAFT" || (mine && !maze.can_edit)) throw new Error(text.invalid);
        const size = maze.width + " × " + maze.height;
        return { id: maze.id, title: mazeLabel(maze), subtitle: maze.creator ? size + " · " + creatorHandle(maze.creator) : size };
    });
    return { count: page.count, results };
}

export type Change =
    | { action: "create"; name: string; teacherId?: number | null; allowSquads?: boolean }
    | { action: "rename"; groupId: number; name?: string; teacherId?: number | null; allowSquads?: boolean }
    | { action: "deleteGroup"; groupId: number }
    | { action: "invite" | "addPlayer"; groupId: number; username: string }
    | { action: "revoke"; groupId: number; id: number }
    | { action: PickKind; groupId: number; ids: number[] }
    | { action: "removeStudent" | "removeMaze" | "removePlayer"; groupId: number; id: number }
    | { action: "grant"; groupId: number; studentId: number; resource: Resource; amount: number; requestId: string };

export type Grant = Extract<Change, { action: "grant" }>;

// Ключ повторяется только для той же операции после ошибки сети, включая знак суммы.
export function grantAttempt(previous: Grant | null, groupId: number, studentId: number, resource: Resource, amount: number): Grant {
    if (previous?.groupId === groupId && previous.studentId === studentId
        && previous.resource === resource && previous.amount === amount) return previous;
    return { action: "grant", groupId, studentId, resource, amount, requestId: crypto.randomUUID() };
}

export function groupRequest(change: Change) {
    const path = change.action === "create" ? "groups" : "groups/" + change.groupId;
    switch (change.action) {
        case "create":
        case "rename": {
            const body: { name?: string; teacher_id?: number | null; allow_squads?: boolean } = {};
            if (change.action === "create" || change.name !== undefined) {
                const name = change.name?.trim();
                if (!name || name.length > 150) throw new Error(text.invalidName);
                body.name = name;
            }
            if (change.teacherId !== undefined) body.teacher_id = change.teacherId;
            if (change.allowSquads !== undefined) {
                if (typeof change.allowSquads !== "boolean") throw new Error(text.invalid);
                body.allow_squads = change.allowSquads;
            }
            if (!Object.keys(body).length) throw new Error(text.invalid);
            return { path, method: change.action === "create" ? "POST" as const : "PATCH" as const, body };
        }
        case "deleteGroup":
            return { path, method: "DELETE" as const };
        case "invite":
        case "addPlayer": {
            const player = change.action === "addPlayer";
            const username = change.username.trim().replace(/^@+/, "").trim();
            if (!username || username.length > 150) throw new Error(player ? text.invalidPlayer : text.invalidHandle);
            return { path: path + (player ? "/players" : "/invitations"), method: "POST" as const, body: { username } };
        }
        case "removePlayer":
            if (!Number.isSafeInteger(change.id) || change.id < 1) throw new Error(text.invalid);
            return { path: path + "/players/" + change.id, method: "DELETE" as const };
        case "revoke":
            return { path: path + "/invitations/" + change.id, method: "DELETE" as const };
        case "students":
        case "mazes": {
            const ids = [...new Set(change.ids)];
            if (!ids.length || ids.some(id => !Number.isSafeInteger(id) || id < 1)) throw new Error(text.invalid);
            if (ids.length > batchLimit) throw new Error(text.limit);
            return {
                path: path + "/" + change.action, method: "POST" as const,
                body: change.action === "students" ? { student_ids: ids } : { maze_ids: ids },
            };
        }
        case "removeStudent":
        case "removeMaze":
            return {
                path: path + (change.action === "removeStudent" ? "/students/" : "/mazes/") + change.id,
                method: "DELETE" as const,
            };
        case "grant":
            if (!resources.includes(change.resource)) throw new Error(text.invalid);
            if (!validAdjustment(change.amount)) throw new Error(text.invalidAmount);
            return {
                path: path + "/steps", method: "POST" as const,
                body: {
                    student_id: change.studentId, resource: change.resource.toUpperCase(),
                    amount: change.amount, request_id: change.requestId,
                },
            };
    }
}

export async function changeGroup(client: QueryClient, userId: number, change: Change) {
    const { path, ...options } = groupRequest(change);
    const result = await adminRequest<Group>(client, userId, path, options);
    if (change.action === "deleteGroup") return null;
    return readGroup(result, change.action === "create" ? undefined : change.groupId);
}
