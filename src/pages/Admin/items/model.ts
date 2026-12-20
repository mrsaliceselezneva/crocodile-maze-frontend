import type { Category, GameItem, Rarity } from "../../../components/ItemCard/item.ts";
import { items as text } from "../../../i18n/index.ts";

export type Item = GameItem & { id: number; is_archived: boolean; updated_at: string };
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
export const codePattern = /^[a-zA-Z0-9_-]{1,64}$/;

export function listParams(filter: Filters) {
    const params = new URLSearchParams({ page: String(filter.page), page_size: String(filter.size), ordering: "-id" });
    if (filter.search.trim()) params.set("search", filter.search.trim());
    if (filter.category) params.set("category", filter.category);
    if (filter.rarity) params.set("rarity", filter.rarity);
    if (filter.archived) params.set("is_archived", "true");
    return params;
}

const maxNumber = 2_147_483_647;

function validStat(value: number | null) {
    return value !== null && Number.isInteger(value) && value >= 1 && value <= maxNumber;
}

export function readItem(item: Item): Item {
    if (!item || !Number.isSafeInteger(item.id) || item.id < 1 || typeof item.name !== "string"
        || !item.name.trim() || typeof item.description !== "string"
        || typeof item.is_archived !== "boolean"
        || !Object.keys(text.sizes).includes(item.size) || !Object.keys(text.actionTypes).includes(item.action_type)
        || (item.category === "WEAPON" ? !validStat(item.damage) : item.damage !== null)
        || (item.category === "ARMOR" ? !validStat(item.defense) : item.defense !== null)
        || (item.image !== null && typeof item.image !== "string")
        || !Array.isArray(item.effects) || item.effects.some(effect =>
            !effect || typeof effect.code !== "string" || !codePattern.test(effect.code) || !Number.isFinite(effect.value))) {
        throw new Error(text.invalidResponse);
    }
    const legacy = ["KEY", "OTHER"].includes(item.category);
    const rarity = ["EPIC", "LEGENDARY"].includes(item.rarity) ? "RARE" : item.rarity;
    if ((!legacy && !Object.keys(text.categories).includes(item.category)) || !Object.keys(text.rarities).includes(rarity)) {
        throw new Error(text.invalidResponse);
    }
    return { ...item, category: legacy ? "" : item.category, rarity };
}

export function categoryDefaults(category: GameItem["category"]) {
    return {
        damage: category === "WEAPON" ? 1 : null,
        defense: category === "ARMOR" ? 1 : null,
    };
}

export function initialDraft(editor: Editor): Draft {
    if (editor.mode === "create") {
        return {
            name: "", description: "", category: "WEAPON", rarity: "COMMON",
            ...categoryDefaults("WEAPON"), size: "LARGE", action_type: "QUICK", effects: [],
        };
    }

    const { name, description, category, rarity, size, action_type, damage, defense, effects } = editor.item;
    return {
        name: editor.mode === "copy" ? (text.copyName + name).slice(0, 150) : name,
        description, category, rarity, size, action_type, damage, defense,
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
        action_type: values.action_type,
        damage: category === "WEAPON" ? values.damage : null,
        defense: category === "ARMOR" ? values.defense : null,
        effects: values.effects.map(({ code, value }) => ({ code, value })),
    };
}

export function validateDraft(draft: Draft) {
    const errors: Record<string, string> = {};
    if (!draft.name) errors.name = text.required;
    else if (draft.name.length > 150) errors.name = text.maxName;
    if (!draft.category) errors.category = text.chooseCategory;
    if (!Object.keys(text.sizes).includes(draft.size)) errors.size = text.required;
    if (!Object.keys(text.actionTypes).includes(draft.action_type)) errors.action_type = text.required;
    if (draft.category === "WEAPON" && !validStat(draft.damage)) errors.damage = text.statRange;
    if (draft.category === "ARMOR" && !validStat(draft.defense)) errors.defense = text.statRange;
    const seen = new Set<string>();
    draft.effects.forEach(({ code, value }, i) => {
        if (!codePattern.test(code)) errors[`effects_${i}_code`] = text.effectHint;
        else if (seen.has(code)) errors[`effects_${i}_code`] = text.duplicateCode;
        if (!Number.isFinite(value)) errors[`effects_${i}_value`] = text.effectRange;
        seen.add(code);
    });
    return errors;
}

export type SavedTemplate = { id: number; draft: Draft };

export function templateRequest(editor: Editor, draft: Draft, saved?: SavedTemplate) {
    if (saved && JSON.stringify(saved.draft) === JSON.stringify(draft)) return null;
    const original = editor.mode === "edit" ? editor.item : undefined;
    const id = saved?.id ?? original?.id;
    if (!id) return { method: "POST" as const, path: "items/", body: draft };
    const body: Partial<Draft> = { ...draft };
    if (draft.rarity === (saved?.draft ?? original)?.rarity) delete body.rarity;
    return { method: "PATCH" as const, path: `items/${id}/`, body };
}

export function imageRequest(editor: Editor, file: File | null | undefined, source?: Blob) {
    if (file === null) return editor.mode === "edit" && editor.item.image ? { method: "DELETE" as const } : null;
    const copying = editor.mode === "copy" && editor.item.image;
    if (!file && !copying) return null;
    const blob = file ?? source;
    if (!blob) throw new Error(text.imageFailed);
    const body = new FormData();
    body.set("image", blob, file?.name ?? `image.${blob.type.split("/")[1]}`);
    return { method: "PUT" as const, body };
}
