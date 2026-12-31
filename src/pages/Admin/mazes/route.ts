import { doorSymbols } from "../../../components/doorSymbols.ts";
import { mazes as text } from "../../../i18n/index.ts";
import { edgeAt, type Direction, type MazeGrid } from "./model.ts";

const symbols = Object.keys(doorSymbols);

export function editorRoute(grid: MazeGrid): number[] | string {
    const start = grid.objects.find(cell => cell.type === "START");
    const finish = grid.objects.find(cell => cell.type === "FINISH");
    if (!start) return text.noStart;
    if (!finish) return text.noFinish;

    const count = grid.walls.length;
    const doors = grid.doors_enabled ? grid.doors ?? [] : [];
    const keys = new Uint8Array(count);
    const locks = new Map<number, number>();
    for (const { a, b, symbol, key } of doors) {
        const bit = 1 << symbols.indexOf(symbol);
        keys[key] |= bit;
        locks.set(a * count + b, bit);
        locks.set(b * count + a, bit);
    }

    // С ключом можно вернуться на развилку и пройти через ранее закрытую дверь.
    // Каждый набор ключей получает свой слой клеток в очереди поиска в ширину.
    const states = count * (doors.length ? 1 << symbols.length : 1);
    const parent = new Int32Array(states).fill(-1);
    const queue = new Int32Array(states);
    const first = start.index + keys[start.index] * count;
    parent[first] = first;
    queue[0] = first;
    const steps = { Right: 1, Left: -1, Up: grid.width, Down: -grid.width };
    const directions = Object.keys(steps) as Direction[];
    for (let head = 0, tail = 1; head < tail; head++) {
        const state = queue[head];
        const index = state % count;
        if (index === finish.index) {
            const route = [];
            for (let at = state; at !== first; at = parent[at]) route.push(at % count);
            route.push(start.index);
            return route.reverse();
        }
        const held = Math.floor(state / count);
        for (const side of directions) {
            const edge = edgeAt(grid, index, side);
            if (!edge || (grid.walls[edge.index] & edge.bit)) continue;
            const next = index + steps[side];
            const lock = locks.get(index * count + next);
            if (lock && !(held & lock)) continue;
            const target = next + (held | keys[next]) * count;
            if (parent[target] !== -1) continue;
            parent[target] = state;
            queue[tail++] = target;
        }
    }
    return doors.length ? text.unreachableDoors : text.unreachable;
}
