import { useState, type DragEvent, type ReactNode } from "react";
import ItemArtwork from "@/components/ItemCard/ItemArtwork";
import { Symbols } from "@/components/ItemCard/ItemMarks";
import { common, inventory as text, items } from "@/i18n";
import MoveDialog from "./MoveDialog";
import {
    atHand, cells, equipment, hands, isCell, itemStat, occupants, pockets, secondHalf, slotLabel, type Entry, type Slot,
} from "./slots";
import { useInventory, useInventoryPicture } from "./useInventory";
import "./InventoryPage.css";

function Marks({ item }: Pick<Entry, "item">) {
    return (
        <span className="gear-marks">
            <span title={items.sizeHints[item.size]}><Symbols kind="size" double={item.size === "LARGE"} /></span>
            <span title={items.actionHints[item.action_type]}><Symbols kind="action" double={item.action_type === "FULL"} /></span>
        </span>
    );
}

function Section({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
    return (
        <section>
            <header><h2>{title}</h2>{note}</header>
            <div className="gear-row">{children}</div>
        </section>
    );
}

type PieceProps = {
    userId: number;
    entry: Entry;
    label?: string;
    compact?: boolean;
    disabled: boolean;
    onClick: () => void;
    onDragStart: (event: DragEvent) => void;
    onDragEnd: () => void;
};

function Piece({ entry, label, userId, compact, ...controls }: PieceProps) {
    const item = useInventoryPicture(userId, entry);
    const stat = itemStat(item);
    const info = [label || slotLabel(entry.slot), item.name, stat, items.sizes[item.size], items.actionHints[item.action_type]];
    return (
        <button type="button" className="gear-piece" data-rarity={item.rarity} data-compact={compact || undefined}
            aria-label={info.join(" · ")} title={item.name} draggable={!controls.disabled} {...controls}>
            <span className="gear-art"><ItemArtwork item={item} /></span>
            {!compact && (
                <span className="gear-description">
                    {label && <small>{label}</small>}
                    <strong>{item.name}</strong>
                    <span className="gear-details"><b>{stat}</b><Marks item={item} /></span>
                </span>
            )}
        </button>
    );
}

export default function InventoryPage({ userId }: { userId: number }) {
    const { selected, inspect, move, entries, query, error, busy, announcement } = useInventory(userId);
    const [drag, setDrag] = useState<Entry>();
    const [over, setOver] = useState<Slot>();

    function stopDrag() {
        setDrag(undefined);
        setOver(undefined);
    }

    function target(slot: Slot, wide = false) {
        const second = wide && secondHalf(slot);
        const accepts = (cell: Slot) => drag?.destinations.includes(cell);
        const eligible = accepts(slot) || (second && accepts(second));
        function destination(event: DragEvent) {
            const rect = event.currentTarget.getBoundingClientRect();
            const right = event.clientX > rect.left + rect.width / 2;
            return second && accepts(second) && (!accepts(slot) || right) ? second : slot;
        }
        return {
            "data-slot": slot,
            "data-target": eligible ? (over === slot ? "over" : "valid") : undefined,
            onDragOver(event: DragEvent) {
                if (!eligible) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                if (over !== slot) setOver(slot);
            },
            onDragLeave(event: DragEvent) {
                if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
                    setOver(undefined);
                }
            },
            onDrop(event: DragEvent) {
                event.preventDefault();
                if (eligible && drag) move(drag, destination(event));
                stopDrag();
            },
        };
    }

    function piece(entry: Entry, label?: string, compact?: boolean) {
        return (
            <Piece key={entry.id} userId={userId} entry={entry} label={label} compact={compact}
                disabled={busy} onClick={() => inspect(entry.id)}
                onDragStart={event => {
                    event.dataTransfer.setData("text/plain", entry.item.name);
                    event.dataTransfer.effectAllowed = "move";
                    setDrag(entry);
                }}
                onDragEnd={stopDrag} />
        );
    }

    function gear(slot: Slot) {
        const [entry] = occupants(entries, slot);
        const spans = entry && (isCell(slot) || atHand(slot)) && entry.item.size === "LARGE";
        if (spans && isCell(slot) && entry.slot !== slot) return null;
        if (spans && slot === "left_hand") return null;
        const label = isCell(slot) ? undefined : spans ? text.bothHands : slotLabel(slot);
        return (
            <div key={slot} className={entry ? "gear-slot" : "gear-slot gear-empty"}
                data-wide={spans || undefined} {...target(slot, spans)}>
                {entry ? piece(entry, label) : (
                    <span aria-label={slotLabel(slot) + " · " + text.empty}>{label || "—"}</span>
                )}
            </div>
        );
    }

    const used = cells.filter(slot => occupants(entries, slot).length > 0).length;
    return (
        <div className="inventory" aria-busy={busy || query.isPending}>
            <span className="inventory__status" role="status">{announcement}</span>
            {query.isPending && <p role="status">{common.loading}</p>}
            {query.error && (
                <div className="maze-error" role="alert">
                    {query.error.message}
                    <button className="maze-button" type="button" disabled={query.isFetching}
                        onClick={() => void query.refetch()}>{common.retry}</button>
                </div>
            )}
            {error && !selected && <p className="maze-error" role="alert">{error.message}</p>}
            {query.data && <>
                <Section title={text.hands} note={<small className="inventory__hint">{entries.length ? text.hint : text.emptyBag}</small>}>
                    {hands.map(gear)}
                </Section>
                <Section title={text.pockets} note={<small>{text.pocketRule}</small>}>
                    {pockets.map(slot => {
                        const content = occupants(entries, slot);
                        const capacity = !content.length || content[0].item.category === "CONSUMABLE" ? 2 : 1;
                        const same = content.length === 2 && content[0].item.name === content[1].item.name
                            && itemStat(content[0].item) === itemStat(content[1].item);
                        return (
                            <div className="gear-pocket gear-slot" {...target(slot)} key={slot}>
                                <div className="gear-pocket__caption">
                                    {slotLabel(slot)} <b>{content.length}/{capacity}</b>
                                </div>
                                <div className="gear-pocket__contents">
                                    {content.length === 0 && <span>{text.empty}</span>}
                                    {content.map((entry, index) => piece(entry, undefined, index === 1 && same))}
                                </div>
                            </div>
                        );
                    })}
                </Section>
                <Section title={text.bag} note={<b>{text.capacity.replace("{count}", String(used))}</b>}>
                    {cells.map(gear)}
                </Section>
                <Section title={text.equipment}>{equipment.map(gear)}</Section>
            </>}
            {selected && <MoveDialog userId={userId} entry={selected} entries={entries} busy={busy}
                error={error} close={() => inspect()} move={move} />}
        </div>
    );
}
