import { useState } from "react";
import Confirm from "@/components/Controls/Confirm";
import Icon from "@/components/Controls/Icon";
import ItemCard from "@/components/ItemCard/ItemCard";
import { items as text } from "@/i18n";
import { useStoredImage } from "./useItemImage";
import type { Editor, Item } from "./model";

type Props = {
    userId: number;
    items: Item[];
    onEdit: (editor: Editor) => void;
    onArchive: (item: Item) => void;
    busy: boolean;
};

type CardProps = Omit<Props, "items"> & { item: Item };

function ItemActions({ item, onEdit, onArchive, busy }: CardProps) {
    const [confirming, setConfirming] = useState(false);
    const action = item.is_archived ? text.restore : text.archive;
    const question = item.is_archived ? text.confirmRestore : text.confirmArchive;
    return (
        <div className="item-actions">
            <button type="button" className="maze-button maze-button--quiet maze-button--icon"
                disabled={busy || item.is_archived} aria-label={`${text.edit} ${item.name}`} title={text.edit}
                onClick={() => onEdit({ mode: "edit", item })}><Icon name="edit" /></button>
            <button type="button" className="maze-button maze-button--quiet maze-button--icon"
                disabled={busy} aria-label={`${text.copy} ${item.name}`} title={text.copy}
                onClick={() => onEdit({ mode: "copy", item })}><Icon name="copy" /></button>
            <button type="button" className="maze-button maze-button--quiet maze-button--icon"
                disabled={busy} aria-label={`${action} ${item.name}`} title={action} onClick={() => setConfirming(true)}>
                <Icon name={item.is_archived ? "restore" : "archive"} />
            </button>
            {confirming && (
                <Confirm className="item-confirm" title={question.replace("{name}", () => item.name)}
                    label={action} disabled={busy} onClose={() => setConfirming(false)}
                    onConfirm={() => {
                        setConfirming(false);
                        onArchive(item);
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
