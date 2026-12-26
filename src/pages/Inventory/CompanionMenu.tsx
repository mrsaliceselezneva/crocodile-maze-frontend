import { useState } from "react";
import type { CompanionInventory, Transfer } from "@/api/inventory";
import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import CompanionIcon from "@/components/ItemCard/CompanionIcon";
import ItemCard from "@/components/ItemCard/ItemCard";
import { companionNames } from "@/components/ItemCard/companion";
import { inventory as text } from "@/i18n";
import GearPiece from "./GearPiece";
import { hands, isCell, occupants, occupiedSlots, slotLabel, type Entry, type Slot } from "./slots";
import { useInventoryPicture, type useInventory } from "./useInventory";
import "./CompanionMenu.css";

const copy = text.companion;
const bag = ["bag_1", "bag_2"] as const;
type Giving = Exclude<Transfer["operation"], "TAKE">;
type Props = {
    userId: number;
    companion: CompanionInventory;
    inventory: ReturnType<typeof useInventory>;
};

function HeldItem({ userId, entry }: { userId: number; entry: Entry }) {
    return <ItemCard item={useInventoryPicture(userId, entry, true)} />;
}

export default function CompanionMenu({ userId, companion, inventory }: Props) {
    const [selection, setSelection] = useState<Giving | number>();
    const { entries, busy, inBattle, inspect, transfer, error } = inventory;
    const { kind, items, pending_loot: pending } = companion;
    const held = items.find(entry => entry.id === selection);
    const locked = inBattle || pending;
    const canTake = held && !locked && companion.take.includes(held.id);
    const packed = items.flatMap(occupiedSlots).filter(isCell).length;
    const options = (action: Giving) => action === "EQUIP" ? companion.equip : companion.pack;
    const giving = selection === "EQUIP" || selection === "PACK" ? selection : undefined;

    function choose(next?: Giving | number) {
        inspect();
        setSelection(next);
    }

    function cell(slot: Slot) {
        const [entry] = occupants(items, slot);
        const wide = entry?.item.size === "LARGE";
        if (wide && occupiedSlots(entry)[0] !== slot) return null;
        const label = slotLabel(slot, wide);
        return <div key={slot} className={entry ? "gear-slot" : "gear-slot gear-empty"} data-wide={wide || undefined}>
            {entry ? <GearPiece userId={userId} entry={entry} label={label} companion
                disabled={busy} onClick={() => choose(entry.id)} />
                : <span aria-label={label + " · " + text.empty}>{label}</span>}
        </div>;
    }

    function add(action: Giving) {
        if (locked || !options(action).length) return null;
        return <button type="button" disabled={busy} onClick={() => choose(action)} aria-haspopup="dialog"
            aria-label={copy[action]} className="companion-menu__add">
            <Icon name="plus" />{action === "PACK" ? copy.put : copy.EQUIP}
        </button>;
    }

    const hint = !kind ? copy.recover : copy[kind];
    const hasHands = kind === "SKELETON" || (!kind && items.some(entry => !isCell(entry.slot)));
    const hasBag = kind === "ENT" || kind === "SKELETON" || packed > 0;
    return <>
        <details className="companion-menu" open={!kind}>
            <summary>
                {kind ? <CompanionIcon kind={kind} /> : <Icon name="chest" />}
                <span>{kind ? copy.title + " · " + companionNames[kind] : copy.left}</span>
                {hasBag && <b title={copy.bag} aria-label={copy.bag + " · " + packed + "/2"}>{packed}/2</b>}
                <Icon name="chevron" />
            </summary>
            <div className="companion-menu__body">
                <p>{hint}</p>
                {hasHands && <section>
                    <header><h3>{text.hands}</h3>{add("EQUIP")}</header>
                    <div className="gear-row">{hands.map(cell)}</div>
                </section>}
                {hasBag && <section>
                    <header><h3>{copy.bag}</h3>{add("PACK")}</header>
                    <div className="gear-row">{bag.map(cell)}</div>
                </section>}
                {(hasHands || hasBag) && <small>{inBattle ? copy.battle : pending ? copy.pending : copy.hint}</small>}
            </div>
        </details>
        {(held || giving) && <Dialog className="move-dialog companion-transfer" busy={busy} onClose={() => choose()}
            title={giving ? copy[giving] : text.inspect} footer={<>
                {error && <p className="maze-error" role="alert">{error.message}</p>}
                {held && (canTake ? <button className="maze-button maze-button--accent" type="button"
                    disabled={busy} onClick={() => transfer({ id: held.id, operation: "TAKE" }, () => setSelection(undefined))}>
                    {copy.take}
                </button> : <p>{inBattle ? copy.battle : pending ? copy.pending : copy.noSpace}</p>)}
            </>}>
            {held && <HeldItem userId={userId} entry={held} />}
            {giving && (locked || !options(giving).length
                ? <p>{inBattle ? copy.battle : pending ? copy.pending : copy.noItems}</p>
                : <div className="inventory companion-picker">
                    {entries.filter(entry => options(giving).includes(entry.id)).map(entry =>
                        <div key={entry.id} className="gear-slot">
                            <GearPiece userId={userId} entry={entry} disabled={busy}
                                label={slotLabel(entry.slot, entry.item.size === "LARGE")}
                                onClick={() => transfer({ id: entry.id, operation: giving }, () => setSelection(undefined))} />
                        </div>)}
                </div>)}
        </Dialog>}
    </>;
}
