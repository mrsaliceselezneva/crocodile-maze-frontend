import { useState } from "react";
import type { CompanionInventory, Transfer } from "@/api/inventory";
import Confirm from "@/components/Controls/Confirm";
import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import ItemCard from "@/components/ItemCard/ItemCard";
import { inventory as text } from "@/i18n";
import BagCells from "./BagCells";
import { book, canMove, cellNumber, equipment, firstFreeCell, hands, isCell, exchangedItems, pockets,
    slotLabel, type Entry, type Slot } from "./slots";
import { useInventoryPicture } from "./useInventory";

type Props = {
    userId: number;
    entry: Entry;
    entries: Entry[];
    capacity: number;
    busy: boolean;
    inBattle: boolean;
    error: Error | null;
    close: () => void;
    move: (entry: Entry, slot: Slot) => void;
    onDiscard?: (entry: Entry) => void;
    companion?: CompanionInventory;
    transfer?: (command: Transfer) => void;
};

export default function MoveDialog({ userId, entry, entries, capacity, busy, inBattle, error, close, move, onDiscard,
    companion, transfer }: Props) {
    const item = useInventoryPicture(userId, entry);
    const [confirming, setConfirming] = useState<Entry>();
    const discard = !inBattle && onDiscard;
    const lastWeapon = item.category === "WEAPON"
        && !entries.some(other => other.id !== entry.id && other.item.category === "WEAPON");
    const available = inBattle ? [] : entry.destinations;
    const give = !inBattle && transfer && companion && !companion.pending_loot;
    const equip = give && companion.equip.includes(entry.id);
    const pack = give && companion.pack.includes(entry.id);
    const free = !isCell(entry.slot) && firstFreeCell(entries, item, capacity);
    const large = item.size === "LARGE";
    const choices = [...hands, ...pockets, ...equipment, ...book].filter(slot =>
        available.includes(slot) && !(large && (
            (slot === "left_hand" && available.includes("right_hand")) ||
            (slot === "armor_2" && available.includes("armor_1"))
        )));
    const first = available.find(isCell);
    const initial = first ? cellNumber(first) : entry.bag_ranges?.[0]?.[0];
    const showBag = !inBattle && initial !== undefined;
    const quickMove = !inBattle && free && canMove(entry, free) && (isCell(free) || !pockets.some(slot => slot === entry.slot));

    function choice(slot: Slot) {
        const others = exchangedItems(entries, entry, slot);
        return (
            <button key={slot} type="button" className="maze-button" disabled={busy || !canMove(entry, slot)}
                onClick={() => move(entry, slot)} data-destination={slot}>
                {slotLabel(slot, large)}
                {others.length > 0 && <small>{text.exchange} · {others.map(other => other.item.name).join(", ")}</small>}
            </button>
        );
    }

    return <>
        <Dialog className="move-dialog" title={inBattle ? text.inspect : text.choose} busy={busy} onClose={close}
            footer={<>
                {error && <p className="maze-error" role="alert">{error.message}</p>}
                {discard && lastWeapon && <span className="move-dialog__heading">{text.lastWeapon}</span>}
                {discard && <button className="maze-button move-discard" type="button" disabled={busy || lastWeapon}
                    onClick={() => setConfirming(entry)} aria-haspopup="dialog">
                    <Icon name="trash" />{text.discard}
                </button>}
                {quickMove && (
                    <button className="maze-button maze-button--accent" type="button" disabled={busy}
                        onClick={() => move(entry, free)}>
                        {isCell(free) ? text.toBag : text.toPocket}
                    </button>
                )}
            </>}>
            <ItemCard item={item} />
            {(equip || pack) && <>
                <p className="move-dialog__heading">{text.companion.title}</p>
                <div className="move-options">
                    {equip && <button className="maze-button" disabled={busy} type="button"
                        onClick={() => transfer({ id: entry.id, operation: "EQUIP" })}>{text.companion.EQUIP}</button>}
                    {pack && <button className="maze-button" disabled={busy} type="button"
                        onClick={() => transfer({ id: entry.id, operation: "PACK" })}>{text.companion.PACK}</button>}
                </div>
            </>}
            {choices.length > 0 && <div className="move-options">{choices.map(choice)}</div>}
            {showBag && <>
                <p className="move-dialog__heading">{text.bag}</p>
                <div className="move-options">
                    <BagCells count={large ? capacity - 1 : capacity} initial={initial}>{choice}</BagCells>
                </div>
            </>}
            {!showBag && !choices.length && !equip && !pack &&
                <p className="move-dialog__heading">{inBattle ? text.battleRule : text.full}</p>}
        </Dialog>
        {discard && confirming === entry && <Confirm className="discard-confirm"
            title={text.discardTitle.replace("{name}", () => item.name)}
            description={text.discardHint} label={text.discard} disabled={busy}
            onClose={() => setConfirming(undefined)} onConfirm={() => {
                setConfirming(undefined);
                discard(entry);
            }}>
            <p>{slotLabel(entry.slot, large)}</p>
        </Confirm>}
    </>;
}
