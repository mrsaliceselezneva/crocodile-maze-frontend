import { useState } from "react";
import MonsterCard from "@/components/MonsterCard/MonsterCard";
import { monsters as text } from "@/i18n";
import CatalogDialog from "../catalog/CatalogDialog";
import { useCatalogEditor } from "../catalog/useCatalogEditor";
import { initialDraft, normalizeDraft, validateDraft, type Editor } from "./model";
import MonsterFields from "./MonsterFields";

type Props = {
    userId: number;
    editor: Editor;
    onSaved: () => void;
    close: () => void;
};

export default function MonsterEditor({ userId, editor, onSaved, close }: Props) {
    const [values, setValues] = useState(() => initialDraft(editor));
    const state = useCatalogEditor({
        resource: "monsters", userId, mode: editor.mode, onSaved, partial: text.partial,
        original: editor.mode === "create" ? undefined : editor.monster,
        draft: normalizeDraft(values), validate: validateDraft,
    });
    return (
        <CatalogDialog title={text.title[editor.mode]} state={state} close={close}
            preview={<MonsterCard monster={values} image={state.url} />}>
            <MonsterFields userId={userId} values={values} errors={state.errors} disabled={state.disabled}
                imageField={state.imageField} onChange={patch => {
                    state.clearErrors();
                    setValues(current => ({ ...current, ...patch }));
                }} />
        </CatalogDialog>
    );
}
