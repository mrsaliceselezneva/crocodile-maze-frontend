import type { QueryClient } from "@tanstack/react-query";
import { AdminApiError, adminRequest } from "../../../api/admin.ts";
import text from "../../../i18n/ru/groups.json" with { type: "json" };
import type { Encounter, MazeGrid } from "../mazes/model.ts";
import type { Student } from "./model.ts";

export type GroupMap = { groupId: number; mazeId: number; assignmentId: number };
export type Player = Omit<Student, "steps"> & {
    position: number | null;
    moves: number;
    finished_at: string | null;
    locked: boolean;
    in_battle: boolean;
    respawn_pending?: boolean;
};
export type Positions = {
    group_id: number;
    group_name: string;
    maze_id: number;
    assignment_id: number;
    closed: boolean;
    students: Player[];
    encounters?: { student_id: number; objects: Encounter[] };
};

export function mapLink(groupId: number, map: { id: number; maze_id: number }) {
    return `/game?maze=${map.maze_id}&edit=0&group=${groupId}&assignment=${map.id}`;
}

export function readPositions(data: Positions, map: GroupMap, cells: number, studentId?: number) {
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
            || (student.respawn_pending !== undefined && typeof student.respawn_pending !== "boolean")
            || !Number.isSafeInteger(student.moves) || student.moves < 0
            || (student.finished_at !== null && (typeof student.finished_at !== "string" || !Number.isFinite(Date.parse(student.finished_at))))
            || (student.position === null ? student.moves > 0 || student.in_battle || student.respawn_pending || student.finished_at !== null :
                !Number.isSafeInteger(student.position) || student.position < 0 || student.position >= cells)) {
            throw new Error(text.invalid);
        }
        ids.add(student.id);
    }
    if (studentId !== undefined || data.encounters !== undefined) {
        const encounters = data.encounters;
        if (!encounters || encounters.student_id !== studentId || !ids.has(encounters.student_id)
            || !Array.isArray(encounters.objects)) throw new Error(text.invalid);
        const used = new Set<number>();
        for (const object of encounters.objects) {
            if (!object || (object.type !== "MONSTER" && object.type !== "CHEST")
                || !Number.isSafeInteger(object.index) || object.index < 0 || object.index >= cells || used.has(object.index)
                || (object.monster_id === undefined ? object.type === "MONSTER"
                    : !Number.isSafeInteger(object.monster_id) || object.monster_id <= 0)) throw new Error(text.invalid);
            used.add(object.index);
        }
    }
    return data;
}

export async function fetchPositions(client: QueryClient, userId: number, map: GroupMap, cells: number,
    signal: AbortSignal, studentId?: number): Promise<Positions> {
    const path = `groups/${map.groupId}/mazes/${map.mazeId}/positions`;
    const query = new URLSearchParams({ assignment_id: String(map.assignmentId) });
    if (studentId !== undefined) query.set("student_id", String(studentId));
    try {
        return readPositions(await adminRequest<Positions>(client, userId, path, { signal, query }), map, cells, studentId);
    } catch (error) {
        // Если ученика исключили из группы, 404 относится к его карте. Перечитываем общий список один раз.
        if (studentId !== undefined && error instanceof AdminApiError && error.status === 404 && !signal.aborted) {
            return fetchPositions(client, userId, map, cells, signal);
        }
        throw error;
    }
}

// Поиск и фильтрация по клетке не должны менять, чьё прохождение показано.
export function encounterOwner(students: Player[], selectedId?: number) {
    const started = students.filter(student => student.position !== null);
    return started.length === 1 ? started[0] : started.find(student => student.id === selectedId);
}

export function groupGrid(maze: MazeGrid, ownerId?: number, encounters?: Positions["encounters"]): MazeGrid {
    // Монстры и сундуки из шаблона не показывают состояние прохождения даже при первом открытии карты.
    const objects: MazeGrid["objects"] = maze.objects.filter(object => object.type !== "MONSTER" && object.type !== "CHEST");
    if (encounters && encounters.student_id === ownerId) {
        const fixed = new Set(objects.map(object => object.index));
        for (const object of encounters.objects) {
            if (!fixed.has(object.index)) objects.push(object);
        }
    }
    return { ...maze, objects };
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
    if (student.respawn_pending) return text.defeated;
    return student.in_battle ? text.inBattle : text.inProgress;
}
