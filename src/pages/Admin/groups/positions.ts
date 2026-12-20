import type { QueryClient } from "@tanstack/react-query";
import { adminRequest } from "../../../api/admin.ts";
import text from "../../../i18n/ru/groups.json" with { type: "json" };
import type { Student } from "./model.ts";

export type GroupMap = { groupId: number; mazeId: number; assignmentId: number };
export type Player = Omit<Student, "steps"> & {
    position: number | null;
    moves: number;
    finished_at: string | null;
    locked: boolean;
    in_battle: boolean;
};
export type Positions = {
    group_id: number;
    group_name: string;
    maze_id: number;
    assignment_id: number;
    closed: boolean;
    students: Player[];
};

export function mapLink(groupId: number, map: { id: number; maze_id: number }) {
    return `/game?maze=${map.maze_id}&edit=0&group=${groupId}&assignment=${map.id}`;
}

export function readPositions(data: Positions, map: GroupMap, cells: number) {
    if (!data || data.group_id !== map.groupId || data.maze_id !== map.mazeId
        || data.assignment_id !== map.assignmentId || typeof data.group_name !== "string"
        || !data.group_name.trim() || typeof data.closed !== "boolean" || !Array.isArray(data.students)) {
        throw new Error(text.invalid);
    }
    const ids = new Set<number>();
    for (const student of data.students) {
        if (!student || !Number.isSafeInteger(student.id) || student.id <= 0 || ids.has(student.id)
            || typeof student.username !== "string" || !student.username.trim()
            || typeof student.first_name !== "string" || typeof student.last_name !== "string"
            || typeof student.in_battle !== "boolean" || typeof student.locked !== "boolean"
            || !Number.isSafeInteger(student.moves) || student.moves < 0
            || (student.finished_at !== null && (typeof student.finished_at !== "string" || !Number.isFinite(Date.parse(student.finished_at))))
            || (student.position === null ? student.moves > 0 || student.in_battle || student.finished_at !== null :
                !Number.isSafeInteger(student.position) || student.position < 0 || student.position >= cells)) {
            throw new Error(text.invalid);
        }
        ids.add(student.id);
    }
    return data;
}

export async function fetchPositions(client: QueryClient, userId: number, map: GroupMap, cells: number, signal: AbortSignal) {
    const path = `groups/${map.groupId}/mazes/${map.mazeId}/positions`;
    const query = new URLSearchParams({ assignment_id: String(map.assignmentId) });
    return readPositions(await adminRequest<Positions>(client, userId, path, { signal, query }), map, cells);
}

export function studentsByCell(students: Player[]) {
    const cells = new Map<number, Player[]>();
    for (const student of students) {
        if (student.position === null) continue;
        const here = cells.get(student.position) ?? [];
        here.push(student);
        cells.set(student.position, here);
    }
    return cells;
}

export function positionStatus(student: Player, closed: boolean) {
    if (student.finished_at) return text.finished;
    if (closed) return text.closed;
    if (student.locked) return text.locked;
    if (student.position === null) return text.notStarted;
    return student.in_battle ? text.inBattle : text.inProgress;
}
