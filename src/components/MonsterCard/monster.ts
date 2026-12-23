import type { monsters } from "../../i18n/index.ts";
import type { CombatStats, Stat } from "../combatStats.ts";

export type Attack = {
    description: string;
    effect: keyof typeof monsters.effects;
    allowed_stats: Stat[];
    value: number;
    speed: 1 | 2;
};

export type GameMonster = CombatStats & {
    name: string;
    description: string;
    kind: keyof typeof monsters.kinds;
    intelligence: keyof typeof monsters.intelligence;
    radius: number;
    health: number;
    defense: number;
    coins: number;
    points: number;
    attacks: Attack[];
    drop_item_id: number | null;
    drop_chance: number;
    drop_item_name: string | null;
    drop_item_available: boolean;
};

export type Behavior = GameMonster["intelligence"] | "MIMIC";

export const intelligenceLevels = { STATIC: 0, MOBILE: 1, SMART: 2, BOSS: 3 } as const;
export const defaultRadius = 3;

export function defaultAttackStats(effect: Attack["effect"]): Stat[] {
    switch (effect) {
        case "DAMAGE": return ["strength"];
        case "POISON": return ["dexterity"];
        case "FIRE":
        case "DRAIN":
        case "COLD_DAMAGE": return ["intellect"];
        default: return [];
    }
}

export function behaviorOf(monster: Pick<GameMonster, "kind" | "intelligence">): Behavior {
    return monster.kind === "MIMIC" ? "MIMIC" : monster.intelligence;
}

export function canRoam(behavior: Behavior) {
    return behavior === "MOBILE" || behavior === "SMART" || behavior === "BOSS";
}

export function behaviorFields(value: Behavior, radius = defaultRadius): Pick<GameMonster, "kind" | "intelligence" | "radius"> {
    return value === "MIMIC" ? { kind: "MIMIC", intelligence: "STATIC", radius: 0 }
        : { kind: "MONSTER", intelligence: value, radius: canRoam(value) ? radius : 0 };
}

export function actionChances(attacks: Attack[]) {
    return attacks.map(() => 100 / attacks.length);
}

const percent = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });
export function chanceLabel(chance: number) {
    if (!Number.isFinite(chance)) return "—";
    if (chance > 0 && chance < 0.01) return "<0,01%";
    if (chance < 100 && chance > 99.99) return ">99,99%";
    return percent.format(chance) + "%";
}
