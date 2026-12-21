import {
    behaviorFields, behaviorOf, canRoam, defaultAttackStats, type Attack, type Behavior, type GameMonster,
} from "../../../components/MonsterCard/monster.ts";
import { statKeys, validAllowedStats, validStat } from "../../../components/combatStats.ts";
import { items, monsters as text } from "../../../i18n/index.ts";
import { listParams as itemParams, readItem, type Item } from "../items/model.ts";

export type Monster = GameMonster & {
    id: number;
    image: string | null;
    is_archived: boolean;
    is_active: boolean;
    updated_at: string;
};
export type Editor = { mode: "create" } | { mode: "copy" | "edit"; monster: Monster };
export type Draft = Omit<GameMonster, "drop_item_name" | "drop_item_available" | "drop_chance">;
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
export const bossIntellectMin = 10;
const emptyDrop = { drop_item_id: null, drop_item_name: null, drop_item_available: false, drop_chance: 0 };

export function changeBehavior(values: GameMonster, behavior: Behavior): Partial<GameMonster> {
    const previous = behaviorOf(values);
    if (behavior === previous) return {};
    const boss = behavior === "BOSS";
    return {
        ...behaviorFields(behavior, canRoam(previous) ? values.radius : undefined),
        points: boss ? 1 : 0,
        ...(boss && { intellect: Math.max(values.intellect || 0, bossIntellectMin) }),
        // Оружие мимика годится боссу. В обратную сторону нужно проверить и категорию, и шанс.
        ...(boss && previous === "MIMIC" && values.drop_item_available ? { drop_chance: 100 } : emptyDrop),
    };
}

export function dropParams(filter: Pick<Filters, "search" | "page" | "size">, boss: boolean) {
    const params = itemParams({ ...filter, category: boss ? undefined : "WEAPON" });
    if (boss) params.set("boss_reward", "true");
    params.set("is_active", "true");
    params.set("ordering", "name");
    return params;
}

export function readDrop(item: Item, boss: boolean) {
    const reward = readItem(item);
    const chance = boss ? 100 : reward.mimic_chance;
    if (!reward.category || (!boss && reward.category !== "WEAPON") || reward.is_active !== true || reward.is_archived
        || typeof chance !== "number" || !validStat(chance, 1, 100)) throw new Error(text.invalidResponse);
    return { ...reward, chance };
}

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
            points: 0, ...emptyDrop,
        };
    }
    const original = editor.monster;
    const copy = editor.mode === "copy";
    const keepItem = original.drop_item_available || (!copy && original.intelligence !== "BOSS");
    return {
        ...normalizeDraft(original),
        name: copy ? (items.copyName + original.name).slice(0, 150) : original.name,
        drop_item_id: keepItem ? original.drop_item_id : null,
        drop_item_name: keepItem ? original.drop_item_name : null,
        drop_item_available: original.drop_item_available,
        drop_chance: original.drop_item_available ? original.drop_chance : 0,
    };
}

export function normalizeDraft(values: GameMonster): Draft {
    const { name, description, health, defense, coins, attacks, drop_item_id } = values;
    const behavior = behaviorOf(values);
    const { strength, dexterity, intellect } = { ...baseStats, ...values };
    return {
        name: name.trim(), description: description.trim(), ...behaviorFields(behavior, values.radius),
        health, defense, coins, strength, dexterity, intellect,
        points: behavior === "BOSS" ? values.points : 0,
        attacks: attacks.map(({ description, effect, value, speed, allowed_stats }) => {
            const defaults = defaultAttackStats(effect);
            return {
                description: description.trim(), effect, value, speed,
                allowed_stats: defaults.length && allowed_stats !== undefined ? [...allowed_stats] : defaults,
            };
        }),
        drop_item_id: behavior === "MIMIC" || behavior === "BOSS" ? drop_item_id : null,
    };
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
    if (canRoam(behaviorOf(draft)) ? !validStat(draft.radius) : draft.radius !== 0) errors.radius = items.statRange;
    if (!validStat(draft.defense, 0)) errors.defense = text.defenseHint;
    for (const stat of [...statKeys, "health", "coins"] as const) {
        if (!validStat(draft[stat])) errors[stat] = items.statRange;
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
    if (behaviorOf(draft) === "BOSS") {
        if (!validStat(draft.intellect, bossIntellectMin)) {
            errors.intellect = text.bossIntellectError.replace("{min}", String(bossIntellectMin));
        }
        if (!validStat(draft.points)) errors.points = items.statRange;
        if (!validId(draft.drop_item_id)) errors.drop_item_id = text.missingReward;
    } else if (draft.kind === "MIMIC" && !validId(draft.drop_item_id)) errors.drop_item_id = text.missingItem;
    return errors;
}

export function readMonster(row: Monster): Monster {
    if (!row || !validId(row.id) || typeof row.name !== "string" || !row.name.trim()
        || typeof row.description !== "string" || typeof row.updated_at !== "string"
        || typeof row.is_archived !== "boolean" || typeof row.is_active !== "boolean"
        || (row.image !== null && typeof row.image !== "string")
        || typeof row.drop_item_available !== "boolean"
        || !validStat(row.drop_chance, row.drop_item_available ? 1 : 0, 100)
        || (row.intelligence === "BOSS" ? row.drop_chance !== (row.drop_item_available ? 100 : 0)
            : row.points !== undefined && row.points !== 0)
        || (row.kind === "MIMIC" || row.intelligence === "BOSS"
            ? typeof row.drop_item_name !== "string" || !row.drop_item_name.trim()
            : row.drop_item_id !== null || row.drop_item_name !== null || row.drop_chance !== 0)
        || !Array.isArray(row.attacks) || row.attacks.some(action =>
            !action || typeof action.description !== "string")) {
        throw new Error(text.invalidResponse);
    }
    const monster = {
        ...baseStats, ...row, points: row.points ?? 0,
        attacks: row.attacks.map(action => action.allowed_stats === undefined
            ? { ...action, allowed_stats: defaultAttackStats(action.effect) } : action),
    };
    if (Object.keys(validateDraft(monster)).length) throw new Error(text.invalidResponse);
    return monster;
}
