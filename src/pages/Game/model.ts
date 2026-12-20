import type { mazes, monsters } from "../../i18n/index.ts";

export const directions = ["LEFT", "UP", "DOWN", "RIGHT"] as const;
export type Direction = typeof directions[number];
export const keys: Record<string, Direction> = {
    ArrowLeft: "LEFT", ArrowUp: "UP", ArrowDown: "DOWN", ArrowRight: "RIGHT",
};
export type Assignment = {
    id: number;
    group_id: number;
    group_name: string;
    code: string;
    width: number;
    height: number;
    moves: number;
    finished_at: string | null;
    winner: string | null;
    won_at: string | null;
    closes_at: string | null;
    closed: boolean;
    locked: boolean;
};

export type Encounter = {
    name: string;
    health: number;
    defense: number;
    coins: number;
    attacks: { effect: keyof typeof monsters.effects; value: number; speed: number; description: string }[];
    drop_item_name: string | null;
    drop_chance: number | null;
    drop_item_available: boolean;
};

export type Run = Assignment & {
    steps: number;
    revision: number;
    position: number;
    checkpoint: number | null;
    directions: Direction[];
    cell: keyof typeof mazes.types;
    visited: number[];
    visited_exits: number[];
    encounter: Encounter | null;
};

export type Queue = { steps: number; results: Assignment[] };

export function byGroup(list: Assignment[]) {
    const groups = new Map<number, Assignment[]>();
    for (const maze of list) {
        const queue = groups.get(maze.group_id) ?? [];
        queue.push(maze);
        groups.set(maze.group_id, queue);
    }
    return [...groups.values()];
}

export function nextMaze(current: Assignment, list: Assignment[]) {
    return list.find(item => item.group_id === current.group_id && item.id > current.id
        && !item.locked && !item.finished_at && !item.closed);
}

// У короткого касания и почти диагонального жеста нет надёжного направления.
export function swipe(x: number, y: number): Direction | undefined {
    const dx = Math.abs(x), dy = Math.abs(y);
    if (Math.max(dx, dy) < 32 || Math.max(dx, dy) < 1.2 * Math.min(dx, dy)) return;
    if (dx > dy) return x < 0 ? "LEFT" : "RIGHT";
    return y < 0 ? "UP" : "DOWN";
}

// На рисунке видны три стороны. Проход за спиной обозначен нижней стрелкой.
export function passageIndex(exits: Direction[]) {
    return Number(exits.includes("LEFT")) + 2 * Number(exits.includes("UP")) + 4 * Number(exits.includes("RIGHT"));
}

export function point(cell: number, width: number) {
    return { x: cell % width, y: Math.floor(cell / width) };
}

export function coordinates(cell: number, width: number) {
    const { x, y } = point(cell, width);
    return `${x + 1} · ${y + 1}`;
}

// Ось Y карты направлена вверх. Кодируем в один путь только уже видимые проходы.
export function corridors(run: Pick<Run, "width" | "visited" | "visited_exits">) {
    const lines: string[] = [];
    run.visited.forEach((cell, index) => {
        const { x, y } = point(cell, run.width);
        const mask = run.visited_exits[index];
        const move = `M${x} ${-y}`;
        if (mask & 1) lines.push(move + "v-.5");
        if (mask & 2) lines.push(move + "v.5");
        if (mask & 4) lines.push(move + "h-.5");
        if (mask & 8) lines.push(move + "h.5");
    });
    return lines.join("");
}
