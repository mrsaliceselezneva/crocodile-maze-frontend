import { useState } from "react";
import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import { common } from "@/i18n";
import game from "@/i18n/ru/game.json";
import text from "@/i18n/ru/squads.json";
import { slotLabel } from "../Inventory/slots";
import { useInventory } from "../Inventory/useInventory";
import { relativeDirection, type Direction, type Squad, type SquadCommand } from "./model";
import "./SquadCoordination.css";

type Props = {
    squad: Squad;
    userId: number;
    busy: boolean;
    manage: (command: SquadCommand) => void;
};
type Prompt = Props & { close: () => void };

function Election({ squad, userId, busy, manage, close }: Prompt) {
    const choices = squad.members.map(({ id, username }) => ({ id, label: "@" + username }));
    return <Dialog title={squad.leader_id ? text.reElect : text.election} onClose={close}
        className="party-dialog" footer={<button className="maze-button" type="button" onClick={close}>{common.close}</button>}>
        <p>{text.electionHint}</p>
        {[...choices, { id: null, label: text.noLeader }].map(({ id, label }) => {
            const votes = (squad.ballots ?? []).filter(ballot => ballot.candidate_id === id);
            const mine = votes.some(ballot => ballot.student_id === userId);
            const current = id === (squad.leader_id ?? null);
            return <button key={id ?? "team"} type="button" className="maze-button party-candidate"
                aria-pressed={mine} disabled={busy || current}
                onClick={() => {
                    close();
                    manage(id === null ? { squad: "CONSENSUS" } : { squad: "ELECT", student_id: id });
                }}>
                <Icon name={id === null ? "users" : current ? "crown" : mine ? "check" : "student"} />
                <span>{label}{id === userId && " · " + text.you}
                    {id === null && <small>{text.collectiveHint}</small>}
                    {mine && <small>{text.yourVote}</small>}
                </span>
                {!current && <b>{votes.length} / 2</b>}
            </button>;
        })}
        <p>{text.electionUndo}</p>
    </Dialog>;
}

function Note({ squad, userId, busy, manage, close }: Prompt) {
    const previous = squad.signals?.find(signal => signal.student_id === userId)?.note ?? "";
    const [note, setNote] = useState(previous);
    function send(value: string) {
        close();
        manage({ squad: "NOTE", note: value });
    }
    return <Dialog className="party-dialog" title={text.noteTitle} onClose={close} footer={<>
        {!!previous && <button className="maze-button" type="button" disabled={busy}
            onClick={() => send("")}>{text.clearNote}</button>}
        <button type="button" className="maze-button maze-button--accent"
            disabled={busy || !note.trim() || note.trim() === previous}
            onClick={() => send(note.trim())}>{text.saveNote}</button>
    </>}>
        <p>{text.noteHint}</p>
        <textarea className="maze-input" rows={3} value={note} maxLength={100} aria-label={text.noteTitle}
            onChange={event => setNote(event.target.value)} placeholder={text.noteExample} />
    </Dialog>;
}

function Offer({ squad, userId, busy, manage, close }: Prompt) {
    const members = squad.members.filter(m => m.id !== userId);
    const [target, setTarget] = useState(members.length === 1 ? members[0].id : 0);
    const [chosen, choose] = useState(0);
    const { entries, query, inBattle } = useInventory(userId);
    const weapons = entries.filter(entry => entry.item.category === "WEAPON");
    const available = entries.filter(entry => entry.item.category !== "WEAPON" || weapons.length > 1);
    const selected = available.find(entry => entry.id === chosen);
    const ready = selected && members.some(m => m.id === target) && !inBattle && !query.isError && !query.isFetching;
    return <Dialog title={text.giveTitle} className="party-dialog" onClose={close} footer={
        <button type="button" className="maze-button maze-button--accent" disabled={busy || !ready}
            onClick={() => {
                close();
                manage({ squad: "OFFER", student_id: target, item_id: chosen });
            }}>{text.offer}</button>
    }>
        <p>{text.giveHint}</p>
        <label>{text.recipient}
            <select className="maze-input" value={target} onChange={e => setTarget(Number(e.target.value))}>
                <option value={0} disabled>—</option>
                {members.map(m => <option key={m.id} value={m.id}>@{m.username}</option>)}
            </select>
        </label>
        {query.isPending ? <p>{text.inventoryLoading}</p> : query.error ? <p role="alert">{query.error.message}</p>
            : !available.length ? <p>{text.noGift}</p> : <label>{text.item}
                <select className="maze-input" value={chosen} onChange={e => choose(Number(e.target.value))}>
                    <option value={0} disabled>—</option>
                    {available.map(entry => <option key={entry.id} value={entry.id}>
                        {entry.item.name} · {slotLabel(entry.slot, entry.item.size === "LARGE")}
                    </option>)}
                </select>
            </label>}
        {selected?.item.description && <p><strong>{selected.item.name}</strong> · {selected.item.description}</p>}
    </Dialog>;
}

function Gift({ squad, userId, busy, manage }: Props) {
    const { gift } = squad;
    if (!gift) return null;
    const mine = gift.sender_id === userId;
    const other = squad.members.find(m => m.id === (mine ? gift.recipient_id : gift.sender_id));
    if (!other || (!mine && gift.recipient_id !== userId)) return null;
    return <div key={gift.until} className="squad-prompt">
        <p role="status">{mine ? text.givingTo + " @" + other.username : "@" + other.username + " " + text.incomingGift}</p>
        <strong>{gift.name}</strong>
        <div className="squad-actions">
            {!mine && <button className="maze-button maze-button--accent" type="button" disabled={busy}
                onClick={() => manage({ squad: "RECEIVE", item_id: gift.item_id })}>{text.receive}</button>}
            <button type="button" className="maze-button" disabled={busy}
                onClick={() => manage({ squad: mine ? "WITHDRAW" : "REFUSE", item_id: gift.item_id })}>
                {mine ? text.revoke : text.decline}
            </button>
        </div>
    </div>;
}

export default function SquadCoordination({ facing, ...props }: Props & { facing: Direction }) {
    const { squad, userId, busy } = props;
    const [dialog, show] = useState<"elect" | "note" | "offer">();
    const close = () => show(undefined);
    const leader = squad.members.find(m => m.id === squad.leader_id);
    const follow = leader && leader.id !== userId;
    const count = squad.ballots?.length ?? 0;
    return <div className="party-coordination">
        <div className="party-toolbar">
            <button type="button" className="maze-button" aria-haspopup="dialog" disabled={busy}
                title={leader ? text.reElect : text.election} onClick={() => show("elect")}>
                <Icon name="crown" />
                <span>{leader ? follow ? text.leader + " @" + leader.username : text.youLead : text.election}</span>
                {!!count && <b>{count}</b>}
            </button>
            {follow && <button className="maze-button" type="button" disabled={busy}
                onClick={() => show("note")} aria-haspopup="dialog"><Icon name="edit" />{text.note}</button>}
            {!squad.gift && <button type="button" className="maze-button" disabled={busy} aria-haspopup="dialog"
                onClick={() => show("offer")}><Icon name="role" />{text.give}</button>}
        </div>
        {follow && <p>{text.voteHint}</p>}
        {!!squad.signals?.length && <ul aria-live="polite">
            {squad.signals.map(signal => {
                const voter = squad.members.find(m => m.id === signal.student_id);
                const direction = signal.direction;
                return voter && <li key={voter.id}>
                    <strong>{voter.id === userId ? text.you : "@" + voter.username}</strong>
                    {direction && <b>{direction === "OPEN" ? text.open : game.directions[relativeDirection(direction, facing)]}</b>}
                    {signal.note && <span>{signal.note}</span>}
                </li>;
            })}
        </ul>}
        <Gift {...props} />
        {dialog === "elect" && <Election {...props} close={close} />}
        {dialog === "note" && follow && <Note {...props} close={close} />}
        {dialog === "offer" && !squad.gift && <Offer {...props} close={close} />}
    </div>;
}
