import { Button, Popconfirm } from "antd";
import { CopyOutlined, EditOutlined, InboxOutlined, UndoOutlined } from "@ant-design/icons";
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
    const action = item.is_archived ? text.restore : text.archive;
    const question = item.is_archived ? text.confirmRestore : text.confirmArchive;
    return (
        <div className="item-actions">
            <Button icon={<EditOutlined aria-hidden="true" />} type="text" disabled={busy || item.is_archived}
                aria-label={`${text.edit} ${item.name}`} title={text.edit}
                onClick={() => onEdit({ mode: "edit", item })} />
            <Button icon={<CopyOutlined aria-hidden="true" />} type="text" disabled={busy}
                aria-label={`${text.copy} ${item.name}`} title={text.copy}
                onClick={() => onEdit({ mode: "copy", item })} />
            <Popconfirm title={question.replace("{name}", () => item.name)}
                okText={action} cancelText={text.cancel} disabled={busy}
                onConfirm={() => onArchive(item)}>
                <Button icon={!item.is_archived ? <InboxOutlined aria-hidden="true" /> : <UndoOutlined aria-hidden="true" />} type="text" disabled={busy}
                    aria-label={`${action} ${item.name}`} title={action} />
            </Popconfirm>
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
