import {
    behaviorFields, behaviorOf, canRoam, defaultAttackStats, type Attack, type GameMonster,
} from "../../../components/MonsterCard/monster.ts";
import { statKeys, validAllowedStats } from "../../../components/combatStats.ts";
import { items, monsters as text } from "../../../i18n/index.ts";

export type Monster = GameMonster & {
    id: number;
    image: string | null;
    is_archived: boolean;
    is_active: boolean;
    updated_at: string;
};
export type Editor = { mode: "create" } | { mode: "copy" | "edit"; monster: Monster };
export type Draft = Omit<GameMonster, "drop_item_name" | "drop_item_available">;
export type Filters = {
    page: number;
    size: number;
    search: string;
    kind?: Monster["kind"];
    intelligence?: Monster["intelligence"];
    archived: boolean;
    sort: keyof typeof text.columns | undefined;
    descending: boolean;
};

const baseStats = { strength: 1, dexterity: 1, intellect: 1 };

export function newAction(attacks: Attack[]): Attack {
    const effects = Object.keys(text.effects) as Attack["effect"][];
    const effect = effects.find(code => !attacks.some(action => action.effect === code)) ?? "DAMAGE";
    return { effect, description: "", value: 1, speed: 1, allowed_stats: defaultAttackStats(effect) };
}

export function listParams(filter: Filters) {
    const ordering = filter.sort ? (filter.descending ? "-" : "") + filter.sort : "-id";
    const params = new URLSearchParams({ page: String(filter.page), page_size: String(filter.size), ordering });
    if (filter.search.trim()) params.set("search", filter.search.trim());
    if (filter.kind === "MIMIC") params.set("kind", "MIMIC");
    else if (filter.intelligence) {
        params.set("kind", "MONSTER");
        params.set("intelligence", filter.intelligence);
    }
    if (filter.archived) params.set("is_archived", "true");
    return params;
}

export function initialDraft(editor: Editor): GameMonster {
    if (editor.mode === "create") {
        return {
            name: "", description: "", ...behaviorFields("MOBILE"), ...baseStats, health: 6, defense: 0, coins: 12,
            attacks: [{ ...newAction([]), value: 3 }],
            drop_item_id: null, drop_item_name: null, drop_item_available: false, drop_chance: 50,
        };
    }
    const original = editor.monster;
    const copy = editor.mode === "copy";
    const keepItem = !copy || original.drop_item_available;
    return {
        ...normalizeDraft(original),
        name: copy ? (items.copyName + original.name).slice(0, 150) : original.name,
        drop_item_id: keepItem ? original.drop_item_id : null,
        drop_item_name: keepItem ? original.drop_item_name : null,
        drop_item_available: original.drop_item_available,
        drop_chance: original.drop_chance || 50,
    };
}

export function normalizeDraft(values: GameMonster): Draft {
    const { name, description, kind, health, defense, coins, attacks, drop_item_id, drop_chance } = values;
    const { strength, dexterity, intellect } = { ...baseStats, ...values };
    return {
        name: name.trim(), description: description.trim(), ...behaviorFields(behaviorOf(values), values.radius),
        health, defense, coins, strength, dexterity, intellect,
        attacks: attacks.map(({ description, effect, value, speed, allowed_stats }) => {
            const defaults = defaultAttackStats(effect);
            return {
                description: description.trim(), effect, value, speed,
                allowed_stats: defaults.length && allowed_stats !== undefined ? [...allowed_stats] : defaults,
            };
        }),
        drop_item_id: kind === "MIMIC" ? drop_item_id : null,
        drop_chance: kind === "MIMIC" ? drop_chance : 0,
    };
}

function validStat(value: number, min = 1, max = 2_147_483_647) {
    return Number.isInteger(value) && value >= min && value <= max;
}

function validId(id: number | null) {
    return id !== null && Number.isSafeInteger(id) && id > 0;
}

export function validateDraft(draft: Draft) {
    const errors: Record<string, string> = {};
    if (!draft.name) errors.name = items.required;
    else if (draft.name.length > 150) errors.name = items.maxName;
    if (!Object.keys(text.kinds).includes(draft.kind) || !Object.keys(text.intelligence).includes(draft.intelligence)
        || (draft.kind === "MIMIC" && draft.intelligence !== "STATIC")) errors.intelligence = items.required;
    if (canRoam(behaviorOf(draft)) ? !validStat(draft.radius, 1, 20) : draft.radius !== 0) errors.radius = text.radiusHint;
    if (!validStat(draft.health)) errors.health = items.statRange;
    if (!validStat(draft.defense, 0)) errors.defense = text.defenseHint;
    if (!validStat(draft.coins)) errors.coins = items.statRange;
    for (const stat of statKeys) {
        if (!validStat(draft[stat], 1, 6)) errors[stat] = text.statRange;
    }
    if (!draft.attacks.some(action => defaultAttackStats(action.effect).length)) errors.attacks = text.missingAttack;
    draft.attacks.forEach(({ description, value, speed, effect, allowed_stats }, index) => {
        const key = `attacks_${index}_`;
        if (description.length > 150) errors[key + "description"] = items.maxName;
        if (!Object.keys(text.effects).includes(effect)) errors[key + "effect"] = items.required;
        if (!validAllowedStats(allowed_stats, defaultAttackStats(effect).length > 0)) {
            errors[key + "allowed_stats"] = items.allowedStatsError;
        }
        if (!validStat(value)) errors[key + "value"] = items.statRange;
        if (speed !== 1 && speed !== 2) errors[key + "speed"] = text.speedHint;
    });
    if (draft.kind === "MIMIC") {
        if (!validId(draft.drop_item_id)) errors.drop_item_id = text.missingItem;
        if (!validStat(draft.drop_chance, 1, 100)) errors.drop_chance = text.dropHint;
    }
    return errors;
}

export function readMonster(row: Monster): Monster {
    if (!row || !validId(row.id) || typeof row.name !== "string" || !row.name.trim()
        || typeof row.description !== "string" || typeof row.updated_at !== "string"
        || typeof row.is_archived !== "boolean" || typeof row.is_active !== "boolean"
        || (row.image !== null && typeof row.image !== "string")
        || typeof row.drop_item_available !== "boolean"
        || (row.kind === "MIMIC" ? typeof row.drop_item_name !== "string" || !row.drop_item_name.trim()
            : row.drop_item_id !== null || row.drop_item_name !== null || row.drop_chance !== 0)
        || !Array.isArray(row.attacks) || row.attacks.some(action =>
            !action || typeof action.description !== "string")) {
        throw new Error(text.invalidResponse);
    }
    const monster = {
        ...baseStats, ...row,
        attacks: row.attacks.map(action => action.allowed_stats === undefined
            ? { ...action, allowed_stats: defaultAttackStats(action.effect) } : action),
    };
    if (Object.keys(validateDraft(monster)).length) throw new Error(text.invalidResponse);
    return monster;
}
