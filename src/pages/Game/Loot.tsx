import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import Confirm from "@/components/Controls/Confirm";
import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import ItemArtwork from "@/components/ItemCard/ItemArtwork";
import ItemCard from "@/components/ItemCard/ItemCard";
import { displayItem, type GameItem } from "@/components/ItemCard/item";
import { useItemPicture } from "@/components/ItemCard/useItemPicture";
import { common } from "@/i18n";
import text from "@/i18n/ru/loot.json";
import MoveDialog from "../Inventory/MoveDialog";
import { bagCandidates, blockers, fits, fixedSlots, itemStat, slotLabel, type Entry } from "../Inventory/slots";
import { useInventory, useInventoryPicture } from "../Inventory/useInventory";
import "../Inventory/InventoryPage.css";
import { gameApi } from "./api";
import type { Loot as Reward } from "./model";
import type { Controls } from "./useRun";
import "./Loot.css";

type Props = Controls & { loot: Reward; reward?: string; userId: number; assignment: number; error: Error | null };

// Показываем только обмены, которые действительно освобождают место.
// Для большой вещи нужна целая пара, а не две произвольные ячейки.
function placements(item: GameItem, entries: Entry[], marked: Entry[], capacity: number) {
    const priority = [...bagCandidates(entries, capacity), ...fixedSlots];
    const options = priority.filter(slot => fits(item, slot, capacity)).map(slot => ({
        slot, blockers: blockers(entries, item, slot),
    }));
    const free = options.find(option => !option.blockers.length);
    return { priority, options: free ? [free] : options.filter(option => marked.every(entry => option.blockers.includes(entry))) };
}

function location(entry: Entry) {
    return slotLabel(entry.slot, entry.item.size === "LARGE");
}

type RowProps = {
    userId: number;
    entry: Entry;
    busy: boolean;
    chosen: boolean;
    inspect: () => void;
    toggle?: () => void;
};

function Row({ userId, entry, busy, chosen, inspect, toggle }: RowProps) {
    const item = useInventoryPicture(userId, entry);
    const label = item.name + " · " + location(entry);
    return <li className="loot-row" data-chosen={chosen || undefined}>
        <button className="loot-row__item" type="button" disabled={busy} onClick={inspect}
            title={text.move} aria-label={text.move + " · " + label}>
            <span className="loot-row__art"><ItemArtwork item={item} /></span>
            <span className="loot-row__details">
                <small>{location(entry)}</small>
                <strong>{item.name}</strong>
                <span>{itemStat(item)}</span>
            </span>
            <Icon name="chevron" />
        </button>
        {toggle && <button className="maze-button" type="button" disabled={busy} onClick={toggle}
            aria-pressed={chosen} aria-label={text.choose + " · " + label}>
            {chosen && <Icon name="check" />}{chosen ? text.chosen : text.choose}
        </button>}
    </li>;
}

export default function Loot({ loot, reward, userId, assignment, act, busy, error }: Props) {
    const client = useQueryClient();
    const inventory = useInventory(userId);
    const { entries, capacity, query, selected } = inventory;
    const image = useItemPicture(["loot-image", userId, assignment, loot.id], loot.has_image,
        signal => gameApi(client, userId).offerImage(assignment, loot.id, signal));
    const item = displayItem({ ...loot, image: image.url });
    const spell = item.category === "SPELL";
    const related = entries.filter(entry => (entry.item.category === "SPELL") === spell);
    const [confirm, setConfirm] = useState<"exchange" | "leave">();
    const [selection, select] = useState<{ entries: Entry[]; marked: Entry[]; capacity: number }>();
    // После перестановки или смены инвентаря в другой вкладке выбор делается заново.
    const marked = selection?.entries === entries && selection.capacity === capacity ? selection.marked : [];
    const { priority, options } = placements(item, entries, marked, capacity);
    const target = options.find(option => option.blockers.length === marked.length);
    const ready = !!target && !marked.length;
    const saving = busy || inventory.busy;
    const locked = saving || query.isFetching || !query.data || !!query.error;
    const message = error || query.error || (!selected && inventory.error);
    const leaving = confirm === "leave";
    const exchanging = confirm === "exchange" && marked.length > 0 && !!target;

    useEffect(() => {
        if (inventory.error) void client.invalidateQueries({ queryKey: ["game", userId] });
    }, [client, userId, inventory.error]);

    function toggle(entry: Entry) {
        const next = marked.includes(entry) ? marked.filter(other => other !== entry) : [...marked, entry];
        select({ entries, marked: next, capacity });
        setConfirm(undefined);
    }

    function take() {
        if (locked || !target || (marked.length && !exchanging)) return;
        setConfirm(undefined);
        act({ action: "TAKE", item_id: loot.id, discard_ids: marked.map(entry => entry.id) });
    }

    function leave() {
        if (saving || !leaving) return;
        setConfirm(undefined);
        act({ action: "LEAVE", item_id: loot.id });
    }

    return <>
        <Dialog title={text.title} className="loot-dialog" busy={saving} closeOnBackdrop={false}
            onClose={() => setConfirm("leave")} footer={<>
                {message && <div role="alert" className="maze-error">
                    {message.message}
                    {query.error && <button className="maze-button" type="button" disabled={saving || query.isFetching}
                        onClick={() => void query.refetch()}>{common.retry}</button>}
                </div>}
                {query.data && <span className="loot-status" role="status">
                    {target ? <>{text.destination} · <strong>{slotLabel(target.slot, item.size === "LARGE")}</strong></>
                        : marked.length ? text.second : item.size === "LARGE" ? text.pair : text.one}
                </span>}
                <button className="maze-button" type="button" disabled={saving}
                    onClick={() => setConfirm("leave")}>{text.leave}</button>
                <button className="maze-button maze-button--accent" type="button" disabled={locked || !target}
                    onClick={() => marked.length ? setConfirm("exchange") : take()}>
                    {marked.length ? text.exchange : text.take}
                </button>
            </>}>
            {reward && <p className="loot-reward" role="status"><Icon name="chest" /> {reward}</p>}
            <ItemCard item={item} />
            <section className="loot-inventory">
                <h3>{spell ? text.book : text.inventory}</h3>
                {query.isPending && <p role="status">{common.loading}</p>}
                {query.data && <>
                    <p>{ready ? text.ready : text.prompt}</p>
                    <ul>
                        {related.sort((a, b) => priority.indexOf(a.slot) - priority.indexOf(b.slot)).map(entry =>
                            <Row key={entry.id} userId={userId} entry={entry} chosen={marked.includes(entry)} busy={locked}
                                inspect={() => inventory.inspect(entry.id)}
                                toggle={options.some(option => option.blockers.includes(entry)) ? () => toggle(entry) : undefined} />)}
                    </ul>
                </>}
            </section>
        </Dialog>
        {selected && <MoveDialog userId={userId} entry={selected} entries={entries} capacity={capacity} busy={saving}
            error={inventory.error} inBattle={inventory.inBattle} close={() => inventory.inspect()} move={inventory.move} />}
        {(leaving || exchanging) && <Confirm className="loot-confirm" disabled={leaving ? saving : locked}
            title={(leaving ? text.leaveTitle : text.exchangeTitle).replace("{name}", () => loot.name)}
            description={leaving ? text.leaveHint : text.exchangeHint}
            label={leaving ? text.leave : text.give} onConfirm={leaving ? leave : take}
            onClose={() => setConfirm(undefined)}>
            {exchanging && <ul>{marked.map(entry =>
                <li key={entry.id}><strong>{entry.item.name}</strong> · {location(entry)}</li>)}</ul>}
        </Confirm>}
    </>;
}
