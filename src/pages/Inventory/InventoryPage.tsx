import { useState, type DragEvent, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import ItemArtwork from "@/components/ItemCard/ItemArtwork";
import { actionHint, itemAction, sizeHint } from "@/components/ItemCard/item";
import { Symbols } from "@/components/ItemCard/ItemMarks";
import { common, inventory as text, items } from "@/i18n";
import MoveDialog from "./MoveDialog";
import {
    armorSlots, cells, hands, itemStat, occupants, occupiedSlots, pockets, secondHalf, slotLabel, type Entry, type Slot,
} from "./slots";
import { useInventory, useInventoryPicture } from "./useInventory";
import "./InventoryPage.css";

function Marks({ item }: Pick<Entry, "item">) {
    return (
        <span className="gear-marks">
            <span title={sizeHint(item)}><Symbols kind="size" double={item.size === "LARGE"} /></span>
            <span title={actionHint(item)}><Symbols kind="action" double={itemAction(item) === "FULL"} /></span>
        </span>
    );
}

function Section({ title, note, children, triple }: {
    title: string; note?: ReactNode; children: ReactNode; triple?: boolean;
}) {
    return (
        <section>
            <header><h2>{title}</h2>{note}</header>
            <div className="gear-row" data-triple={triple}>{children}</div>
        </section>
    );
}

type PieceProps = {
    userId: number;
    entry: Entry;
    label: string;
    disabled: boolean;
    draggable: boolean;
    onClick: () => void;
    onDragStart: (event: DragEvent) => void;
    onDragEnd: () => void;
};

function Piece({ entry, label, userId, ...controls }: PieceProps) {
    const item = useInventoryPicture(userId, entry);
    const stat = itemStat(item);
    const info = [label, item.name, stat, items.sizes[item.size], actionHint(item)];
    return (
        <button type="button" className="gear-piece" data-rarity={item.rarity}
            aria-label={info.join(" · ")} title={item.name} {...controls}>
            <span className="gear-art"><ItemArtwork item={item} /></span>
            <span className="gear-description">
                <small>{label}</small>
                <strong>{item.name}</strong>
                <span className="gear-details"><b>{stat}</b><Marks item={item} /></span>
            </span>
        </button>
    );
}

export default function InventoryPage({ userId }: { userId: number }) {
    const assignment = useLocation().state?.assignment;
    const { selected, inspect, move, discard, entries, inBattle, query, error, busy, announcement } = useInventory(userId);
    const [drag, setDrag] = useState<Entry>();
    const [over, setOver] = useState<Slot>();

    function stopDrag() {
        setDrag(undefined);
        setOver(undefined);
    }

    function target(slot: Slot, wide = false) {
        const second = wide && secondHalf(slot);
        const accepts = (cell: Slot) => !inBattle && drag?.destinations.includes(cell);
        const lastPair = slot === "bag_3" && drag?.item.size === "LARGE" && accepts("bag_2");
        const eligible = lastPair || accepts(slot) || (second && accepts(second));
        function destination(event: DragEvent) {
            if (lastPair) return "bag_2";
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

    function piece(entry: Entry, label: string) {
        return (
            <Piece key={entry.id} userId={userId} entry={entry} label={label}
                disabled={busy} draggable={!busy && !inBattle} onClick={() => inspect(entry.id)}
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
        const spans = entry?.item.size === "LARGE";
        if (spans && occupiedSlots(entry)[0] !== slot) return null;
        const label = slotLabel(slot, spans);
        return (
            <div key={slot} className={entry ? "gear-slot" : "gear-slot gear-empty"}
                data-wide={spans || undefined} {...target(slot, spans)}>
                {entry ? piece(entry, label) : (
                    <span aria-label={label + " · " + text.empty}>{label}</span>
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
                {inBattle && <div className="inventory__battle" role="status">
                    <p>{text.battleRule}</p>
                    {Number.isSafeInteger(assignment) && assignment > 0
                        ? <Link className="maze-button" to={"/game?run=" + assignment}>{text.backToBattle}</Link>
                        : <Link className="maze-button" to="/game">{text.toGame}</Link>}
                </div>}
                <Section title={text.hands} note={<small className="inventory__hint">
                    {!entries.length ? text.emptyBag : inBattle ? text.viewHint : text.hint}
                </small>}>
                    {hands.map(gear)}
                </Section>
                <Section title={text.pockets} note={<small>{text.pocketRule}</small>}>
                    {pockets.map(gear)}
                </Section>
                <Section triple title={text.bag} note={<>
                    {!inBattle && used === cells.length && <small>{text.bagHint}</small>}
                    <b>{text.capacity.replace("{count}", String(used))}</b>
                </>}>
                    {cells.map(gear)}
                </Section>
                <Section triple title={text.equipment} note={<small>{text.armorHint}</small>}>
                    {Object.values(armorSlots).map(gear)}
                </Section>
            </>}
            {selected && <MoveDialog key={selected.id + "-" + inBattle} userId={userId} entry={selected}
                entries={entries} busy={busy} inBattle={inBattle} error={error} close={() => inspect()}
                move={move} onDiscard={discard} />}
        </div>
    );
}
