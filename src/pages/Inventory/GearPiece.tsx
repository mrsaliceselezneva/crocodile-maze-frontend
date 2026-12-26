import type { DragEvent } from "react";
import ItemArtwork from "@/components/ItemCard/ItemArtwork";
import { actionHint, itemAction, magicLabel, sizeHint } from "@/components/ItemCard/item";
import { Symbols } from "@/components/ItemCard/ItemMarks";
import { items } from "@/i18n";
import { itemStat, type Entry } from "./slots";
import { useInventoryPicture } from "./useInventory";

function Marks({ item }: Pick<Entry, "item">) {
    return (
        <span className="gear-marks">
            <span title={sizeHint(item)}><Symbols kind="size" double={item.size === "LARGE"} /></span>
            {item.category !== "SPELL" && <span title={actionHint(item)}>
                <Symbols kind="action" double={itemAction(item) === "FULL"} />
            </span>}
        </span>
    );
}

type PieceProps = {
    userId: number;
    entry: Entry;
    label: string;
    disabled: boolean;
    companion?: boolean;
    draggable?: boolean;
    onClick: () => void;
    onDragStart?: (event: DragEvent) => void;
    onDragEnd?: () => void;
};

export default function GearPiece({ entry, label, userId, companion, draggable = false, ...controls }: PieceProps) {
    const item = useInventoryPicture(userId, entry, companion);
    const stat = itemStat(item);
    const magic = magicLabel(item);
    const info = [label, item.name, stat, magic, items.sizes[item.size], actionHint(item)].filter(Boolean);
    return (
        <button type="button" className="gear-piece" data-rarity={item.rarity}
            aria-label={info.join(" · ")} title={item.name} draggable={draggable} {...controls}>
            <span className="gear-art"><ItemArtwork item={item} /></span>
            <span className="gear-description">
                <small>{label}</small>
                <strong>{item.name}</strong>
                <span className="gear-details"><b>{stat}</b><Marks item={item} /></span>
                {magic && <span className="gear-magic">{magic}</span>}
            </span>
        </button>
    );
}
