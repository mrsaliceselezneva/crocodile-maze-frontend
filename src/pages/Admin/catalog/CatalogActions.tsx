import { useState } from "react";
import Confirm from "@/components/Controls/Confirm";
import Icon from "@/components/Controls/Icon";
import { items as text, monsters } from "@/i18n";
import type { CatalogChange } from "./useCatalogChange";

type Props = {
    item: CatalogChange["item"] & { name: string; is_archived: boolean };
    onEdit: (mode: "edit" | "copy") => void;
    onAction: (change: CatalogChange) => void;
    busy: boolean;
    monster?: boolean;
};

export default function CatalogActions({ item, onEdit, onAction, busy, monster = false }: Props) {
    const [confirming, setConfirming] = useState<Exclude<CatalogChange["action"], "activate">>();
    const archiveAction = item.is_archived ? "restore" : "archive";
    const question = confirming === "remove" ? text.confirmRemove
        : confirming === "restore" ? text.confirmRestore : text.confirmArchive;
    return (
        <div className={monster ? "monster-buttons" : "item-actions"}>
            <button type="button" className={monster ? "maze-button monster-edit" : "maze-button maze-button--quiet maze-button--icon"}
                disabled={busy || item.is_archived} aria-label={`${text.edit} ${item.name}`} title={text.edit}
                onClick={() => onEdit("edit")}><Icon name="edit" />{monster && <span>{text.edit}</span>}</button>
            <button type="button" className="maze-button maze-button--quiet maze-button--icon"
                disabled={busy} aria-label={`${text.copy} ${item.name}`} title={text.copy}
                onClick={() => onEdit("copy")}><Icon name="copy" /></button>
            <button type="button" className="maze-button maze-button--quiet maze-button--icon"
                disabled={busy} aria-label={`${text[archiveAction]} ${item.name}`} title={text[archiveAction]}
                onClick={() => setConfirming(archiveAction)}><Icon name={archiveAction} /></button>
            <button type="button" className="maze-button maze-button--quiet maze-button--icon"
                disabled={busy} aria-label={`${text.remove} ${item.name}`} title={text.remove}
                onClick={() => setConfirming("remove")}><Icon name="trash" /></button>
            {confirming && (
                <Confirm className="item-confirm" title={question.replace("{name}", () => item.name)}
                    description={confirming === "remove" ? (monster ? monsters.removeWarning : text.removeWarning) : undefined}
                    label={text[confirming]} disabled={busy} onClose={() => setConfirming(undefined)}
                    onConfirm={() => {
                        setConfirming(undefined);
                        onAction({ item, action: confirming });
                    }} />
            )}
        </div>
    );
}
