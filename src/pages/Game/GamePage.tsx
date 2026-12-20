import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import Icon from "@/components/Controls/Icon";
import entrance from "@/assets/maze/entrance.png";
import { common, mazes } from "@/i18n";
import text from "@/i18n/ru/game.json";
import { gameApi } from "./api";
import { byGroup, nextMaze, type Assignment, type Direction, type Queue } from "./model";
import Rewards from "./Rewards";
import Passage from "./Passage";
import TravelLog from "./TravelLog";
import "./GamePage.css";

type Open = (id?: number) => void;

function Result({ maze }: { maze: Assignment }) {
    if (!maze.winner) return null;
    return <p className="game-note">{text.winner} · {maze.winner}
        {!maze.finished_at && !maze.closed && <> · {text.deadline}</>}</p>;
}

function Groups({ queue, open }: { queue: Queue; open: Open }) {
    if (!queue.results.length) return <div className="game-empty">
        <div className="maze-deck"><img className="maze-deck__art" src={entrance} alt="" /></div>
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
                            <h3>{maze.code} <span className="game-note">{maze.width} × {maze.height}</span></h3>
                            <Result maze={maze} />
                        </div>
                        <span className="game-note">{maze.moves > 0 && <>{text.moves} · {maze.moves}</>}</span>
                        {maze.locked ? <span className="game-note">{text.locked}</span> :
                            <button type="button" className={active ? "maze-button maze-button--accent" : "maze-button"}
                                onClick={() => open(maze.id)}>
                                {done ? text.done : maze.closed ? text.closed : maze.moves ? text.continue : text.start}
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

function Play({ id, userId, queue, open }: { id: number; userId: number; queue: Queue; open: Open }) {
    const client = useQueryClient();
    const api = gameApi(client, userId);
    const key = ["game", userId, id];
    const queueKey = ["game", userId, "list"];
    const moving = useRef(false);
    const query = useQuery({
        queryKey: key, retry: false, gcTime: 0, refetchInterval: 30000,
        queryFn: ({ signal }) => api.game(id, signal),
    });
    const move = useMutation({
        mutationFn: ({ direction, revision }: { direction: Direction; revision: number }) =>
            api.move(id, direction, revision),
        retry: false, networkMode: "always",
        onMutate: () => client.cancelQueries({ queryKey: key }),
        onSuccess: async run => {
            await client.cancelQueries({ queryKey: key });
            client.setQueryData(key, run);
            client.setQueryData<Queue>(queueKey, data => data && {
                steps: run.steps, results: data.results.map(row => row.id === id
                    ? { ...row, moves: run.moves, finished_at: run.finished_at, winner: run.winner } : row),
            });
            if (run.finished_at) await client.invalidateQueries({ queryKey: queueKey });
        },
        onError: () => client.invalidateQueries({ queryKey: ["game", userId] }),
        onSettled: () => { moving.current = false; },
    });
    const run = query.data;
    if (query.error) return <Failure error={query.error} retry={() => void query.refetch()} />;
    if (!run) return <p role="status">{common.loading}</p>;
    const next = nextMaze(run, queue.results);
    const ended = !!run.finished_at || run.closed;
    return <div className="game-play">
        <Passage run={run} busy={move.isPending} onMove={direction => {
            if (moving.current) return;
            moving.current = true;
            move.mutate({ direction, revision: run.revision });
        }} />
        <aside>
            {move.error && <p role="alert">{move.error.message}</p>}
            {ended && <section className="game-panel game-result" role="status">
                <h2><Icon name="finish" /> {run.finished_at ? text.completed : text.late}</h2>
                <Result maze={run} />
                {next ? <button className="maze-button maze-button--accent" onClick={() => open(next.id)}>
                    {text.next}<Icon name="forward" />
                </button> : <button className="maze-button" onClick={() => open()}>{text.back}</button>}
            </section>}
            {!ended && <Result maze={run} />}
            <TravelLog run={run} />
        </aside>
    </div>;
}

export default function GamePage({ userId }: { userId: number }) {
    const [params, setParams] = useSearchParams();
    const id = Number(params.get("run"));
    const client = useQueryClient();
    const api = gameApi(client, userId);
    const list = useQuery({
        queryKey: ["game", userId, "list"], retry: false, refetchInterval: 30000,
        queryFn: ({ signal }) => api.queue(signal),
    });
    const queue = list.data;
    const current = queue?.results.find(row => row.id === id);
    const open: Open = value => {
        setParams(value ? { run: String(value) } : {});
        window.scrollTo({ top: 0 });
    };
    return <div className="game-page">
        <div className="game-tools">
            {id > 0 && <button type="button" className="maze-button" onClick={() => open()} aria-label={text.back}>
                <Icon name="back" /><span>{mazes.back}</span>
            </button>}
            {current && <h2>{current.code} <span className="game-note">{current.group_name}</span></h2>}
            {queue && <Rewards steps={queue.steps} userId={userId} />}
        </div>
        {list.isPending && <p role="status">{common.loading}</p>}
        {list.error && <Failure error={list.error} retry={() => void list.refetch()} />}
        {queue && !list.error && (id > 0 ? !current || current.locked
            ? <p role="alert">{current?.locked ? text.locked : text.unavailable}</p>
            : <Play key={id} id={id} userId={userId} queue={queue} open={open} />
            : <Groups queue={queue} open={open} />)}
    </div>;
}
