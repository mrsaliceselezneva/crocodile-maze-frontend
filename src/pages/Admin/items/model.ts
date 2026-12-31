import { validAllowedStats, validStat, type Stat } from "../../../components/combatStats.ts";
import {
    automaticSpell, codePattern, displayItem, guidanceStats, hasDamage, hasDefense, itemAction, spellOnly,
    validArmorPart, validateItemFields, validMagic, weaponStats,
} from "../../../components/ItemCard/item.ts";
import type { Category, GameItem, MagicEffect, Rarity } from "../../../components/ItemCard/item.ts";
import { isSummon, summonMana } from "../../../components/ItemCard/companion.ts";
import { items as text } from "../../../i18n/index.ts";
import { catalogRequest, type SavedTemplate } from "../catalog/requests.ts";
export { imageRequest } from "../catalog/requests.ts";

export type Item = GameItem & {
    id: number; is_active: boolean; is_archived: boolean; updated_at: string;
    merchant_price: number | null; mimic_chance?: number;
};
export type Editor = { mode: "create" } | { mode: "copy" | "edit"; item: Item };
export type Draft = Omit<GameItem, "image">;
export type Filters = {
    page: number;
    size: number;
    search: string;
    category?: Category;
    rarity?: Rarity;
    archived?: boolean;
};
export const initialFilters: Filters = { page: 1, size: 12, search: "" };

export function listParams(filter: Filters) {
    const params = new URLSearchParams({ page: String(filter.page), page_size: String(filter.size), ordering: "-id" });
    if (filter.search.trim()) params.set("search", filter.search.trim());
    if (filter.category) params.set("category", filter.category);
    if (filter.rarity) params.set("rarity", filter.rarity);
    if (filter.archived) params.set("is_archived", "true");
    return params;
}

export function readItem(item: Item): Item {
    validateItemFields(item);
    if (!Number.isSafeInteger(item.id) || item.id < 1 || typeof item.is_archived !== "boolean"
        || (item.merchant_price != null && (!Number.isSafeInteger(item.merchant_price) || item.merchant_price < 0))) {
        throw new Error(text.invalidResponse);
    }
    const result = displayItem(item);
    if (!item.category || (result.category && !Object.keys(text.categories).includes(result.category))
        || !Object.keys(text.rarities).includes(result.rarity)) {
        throw new Error(text.invalidResponse);
    }
    return { ...result, allowed_stats: weaponStats(result) };
}

export function categoryDefaults(category: GameItem["category"], previous?: Draft) {
    const allowed_stats: Stat[] = category === "WEAPON" ? ["strength"] : category === "SPELL" ? ["intellect"] : [];
    return {
        allowed_stats,
        armor_part: category === "ARMOR" ? "BODY" as const : "" as const,
        damage: hasDamage(category) ? 1 : null,
        magic_effect: "" as const,
        mana_cost: category === "SPELL" ? 1 : 0,
        defense: hasDefense(category) ? 1 : null,
        ...(previous?.magic_effect === "GUIDANCE" && { rarity: "RARE" as const }),
        ...(category === "SHIELD" && { size: "SMALL" as const }),
        ...(category === "SPELL" && { action_type: "QUICK" as const, size: "SMALL" as const, effects: [] }),
    };
}

export function magicDefaults(values: Draft, effect: MagicEffect | ""): Partial<Draft> {
    if (effect === "GUIDANCE") return { magic_effect: effect, damage: 0, ...guidanceStats };
    const spell = values.category === "SPELL";
    return {
        magic_effect: effect,
        mana_cost: isSummon(effect) ? summonMana(effect) : spell || effect ? values.mana_cost || 1 : 0,
        ...(spell && { damage: automaticSpell(effect) ? 0 : values.damage || 1 }),
        ...(values.magic_effect === "GUIDANCE" && { rarity: "RARE" }),
    };
}

export function initialDraft(editor: Editor): Draft {
    if (editor.mode === "create") {
        return {
            name: "", description: "", category: "WEAPON", rarity: "COMMON",
            ...categoryDefaults("WEAPON"), size: "LARGE", action_type: "QUICK", effects: [],
        };
    }

    const { name, description, category, rarity, size, damage, defense, effects } = editor.item;
    return {
        name: editor.mode === "copy" ? (text.copyName + name).slice(0, 150) : name,
        description, category, rarity, size, action_type: itemAction(editor.item), damage, defense,
        armor_part: category === "ARMOR" && editor.mode === "copy"
            ? editor.item.armor_part || "BODY" : editor.item.armor_part ?? "",
        allowed_stats: weaponStats(editor.item),
        magic_effect: editor.item.magic_effect ?? "",
        mana_cost: isSummon(editor.item.magic_effect) ? summonMana(editor.item.magic_effect) : editor.item.mana_cost ?? 0,
        effects: effects.map(effect => ({ ...effect })),
    };
}

export function normalizeDraft(values: Draft): Draft {
    const { category } = values;
    return {
        name: values.name.trim(),
        description: values.description.trim(),
        category,
        rarity: values.rarity,
        size: values.size,
        armor_part: category === "ARMOR" ? values.armor_part ?? "BODY" : "",
        action_type: itemAction(values),
        damage: category === "SPELL" && automaticSpell(values.magic_effect) ? 0 : hasDamage(category) ? values.damage : null,
        magic_effect: values.magic_effect ?? "",
        mana_cost: category === "SPELL" || values.magic_effect ? values.mana_cost : 0,
        allowed_stats: weaponStats(values),
        defense: hasDefense(category) ? values.defense : null,
        effects: category === "SPELL" ? [] : values.effects.map(({ code, value }) => ({ code, value })),
    };
}

export function validateDraft(draft: Draft) {
    const errors: Record<string, string> = {};
    if (!draft.name) errors.name = text.required;
    else if (draft.name.length > 150) errors.name = text.maxName;
    if (!Object.keys(text.categories).includes(draft.category)) errors.category = text.chooseCategory;
    if (!Object.keys(text.sizes).includes(draft.size)) errors.size = text.required;
    if (!validArmorPart(draft)) errors.armor_part = text.armorPartError;
    if (!Object.keys(text.actionTypes).includes(draft.action_type)) errors.action_type = text.required;
    if (draft.category === "SPELL" && automaticSpell(draft.magic_effect)) {
        if (draft.damage !== 0) errors.damage = text.noDamage;
    } else if (hasDamage(draft.category) && !validStat(draft.damage)) errors.damage = text.statRange;
    if (!validAllowedStats(draft.allowed_stats, hasDamage(draft.category))) errors.allowed_stats = text.allowedStatsError;
    if (draft.category === "SPELL") {
        if (draft.allowed_stats?.length !== 1 || draft.allowed_stats[0] !== "intellect") errors.allowed_stats = text.spellStatError;
        if (draft.effects.length) errors.effects = text.spellEffectsError;
        if (draft.action_type !== "QUICK") errors.action_type = text.spellAction;
    }
    if (!Object.prototype.hasOwnProperty.call(text.magicEffects, draft.magic_effect ?? "")
        || (draft.category !== "SPELL" && spellOnly(draft.magic_effect))) errors.magic_effect = text.effectHint;
    else if (isSummon(draft.magic_effect) && draft.mana_cost !== summonMana(draft.magic_effect)) {
        errors.mana_cost = draft.magic_effect === "FORGED" ? text.freeForge : text.summonCost;
    }
    else if (!validMagic(draft)) {
        if (draft.magic_effect === "GUIDANCE") errors.magic_effect = text.guidanceRules;
        else errors.mana_cost = draft.magic_effect || draft.category === "SPELL" ? text.statRange : text.noMagicCost;
    }
    if (hasDefense(draft.category) && !validStat(draft.defense)) errors.defense = text.statRange;
    const seen = new Set<string>();
    draft.effects.forEach(({ code, value }, i) => {
        if (!codePattern.test(code)) errors[`effects_${i}_code`] = text.effectHint;
        else if (seen.has(code)) errors[`effects_${i}_code`] = text.duplicateCode;
        if (!Number.isFinite(value)) errors[`effects_${i}_value`] = text.effectRange;
        seen.add(code);
    });
    return errors;
}

export function templateRequest(editor: Editor, draft: Draft, saved?: SavedTemplate<Draft>) {
    const original = editor.mode === "edit" ? editor.item : undefined;
    const request = catalogRequest("items", editor, draft, saved);
    if (request?.method === "PATCH" && draft.rarity === (saved?.draft ?? original)?.rarity) {
        delete request.body.rarity;
    }
    return request;
}
