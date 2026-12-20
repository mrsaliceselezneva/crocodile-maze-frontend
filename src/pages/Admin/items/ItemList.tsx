import { Button, Popconfirm, Table, Tag } from "antd";
import { CopyOutlined, EditOutlined, InboxOutlined, UndoOutlined } from "@ant-design/icons";
import ItemCard from "@/components/ItemCard/ItemCard";
import ItemArtwork from "@/components/ItemCard/ItemArtwork";
import { items as text } from "@/i18n";
import { useStoredImage } from "./useItemImage";
import type { Editor, Item } from "./model";

type Props = {
    userId: number;
    items: Item[];
    grid: boolean;
    onEdit: (editor: Editor) => void;
    onStatus: (item: Item) => void;
    busy: boolean;
};

type RowProps = Omit<Props, "items" | "grid"> & { item: Item };

function ItemActions({ item, onEdit, onStatus, busy }: RowProps) {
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
                onConfirm={() => onStatus(item)}>
                <Button icon={!item.is_archived ? <InboxOutlined aria-hidden="true" /> : <UndoOutlined aria-hidden="true" />} type="text" disabled={busy}
                    aria-label={`${action} ${item.name}`} title={action} />
            </Popconfirm>
        </div>
    );
}

function Status({ item }: { item: Item }) {
    const label = item.is_archived ? text.archived : item.is_active ? text.active : text.inactive;
    return <Tag color={item.is_active ? "green" : undefined}>{label}</Tag>;
}

function CatalogCard(props: RowProps) {
    const { userId, item } = props;
    const image = useStoredImage(userId, item);
    return (
        <ItemCard item={{ ...item, image: image.url }}
            badge={!item.is_active && <Status item={item} />}
            footer={<ItemActions {...props} />} />
    );
}

function Thumbnail({ item, userId }: Pick<RowProps, "item" | "userId">) {
    const image = useStoredImage(userId, item);
    return (
        <span className="item-thumb" data-rarity={item.rarity}>
            <ItemArtwork item={{ ...item, image: image.url }} />
        </span>
    );
}

export default function ItemList({ items, grid, ...actions }: Props) {
    if (grid) {
        return (
            <div className="item-grid">
                {items.map(item => <CatalogCard key={item.id} item={item} {...actions} />)}
            </div>
        );
    }

    return (
        <div className="admin-panel item-table">
            <Table<Item>
                size="small"
                dataSource={items}
                rowKey="id"
                pagination={false}
                columns={[
                    {
                        title: text.fields.name,
                        render: (_, item) => (
                            <span className="item-list__identity">
                                <Thumbnail item={item} userId={actions.userId} />
                                {item.name}
                            </span>
                        ),
                    },
                    { title: text.fields.category, width: 134, render: (_, item) => text.categories[item.category] },
                    { title: text.fields.rarity, width: 126, render: (_, item) => text.rarities[item.rarity] },
                    {
                        title: text.fields.status, width: 110,
                        render: (_, item) => <Status item={item} />,
                    },
                    {
                        title: text.fields.actions, width: 146, align: "center",
                        render: (_, item) => <ItemActions item={item} {...actions} />,
                    },
                ]}
            />
        </div>
    );
}
