import CatalogActions from "../catalog/CatalogActions";
import type { CatalogChange } from "../catalog/useCatalogChange";
import Icon from "@/components/Controls/Icon";
import ItemCard from "@/components/ItemCard/ItemCard";
import { items as text } from "@/i18n";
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
            badge={item.merchant_price != null && <span className="item-merchant-price" role="img"
                title={text.merchantPrice} aria-label={text.merchantPrice + " · " + item.merchant_price}>
                <Icon name="coin" />{item.merchant_price}
            </span>}
            footer={<CatalogActions item={item} busy={props.busy} onAction={props.onAction}
                onEdit={mode => props.onEdit({ mode, item })} />} />
    );
}

export default function ItemList({ items, ...actions }: Props) {
    return items.map(item => <CatalogCard key={item.id} item={item} {...actions} />);
}
