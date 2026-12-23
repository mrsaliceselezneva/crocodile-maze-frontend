import { mazes as text } from "../../../i18n/index.ts";
import { doorSymbols, type DoorSymbol } from "../../../components/doorSymbols.ts";
import type { Monster } from "../monsters/model.ts";
import { isPerson, type Person } from "../person.ts";

export type MazeStatus = keyof typeof text.status;
const editableActions = ["view", "edit", "copy", "remove"] as const;
export const mazeActions = {
    DRAFT: editableActions,
    READY: editableActions,
    IN_USE: ["view", "copy"],
} as const satisfies Record<MazeStatus, readonly string[]>;
export type MazeAction = typeof mazeActions[MazeStatus][number];

export type CellType = keyof typeof text.types;
export type MazeObject = { index: number } & (
    { type: "MONSTER"; monster_id: number } |
    // У старых сундуков до первого редактирования ещё нет выбранного мимика.
    { type: "CHEST"; monster_id?: number } |
    { type: Exclude<CellType, "EMPTY" | "MONSTER" | "CHEST">; monster_id?: never }
);
export type Encounter = Extract<MazeObject, { type: "MONSTER" | "CHEST" }>;

export function isEncounter(cell: MazeObject | undefined): cell is Encounter {
    return cell?.type === "MONSTER" || cell?.type === "CHEST";
}

export type MazeGrid = {
    doors_enabled?: boolean;
    doors?: { a: number; b: number; key: number; symbol: DoorSymbol }[];
    width: number;
    height: number;
    walls: number[];
    objects: MazeObject[];
    generation: keyof typeof text.modes;
    min_path: number | null;
};
type MonsterCount = { monster_id: number; name: string; count: number };
export type MazeSummary = {
    id: number;
    code: string;
    creator?: Person | null;
    can_edit: boolean;
    revision: number;
    width: number;
    height: number;
    status: MazeStatus;
    path_length: number | null;
    camps: number;
    chests: number;
    merchants: number;
    monsters: MonsterCount[];
    mimics: MonsterCount[];
};
export type SavedMaze = MazeGrid & MazeSummary;

export function canEditMaze(maze: MazeSummary) {
    return maze.can_edit && maze.status !== "IN_USE";
}

export const cellIcons = {
    EMPTY: "square", START: "start", FINISH: "finish", CAMP: "camp",
    MONSTER: "beast", CHEST: "treasure", MERCHANT: "merchant",
} as const;

export function emptyMaze(width: number, height: number): MazeGrid {
    return { width, height, walls: Array(width * height).fill(0), objects: [], generation: "MANUAL", min_path: null };
}

export function coordinates(index: number, width: number) {
    return (index % width + 1) + " · " + (Math.floor(index / width) + 1);
}

function integer(value: number, min: number, max = Number.MAX_SAFE_INTEGER) {
    return Number.isSafeInteger(value) && value >= min && value <= max;
}

function validCounts(rows: MonsterCount[]) {
    return Array.isArray(rows) && rows.every(m => m && integer(m.monster_id, 1) && integer(m.count, 1) && m.name);
}

export function readSummary(maze: MazeSummary) {
    if (!maze || !integer(maze.id, 1) || !integer(maze.revision, 1) || typeof maze.code !== "string" || !maze.code
        || (maze.creator != null && !isPerson(maze.creator))
        || typeof maze.can_edit !== "boolean" || !integer(maze.width, 2, 200) || !integer(maze.height, 2, 200)
        || !Object.prototype.hasOwnProperty.call(text.status, maze.status)
        || ![maze.camps, maze.chests, maze.merchants].every(n => integer(n, 0))
        || !validCounts(maze.monsters) || !validCounts(maze.mimics)
        || maze.mimics.reduce((n, m) => n + m.count, 0) > maze.chests
        || (maze.path_length === null ? maze.status !== "DRAFT" : !integer(maze.path_length, 1))) {
        throw new Error(text.invalid);
    }
    return maze;
}

export function readGrid<T extends MazeGrid>(grid: T, allowLegacyChests = false): T {
    const { width, height, walls, objects } = grid;
    if (!integer(width, 2, 200) || !integer(height, 2, 200) || !Array.isArray(walls)
        || walls.length !== width * height || !Array.isArray(objects)
        || walls.some((bits, i) => !integer(bits, 0, 3) || ((i + 1) % width === 0 && (bits & 1))
            || (i >= width * (height - 1) && (bits & 2)))) throw new Error(text.invalid);

    if ((grid.doors_enabled !== undefined && typeof grid.doors_enabled !== "boolean")
        || (grid.doors !== undefined && (!Array.isArray(grid.doors) || grid.doors.some(d =>
            !d || !Object.prototype.hasOwnProperty.call(doorSymbols, d.symbol)
            || ![d.a, d.b, d.key].every(i => integer(i, 0, walls.length - 1)))))) {
        throw new Error(text.invalid);
    }
    const cells = new Set<number>();
    const unique = new Set<string>();
    for (const cell of objects) {
        if (!cell || !integer(cell.index, 0, walls.length - 1) || cells.has(cell.index)
            || !Object.prototype.hasOwnProperty.call(cellIcons, cell.type) || String(cell.type) === "EMPTY"
            || unique.has(cell.type)) {
            throw new Error(text.invalid);
        }
        if (cell.type === "MONSTER" || cell.type === "CHEST") {
            const legacy = allowLegacyChests && cell.type === "CHEST" && cell.monster_id === undefined;
            if (!legacy && !integer(cell.monster_id ?? 0, 1)) throw new Error(text.invalid);
        } else if (cell.monster_id !== undefined) throw new Error(text.invalid);
        cells.add(cell.index);
        if (cell.type === "START" || cell.type === "FINISH") unique.add(cell.type);
    }
    return grid;
}

export function readMaze(maze: SavedMaze) {
    readSummary(maze);
    if (!Object.prototype.hasOwnProperty.call(text.modes, maze.generation) || (maze.generation === "MANUAL"
        ? maze.min_path !== null : !integer(maze.min_path ?? 0, 1, maze.width * maze.height - 1))) {
        throw new Error(text.invalid);
    }
    return readGrid(maze, true);
}

// Каждая внутренняя стена хранится один раз — у левой или нижней клетки.
// Внешний контур всегда закрыт, поэтому для него нет редактируемой грани.
export type Edge = { index: number; bit: 1 | 2 };
export type Direction = "Left" | "Right" | "Up" | "Down";

export function edgeAt({ width, height }: MazeGrid, index: number, side: Direction): Edge | null {
    switch (side) {
        case "Left": return index % width ? { index: index - 1, bit: 1 } : null;
        case "Right": return (index + 1) % width ? { index, bit: 1 } : null;
        case "Up": return index + width < width * height ? { index, bit: 2 } : null;
        case "Down": return index >= width ? { index: index - width, bit: 2 } : null;
    }
}

export function toggleWall(grid: MazeGrid, edge: Edge): MazeGrid {
    const walls = grid.walls.slice();
    walls[edge.index] ^= edge.bit;
    return { ...grid, walls, ...(grid.doors && { doors: [] }) };
}

export function setCell(grid: MazeGrid, index: number, type: CellType, monsterId?: number): MazeGrid {
    const current = grid.objects.find(cell => cell.index === index);
    if (type === "MONSTER" || type === "CHEST") {
        if (monsterId === undefined || !integer(monsterId, 1)) {
            throw new Error(type === "CHEST" ? text.chooseMimic : text.noMonsters);
        }
        if (current?.type === type && current.monster_id === monsterId) return grid;
        const objects = grid.objects.filter(c => c.index !== index);
        objects.push({ index, type, monster_id: monsterId });
        return { ...grid, objects, ...(grid.doors && { doors: [] }) };
    }
    if ((current?.type ?? "EMPTY") === type) return grid;
    const unique = type === "START" || type === "FINISH";
    const objects = grid.objects.filter(c => c.index !== index && !(unique && c.type === type));
    if (type !== "EMPTY") objects.push({ index, type });
    return { ...grid, objects, ...(grid.doors && { doors: [] }) };
}

// Пока карта открыта, шаблон могут превратить из обычного монстра в мимика и наоборот.
export function monsterForCell(cell: MazeObject | undefined, catalog: Monster[]) {
    if (!cell?.monster_id) return;
    const kind = cell.type === "CHEST" ? "MIMIC" : "MONSTER";
    return catalog.find(m => m.id === cell.monster_id && m.kind === kind);
}

export function unboundChest(cell: MazeObject) {
    return cell.type === "CHEST" && cell.monster_id === undefined;
}

export function bindChests(grid: MazeGrid, mimicId: number): MazeGrid {
    if (!integer(mimicId, 1)) throw new Error(text.chooseMimic);
    if (!grid.objects.some(unboundChest)) return grid;
    return { ...grid, objects: grid.objects.map(cell => unboundChest(cell)
        ? { index: cell.index, type: "CHEST" as const, monster_id: mimicId } : cell) };
}

export function readyError(grid: MazeGrid) {
    const start = grid.objects.find(c => c.type === "START");
    const finish = grid.objects.find(c => c.type === "FINISH");
    if (!start) return text.noStart;
    if (!finish) return text.noFinish;
    // Повторяем проверку проходимости до отправки. Итоговое решение принимает сервер.
    const queue = [start.index];
    const seen = new Uint8Array(grid.walls.length);
    seen[start.index] = 1;
    const steps = { Left: -1, Right: 1, Up: grid.width, Down: -grid.width };
    const directions = Object.keys(steps) as Direction[];
    for (let i = 0; i < queue.length; i++) {
        const index = queue[i];
        if (index === finish.index) return;
        for (const side of directions) {
            const edge = edgeAt(grid, index, side);
            const next = index + steps[side];
            if (edge && !seen[next] && !(grid.walls[edge.index] & edge.bit)) {
                seen[next] = 1;
                queue.push(next);
            }
        }
    }
    return text.unreachable;
}

export function saveRequest(grid: MazeGrid, status: "DRAFT" | "READY", original?: MazeSummary) {
    if (original && !canEditMaze(original)) throw new Error(original.can_edit ? text.readOnly : text.viewOnly);
    if (grid.objects.some(unboundChest)) throw new Error(text.unboundChests);
    const { width, height, walls, objects, generation, min_path } = grid;
    return {
        method: original ? "PUT" as const : "POST" as const,
        path: original ? "mazes/" + original.id : "mazes",
        body: { width, height, walls, objects, generation, min_path, status,
            ...(grid.doors_enabled !== undefined && { doors_enabled: grid.doors_enabled }),
            ...(original && { revision: original.revision }) },
    };
}
