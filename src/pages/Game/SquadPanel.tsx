import { useState } from "react";
import Confirm from "@/components/Controls/Confirm";
import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import Steps from "@/components/Controls/Steps";
import CompanionIcon from "@/components/ItemCard/CompanionIcon";
import { companionNames } from "@/components/ItemCard/companion";
import MonsterArt from "@/components/MonsterCard/MonsterArt";
import { DiceAvatar } from "@/components/DiceAvatar/DiceAvatar";
import { account, common } from "@/i18n";
import game from "@/i18n/ru/game.json";
import text from "@/i18n/ru/squads.json";
import {
    canPlay, inviteCandidates, relativeDirection, squadSteps,
    type Cellmate, type Direction, type Encounter, type Run, type Squad, type SquadCommand,
} from "./model";
import "./SquadPanel.css";
import SquadCoordination from "./SquadCoordination";

type Props = {
    squad: Squad;
    userId: number;
    busy: boolean;
    manage: (command: SquadCommand) => void;
};

const plural = new Intl.PluralRules("ru");

function stepLabel(steps: number) {
    const form = plural.select(steps);
    return steps + " " + account.profile.solutions.steps[form === "one" || form === "few" ? form : "many"];
}

function waitingForSteps(squad: Squad) {
    const players = squad.members.filter(member => !member.steps).map(member => "@" + member.username);
    const last = players.pop();
    if (!last) return text.waitingSteps;
    const names = players.length ? players.join(", ") + " " + text.and + " " + last : last;
    return text.noSteps.replace("{players}", names);
}

type CellProps = Omit<Props, "squad"> & { run: Run };

function CellmateButton({ person, run, userId, busy, manage }: CellProps & { person: Cellmate }) {
    const [open, setOpen] = useState(false);
    const handle = "@" + person.username.replace(/^@+/, "");
    const close = () => setOpen(false);
    const invite = { squad: "INVITE", student_id: person.id } as const;
    const available = open && canPlay(run, invite, userId);
    const squad = run.squad;
    return <>
        <button type="button" className="squad-avatar" aria-label={handle} aria-haspopup="dialog"
            title={handle} onClick={() => setOpen(true)}>
            <DiceAvatar avatar={person.avatar} />
        </button>
        {open && <Dialog className="squad-person" title={handle} onClose={close} footer={
            available ? <button type="button" className="maze-button maze-button--accent" disabled={busy}
                onClick={() => { close(); manage(invite); }}>
                <Icon name="addUser" />{text.inviteToSquad}
            </button> : <button type="button" className="maze-button" onClick={close}>{common.close}</button>
        }>
            <DiceAvatar avatar={person.avatar} />
            <p>{available ? text.travelHint
                : squad?.members.some(member => member.id === person.id) ? text.inParty
                : squad?.invited.some(member => member.id === person.id) ? text.invited
                : squad?.invited_by?.id === person.id ? handle + " " + text.incoming
                : text.unavailable}</p>
        </Dialog>}
    </>;
}

export function Cellmates(props: CellProps) {
    const others = props.run.squad?.cellmates?.filter(person => person.id !== props.userId);
    if (!others?.length) return null;
    return <section className="squad-cell" aria-label={text.cellmates}>
        <span>{text.cellmates} · {others.length}</span>
        <div>{others.map(person => <CellmateButton key={person.id} person={person} {...props} />)}</div>
    </section>;
}

function Roster({ squad, userId, busy, manage }: Props) {
    const [leaving, setLeaving] = useState(false);
    const { members, invited } = squad;
    const steps = squadSteps(squad);
    const together = steps !== null;
    const candidates = inviteCandidates(squad, userId);

    return <details className="squad-roster">
        <summary>
            <strong><Icon name="users" />{together
                ? <span>{text.title}<small className="squad-limit">{stepLabel(steps)}</small></span>
                : text.gather}</strong>
            <span className="squad-summary" data-together={together}>
                {together ? members.map(member => (
                    <span key={member.id} className="squad-member" data-empty={!member.steps}
                        title={member.username + " · " + game.steps + " " + member.steps}>
                        {member.id === squad.leader_id && <Icon name="crown" />}
                        <span>{member.id === userId ? text.you : member.username}</span>
                        <b><Steps />{member.steps}</b>
                    </span>
                )) : invited.length ? text.invited + " · " + invited.length
                    : candidates.length ? text.nearby + " · " + candidates.length
                    : squad.cellmates?.length ? text.unavailable : text.alone}
            </span>
            <Icon name="chevron" />
        </summary>
        <div className="squad-body">
            {!together && <p>{text.inviteHint}</p>}
            {together && <ul>
                {members.map(member => <li key={member.id}>
                    <strong>@{member.username}{member.id === userId && " · " + text.you}</strong>
                    <span>{game.steps} · {member.steps}</span>
                </li>)}
            </ul>}
            <p>{text.limitHint} {text.travelHint} {text.tentHint}</p>
            {!!invited.length && <ul>{invited.map(person => <li key={person.id}>
                <span>@{person.username} · {text.invited}</span>
                <button className="maze-button" type="button" disabled={busy}
                    aria-label={text.revoke + " · " + person.username}
                    onClick={() => manage({ squad: "REVOKE", student_id: person.id })}>{text.revoke}</button>
            </li>)}</ul>}
            {!!candidates.length && <ul>{candidates.map(person => <li key={person.id}>
                <strong>@{person.username}</strong>
                <button className="maze-button" type="button" disabled={busy}
                    aria-label={text.invite + " · " + person.username}
                    onClick={event => {
                        if (event.detail <= 1) manage({ squad: "INVITE", student_id: person.id });
                    }}><Icon name="addUser" />{text.invite}</button>
            </li>)}</ul>}
            {together && <button className="maze-button squad-leave" type="button" disabled={busy}
                onClick={() => setLeaving(true)}>{text.leave}</button>}
        </div>
        {leaving && <Confirm className="squad-confirm" title={text.leaveQuestion} description={text.leaveHint}
            label={text.leave} disabled={busy} onClose={() => setLeaving(false)}
            onConfirm={() => { setLeaving(false); manage({ squad: "LEAVE" }); }} />}
    </details>;
}

function Vote({ squad, userId, busy, manage, facing, merchant }: Props & { facing: Direction; merchant: boolean }) {
    const { members, proposal } = squad;
    if (!proposal) return null;
    const { confirmed, direction, proposer_id } = proposal;
    const proposer = members.find(person => person.id === proposer_id);
    const mine = proposer_id === userId;
    const agreed = confirmed.includes(userId);
    const waiting = members.filter(member => !confirmed.includes(member.id));
    const relative = direction !== "OPEN" && relativeDirection(direction, facing);
    const stopped = !!relative && squadSteps(squad) === 0;
    return <section className="squad-prompt">
        <div role="status">
            <div className="squad-heading">
                <strong data-direction={relative || undefined}>
                    <Icon name={relative ? "forward" : "treasure"} />
                    {relative ? game.directions[relative] : text.open}
                </strong>
                <span>{text.votes} · {confirmed.length}/{members.length}</span>
            </div>
            {!mine && proposer && <p>{text.proposes} @{proposer.username}</p>}
            {agreed && <p>{text.waiting} {waiting.map(member => "@" + member.username).join(", ")}</p>}
            <p>{stopped ? waitingForSteps(squad) : relative ? text.moveCost : text.openHint}{merchant && " · " + text.merchant}</p>
        </div>
        <div className="squad-actions">
            {!agreed && <button className="maze-button maze-button--accent" type="button" disabled={busy || stopped}
                onClick={() => manage({ squad: "CONFIRM" })}><Icon name="check" />{text.confirm}</button>}
            <button type="button" className="maze-button" disabled={busy}
                onClick={() => manage({ squad: "CANCEL" })}>{text.cancel}</button>
        </div>
    </section>;
}

export default function SquadPanel(props: Props & { facing: Direction; merchant: boolean }) {
    const { squad, manage, busy, merchant } = props;
    const incoming = squad.invited_by;
    // Устаревшее нажатие не должно подтвердить новое предложение, полученное при опросе.
    if (squad.proposal) return <Vote key={squad.proposal.until ?? squad.proposal.direction} {...props} />;
    return <section className="squad-panel" aria-label={text.title}>
        {incoming && <div key={"invite-" + incoming.id} className="squad-prompt">
            <strong role="status">@{incoming.username} {text.incoming}</strong>
            <p>{text.travelHint}</p>
            <div className="squad-actions">
                <button className="maze-button maze-button--accent" type="button" disabled={busy}
                    onClick={() => manage({ squad: "ACCEPT" })}><Icon name="check" />{text.accept}</button>
                <button className="maze-button" type="button" disabled={busy}
                    onClick={() => manage({ squad: "DECLINE" })}>{text.decline}</button>
            </div>
        </div>}
        {(!incoming || !!squad.invited.length) && <Roster key={squad.members.length} {...props} />}
        {!!squad.members.length && <SquadCoordination key={squad.leader_id ?? "all"} {...props} />}
        {squadSteps(squad) === 0 && <p role="status" className="squad-stopped">{waitingForSteps(squad)}</p>}
        {merchant && !!squad.members.length && <p className="game-note">{text.merchant}</p>}
    </section>;
}

export function SquadOrder({ squad, userId, enemy, image }: Pick<Props, "squad" | "userId"> & {
    enemy: Encounter; image: string | null;
}) {
    if (!squad.order.length) return null;
    return <ol className="squad-order" aria-label={text.order}>
        {squad.order.map(id => {
            const member = squad.members.find(person => person.id === id);
            if (!member) return null;
            const name = id === userId ? text.you : member.username;
            const companion = member.companion_kind;
            const label = companion ? name + " · " + companionNames[companion] : name;
            return <li key={id} aria-current={id === squad.turn_id ? "step" : undefined}
                title={label} aria-label={label}>
                <DiceAvatar avatar={member.avatar} />
                {companion && <span className="squad-order__ally" data-kind={companion}>
                    <CompanionIcon kind={companion} />
                </span>}
                <span className="squad-order__name">{name}</span>
            </li>;
        })}
        <li className="squad-order__enemy" title={enemy.name} aria-label={enemy.name}>
            <MonsterArt kind={enemy.kind} intelligence={enemy.intelligence} image={image} />
            <span className="squad-order__name">{enemy.name}</span>
        </li>
    </ol>;
}
