import game from "../../i18n/ru/game.json" with { type: "json" };

export const companionNames = game.companion.names;
export type CompanionKind = keyof typeof companionNames;

export const summonEffects = {
    SKELETON: "RAISE", ENT: "ENT", WOLF: "WOLF", GOLEM: "GOLEM", FORGED: "FORGED", BANSHEE: "BANSHEE",
} as const;
export type SummonEffect = typeof summonEffects[CompanionKind];

export function summonMana(effect: SummonEffect) {
    return effect === "FORGED" ? 0 : 5;
}

export function isSummon(effect?: string): effect is SummonEffect {
    return Object.values(summonEffects).some(value => value === effect);
}
