import type { mazes } from "../../i18n/index.ts";
import type { GameMonster } from "../../components/MonsterCard/monster.ts";
import type { GameItem } from "../../components/ItemCard/item.ts";
import type { Slot } from "../Inventory/slots.ts";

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

export type Encounter = Pick<GameMonster,
    "name" | "kind" | "intelligence" | "radius" | "health" | "defense" | "coins" | "attacks"
    | "drop_item_name" | "drop_item_available"
> & {
    drop_chance: number | null;
    has_image: boolean;
};

export type Option = { id: number; name: string; description: string; value: number; speed: 1 | 2 };
export type Hero = {
    health: number;
    max_health: number;
    defense: number;
    coins: number;
    weapons: Option[];
    shields: Option[];
    swaps: { item_id: number; hand_id: number; incoming: string; outgoing: string; to_bag: boolean }[];
    potions: Option[];
    pending: { id: number; name: string }[];
};
export type Battle = {
    health: number;
    defense: number;
    round: number;
    monster_first: boolean;
    remaining: 1 | 2;
    attack_index: number;
    chances: number[];
    learned: boolean;
};
export type Offer = Omit<GameItem, "image"> & { id: number; price: number; slot: Slot | ""; has_image: boolean };
export type Shop = { buy: Offer[]; sell: Offer[] };
export type Action = { action: "OPEN" | "END_TURN" }
    | { action: "ATTACK" | "GUARD" | "USE" | "BUY" | "SELL" | "CLAIM"; item_id: number }
    | { action: "SWAP"; item_id: number; hand_id: number };
export type Command = { direction: Direction; confirmed?: boolean } | Action;

export type Run = Assignment & {
    steps: number;
    revision: number;
    position: number;
    checkpoint: number | null;
    directions: Direction[];
    cell: keyof typeof mazes.types;
    visited: number[];
    visited_exits: number[];
    hero: Hero;
    can_open: boolean;
    encounter: Encounter | null;
    battle: Battle | null;
    shop: Shop | null;
    event: string | null;
    log: string[];
};

export type Queue = { steps: number; results: Assignment[] };

// В запросе нужен ID ровно одного экземпляра, даже если в двух карманах одинаковые зелья.
export function groupPotions(potions: Option[]) {
    const groups: (Option & { count: number })[] = [];
    for (const potion of potions) {
        const same = groups.find(p => p.name === potion.name && p.value === potion.value
            && p.speed === potion.speed && p.description === potion.description);
        if (same) same.count++;
        else groups.push({ ...potion, count: 1 });
    }
    return groups;
}

// Баланс шагов ограничивает только перемещение. Состав действий определяет сервер.
export function canPlay(run: Run, command: Command): boolean {
    if (run.finished_at || run.closed || run.locked) return false;
    if ("direction" in command) {
        return !run.encounter && run.steps > 0 && run.directions.includes(command.direction);
    }
    const remaining = run.battle?.remaining ?? 2;
    if (command.action === "USE") return run.hero.health < run.hero.max_health
        && run.hero.potions.some(p => p.id === command.item_id && p.speed <= remaining);
    if (command.action === "ATTACK" || command.action === "GUARD") {
        const options = command.action === "ATTACK" ? run.hero.weapons : run.hero.shields;
        return !!run.battle && options.some(w => w.id === command.item_id && w.speed <= remaining);
    }
    if (command.action === "END_TURN") return !!run.battle && remaining === 1;
    if (command.action === "SWAP") return !!run.battle && run.hero.swaps.some(
        item => item.item_id === command.item_id && item.hand_id === command.hand_id);
    if (run.encounter) return false;
    switch (command.action) {
        case "OPEN": return run.cell === "CHEST" && run.can_open;
        case "CLAIM": return run.hero.pending.some(item => item.id === command.item_id);
        case "BUY": return run.cell === "MERCHANT" && !!run.shop?.buy.some(
            item => item.id === command.item_id && item.price <= run.hero.coins);
        case "SELL": return run.cell === "MERCHANT" && !!run.shop?.sell.some(item => item.id === command.item_id);
    }
}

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
