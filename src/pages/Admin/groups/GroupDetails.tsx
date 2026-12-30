import { useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { mazeLabel } from "@/api/mazeName";
import GameTime from "@/components/Controls/GameTime";
import Icon from "@/components/Controls/Icon";
import Pagination from "@/components/Controls/Pagination";
import Search from "@/components/Controls/Search";
import Select from "@/components/Controls/Select";
import { DiceAvatar } from "@/components/DiceAvatar/DiceAvatar";
import { account, adminUsers, mazes } from "@/i18n";
import text from "@/i18n/ru/groups.json";
import { defaultPageSize, pageCount } from "@/pagination";
import CodeforcesHandle from "../../AccountPage/CodeforcesHandle";
import type { Assignment as Game } from "../../Game/model";
import StudentStatsButton from "../StudentStatsButton";
import type { GroupDialog } from "./GroupDialogs";
import { PlayLink } from "./GroupGames";
import StudentBalances, { type GrantHandler } from "./StudentBalances";
import { mapLink } from "./positions";
import { courseFor, fullName, studentResult, type Course, type Group } from "./model";

type Props = {
    userId: number;
    group: Group;
    games?: Game[];
    teacher: boolean;
    busy: boolean;
    edit: (dialog: GroupDialog) => void;
    grant: GrantHandler;
};

function useLocalPage<T>(items: T[]) {
    const [size, setSize] = useState(defaultPageSize);
    const [current, setPage] = useState(1);
    const page = Math.min(current, pageCount(items.length, size));
    const pages = items.length > defaultPageSize || size !== defaultPageSize
        ? <Pagination total={items.length} size={size} page={page}
            onChange={(page, size) => { setSize(size); setPage(page); }} /> : null;
    return { rows: items.slice((page - 1) * size, page * size), pages, setPage };
}

function StudentProgress({ course, studentId, selected }: {
    course: Course; studentId: number; selected?: Course[number];
}) {
    const { state, map, run, completed } = studentResult(course, studentId, selected);
    if (!selected) return (
        <>
            <strong>{completed} {text.of} {course.length}</strong>
            <small>{map ? mazeLabel(map) : text[state]}</small>
        </>
    );
    return (
        <>
            <strong className="group-result" data-state={state}>
                {state === "locked" && <Icon name="lock" />}
                {state === "finished" && <Icon name="check" />}
                {text[state]}
            </strong>
            {run && <small>{text.moves} · {run.moves}
                {run.finished_at && <> · <GameTime at={run.finished_at} /></>}</small>}
        </>
    );
}

export default function GroupDetails({ userId, group, games = [], teacher, busy, edit, grant }: Props) {
    const roster = useRef<HTMLElement>(null);
    const [filter, setFilter] = useState("");
    const [target, setTarget] = useState<number>();
    const course = useMemo(() => courseFor(group.assignments), [group.assignments]);
    // Номера и прогресс зависят от настоящей очереди. Меняем только порядок строк до разбиения на страницы.
    const newestFirst = useMemo(() => [...course].reverse(), [course]);
    const selected = course.find(row => row.id === target);
    const term = filter.trim().replace(/^@+/, "").toLowerCase();
    const maps = useLocalPage(newestFirst);
    const students = useLocalPage(group.students.filter(student =>
        !term || [fullName(student), student.last_name + " " + student.first_name, student.username]
            .some(name => name.toLowerCase().includes(term))));
    const waiting = useLocalPage(group.invitations);
    const players = useLocalPage(group.players ?? []);
    const byAssignment = new Map(games.filter(game => game.group_id === group.id)
        .map(game => [game.id, game]));
    const options = [{ value: undefined, label: text.allMazes },
        ...newestFirst.map(row => ({ value: row.id, label: row.number + ". " + mazeLabel(row) }))];

    return (
        <>
            <section className="group-section" aria-label={text.mazes}>
                <div className="group-tools">
                    <h3>{text.mazes} <small>{group.maze_count}</small></h3>
                    <button className="maze-button maze-button--primary" type="button" disabled={busy}
                        aria-label={text.addMazesButton} title={text.addMazesButton} aria-haspopup="dialog"
                        onClick={() => edit({ action: "mazes", group })}>
                        <Icon name="plus" />{text.add}
                    </button>
                    {maps.pages}
                </div>
                {!course.length ? <p className="admin-panel admin-loading">{text.noMazes}</p> : <>
                    <p className="group-hint">{text.sequence}</p>
                    <div className="admin-panel">
                        <table className="group-maps">
                            <thead><tr>
                                <th>{text.number}</th><th>{mazes.nameColumn}</th><th>{mazes.size}</th>
                                <th>{text.finishCount}</th><th>{text.winners}</th>
                                {byAssignment.size > 0 && <th className="group-play-cell">{text.myGame}</th>}
                                <th aria-label={text.removeMaze} />
                            </tr></thead>
                            <tbody>
                                {maps.rows.map(map => (
                                    <tr key={map.id} data-selected={map.id === selected?.id}>
                                        <td>{map.number}</td>
                                        <th scope="row">
                                            <Link to={mapLink(group.id, map)} title={text.viewPositions}>
                                                {mazeLabel(map)}
                                            </Link>
                                            {map.closed ? <small>{text.closed}</small> : map.closes_at &&
                                                <small>{text.closes} <GameTime at={map.closes_at} /></small>}
                                        </th>
                                        <td>{map.width} × {map.height}</td>
                                        <td>
                                            <button type="button" className="maze-button group-result"
                                                title={text.progress} aria-label={text.progress + " · " + mazeLabel(map)}
                                                onClick={() => {
                                                    setTarget(map.id);
                                                    roster.current?.scrollIntoView({ block: "start" });
                                                }}>
                                                <Icon name="finish" />{map.finished} {text.of} {group.student_count}
                                            </button>
                                        </td>
                                        <td>{map.won_at ? <>
                                            {map.winners.length ? <div className="group-winners">
                                                <Icon name="crown" />
                                                {map.winners.map(name => <CodeforcesHandle key={name} username={name} />)}
                                            </div> : text.unavailableWinner}
                                            <small><GameTime at={map.won_at} /></small>
                                        </> : "—"}</td>
                                        {byAssignment.size > 0 && <td className="group-play-cell">
                                            <PlayLink game={byAssignment.get(map.id)} />
                                        </td>}
                                        <td>
                                            <button className="maze-button maze-button--icon maze-button--quiet"
                                                type="button" title={text.removeMaze} disabled={busy}
                                                aria-label={text.removeMaze + " · " + mazeLabel(map)}
                                                onClick={() => edit({ action: "removeMaze", groupId: group.id, maze: map })}>
                                                <Icon name="trash" />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>}
            </section>
            <section className="group-section" aria-label={text.students} ref={roster}>
                <div className="group-tools">
                    <h3>{text.students} <small>{group.student_count}</small></h3>
                    <button className="maze-button maze-button--primary" type="button" disabled={busy}
                        aria-label={teacher ? text.inviteStudent : text.addStudents}
                        title={teacher ? text.inviteStudent : text.addStudents} aria-haspopup="dialog"
                        onClick={() => edit(teacher ? { action: "invite", groupId: group.id } : { action: "students", group })}>
                        <Icon name="addUser" />{teacher ? text.invite : text.add}
                    </button>
                    {!!group.students.length && (
                        <Search label={account.requests.search} value={filter}
                            onChange={value => { setFilter(value); students.setPage(1); }} />
                    )}
                    {!!course.length && !!group.students.length && (
                        <Select label={text.progress} options={options} value={selected?.id} onChange={setTarget} />
                    )}
                    {students.pages}
                </div>
                {!students.rows.length ? <p className="admin-panel admin-loading" role="status">
                    {group.students.length ? text.noMatches : text.noStudents}
                </p> : (
                    <div className="admin-panel">
                        <table className="group-students">
                            <thead><tr>
                                <th>{account.requests.applicant}</th><th>{adminUsers.columns.username}</th>
                                <th>{text.balance}</th><th>{text.progress}</th><th aria-label={text.removeStudent} />
                            </tr></thead>
                            <tbody>
                                {students.rows.map(student => (
                                    <tr key={student.id}>
                                        <th scope="row"><div className="group-student">
                                            <DiceAvatar avatar={student.avatar} />
                                            <div>{fullName(student)}
                                                {student.can_view_stats !== false && (!teacher || group.teacher?.id === userId) &&
                                                    <StudentStatsButton userId={userId} student={student} groupId={group.id}
                                                        assignmentId={selected?.id} />}
                                            </div>
                                        </div></th>
                                        <td><CodeforcesHandle username={student.username} /></td>
                                        <td><StudentBalances groupId={group.id} student={student}
                                            readOnly={teacher && group.teacher?.id !== userId} busy={busy} grant={grant}
                                            onHistory={teacher ? undefined : resource => edit({
                                                action: "history", groupId: group.id, student, resource,
                                            })} /></td>
                                        <td>{course.length ? <StudentProgress course={course} selected={selected}
                                            studentId={student.id} /> : "—"}</td>
                                        <td>
                                            <button type="button" className="maze-button maze-button--icon maze-button--quiet"
                                                disabled={busy} title={text.removeStudent}
                                                aria-label={text.removeStudent + " · " + student.username}
                                                onClick={() => edit({ action: "removeStudent", groupId: group.id, student })}>
                                                <Icon name="trash" />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
            {waiting.rows.length > 0 && <section className="group-section" aria-label={text.pending}>
                <div className="group-tools">
                    <h3>{text.pending} <small>{group.invitations.length}</small></h3>
                    {waiting.pages}
                </div>
                <ul className="admin-panel group-invites">
                    {waiting.rows.map(invitation => <li key={invitation.id}>
                        <span><strong>{fullName(invitation.student)}</strong>
                            <CodeforcesHandle username={invitation.student.username} /></span>
                        <button className="maze-button maze-button--quiet maze-button--icon" type="button"
                            title={text.revoke} disabled={busy} aria-label={text.revoke + " · " + invitation.student.username}
                            onClick={() => edit({ action: "revoke", groupId: group.id, invitation })}>
                            <Icon name="close" />
                        </button>
                    </li>)}
                </ul>
            </section>}
            <section className="group-section" aria-label={text.players}>
                <div className="group-tools">
                    <h3>{text.players}</h3>
                    <button className="maze-button maze-button--primary" type="button" disabled={busy}
                        aria-haspopup="dialog" onClick={() => edit({ action: "addPlayer", groupId: group.id })}>
                        <Icon name="addUser" />{text.addPlayer}
                    </button>
                    {players.pages}
                </div>
                <p className="group-hint">{text.playersHint}</p>
                {players.rows.length > 0 && <ul className="admin-panel group-invites">
                    {players.rows.map(player => <li key={player.id}>
                        <span><strong>{fullName(player)}</strong>
                            <CodeforcesHandle username={player.username} /></span>
                        <button className="maze-button maze-button--quiet maze-button--icon" type="button"
                            title={text.removePlayer} disabled={busy} aria-label={text.removePlayer + " · " + player.username}
                            onClick={() => edit({ action: "removePlayer", groupId: group.id, player })}>
                            <Icon name="close" />
                        </button>
                    </li>)}
                </ul>}
            </section>
        </>
    );
}
