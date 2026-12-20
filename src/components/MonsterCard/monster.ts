import type { monsters } from "../../i18n/index.ts";

export type Attack = {
    description: string;
    effect: keyof typeof monsters.effects;
    value: number;
    speed: 1 | 2;
    weight: number;
};

export type GameMonster = {
    name: string;
    description: string;
    kind: keyof typeof monsters.kinds;
    intelligence: keyof typeof monsters.intelligence;
    radius: number;
    health: number;
    defense: number;
    coins: number;
    attacks: Attack[];
    drop_item_id: number | null;
    drop_chance: number;
    drop_item_name: string | null;
    drop_item_available: boolean;
};

export type Behavior = GameMonster["intelligence"] | "MIMIC";

export const intelligenceLevels = { STATIC: 0, MOBILE: 1, SMART: 2 } as const;
export const defaultRadius = 3;

export function behaviorOf(monster: Pick<GameMonster, "kind" | "intelligence">): Behavior {
    return monster.kind === "MIMIC" ? "MIMIC" : monster.intelligence;
}

export function canRoam(behavior: Behavior) {
    return behavior === "MOBILE" || behavior === "SMART";
}

export function behaviorFields(value: Behavior, radius = defaultRadius): Pick<GameMonster, "kind" | "intelligence" | "radius"> {
    return value === "MIMIC" ? { kind: "MIMIC", intelligence: "STATIC", radius: 0 }
        : { kind: "MONSTER", intelligence: value, radius: canRoam(value) ? radius : 0 };
}

export function validWeight(weight: number) {
    return Number.isInteger(weight) && weight >= 1 && weight <= 100;
}

// Пока одно из полей пусто или некорректно, у всей группы нет определённой суммы весов.
export function actionChances(attacks: Pick<Attack, "weight">[]) {
    if (attacks.some(action => !validWeight(action.weight))) return [];
    const total = attacks.reduce((sum, action) => sum + action.weight, 0);
    return attacks.map(action => 100 * action.weight / total);
}

const percent = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });
export function chanceLabel(chance: number) {
    if (!Number.isFinite(chance)) return "—";
    if (chance > 0 && chance < 0.01) return "<0,01%";
    if (chance < 100 && chance > 99.99) return ">99,99%";
    return percent.format(chance) + "%";
}
