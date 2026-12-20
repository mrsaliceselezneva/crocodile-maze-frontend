import type { monsters } from "../../i18n/index.ts";

export type Attack = {
    description: string;
    effect: keyof typeof monsters.effects;
    value: number;
    speed: 1 | 2;
};

export type GameMonster = {
    name: string;
    description: string;
    kind: keyof typeof monsters.kinds;
    intelligence: keyof typeof monsters.intelligence;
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

export function behaviorOf(monster: Pick<GameMonster, "kind" | "intelligence">): Behavior {
    return monster.kind === "MIMIC" ? "MIMIC" : monster.intelligence;
}

export function behaviorFields(value: Behavior): Pick<GameMonster, "kind" | "intelligence"> {
    return value === "MIMIC" ? { kind: "MIMIC", intelligence: "STATIC" } : { kind: "MONSTER", intelligence: value };
}
