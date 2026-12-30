import { items } from "../i18n/index.ts";

export type Stat = keyof typeof items.stats;
export type CombatStats = Record<Stat, number>;
export const statKeys = Object.keys(items.stats) as Stat[];
export const statIcons = { strength: "sword", dexterity: "bolt", intellect: "brain" } as const;

// Целочисленные поля каталога хранятся в PostgreSQL как integer.
export function validStat(value: number | null, min = 1, max = 2_147_483_647) {
    return value !== null && Number.isInteger(value) && value >= min && value <= max;
}

export function validAllowedStats(values: unknown, damaging: boolean): values is Stat[] {
    return Array.isArray(values) && (values.length > 0) === damaging
        && new Set(values).size === values.length && values.every(value => statKeys.includes(value));
}

export function statNames(values: Stat[]) {
    return values.map(stat => items.stats[stat]).join(" / ");
}
