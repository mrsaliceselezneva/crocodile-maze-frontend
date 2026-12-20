import { useState } from "react";
import CatalogDialog from "../catalog/CatalogDialog";
import ItemCard from "@/components/ItemCard/ItemCard";
import { items as text } from "@/i18n";
import { useCatalogEditor } from "../catalog/useCatalogEditor";
import ItemFields from "./ItemFields";
import { initialDraft, normalizeDraft, templateRequest, validateDraft, type Editor } from "./model";

type Props = {
    userId: number;
    editor: Editor;
    close: () => void;
    onSaved: () => void;
};

export default function ItemEditor({ userId, editor, close, onSaved }: Props) {
    const [values, setValues] = useState(() => initialDraft(editor));
    const draft = normalizeDraft(values);
    const state = useCatalogEditor({
        resource: "items", userId, mode: editor.mode, original: editor.mode === "create" ? undefined : editor.item,
        draft, validate: validateDraft, prepare: (draft, saved) => templateRequest(editor, draft, saved),
        partial: text.partial, onSaved,
    });

    return (
        <CatalogDialog title={text.title[editor.mode]} state={state} close={close}
            preview={<ItemCard item={{ ...draft, image: state.url }} />}>
            <ItemFields values={values} errors={state.errors} disabled={state.disabled} imageField={state.imageField}
                onChange={patch => {
                    state.clearErrors();
                    setValues(current => ({ ...current, ...patch }));
                }} />
        </CatalogDialog>
    );
}
