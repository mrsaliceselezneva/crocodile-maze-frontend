import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AdminApiError, adminRequest, type AdminPage } from "@/api/admin";
import Icon from "@/components/Controls/Icon";
import Pagination from "@/components/Controls/Pagination";
import Search from "@/components/Controls/Search";
import { useToast } from "@/components/Controls/useToast";
import { account, admin, common } from "@/i18n";
import text from "@/i18n/ru/groups.json";
import { pageCount, readPageSize } from "@/pagination";
import { gameApi, gameScope } from "../../Game/api";
import { byGroup, queueInterval, type Assignment } from "../../Game/model";
import CreatorCell from "../CreatorCell";
import { creatorName } from "../person";
import { useSearchDelay } from "../useSearchDelay";
import GroupDetails from "./GroupDetails";
import GroupDialogs, { type GroupDialog } from "./GroupDialogs";
import { PlayGroups } from "./GroupGames";
import { fullName, pageParams, readGroup, readGroupRow, signedAmount, type Group, type GroupRow } from "./model";
import { changeGroup, type Change } from "./requests";
import "./GroupsPage.css";

type Props = { userId: number; teacher: boolean };
type Panel = Pick<Props, "userId"> & { busy: boolean; edit: (dialog: GroupDialog) => void; open: (id?: number) => void };

function message(error: Error) {
    const fields = error instanceof AdminApiError && Object.values(error.fields).flat().join(" ");
    return fields || error.message;
}

function LoadError({ error, retry }: { error: Error; retry: () => void }) {
    return (
        <p className="requests__error maze-error" role="alert">
            {message(error)}<button type="button" className="maze-button" onClick={retry}>{common.retry}</button>
        </p>
    );
}

function GroupsTable({ rows, open }: { rows: GroupRow[]; open: (id: number) => void }) {
    return (
        <div className="admin-panel">
            <table className="group-list">
                <thead><tr>
                    <th>{text.name}</th><th>{admin.creator}</th><th>{text.students}</th><th>{text.mazes}</th>
                    <th aria-label={text.open} />
                </tr></thead>
                <tbody>
                    {rows.map(row => (
                        <tr key={row.id} onClick={() => open(row.id)}>
                            <th scope="row">{row.name}
                                <small>{row.teacher ? text.teacher + " · " + fullName(row.teacher) : text.noTeacher}
                                    {row.allow_squads && <> · {text.squadsAllowed}</>}</small>
                            </th>
                            <CreatorCell creator={row.creator} />
                            <td><span title={text.students}><Icon name="users" />{row.student_count}</span></td>
                            <td><span title={text.mazes}><Icon name="finish" />{row.maze_count}</span></td>
                            <td><button className="maze-button maze-button--icon" type="button"
                                aria-label={text.open + " · " + row.name}><Icon name="forward" /></button></td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function GroupList({ userId, busy, edit, open, games }: Panel & { games: Assignment[] }) {
    const client = useQueryClient();
    const top = useRef<HTMLElement>(null);
    const [url, setUrl] = useSearchParams();
    const search = (url.get("search") ?? "").slice(0, 150);
    const term = search.trim().toLowerCase();
    const playGroups = byGroup(games.filter(game => game.can_manage === false
        && game.group_name.toLowerCase().includes(term)));
    const size = readPageSize(url);
    const raw = Number(url.get("page"));
    const page = Number.isSafeInteger(raw) && raw > 0 ? raw : 1;
    const waiting = useSearchDelay(search.trim());
    const query = useQuery({
        queryKey: ["admin-groups", userId, { page, size, search }],
        queryFn: async ({ signal }) => {
            const query = pageParams({ page, size, search });
            const data = await adminRequest<AdminPage<GroupRow>>(client, userId, "groups", { query, signal });
            return { count: data.count, results: data.results.map(readGroupRow) };
        },
        enabled: !waiting,
        networkMode: "always",
        gcTime: 0,
        retry: false,
    });
    const count = query.data?.count;
    useEffect(() => {
        if (count === undefined || page <= pageCount(count, size)) return;
        const next = new URLSearchParams(url);
        next.set("page", String(pageCount(count, size)));
        setUrl(next, { replace: true });
    }, [count, page, size, setUrl, url]);

    return (
        <section className="groups-page" ref={top} aria-label={account.sections.groups}>
            <div className="group-tools">
                <button className="maze-button maze-button--primary" type="button" disabled={busy}
                    onClick={() => edit({ action: "create" })}><Icon name="plus" />{text.create}</button>
                <Search label={text.search} value={search} maxLength={150}
                    onChange={value => setUrl({ search: value, size: String(size) }, { replace: true })} />
                {count !== 0 && <Pagination page={page} size={size} total={count} onChange={(page, size) => {
                    setUrl({ search, page: String(page), size: String(size) });
                    top.current?.scrollIntoView({ block: "start" });
                }} />}
            </div>
            {(waiting || query.isPending) && <p className="admin-loading" role="status">{common.loading}</p>}
            {!waiting && query.error && <LoadError error={query.error} retry={() => void query.refetch()} />}
            {!waiting && query.data && (count ? <GroupsTable rows={query.data.results} open={open} />
                : !playGroups.length && <p className="admin-panel admin-loading" role="status">
                    {search.trim() ? text.noMatches : text.empty}
                </p>)}
            {playGroups.length > 0 && <PlayGroups groups={playGroups} />}
        </section>
    );
}

function GroupScreen({ userId, groupId, teacher }: Props & { groupId?: number }) {
    const [url, setUrl] = useSearchParams();
    const client = useQueryClient();
    const notify = useToast();
    const [dialog, setDialog] = useState<GroupDialog>();
    const gamesKey = [...gameScope(userId, true), "list"];
    const games = useQuery({
        queryKey: gamesKey, retry: false, refetchInterval: () => queueInterval(),
        queryFn: ({ signal }) => gameApi(client, userId).queue(signal),
    });
    const query = useQuery({
        queryKey: ["admin-group", userId, groupId],
        queryFn: async ({ signal }) => readGroup(
            await adminRequest<Group>(client, userId, "groups/" + groupId, { signal }), groupId,
        ),
        enabled: !!groupId,
        // Пока ученики играют, запрашиваем новые финиши и состояние очереди, как на странице игры.
        refetchInterval: query => query.state.data?.invitations.length ? queueInterval(Date.now(), 10_000)
            : query.state.data?.maze_count ? queueInterval() : false,
        networkMode: "always",
        gcTime: 0,
        retry: false,
    });
    const change = useMutation({
        mutationFn: (command: Change) => changeGroup(client, userId, command),
        networkMode: "always",
        retry: false,
        gcTime: 0,
        onSuccess: async (group, command) => {
            // Ответ содержит актуальный состав. Поздний GET не должен перезаписать новые назначения.
            const key = ["admin-group", userId, group?.id ?? groupId];
            await client.cancelQueries({ queryKey: key });
            if (group) client.setQueryData(key, group);
            else client.removeQueries({ queryKey: key });
            void client.invalidateQueries({ queryKey: ["admin-groups", userId] });
            if (["addPlayer", "removePlayer", "rename", "mazes", "removeMaze", "deleteGroup"].includes(command.action)) {
                void client.invalidateQueries({ queryKey: gamesKey });
            }
            if (command.action === "mazes" || command.action === "removeMaze" || command.action === "deleteGroup") {
                void client.invalidateQueries({ queryKey: ["admin-mazes", userId] });
                void client.invalidateQueries({ queryKey: ["admin-maze", userId] });
            }
            setDialog(undefined);
            if (command.action === "grant") {
                const student = group?.students.find(row => row.id === command.studentId);
                const result = command.amount < 0 ? text.deducted : text.success;
                notify([result[command.resource], signedAmount(command.amount),
                    student && "@" + student.username.replace(/^@+/, "")].filter(Boolean).join(" · "));
                if (!teacher) void client.invalidateQueries({
                    queryKey: ["group-grants", userId, command.groupId, command.studentId],
                });
            } else notify(text.success[command.action]);
        },
        onError: (error, command) => {
            if (command.action === "grant" && error instanceof AdminApiError
                && (error.status === 400 || error.status === 409)) {
                // Ученик мог успеть потратить ресурс, пока взрослый подтверждал списание.
                void client.invalidateQueries({ queryKey: ["admin-group", userId, command.groupId] });
            }
        },
    });

    function open(id?: number) {
        const next = new URLSearchParams(url);
        if (id) next.set("group", String(id));
        else next.delete("group");
        setUrl(next, { replace: !!groupId });
    }

    function edit(next: GroupDialog) {
        change.reset();
        setDialog(next);
    }

    const busy = change.isPending;
    return (
        <>
            {games.error && <LoadError error={games.error} retry={() => void games.refetch()} />}
            {!groupId ? <GroupList userId={userId} edit={edit} busy={busy} open={open} games={games.data?.results ?? []} /> : (
                <section className="groups-page">
                    <div className="group-tools">
                        <button className="maze-button" type="button" onClick={() => open()} disabled={busy}>
                            <Icon name="back" />{text.back}
                        </button>
                        {query.data && <>
                            <h2>{query.data.name}
                                <small data-squads={query.data.allow_squads}>
                                    {query.data.allow_squads ? text.squadsAllowed : text.squadsDisabled}
                                </small>
                            </h2>
                            <button type="button" className="maze-button maze-button--icon maze-button--quiet"
                                disabled={busy} title={text.rename} aria-label={text.rename}
                                onClick={() => edit({ action: "rename", row: query.data })}><Icon name="edit" /></button>
                            <button type="button" className="maze-button maze-button--icon maze-button--quiet group-delete"
                                disabled={busy} title={text.deleteGroup} aria-label={text.deleteGroup}
                                onClick={() => edit({ action: "deleteGroup", row: query.data })}><Icon name="trash" /></button>
                        </>}
                        <button className="maze-button maze-button--icon group-refresh" type="button"
                            disabled={busy || query.isFetching || games.isFetching}
                            onClick={() => { void query.refetch(); void games.refetch(); }}
                            title={account.requests.refresh} aria-label={account.requests.refresh}><Icon name="refresh" /></button>
                    </div>
                    {query.isPending && <p className="admin-loading" role="status">{common.loading}</p>}
                    {query.error && <LoadError error={query.error} retry={() => void query.refetch()} />}
                    {query.data && !query.error && <>
                        <div className="group-people">
                            {!teacher && <div className="group-teacher">
                                <span>{text.teacher}</span>
                                <button className="maze-button" type="button" disabled={busy} aria-haspopup="dialog"
                                    title={query.data.teacher ? text.changeTeacher : text.assignTeacher}
                                    onClick={() => edit({ action: "rename", row: query.data, chooseTeacher: true })}>
                                    <Icon name={query.data.teacher ? "edit" : "addUser"} />
                                    {query.data.teacher ? fullName(query.data.teacher) : text.assignTeacher}
                                </button>
                            </div>}
                            <div className="group-teacher">
                                <span>{admin.creator}</span>{creatorName(query.data.creator)}
                            </div>
                        </div>
                        <GroupDetails userId={userId} group={query.data} games={games.data?.results}
                            teacher={teacher} busy={busy} edit={edit}
                            grant={(command, done, failed) => change.mutate(command, {
                                onSuccess: done, onError: error => failed(message(error)),
                            })} />
                    </>}
                </section>
            )}
            {dialog && <GroupDialogs dialog={dialog} teacher={teacher} userId={userId} error={change.error ? message(change.error) : ""}
                onClose={() => { if (!busy) setDialog(undefined); }} busy={busy}
                onSave={command => change.mutate(command, {
                    onSuccess: group => {
                        if (command.action === "create" && group) open(group.id);
                        if (command.action === "deleteGroup") open();
                    },
                })} />}
        </>
    );
}

export default function GroupsPage({ userId, teacher }: Props) {
    const [url] = useSearchParams();
    const value = Number(url.get("group"));
    const groupId = Number.isSafeInteger(value) && value > 0 ? value : undefined;
    return <GroupScreen key={groupId ?? "list"} userId={userId} teacher={teacher} groupId={groupId} />;
}
