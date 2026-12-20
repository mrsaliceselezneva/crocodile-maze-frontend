import type { QueryClient } from "@tanstack/react-query";
import { adminRequest, type AdminPage } from "../../../api/admin.ts";
import text from "../../../i18n/ru/groups.json" with { type: "json" };
import { readSummary, type MazeSummary } from "../mazes/model.ts";
import { readAdminUser, type AdminUser } from "../users/users.ts";
import {
    batchLimit, fullName, maxSteps, pageParams, readGroup, type Candidate, type Filter, type Group, type PickKind,
} from "./model.ts";

export async function candidates(
    client: QueryClient, userId: number, kind: PickKind, filter: Filter, signal: AbortSignal,
): Promise<AdminPage<Candidate>> {
    const query = pageParams(filter);
    if (kind === "students") {
        query.set("role", "STUDENT");
        query.set("is_active", "true");
        query.set("ordering", "last_name");
        const page = await adminRequest<AdminPage<AdminUser>>(client, userId, "users", { query, signal });
        const results = page.results.map(readAdminUser).map(student => {
            if (student.role !== "STUDENT") throw new Error(text.invalid);
            return { id: student.id, title: fullName(student), subtitle: student.username, avatar: student.avatar };
        });
        return { count: page.count, results };
    }
    query.set("status", "READY,IN_USE");
    const page = await adminRequest<AdminPage<MazeSummary>>(client, userId, "mazes", { query, signal });
    const results = page.results.map(readSummary).map(maze => {
        if (maze.status === "DRAFT") throw new Error(text.invalid);
        return { id: maze.id, title: maze.code, subtitle: maze.width + " × " + maze.height };
    });
    return { count: page.count, results };
}

export type Change =
    | { action: "create"; name: string }
    | { action: "rename"; groupId: number; name: string }
    | { action: PickKind; groupId: number; ids: number[] }
    | { action: "removeStudent" | "removeMaze"; groupId: number; id: number }
    | { action: "steps"; groupId: number; studentId: number; amount: number; requestId: string };

export function groupRequest(change: Change) {
    const path = change.action === "create" ? "groups" : "groups/" + change.groupId;
    switch (change.action) {
        case "create":
        case "rename": {
            const name = change.name.trim();
            if (!name || name.length > 150) throw new Error(text.invalidName);
            return { path, method: change.action === "create" ? "POST" as const : "PATCH" as const, body: { name } };
        }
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
        case "steps":
            if (!Number.isSafeInteger(change.amount) || change.amount < 1 || change.amount > maxSteps) {
                throw new Error(text.invalidAmount);
            }
            return {
                path: path + "/steps", method: "POST" as const,
                body: { student_id: change.studentId, amount: change.amount, request_id: change.requestId },
            };
    }
}

export async function changeGroup(client: QueryClient, userId: number, change: Change) {
    const { path, ...options } = groupRequest(change);
    const result = await adminRequest<Group>(client, userId, path, options);
    return readGroup(result, change.action === "create" ? undefined : change.groupId);
}
