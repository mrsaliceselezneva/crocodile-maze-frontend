import type { ReactNode } from "react";
import Dialog from "@/components/Controls/Dialog";
import { items } from "@/i18n";
import type { useCatalogEditor } from "./useCatalogEditor";
import "./CatalogDialog.css";

type Props = {
    title: string;
    state: ReturnType<typeof useCatalogEditor>;
    close: () => void;
    children: ReactNode;
    preview: ReactNode;
};

export default function CatalogDialog({ title, state, close, children, preview }: Props) {
    const { disabled, canSave, formProps, alerts } = state;
    return (
        <Dialog className="item-editor" title={title} onClose={close} busy={disabled} closeOnBackdrop={false}
            footer={<>
                <button type="button" className="maze-button" disabled={disabled} onClick={close}>{items.cancel}</button>
                <button type="submit" form={formProps.id} className="maze-button maze-button--accent"
                    disabled={!canSave}>{items.save}</button>
            </>}>
            {alerts}
            <div className="item-editor__columns">
                <form {...formProps}>
                    <fieldset disabled={disabled}>{children}</fieldset>
                </form>
                <aside className="item-preview" aria-label={items.preview}>
                    <h4>{items.preview}</h4>
                    {preview}
                </aside>
            </div>
        </Dialog>
    );
}
