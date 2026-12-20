import { useState } from "react";
import Dialog from "@/components/Controls/Dialog";
import ItemCard from "@/components/ItemCard/ItemCard";
import { items as text } from "@/i18n";
import { useCatalogEditor } from "../catalog/useCatalogEditor";
import ItemFields from "./ItemFields";
import { initialDraft, normalizeDraft, templateRequest, validateDraft, type Editor } from "./model";
import "./ItemEditor.css";

type Props = {
    userId: number;
    editor: Editor;
    close: () => void;
    onSaved: () => void;
};

export default function ItemEditor({ userId, editor, close, onSaved }: Props) {
    const [values, setValues] = useState(() => initialDraft(editor));
    const draft = normalizeDraft(values);
    const { errors, clearErrors, imageField, url, disabled, canSave, alerts, formProps } = useCatalogEditor({
        resource: "items", userId, mode: editor.mode, original: editor.mode === "create" ? undefined : editor.item,
        draft, validate: validateDraft, prepare: (draft, saved) => templateRequest(editor, draft, saved),
        partial: text.partial, onSaved,
    });

    return (
        <Dialog
            className="item-editor"
            title={text.title[editor.mode]}
            onClose={close}
            busy={disabled}
            closeOnBackdrop={false}
            footer={<>
                <button type="button" className="maze-button" disabled={disabled} onClick={close}>{text.cancel}</button>
                <button type="submit" form={formProps.id} className="maze-button maze-button--accent"
                    disabled={!canSave}>{text.save}</button>
            </>}
        >
            {alerts}
            <div className="item-editor__columns">
                <form {...formProps}>
                    <fieldset disabled={disabled}>
                        <ItemFields values={values} errors={errors} disabled={disabled} imageField={imageField}
                            onChange={patch => {
                                clearErrors();
                                setValues(current => ({ ...current, ...patch }));
                            }} />
                    </fieldset>
                </form>
                <aside className="item-preview" aria-label={text.preview}>
                    <h4>{text.preview}</h4>
                    <ItemCard item={{ ...draft, image: url }} />
                </aside>
            </div>
        </Dialog>
    );
}
