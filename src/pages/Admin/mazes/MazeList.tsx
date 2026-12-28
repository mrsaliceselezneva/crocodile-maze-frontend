import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminRequest, type AdminPage } from "@/api/admin";
import { mazeLabel, mazeNameLimit } from "@/api/mazeName";
import Confirm from "@/components/Controls/Confirm";
import Icon from "@/components/Controls/Icon";
import Pagination from "@/components/Controls/Pagination";
import Search from "@/components/Controls/Search";
import { useToast } from "@/components/Controls/useToast";
import { admin, common, mazes as text } from "@/i18n";
import { defaultPageSize, pageCount, readPageSize } from "@/pagination";
import CreatorCell from "../CreatorCell";
import { useSearchDelay } from "../useSearchDelay";
import MazeActions from "./MazeActions";
import { RenameMaze } from "./MazeName";
import { changeMaze, type MazeChange } from "./requests";
import { canEditMaze, readSummary, type MazeAction, type MazeStatus, type MazeSummary } from "./model";
import "./MazeList.css";

type Props = { userId: number; onOpen: (id: number | "new", edit?: boolean) => void };
type RowProps = {
    row: MazeSummary;
    busy: boolean;
    onOpen: Props["onOpen"];
    onAction: (action: MazeAction) => void;
};
const statuses = Object.keys(text.filters) as MazeStatus[];
const badgeIcons = { DRAFT: "edit", READY: "check", IN_USE: "lock" } as const;

function MazeBadge({ status }: { status: MazeStatus }) {
    return (
        <span className="maze-badge" data-status={status}>
            <Icon name={badgeIcons[status]} />{text.status[status]}
        </span>
    );
}

export function MazeViewActions({ maze, edit }: { maze: MazeSummary; edit: () => void }) {
    return <>
        <MazeBadge status={maze.status} />
        {canEditMaze(maze) && (
            <button className="maze-button maze-button--primary" type="button" onClick={edit}>
                <Icon name="edit" />{text.edit}
            </button>
        )}
    </>;
}

function MazeRow({ row, busy, onOpen, onAction }: RowProps) {
    const monsters = row.monsters.reduce((total, monster) => total + monster.count, 0);
    return (
        <tr data-status={row.status} aria-busy={busy} onClick={() => !busy && onOpen(row.id)}>
            <th scope="row">{row.code}{row.name && <small title={row.name}>{row.name}</small>}</th>
            <td>{row.width} × {row.height}</td>
            <CreatorCell creator={row.creator} />
            <td><span title={text.monsters}><Icon name="beast" />{monsters}</span></td>
            <td><span title={text.chests}><Icon name="treasure" />{row.chests}</span></td>
            <td><span title={text.camps}><Icon name="camp" />{row.camps}</span></td>
            <td><MazeBadge status={row.status} /></td>
            <td><MazeActions row={row} busy={busy} onAction={onAction} /></td>
        </tr>
    );
}

function listUrl(page: number, size: number, status: string, search: string) {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (search) params.set("search", search);
    if (size !== defaultPageSize) params.set("size", String(size));
    if (page > 1) params.set("page", String(page));
    return params;
}

export default function MazeList({ userId, onOpen }: Props) {
    const top = useRef<HTMLElement>(null);
    const client = useQueryClient();
    const [url, setUrl] = useSearchParams();
    const notify = useToast();
    const [removing, setRemoving] = useState<MazeSummary>();
    const [renaming, setRenaming] = useState<MazeSummary>();
    const change = useMutation({
        retry: false,
        networkMode: "always",
        mutationFn: (command: MazeChange) => changeMaze(client, userId, command),
        onSuccess: (copy, { row }) => {
            if (copy) {
                // Фильтр может скрывать черновики. Прямая ссылка открывает копию без сброса фильтров.
                const next = new URLSearchParams(url);
                next.set("maze", String(copy.id));
                notify(<>{text.copied.replace("{code}", row.code)}{" "}
                    <Link className="maze-copy-link" to={"?" + next}>{text.open} {copy.code}</Link></>);
            } else {
                client.removeQueries({ queryKey: ["admin-maze", userId, row.id] });
                notify(text.removed.replace("{code}", row.code));
            }
        },
        onError: error => notify(error.message, "error"),
        onSettled: () => client.invalidateQueries({ queryKey: ["admin-mazes", userId] }),
    });
    const number = Number(url.get("page"));
    const page = Number.isSafeInteger(number) && number > 0 ? number : 1;
    const size = readPageSize(url);
    const search = (url.get("search") ?? "").slice(0, mazeNameLimit);
    const waiting = useSearchDelay(search.trim());
    const selected = url.get("status")?.split(",");
    // У разных порядков выбора один фильтр и один ключ запроса. Без отметок видны все карты.
    const status = statuses.filter(key => selected?.includes(key)).join(",");
    const query = useQuery({
        queryKey: ["admin-mazes", userId, { page, size, status, search: search.trim() || undefined }],
        enabled: !waiting,
        queryFn: async ({ signal }) => {
            const params = new URLSearchParams({ page: String(page), page_size: String(size) });
            if (status) params.set("status", status);
            if (search.trim()) params.set("search", search.trim());
            const data = await adminRequest<AdminPage<MazeSummary>>(client, userId, "mazes", { query: params, signal });
            return { count: data.count, results: data.results.map(readSummary) };
        },
        retry: false,
        gcTime: 0,
        networkMode: "always",
    });

    const count = query.data?.count;
    useEffect(() => {
        if (count === undefined) return;
        const last = pageCount(count, size);
        if (page > last) setUrl(listUrl(last, size, status, search), { replace: true });
    }, [count, page, size, status, search, setUrl]);

    function act(row: MazeSummary, action: MazeAction) {
        if (change.isPending) return;
        if (action === "remove") setRemoving(row);
        else if (action === "rename") setRenaming(row);
        else if (action === "copy") change.mutate({ row, action });
        else onOpen(row.id, action === "edit");
    }

    function toggle(value: MazeStatus) {
        const next = statuses.filter(key => key === value ? !selected?.includes(key) : selected?.includes(key));
        setUrl(listUrl(1, size, next.join(","), search));
    }

    function changePage(next: number, nextSize: number) {
        setUrl(listUrl(next, nextSize, status, search));
        top.current?.scrollIntoView({ block: "start" });
    }

    return (
        <section className="maze-list" ref={top}>
            <Search label={text.search} value={search} maxLength={mazeNameLimit}
                onChange={value => setUrl(listUrl(1, size, status, value), { replace: true })} />
            <div className="maze-list__tools">
                {statuses.map(key => (
                    <label className="maze-button" key={key}>
                        <input type="checkbox" checked={!!selected?.includes(key)} onChange={() => toggle(key)} />
                        <Icon name="check" />{text.filters[key]}
                    </label>
                ))}
                <button className="maze-button maze-button--primary" type="button" onClick={() => onOpen("new")}>
                    <Icon name="plus" />{text.create}
                </button>
            </div>
            {query.error && (
                <div className="requests__error" role="alert">
                    {query.error.message}
                    <button className="maze-button" type="button" disabled={query.isFetching}
                        onClick={() => void query.refetch()}>{common.retry}</button>
                </div>
            )}
            {query.isPending && <div className="admin-panel admin-loading" role="status">{common.loading}</div>}
            {query.data && (query.data.results.length ? (
                <div className="admin-panel">
                    <table>
                        <thead>
                            <tr>
                                {[text.nameColumn, text.size, admin.creator, text.monsters, text.chests, text.camps, text.statusTitle]
                                    .map(label => <th key={label} scope="col">{label}</th>)}
                                <th scope="col" aria-label={text.actions} />
                            </tr>
                        </thead>
                        <tbody>
                            {query.data.results.map(row => (
                                <MazeRow key={row.id} row={row} busy={change.isPending} onOpen={onOpen}
                                    onAction={action => act(row, action)} />
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : <div className="admin-panel admin-loading" role="status">
                {search.trim() ? text.notFound : status ? text.noResults : text.empty}
            </div>)}
            {((count ?? 0) > defaultPageSize || size !== defaultPageSize) && (
                <Pagination page={page} size={size} total={count} onChange={changePage} />
            )}
            {renaming && <RenameMaze userId={userId} maze={renaming} onClose={() => setRenaming(undefined)} />}
            {removing && (
                <Confirm className="maze-remove"
                    title={(removing.status === "DRAFT" ? text.confirmRemoveDraft : text.confirmRemove)
                        .replace("{code}", () => mazeLabel(removing))}
                    description={text.removeWarning} label={text.remove} disabled={change.isPending}
                    onClose={() => setRemoving(undefined)}
                    onConfirm={() => {
                        setRemoving(undefined);
                        change.mutate({ row: removing, action: "remove" });
                    }} />
            )}
        </section>
    );
}
