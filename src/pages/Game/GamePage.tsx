import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { winnerHandles } from "@/api/mazeFinish";
import { mazeLabel } from "@/api/mazeName";
import Dialog from "@/components/Controls/Dialog";
import GameTime from "@/components/Controls/GameTime";
import Icon from "@/components/Controls/Icon";
import TorchArt from "@/components/TorchArt/TorchArt";
import entrance from "@/assets/maze/entrance.png";
import { common, mazes } from "@/i18n";
import text from "@/i18n/ru/game.json";
import { gameParams, routeId } from "../AccountPage/routes";
import { gameApi, gameScope } from "./api";
import { activeRun, byGroup, needsStart, nextMaze, queueInterval, restCost, type Assignment, type Queue } from "./model";
import { Enemy, Journal, Player } from "./Adventure";
import DiceThrow from "./DiceThrow";
import Merchant from "./Merchant";
import Invitations from "./Invitations";
import useRun from "./useRun";
import Passage, { MovementLock } from "./Passage";
import { Summons } from "./Companions";
import Loot from "./Loot";
import Camp from "./Camp";
import SquadPanel, { Cellmates } from "./SquadPanel";
import squadText from "@/i18n/ru/squads.json";
import "./GamePage.css";

type Open = (id?: number) => void;

function Result({ maze }: { maze: Assignment }) {
    const names = winnerHandles(maze);
    if (!names.length && !maze.won_at) return null;
    return <p className="game-note game-finish">
        {names.length ? <>
            <strong><Icon name="crown" /> {names.length === 1 ? text.winner : text.winners}</strong> · {names.join(", ")}
        </> : text.deletedWinner}
        {!maze.closed && maze.closes_at && <><br />{text.deadline} <GameTime at={maze.closes_at} /></>}
    </p>;
}

type MazeListProps = { queue: Queue; open: Open };

function MazeList({ queue, open }: MazeListProps) {
    if (!queue.results.length) return <div className="game-empty">
        <div className="maze-deck"><TorchArt className="maze-deck__art" src={entrance} alt="" /></div>
        <h2>{text.empty}</h2><p>{text.noAssignments}</p>
    </div>;
    return <>{byGroup(queue.results).map(group => (
        <section key={group[0].group_id} className="game-group">
            <h2><Icon name="users" /> {group[0].group_name}</h2>
            <ol className="game-panel" aria-label={text.queue}>
                {group.map((maze, index) => {
                    const done = !!maze.finished_at;
                    const active = !maze.locked && !done && !maze.closed;
                    return <li key={maze.id} data-active={active}>
                        <span className="game-order">{done ? <Icon name="check" /> : maze.locked
                            ? <Icon name="lock" /> : index + 1}</span>
                        <div>
                            <h3>{mazeLabel(maze)} <span className="game-note">{maze.width} × {maze.height}</span></h3>
                            <Result maze={maze} />
                        </div>
                        <span className="game-note">{active && !maze.started
                            ? <>{text.startSteps} · +{Math.floor(Math.sqrt(Math.min(maze.width, maze.height)))}</>
                            : maze.moves > 0 && <>{text.moves} · {maze.moves}</>}</span>
                        {maze.locked ? <span className="game-note">{text.locked}</span> :
                            <button type="button" className={active ? "maze-button maze-button--accent" : "maze-button"}
                                aria-label={active && maze.started ? text.continue : undefined}
                                onClick={() => open(maze.id)}>
                                {done ? text.done : maze.closed ? text.closed : maze.started
                                    ? <span className="game-resume">{text.continue}</span> : text.start}
                                <Icon name={active ? "forward" : "eye"} />
                            </button>}
                    </li>;
                })}
            </ol>
        </section>
    ))}</>;
}

function Failure({ error, retry }: { error: Error; retry: () => void }) {
    return <div role="alert" className="game-panel game-failure">
        <p>{error.message}</p><button className="maze-button" onClick={retry}>{common.retry}</button>
    </div>;
}

function Play({ id, userId, queue, open, personal, groupId, back }: MazeListProps & {
    id: number; userId: number; personal: boolean; groupId?: number; back: string;
}) {
    const { query, play, busy, error, event, rolls, defenseResult, warning, dismiss } =
        useRun(userId, id, needsStart(queue, id), personal);
    const [seen, setSeen] = useState<number>();
    const run = query.data;
    if (query.error) return <Failure error={query.error} retry={() => void query.refetch()} />;
    if (!run) return <p role="status">{common.loading}</p>;
    const controls = { act: play, busy };
    const dice = rolls?.length && seen !== run.revision
        ? <DiceThrow key={run.revision} rolls={rolls} defenseResult={defenseResult}
            victory={event === "VICTORY"} onDone={() => setSeen(run.revision)} /> : null;
    // У сундука без боя причина и предложение добычи идут двумя записями. После перезагрузки event уже нет.
    if (run.hero.loot) return dice ?? <Loot key={run.hero.loot.id} loot={run.hero.loot} assignment={id}
        reward={run.log.slice(-2).join(" ")} userId={userId} error={error} {...controls} />;
    const ended = !!run.finished_at || run.closed;
    if (run.respawn_pending && !ended) return <>
        {dice}
        <section className="game-panel game-defeat">
            <h2><Icon name="heart" /> {text.death}</h2>
            {run.movement_locked_until && <MovementLock />}
            {error && <p role="alert">{error.message}</p>}
            <button className="maze-button maze-button--accent" type="button" disabled={busy || !!dice}
                onClick={e => { if (e.detail <= 1) play({ action: "RESPAWN" }); }}>
                <Icon name={run.checkpoint !== null ? "camp" : "back"} />
                {run.checkpoint !== null ? text.toCheckpoint : text.toStart}
            </button>
        </section>
    </>;
    if (run.camp_pending && !ended && !run.encounter && run.cell === "CAMP") {
        return <Camp run={run} error={error} {...controls} />;
    }
    const next = !personal && nextMaze(run, queue.results);
    const fighting = !!run.encounter && !ended;
    const squad = !personal && !ended && !run.camping && !run.movement_locked_until ? run.squad : null;
    const cellmates = !personal && !ended && run.started && !!run.squad?.cellmates?.length
        && <Cellmates key={`cellmates-${run.position}`} run={run} userId={userId} manage={play} busy={busy} />;
    const party = squad?.members.length ? squad : null;
    const player = !ended && <Player hero={run.hero} battle={run.battle} userId={userId} squad={party}
        defenseResult={defenseResult} skip={() => play({ squad: "SKIP" })} {...controls} />;
    const journal = <Journal log={run.log} event={event} />;
    const cost = restCost(run.hero.companion);

    return <div className="game-play" data-battle={fighting}>
        {dice}
        {warning && <Dialog title={text.busyTitle} onClose={dismiss} footer={
            <button type="button" className="maze-button maze-button--accent" onClick={dismiss}>{text.understood}</button>
        }>
            <p>{warning}</p>
        </Dialog>}
        <div className="game-turn" aria-busy={busy}>
            {error && <p className="game-panel" role="alert">{error.message}</p>}
            {fighting && run.encounter && run.battle ? <>
                <Enemy squad={party} enemy={run.encounter} battle={run.battle} userId={userId}
                    assignment={id} position={run.position} fallen={run.fallen} />
                {player}
                {event === "FLEE" && <p role="status" className="game-note">{text.failedFlee}</p>}
                {cellmates}
            </> : <>
                {squad && <SquadPanel key={`squad-${run.position}`} squad={squad} userId={userId} facing={run.facing}
                    merchant={run.cell === "MERCHANT"} manage={play} busy={busy} />}
                {cellmates}
                {!ended && run.can_open && !squad?.proposal && <button className="maze-button maze-button--accent game-interact"
                    type="button" disabled={busy} onClick={() => play({ action: "OPEN" })}>
                    <Icon name="treasure" /> {squad?.leader_id && squad.leader_id !== userId ? squadText.voteOpen : text.open}
                </button>}
                {!ended && run.shop && run.cell === "MERCHANT" && !squad?.proposal?.confirmed.includes(userId) &&
                    <Merchant shop={run.shop} userId={userId} assignment={id} personal={personal} votePending={!!squad?.proposal}
                        coins={run.hero.coins} log={run.log} error={error} {...controls} />}
                {!ended && <Summons run={run} groupId={groupId} {...controls} />}
                <Passage run={run} busy={busy} userId={userId} onMove={direction => play({ direction })} />
                {!ended && run.camping && <div className="game-panel game-rest" role="status">
                    <strong>{run.rest_at ? text.resting : cost ? text.companion.rested : text.rested}</strong>
                    {run.rest_at && cost && <span>{cost}</span>}
                    <span>{text.covered}</span>
                </div>}
                {player}
                {!run.camping && journal}
            </>}
        </div>
        {(ended || (!personal && (run.won_at || winnerHandles(run).length > 0))) && <aside>
            {ended && <section className="game-panel game-result" role="status">
                <h2><Icon name="finish" /> {run.finished_at ? text.completed : text.late}</h2>
                {!personal && <Result maze={run} />}
                {next ? <button className="maze-button maze-button--accent" onClick={() => open(next.id)}>
                    {text.next}<Icon name="forward" />
                </button> : <button className="maze-button" onClick={() => open()}>{back}</button>}
            </section>}
            {!ended && <Result maze={run} />}
        </aside>}
    </div>;
}

export default function GamePage({ userId, personal = false }: { userId: number; personal?: boolean }) {
    const [params, setParams] = useSearchParams();
    const requested = routeId(params.get("run"));
    const group = personal ? routeId(params.get("group")) : undefined;
    const client = useQueryClient();
    const api = gameApi(client, userId);
    const list = useQuery({
        queryKey: [...gameScope(userId, personal), "list"], retry: false, refetchInterval: () => queueInterval(),
        queryFn: ({ signal }) => api.queue(signal),
    });
    const queue = list.data;
    const { id, pending, current, groupId } = activeRun(queue, requested, group);
    const back = personal ? groupId ? text.toGroup : text.toGroups : text.back;
    useEffect(() => {
        if (id && (id !== requested || groupId !== group)) setParams(gameParams(id, groupId), { replace: true });
    }, [id, requested, groupId, group, setParams]);
    const open: Open = value => {
        setParams(gameParams(value, groupId));
        window.scrollTo({ top: 0 });
    };
    return <div className="game-page">
        {id && !pending && <div className="game-tools">
            <button type="button" className="maze-button" onClick={() => open()} aria-label={back}>
                <Icon name="back" /><span>{personal ? back : mazes.back}</span>
            </button>
            {current && <h2 title={current.name || undefined}>{mazeLabel(current)}
                <span className="game-note">{current.group_name}{personal && " · " + text.personal}</span>
                {personal && current.closes_at && !current.closed && !current.finished_at &&
                    <span className="game-note">{text.deadline} <GameTime at={current.closes_at} /></span>}
            </h2>}
        </div>}
        {!personal && !id && <Invitations userId={userId} />}
        {list.isPending && <p role="status">{common.loading}</p>}
        {list.error && <Failure error={list.error} retry={() => void list.refetch()} />}
        {queue && !list.error && (id ? !current || current.locked
            ? <p role="alert">{!personal && current?.locked ? text.locked : text.unavailable}</p>
            : <Play key={id} id={id} userId={userId} queue={queue} open={open} personal={personal}
                groupId={groupId} back={back} />
            : !personal && <MazeList queue={queue} open={open} />)}
    </div>;
}
