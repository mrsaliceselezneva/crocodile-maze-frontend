import Dialog from "@/components/Controls/Dialog";
import ItemCard from "@/components/ItemCard/ItemCard";
import { inventory as text } from "@/i18n";
import { cells, equipment, firstFreeCell, hands, isCell, exchangedItems, pockets,
    slotLabel, type Entry, type Slot } from "./slots";
import { useInventoryPicture } from "./useInventory";

type Props = {
    userId: number;
    entry: Entry;
    entries: Entry[];
    busy: boolean;
    inBattle: boolean;
    error: Error | null;
    close: () => void;
    move: (entry: Entry, slot: Slot) => void;
};

export default function MoveDialog({ userId, entry, entries, busy, inBattle, error, close, move }: Props) {
    const item = useInventoryPicture(userId, entry);
    const available = inBattle ? [] : entry.destinations;
    const free = !isCell(entry.slot) && firstFreeCell(entries, item);
    const large = item.size === "LARGE";
    const choices = [...hands, ...pockets, ...equipment].filter(slot =>
        available.includes(slot) && !(large && (
            (slot === "left_hand" && available.includes("right_hand")) ||
            (slot === "armor_2" && available.includes("armor_1"))
        )));
    const showBag = available.some(isCell);
    const quickMove = free && available.includes(free) && (isCell(free) || !pockets.some(slot => slot === entry.slot));

    function choice(slot: Slot) {
        const others = exchangedItems(entries, entry, slot);
        return (
            <button key={slot} type="button" className="maze-button" disabled={busy || !available.includes(slot)}
                onClick={() => move(entry, slot)} data-destination={slot}>
                {slotLabel(slot, large)}
                {others.length > 0 && <small>{text.exchange} · {others.map(other => other.item.name).join(", ")}</small>}
            </button>
        );
    }

    return (
        <Dialog className="move-dialog" title={inBattle ? text.inspect : text.choose} busy={busy} onClose={close}
            footer={<>
                {error && <p className="maze-error" role="alert">{error.message}</p>}
                {quickMove && (
                    <button className="maze-button maze-button--accent" type="button" disabled={busy}
                        onClick={() => move(entry, free)}>
                        {isCell(free) ? text.toBag : text.toPocket}
                    </button>
                )}
            </>}>
            <ItemCard item={item} />
            {choices.length > 0 && <div className="move-options">{choices.map(choice)}</div>}
            {showBag && <>
                <p className="move-dialog__heading">{text.bag}</p>
                <div className="move-options">{large ? choice("bag_1") : cells.map(choice)}</div>
            </>}
            {!showBag && !choices.length && <p className="move-dialog__heading">{inBattle ? text.battleRule : text.full}</p>}
        </Dialog>
    );
}
