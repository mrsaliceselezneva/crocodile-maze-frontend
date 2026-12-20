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

export function readItem(item: Item): Item {
    if (item && ["EPIC", "LEGENDARY"].includes(item.rarity)) item = { ...item, rarity: "RARE" };
    if (!item || !Number.isSafeInteger(item.id) || item.id < 1 || typeof item.name !== "string"
        || !item.name.trim() || typeof item.description !== "string"
        || !Object.keys(text.categories).includes(item.category) || !Object.keys(text.rarities).includes(item.rarity)
        || !Number.isSafeInteger(item.max_stack) || item.max_stack < 1
        || [item.is_archived, item.is_usable, item.is_equippable].some(flag => typeof flag !== "boolean")
        || typeof item.equipment_slot !== "string" || (item.image !== null && typeof item.image !== "string")
        || !Array.isArray(item.effects) || item.effects.some(effect =>
            !effect || typeof effect.code !== "string" || !Number.isFinite(effect.value))) {
        throw new Error(text.invalidResponse);
    }
    return item;
}

export function categoryDefaults(category: Category) {
    const slots: Partial<Record<Category, string>> = { WEAPON: "main_hand", ARMOR: "body", ACCESSORY: "accessory" };
    const equipment_slot = slots[category] ?? "";
    return { equipment_slot, is_equippable: !!equipment_slot, is_usable: category === "CONSUMABLE" };
}

export function initialDraft(editor: Editor): Draft {
    if (editor.mode === "create") {
        return {
            name: "", description: "", category: "WEAPON", rarity: "COMMON",
            ...categoryDefaults("WEAPON"), max_stack: 1, effects: [],
        };
    }

    const { name, description, category, rarity, is_usable, is_equippable, equipment_slot, max_stack, effects } = editor.item;
    return {
        name: editor.mode === "copy" ? (text.copyName + name).slice(0, 150) : name,
        description, category, rarity, is_usable, is_equippable, equipment_slot, max_stack,
        effects: effects.map(effect => ({ ...effect })),
    };
}

export function normalizeDraft(values: Draft): Draft {
    return {
        name: values.name.trim(),
        description: values.description.trim(),
        category: values.category,
        rarity: values.rarity,
        is_usable: values.is_usable,
        is_equippable: values.is_equippable,
        equipment_slot: values.is_equippable ? values.equipment_slot.trim() : "",
        max_stack: values.max_stack,
        effects: values.effects.map(({ code, value }) => ({ code: code.trim(), value })),
    };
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
