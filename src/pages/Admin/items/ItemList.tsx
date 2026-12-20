import { useState } from "react";
import Confirm from "@/components/Controls/Confirm";
import Icon from "@/components/Controls/Icon";
import ItemCard from "@/components/ItemCard/ItemCard";
import { items as text } from "@/i18n";
import { useStoredImage } from "./useItemImage";
import type { Editor, Item } from "./model";

export type ItemAction = { item: Item; action: "archive" | "restore" | "remove" };

type Props = {
    userId: number;
    items: Item[];
    onEdit: (editor: Editor) => void;
    onAction: (change: ItemAction) => void;
    busy: boolean;
};

type CardProps = Omit<Props, "items"> & { item: Item };

function ItemActions({ item, onEdit, onAction, busy }: CardProps) {
    const [confirming, setConfirming] = useState<ItemAction["action"]>();
    const archiveAction = item.is_archived ? "restore" : "archive";
    const question = confirming === "remove" ? text.confirmRemove
        : confirming === "restore" ? text.confirmRestore : text.confirmArchive;
    return (
        <div className="item-actions">
            <button type="button" className="maze-button maze-button--quiet maze-button--icon"
                disabled={busy || item.is_archived} aria-label={`${text.edit} ${item.name}`} title={text.edit}
                onClick={() => onEdit({ mode: "edit", item })}><Icon name="edit" /></button>
            <button type="button" className="maze-button maze-button--quiet maze-button--icon"
                disabled={busy} aria-label={`${text.copy} ${item.name}`} title={text.copy}
                onClick={() => onEdit({ mode: "copy", item })}><Icon name="copy" /></button>
            <button type="button" className="maze-button maze-button--quiet maze-button--icon"
                disabled={busy} aria-label={`${text[archiveAction]} ${item.name}`} title={text[archiveAction]}
                onClick={() => setConfirming(archiveAction)}><Icon name={archiveAction} /></button>
            <button type="button" className="maze-button maze-button--quiet maze-button--icon"
                disabled={busy} aria-label={`${text.remove} ${item.name}`} title={text.remove}
                onClick={() => setConfirming("remove")}><Icon name="trash" /></button>
            {confirming && (
                <Confirm className="item-confirm" title={question.replace("{name}", () => item.name)}
                    description={confirming === "remove" ? text.removeWarning : undefined}
                    label={text[confirming]} disabled={busy} onClose={() => setConfirming(undefined)}
                    onConfirm={() => {
                        setConfirming(undefined);
                        onAction({ item, action: confirming });
                    }} />
            )}
        </div>
    );
}

function CatalogCard(props: CardProps) {
    const { userId, item } = props;
    const image = useStoredImage(userId, item);
    return (
        <ItemCard item={{ ...item, image: image.url }}
            footer={<ItemActions {...props} />} />
    );
}

export default function ItemList({ items, ...actions }: Props) {
    return (
        <div className="item-grid">
            {items.map(item => <CatalogCard key={item.id} item={item} {...actions} />)}
        </div>
    );
}
