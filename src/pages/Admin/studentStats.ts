import type { QueryClient } from "@tanstack/react-query";
import { adminRequest } from "../../api/admin.ts";
import { statKeys, validStat } from "../../components/combatStats.ts";
import { admin } from "../../i18n/index.ts";
import type { StudentStats } from "../Game/model.ts";

export type StatsSnapshot = Omit<StudentStats, "costs" | "revision">;

function validPool(current: number | null, limit: number) {
    return Number.isSafeInteger(limit) && limit > 0
        && (current === null || (Number.isSafeInteger(current) && current >= 0 && current <= limit));
}

export async function fetchStudentStats(
    client: QueryClient, userId: number, studentId: number, signal: AbortSignal, groupId?: number, assignmentId?: number,
) {
    const path = groupId === undefined ? `users/${studentId}/stats` : `groups/${groupId}/students/${studentId}/stats`;
    const query = assignmentId === undefined ? undefined : new URLSearchParams({ assignment_id: String(assignmentId) });
    const stats = await adminRequest<StatsSnapshot>(client, userId, path, { signal, query });
    if (!statKeys.every(key => validStat(stats[key])) || !validStat(stats.max_health, 5) || !validStat(stats.max_mana, 5)
        || !validPool(stats.health, stats.health_limit) || !validPool(stats.mana, stats.mana_limit)
        || !Number.isSafeInteger(stats.points) || stats.points < 0 || typeof stats.in_battle !== "boolean") {
        throw new Error(admin.invalid);
    }
    return stats;
}
