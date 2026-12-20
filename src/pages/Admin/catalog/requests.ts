import { admin, items as text } from "../../../i18n/index.ts";

export type CatalogResource = "items" | "monsters";
export type EditorMode = "create" | "edit" | "copy";
export type StoredTemplate = { id: number; image: string | null; updated_at: string };
type Source = { mode: EditorMode; item?: StoredTemplate };
export type SavedTemplate<Draft> = { id: number; draft: Draft };

export function catalogRequest<Draft extends object>(
    resource: CatalogResource, editor: Source, draft: Draft, saved?: SavedTemplate<Draft>,
) {
    if (editor.mode !== "create" && !editor.item) throw new Error(admin.invalid);
    if (saved && JSON.stringify(saved.draft) === JSON.stringify(draft)) return null;
    const id = saved?.id ?? (editor.mode === "edit" ? editor.item?.id : undefined);
    if (!id) return { method: "POST" as const, path: `${resource}/`, body: draft };
    const body: Partial<Draft> = { ...draft };
    return { method: "PATCH" as const, path: `${resource}/${id}/`, body };
}

export function imageRequest(editor: Source, file?: File | null, source?: Blob) {
    if (file === null) return editor.mode === "edit" && editor.item?.image ? { method: "DELETE" as const } : null;
    const copying = editor.mode === "copy" && editor.item?.image;
    if (!file && !copying) return null;
    const blob = file ?? source;
    if (!blob) throw new Error(text.imageFailed);
    const body = new FormData();
    body.set("image", blob, file?.name ?? `image.${blob.type.split("/")[1]}`);
    return { method: "PUT" as const, body };
}
