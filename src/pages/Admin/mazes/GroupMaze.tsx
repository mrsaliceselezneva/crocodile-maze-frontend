import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import Icon from "@/components/Controls/Icon";
import Search from "@/components/Controls/Search";
import { DiceAvatar } from "@/components/DiceAvatar/DiceAvatar";
import { common, mazes } from "@/i18n";
import text from "@/i18n/ru/groups.json";
import StudentStatsButton from "../StudentStatsButton";
import { fullName } from "../groups/model";
import { encounterOwner, fetchPositions, groupGrid, positionStatus, studentsByCell, type GroupMap, type Player } from "../groups/positions";
import { Parameters } from "./BoardPanel";
import MazeBoard, { Tool } from "./MazeBoard";
import { MazeHeading } from "./MazeName";
import { coordinates, type SavedMaze } from "./model";
import "./GroupMaze.css";

type Props = { header: HTMLElement; userId: number; maze: SavedMaze; map: GroupMap };
type Focus = { id: number; mode: "auto" | "follow" | "cell" };
const empty: Player[] = [];

export default function GroupMaze({ header, userId, maze, map }: Props) {
    const client = useQueryClient();
    const [focus, show] = useState<Focus>();
    const requested = focus?.id;
    const query = useQuery({
        queryKey: ["admin-positions", userId, map.groupId, map.mazeId, map.assignmentId, requested],
        queryFn: ({ signal }) => fetchPositions(client, userId, map, maze.width * maze.height, signal, requested),
        placeholderData: keepPreviousData,
        retry: false, gcTime: 0, networkMode: "always", refetchInterval: 5000,
    });
    const data = query.data;
    const students = data?.students ?? empty;
    const cells = useMemo(() => studentsByCell(students), [students]);
    const [selected, select] = useState(() => maze.objects.find(c => c.type === "START")?.index ?? 0);
    const [cell, filterCell] = useState<number>();
    const [filter, search] = useState("");
    const owner = encounterOwner(students, focus?.mode === "auto" ? undefined : requested);
    const ownerId = owner?.id;
    const target = focus?.mode !== "auto" && requested === ownerId ? owner : undefined;
    const following = focus?.mode === "follow" ? target : undefined;
    // Пока загружаются сундуки выбранного ученика, общие позиции остаются на карте.
    const monsters = data?.monsters;
    const encounters = query.isPlaceholderData || query.error ? undefined : data?.encounters;
    const grid = useMemo(() => groupGrid(maze, monsters, ownerId, encounters), [maze, monsters, ownerId, encounters]);

    // При появлении второго ученика показываем общую карту до явного выбора.
    // При исключении участника или сбросе прохождения снова выбираем из действующего списка.
    useEffect(() => {
        if (!data || query.isPlaceholderData || requested === ownerId) return;
        show(ownerId === undefined ? undefined : { id: ownerId, mode: "auto" });
    }, [data, query.isPlaceholderData, requested, ownerId]);

    const term = filter.trim().replace(/^@+/, "").toLowerCase();
    const matches = term ? students.filter(player => [fullName(player), player.username, player.last_name + " " + player.first_name]
        .some(value => value.toLowerCase().includes(term))) : students;
    const placed = matches.filter(player => player.position !== null);
    const waiting = matches.filter(player => player.position === null);
    const here = cell !== undefined ? cells.get(cell) ?? empty : null;

    function choose(index: number) {
        select(index);
        if (target) show({ id: target.id, mode: "cell" });
        filterCell(cells.has(index) ? index : undefined);
        search("");
    }

    function locate(player: Player) {
        if (player.position === null) return;
        select(player.position);
        if (player === following) {
            show(encounterOwner(students) ? { id: player.id, mode: "auto" } : undefined);
        } else {
            show({ id: player.id, mode: "follow" });
        }
        filterCell(undefined);
        search("");
    }

    function row(player: Player) {
        const name = fullName(player);
        const point = player.position === null ? null : coordinates(player.position, maze.width);
        const status = positionStatus(player, !!data?.closed);
        return <li key={player.id}>
            <button type="button" className="position-row" disabled={!point} aria-pressed={player === target}
                title={point ? (player === following ? text.unselect : text.locate) + " · " + name : status}
                onClick={() => locate(player)}>
                <DiceAvatar avatar={player.avatar} />
                <span><strong>{name}</strong>{name !== player.username && <small>@{player.username}</small>}</span>
                <span className="position-location">
                    {point && <strong>{point}</strong>}
                    <small data-battle={player.in_battle || player.respawn_pending}>{status}</small>
                </span>
            </button>
            {player.can_view_stats !== false && <StudentStatsButton userId={userId} student={player}
                groupId={map.groupId} assignmentId={map.assignmentId} compact />}
        </li>;
    }

    return <>
        {createPortal(<MazeHeading userId={userId} maze={maze} name={maze.name} />, header)}
        <div className="maze-toolbar positions-bar">
            <Link to={"/groups?group=" + map.groupId} replace className="maze-button maze-back">
                <Icon name="back" />{text.toGroup}
            </Link>
            {data && <strong><Icon name="users" />{data.group_name}</strong>}
        </div>
        <div>
            <MazeBoard userId={userId} grid={grid} selected={following?.position ?? selected} onSelect={choose}
                tracking={{ cells, target, cell, follow: !!following }}>
                <div className="positions-panel">
                    <div className="positions-title">
                        <h2>{text.students}{data && <span>{students.length}</span>}</h2>
                        <Tool name="refresh" label={text.refreshPositions} disabled={query.isFetching}
                            action={() => void query.refetch()} />
                    </div>
                    {query.isPending && <p role="status">{common.loading}</p>}
                    {query.error && <p role="alert" className="maze-error">{query.error.message}</p>}
                    {data && <>
                        {here ? <button className="maze-button positions-all" type="button" onClick={() => filterCell(undefined)}>
                            <Icon name="back" />{text.everyone}
                        </button> : students.length > 0 && <Search label={text.findStudent} value={filter} onChange={search} />}
                        <div className="positions-list">
                            {here ? <>
                                <h3>{text.cell} {coordinates(cell!, maze.width)}</h3>
                                {here.length ? <ul>{here.map(row)}</ul> : <p>{text.emptyCell}</p>}
                            </> : <>
                                {!matches.length && <p>{students.length ? text.noMatches : text.noStudents}</p>}
                                {placed.length > 0 && <ul>{placed.map(row)}</ul>}
                                {waiting.length > 0 && <ul className="positions-waiting">{waiting.map(row)}</ul>}
                            </>}
                        </div>
                        {!query.error && <small className="positions-updates">{data.closed ? text.closed : text.autoRefresh}</small>}
                    </>}
                </div>
                <details className="positions-parameters">
                    <summary>{mazes.parameters}</summary>
                    <Parameters maze={grid} />
                </details>
            </MazeBoard>
        </div>
    </>;
}
