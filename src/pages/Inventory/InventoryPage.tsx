import { useState, type DragEvent, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { common, inventory as text } from "@/i18n";
import game from "@/i18n/ru/game.json";
import { gameParams, routeId } from "../AccountPage/routes";
import BagCells from "./BagCells";
import CompanionMenu from "./CompanionMenu";
import GearPiece from "./GearPiece";
import MoveDialog from "./MoveDialog";
import {
    armorSlots, book, canMove, hands, isCell, occupants, occupiedSlots, pockets, secondHalf, slotLabel,
    type Entry, type Slot,
} from "./slots";
import { useInventory } from "./useInventory";
import "./InventoryPage.css";

function Section({ title, note, children, triple, pages, capacity }: {
    title: string; note?: ReactNode; children: ReactNode; triple?: boolean; pages?: boolean; capacity?: number;
}) {
    return (
        <section>
            <header><h2>{title}</h2>{note}</header>
            <div className="gear-row" data-triple={triple} data-book={pages} data-capacity={capacity}>{children}</div>
        </section>
    );
}

export default function InventoryPage({ userId, gamePath }: { userId: number; gamePath: string }) {
    const { state } = useLocation();
    const assignment = routeId(state?.assignment);
    const personal = gamePath === "/groups";
    const groupId = personal ? routeId(state?.groupId) : undefined;
    const inventory = useInventory(userId);
    const { selected, inspect, move, discard, entries, capacity, inBattle, query, error, busy, announcement } = inventory;
    const [drag, setDrag] = useState<Entry>();
    const [over, setOver] = useState<Slot>();

    function stopDrag() {
        setDrag(undefined);
        setOver(undefined);
    }

    function target(slot: Slot, wide = false) {
        const second = wide && secondHalf(slot);
        const accepts = (cell: Slot) => !inBattle && drag && canMove(drag, cell);
        const previous = slot === `bag_${capacity}` ? `bag_${capacity - 1}` as const : slot === "spell_4" ? "spell_3"
            : slot === armorSlots.BOOTS ? armorSlots.BODY : undefined;
        const lastPair = previous && drag?.item.size === "LARGE" && accepts(previous);
        const eligible = lastPair || accepts(slot) || (second && accepts(second));
        function destination(event: DragEvent) {
            if (lastPair) return previous;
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
            <GearPiece key={entry.id} userId={userId} entry={entry} label={label}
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

    const used = entries.flatMap(occupiedSlots).filter(isCell).length;
    const written = book.filter(slot => occupants(entries, slot).length > 0).length;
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
                {(inBattle || (personal && !!assignment)) && <div className="inventory__battle" role="status">
                    {inBattle && <p>{text.battleRule}</p>}
                    {assignment
                        ? <Link className="maze-button" to={gamePath + "?" + gameParams(assignment, groupId)}>
                            {inBattle ? text.backToBattle : game.backToGame}
                        </Link>
                        : <Link className="maze-button" to={gamePath}>{personal ? game.toGroups : text.toGame}</Link>}
                </div>}
                {inventory.companion && <CompanionMenu userId={userId} inventory={inventory}
                    companion={inventory.companion} />}
                <Section title={text.hands} note={<small className="inventory__hint">
                    {!entries.length ? text.emptyBag : inBattle ? text.viewHint : text.hint}
                </small>}>
                    {hands.map(gear)}
                </Section>
                <Section title={text.pockets} note={<small>{text.pocketRule}</small>}>
                    {pockets.map(gear)}
                </Section>
                <Section triple capacity={capacity} title={text.bag} note={<>
                    {!inBattle && used === capacity && <small>{text.bagHint}</small>}
                    <b>{text.capacity.replace("{count}", String(used)).replace("{capacity}", String(capacity))}</b>
                </>}>
                    <BagCells count={capacity} entries={entries}>{gear}</BagCells>
                </Section>
                <Section triple title={text.equipment} note={<small>{text.armorHint}</small>}>
                    {Object.values(armorSlots).map(gear)}
                </Section>
                <Section pages title={text.book} note={<>
                    <small>{text.bookHint}</small>
                    <b>{text.bookCapacity.replace("{count}", String(written))}</b>
                </>}>
                    {book.map(gear)}
                </Section>
            </>}
            {selected && <MoveDialog key={selected.id + "-" + inBattle} userId={userId} entry={selected}
                entries={entries} capacity={capacity} busy={busy} inBattle={inBattle} error={error} close={() => inspect()}
                move={move} onDiscard={discard} companion={inventory.companion} transfer={inventory.transfer} />}
        </div>
    );
}
