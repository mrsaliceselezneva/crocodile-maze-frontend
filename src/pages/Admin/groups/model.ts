import type { Avatar } from "../../../api/avatar.ts";
import { validMazeName } from "../../../api/mazeName.ts";
import { winnerHandles, type MazeFinish } from "../../../api/mazeFinish.ts";
import text from "../../../i18n/ru/groups.json" with { type: "json" };
import { isPerson, type Person } from "../person.ts";

export type Invitation = { id: number; student: Person };
export type GroupRow = {
    id: number;
    name: string;
    allow_squads: boolean;
    student_count: number;
    maze_count: number;
    teacher: Person | null;
    creator?: Person | null;
};
export type Student = Person & {
    avatar?: Avatar | null;
    can_view_stats?: boolean;
    steps: number;
    coins: number;
    points: number;
};
type Progress = { student_id: number; moves: number; finished_at: string | null };
export type Assignment = MazeFinish & {
    id: number;
    maze_id: number;
    code: string;
    name?: string;
    width: number;
    height: number;
    path_length: number;
    progress: Progress[];
};
export type Group = GroupRow & {
    students: Student[];
    assignments: Assignment[];
    invitations: Invitation[];
    players?: Person[];
};
export type PickKind = "students" | "mazes";
export type Candidate = { id: number; title: string; subtitle: string; avatar?: Avatar | null };
export type Filter = { page: number; size: number; search: string };
export const batchLimit = 1000;
export const maxSteps = 2_147_483_647;
export const resources = ["steps", "coins", "points"] as const;
export type Resource = typeof resources[number];

export function balancePreview(resource: Resource, balance: number, input: string, deduct: boolean) {
    const ceiling = resource === "steps" ? maxSteps : Number.MAX_SAFE_INTEGER;
    const limit = Math.min(maxSteps, deduct ? balance : ceiling - balance);
    const value = Number(input);
    if (!limit) return { error: deduct ? text.emptyBalance : text.fullBalance };
    if (!input) return { error: "" };
    if (!/^\d+$/.test(input) || !Number.isSafeInteger(value) || value < 1) return { error: text.invalidAmount };
    if (value > limit) {
        return { error: (deduct ? text.deductLimit : text.grantLimit).replace("{limit}", String(limit)) };
    }
    const amount = deduct ? -value : value;
    return { amount, after: balance + amount };
}

export function signedAmount(amount: number) {
    return (amount < 0 ? "−" : "+") + Math.abs(amount);
}

function integer(value: number, min = 0) {
    return Number.isSafeInteger(value) && value >= min;
}

function timestamp(value: string | null) {
    return value === null || (typeof value === "string" && Number.isFinite(Date.parse(value)));
}

export function readGroupRow(row: GroupRow) {
    if (!row || !integer(row.id, 1) || typeof row.name !== "string" || !row.name.trim()
        || typeof row.allow_squads !== "boolean"
        || (row.creator != null && !isPerson(row.creator)) || (row.teacher !== null && !isPerson(row.teacher))
        || !integer(row.student_count) || !integer(row.maze_count)) throw new Error(text.invalid);
    return row;
}

export function readGroup(group: Group, expectedId?: number) {
    readGroupRow(group);
    if ((expectedId !== undefined && group.id !== expectedId)
        || !Array.isArray(group.students) || !Array.isArray(group.assignments)
        || group.students.length !== group.student_count || group.assignments.length !== group.maze_count) {
        throw new Error(text.invalid);
    }
    if (!Array.isArray(group.invitations) || group.invitations.some(invite =>
        !invite || !integer(invite.id, 1) || !isPerson(invite.student))) throw new Error(text.invalid);
    if (group.players !== undefined && (!Array.isArray(group.players) || !group.players.every(isPerson)
        || new Set(group.players.map(player => player.id)).size !== group.players.length)) throw new Error(text.invalid);
    const students = new Set<number>();
    for (const student of group.students) {
        if (!isPerson(student) || students.has(student.id) || student.steps > maxSteps
            || resources.some(resource => !integer(student[resource]))) {
            throw new Error(text.invalid);
        }
        students.add(student.id);
    }
    const mazes = new Set<number>();
    for (const map of group.assignments) {
        if (!map || !integer(map.id, 1) || !integer(map.maze_id, 1) || mazes.has(map.maze_id)
            || typeof map.code !== "string" || !map.code || !validMazeName(map.name)
            || !integer(map.width, 2) || !integer(map.height, 2)
            || !integer(map.path_length, 1) || !Array.isArray(map.progress) || !timestamp(map.won_at)
            || !timestamp(map.closes_at) || typeof map.closed !== "boolean" || (map.closed && !map.closes_at)
            || (map.won_at === null) !== (map.closes_at === null)
            || (map.winner !== null && typeof map.winner !== "string")) throw new Error(text.invalid);
        if (map.winners !== undefined && (!Array.isArray(map.winners)
            || map.winners.some(name => typeof name !== "string" || !name.trim())
            || new Set(map.winners).size !== map.winners.length)) throw new Error(text.invalid);
        mazes.add(map.maze_id);
        const seen = new Set<number>();
        for (const run of map.progress) {
            if (!run || !students.has(run.student_id) || seen.has(run.student_id)
                || !integer(run.moves) || !timestamp(run.finished_at)) throw new Error(text.invalid);
            seen.add(run.student_id);
        }
    }
    return group;
}

export function fullName(student: Pick<Student, "first_name" | "last_name" | "username">) {
    return [student.first_name, student.last_name].join(" ").trim() || student.username;
}

export function pageParams({ page, size, search }: Filter) {
    const params = new URLSearchParams({ page: String(page), page_size: String(size) });
    if (search.trim()) params.set("search", search.trim());
    return params;
}

// Map запоминает порядок выбора при поиске и смене страниц. Повторный выбор переносит карту в конец.
export function toggleChoice(current: Map<number, Candidate>, row: Candidate) {
    const next = new Map(current);
    if (next.has(row.id)) next.delete(row.id);
    else if (next.size < batchLimit) next.set(row.id, row);
    return next;
}

export function courseFor(assignments: Assignment[]) {
    return assignments.map((row, index) => ({
        ...row,
        winners: winnerHandles(row),
        number: index + 1,
        finished: row.progress.filter(run => run.finished_at).length,
        runs: new Map(row.progress.map(run => [run.student_id, run])),
    }));
}

export type Course = ReturnType<typeof courseFor>;

export function studentResult(course: Course, studentId: number, selected?: Course[number]) {
    // У всей группы общая текущая карта до её закрытия, а в счётчик входят только личные финиши.
    const current = course.find(item => !item.closed);
    const map = selected ?? current;
    const run = map?.runs.get(studentId);
    const completed = course.filter(item => item.runs.get(studentId)?.finished_at).length;
    const state = !map ? (completed === course.length ? "completed" : "ended")
        : run?.finished_at ? "finished" : map.closed ? "closed" : map.id !== current?.id ? "locked"
            : run ? "inProgress" : "notStarted";
    return { state, map, run, completed } as const;
}
