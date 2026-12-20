import Dialog from "@/components/Controls/Dialog";
import ItemCard from "@/components/ItemCard/ItemCard";
import { inventory as text } from "@/i18n";
import { atHand, cells, equipment, firstFreeCell, hands, isCell, exchangedItems, pockets,
    slotLabel, type Entry, type Slot } from "./slots";
import { useInventoryPicture } from "./useInventory";

type Props = {
    userId: number;
    entry: Entry;
    entries: Entry[];
    busy: boolean;
    error: Error | null;
    close: () => void;
    move: (entry: Entry, slot: Slot) => void;
};

export default function MoveDialog({ userId, entry, entries, busy, error, close, move }: Props) {
    const item = useInventoryPicture(userId, entry);
    const available = entry.destinations;
    const free = !isCell(entry.slot) && firstFreeCell(entries, item);
    const twoHands = item.size === "LARGE" && item.category === "WEAPON";
    const choices = [...hands, ...pockets, ...equipment].filter(slot =>
        available.includes(slot) && !(slot === "left_hand" && twoHands));
    const showBag = available.some(isCell);

    return (
        <Dialog className="move-dialog" title={text.choose} busy={busy} onClose={close}
            footer={<>
                {error && <p className="maze-error" role="alert">{error.message}</p>}
                {free && available.includes(free) && (
                    <button className="maze-button maze-button--accent" type="button" disabled={busy}
                        onClick={() => move(entry, free)}>{text.toBag}</button>
                )}
            </>}>
            <ItemCard item={item} />
            <div className="move-options">
                {choices.map(slot => {
                    const both = atHand(slot) && twoHands;
                    const others = exchangedItems(entries, entry, slot);
                    return (
                        <button key={slot} type="button" className="maze-button" disabled={busy}
                            onClick={() => move(entry, slot)} data-destination={slot}>
                            {both ? text.bothHands : slotLabel(slot)}
                            {others.length > 0 && <small>{text.exchange} · {others.map(other => other.item.name).join(", ")}</small>}
                        </button>
                    );
                })}
            </div>
            {showBag && <>
                <p className="move-dialog__heading">{text.bag}</p>
                <div className="move-cells">
                    {cells.map((slot, index) => {
                        const others = available.includes(slot) ? exchangedItems(entries, entry, slot) : [];
                        const exchange = others.map(other => other.item.name).join(", ");
                        const label = slotLabel(slot) + (exchange ? " · " + text.exchange + " · " + exchange : "");
                        return (
                            <button key={slot} className="maze-button" type="button"
                                disabled={busy || !available.includes(slot)} data-destination={slot}
                                aria-label={label} title={label} onClick={() => move(entry, slot)}>
                                {index + 1}{exchange && <span aria-hidden="true">⇄</span>}
                            </button>
                        );
                    })}
                </div>
            </>}
            {!showBag && !choices.length && <p className="move-dialog__heading">{text.full}</p>}
        </Dialog>
    );
}
