import { useState } from "react";
import { createPortal } from "react-dom";
import Icon from "@/components/Controls/Icon";
import MonsterCard from "@/components/MonsterCard/MonsterCard";
import { account, items, monsters as text } from "@/i18n";
import { useCatalogEditor } from "../catalog/useCatalogEditor";
import { initialDraft, normalizeDraft, validateDraft, type Editor } from "./model";
import MonsterFields from "./MonsterFields";

type Props = {
    userId: number;
    editor: Editor;
    heading: HTMLElement;
    onSaved: () => void;
    close: () => void;
};

export default function MonsterEditor({ userId, editor, heading, onSaved, close }: Props) {
    const [values, setValues] = useState(() => initialDraft(editor));
    const { errors, clearErrors, imageField, url, disabled, canSave, alerts, formProps } = useCatalogEditor({
        resource: "monsters", userId, mode: editor.mode, onSaved, partial: text.partial,
        original: editor.mode === "create" ? undefined : editor.monster,
        draft: normalizeDraft(values), validate: validateDraft,
    });
    const title = editor.mode === "edit" ? editor.monster.name : text.create;

    return (
        <section className="monster-editor">
            {createPortal(
                <div className="monster-breadcrumb">
                    <button type="button" disabled={disabled} onClick={close}>
                        <Icon name="back" />{account.sections.monsters}
                    </button>
                    <h1 title={title}>{title}</h1>
                </div>, heading,
            )}
            {alerts}
            <form {...formProps} className="monster-layout">
                <fieldset disabled={disabled} className="monster-controls">
                    <div className="admin-panel monster-form">
                        <MonsterFields userId={userId} values={values} errors={errors} disabled={disabled}
                            onChange={patch => {
                                clearErrors();
                                setValues(current => ({ ...current, ...patch }));
                            }} />
                    </div>
                    <div className="monster-save">
                        <button type="submit" className="maze-button maze-button--primary" disabled={!canSave}>
                            <Icon name={editor.mode === "edit" ? "check" : "plus"} />
                            {editor.mode === "edit" ? items.save : text.create}
                        </button>
                        <button type="button" className="maze-button" onClick={close}>{items.cancel}</button>
                    </div>
                </fieldset>
                <aside aria-label={text.preview} className="monster-preview">
                    <MonsterCard monster={values} image={url} imageField={imageField} />
                </aside>
            </form>
        </section>
    );
}
