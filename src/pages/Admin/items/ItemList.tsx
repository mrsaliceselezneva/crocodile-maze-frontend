import CatalogActions from "../catalog/CatalogActions";
import type { CatalogChange } from "../catalog/useCatalogChange";
import ItemCard from "@/components/ItemCard/ItemCard";
import { useStoredImage } from "../catalog/useCatalogImage";
import type { Editor, Item } from "./model";

type Props = {
    userId: number;
    items: Item[];
    onEdit: (editor: Editor) => void;
    onAction: (change: CatalogChange) => void;
    busy: boolean;
};

type CardProps = Omit<Props, "items"> & { item: Item };

function CatalogCard(props: CardProps) {
    const { userId, item } = props;
    const image = useStoredImage("items", userId, item);
    return (
        <ItemCard item={{ ...item, image: image.url }}
            footer={<CatalogActions item={item} busy={props.busy} onAction={props.onAction}
                onEdit={mode => props.onEdit({ mode, item })} />} />
    );
}

export default function ItemList({ items, ...actions }: Props) {
    return (
        <div className="item-grid">
            {items.map(item => <CatalogCard key={item.id} item={item} {...actions} />)}
        </div>
    );
}
