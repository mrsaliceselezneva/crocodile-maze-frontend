import type { monsters } from "../../i18n/index.ts";

export type Attack = {
    name: string;
    effect: keyof typeof monsters.effects;
    value: number;
    speed: number;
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
