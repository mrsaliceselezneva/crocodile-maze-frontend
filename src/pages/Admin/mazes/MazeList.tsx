import { useEffect, useLayoutEffect, useRef } from "react";
import { useSearchParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminRequest, type AdminPage } from "@/api/admin";
import Icon from "@/components/Controls/Icon";
import Pagination from "@/components/Controls/Pagination";
import { usePopover } from "@/components/Controls/usePopover";
import { common, mazes as text } from "@/i18n";
import { defaultPageSize, pageCount, readPageSize } from "@/pagination";
import { readSummary, type MazeStatus, type MazeSummary } from "./model";
import "./MazeList.css";

type Props = { userId: number; onOpen: (id: number | "new", edit?: boolean) => void };
type RowProps = { row: MazeSummary; onOpen: Props["onOpen"] };
const statuses = Object.keys(text.filters) as MazeStatus[];
const badgeIcons = { DRAFT: "edit", READY: "check", IN_USE: "lock" } as const;

export function MazeBadge({ status }: { status: MazeStatus }) {
    return (
        <span className="maze-badge" data-status={status}>
            <Icon name={badgeIcons[status]} />{text.status[status]}
        </span>
    );
}

function ReadyActions({ row, onOpen }: RowProps) {
    const { id, open, setOpen, popup, trigger } = usePopover("right");
    const focusLast = useRef(false);
    useLayoutEffect(() => {
        if (!open) return;
        const selector = focusLast.current ? "button:last-child" : "button:first-child";
        popup.current?.querySelector<HTMLButtonElement>(selector)?.focus({ preventScroll: true });
        focusLast.current = false;
    }, [open, popup]);

    function choose(action: "view" | "edit") {
        setOpen(false);
        trigger.current?.focus();
        if (action === "edit") onOpen(row.id, true);
        else onOpen(row.id);
    }

    return (
        <div className="maze-list__actions" onClick={event => event.stopPropagation()}>
            <button type="button" className="maze-button maze-button--icon" ref={trigger}
                title={text.actions} aria-label={text.actions + " · " + row.code} aria-haspopup="menu"
                aria-controls={open ? id : undefined} aria-expanded={open} onClick={() => setOpen(!open)}
                onKeyDown={event => {
                    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                    event.preventDefault();
                    focusLast.current = event.key === "ArrowUp";
                    setOpen(true);
                }}>
                <Icon name="more" />
            </button>
            {open && (
                <div className="maze-popup" popover="manual" ref={popup} id={id} role="menu" aria-label={text.actions}
                    onKeyDown={event => {
                        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
                        event.preventDefault();
                        const items = event.currentTarget.querySelectorAll("button");
                        const last = event.key === "End" || (event.key !== "Home" && event.target === items[0]);
                        items[last ? 1 : 0].focus();
                    }}>
                    <button type="button" role="menuitem" tabIndex={-1} onClick={() => choose("view")}>
                        <Icon name="eye" />{text.view}
                    </button>
                    <button type="button" role="menuitem" tabIndex={-1} onClick={() => choose("edit")}>
                        <Icon name="edit" />{text.edit}
                    </button>
                </div>
            )}
        </div>
    );
}

function MazeRow({ row, onOpen }: RowProps) {
    const monsters = row.monsters.reduce((total, monster) => total + monster.count, 0);
    const label = row.status === "DRAFT" ? text.edit : text.open;
    return (
        <tr data-status={row.status} onClick={() => onOpen(row.id)}>
            <th scope="row">{row.code}</th>
            <td>{row.width} × {row.height}</td>
            <td><span title={text.monsters}><Icon name="beast" />{monsters}</span></td>
            <td><span title={text.chests}><Icon name="treasure" />{row.chests}</span></td>
            <td><span title={text.camps}><Icon name="camp" />{row.camps}</span></td>
            <td>
                <MazeBadge status={row.status} />
                {row.status === "IN_USE" && <small>{text.readOnly}</small>}
            </td>
            <td>
                {row.status === "READY" ? <ReadyActions row={row} onOpen={onOpen} /> : (
                    <button className="maze-button maze-button--icon" type="button" title={label}
                        aria-label={label + " " + row.code}>
                        <Icon name={row.status === "DRAFT" ? "edit" : "eye"} />
                    </button>
                )}
            </td>
        </tr>
    );
}

function listUrl(page: number, size: number, status: string) {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (size !== defaultPageSize) params.set("size", String(size));
    if (page > 1) params.set("page", String(page));
    return params;
}

export default function MazeList({ userId, onOpen }: Props) {
    const top = useRef<HTMLElement>(null);
    const client = useQueryClient();
    const [url, setUrl] = useSearchParams();
    const number = Number(url.get("page"));
    const page = Number.isSafeInteger(number) && number > 0 ? number : 1;
    const size = readPageSize(url);
    const selected = url.get("status")?.split(",");
    // У разных порядков выбора один фильтр и один ключ запроса. Без отметок видны все карты.
    const status = statuses.filter(key => selected?.includes(key)).join(",");
    const query = useQuery({
        queryKey: ["admin-mazes", userId, { page, size, status }],
        queryFn: async ({ signal }) => {
            const params = new URLSearchParams({ page: String(page), page_size: String(size) });
            if (status) params.set("status", status);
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
        if (page > last) setUrl(listUrl(last, size, status), { replace: true });
    }, [count, page, size, status, setUrl]);

    function toggle(value: MazeStatus) {
        const next = statuses.filter(key => key === value ? !selected?.includes(key) : selected?.includes(key));
        setUrl(listUrl(1, size, next.join(",")));
    }

    function changePage(next: number, nextSize: number) {
        setUrl(listUrl(next, nextSize, status));
        top.current?.scrollIntoView({ block: "start" });
    }

    return (
        <section className="maze-list" ref={top}>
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
                                {[text.code, text.size, text.monsters, text.chests, text.camps, text.statusTitle]
                                    .map(label => <th key={label} scope="col">{label}</th>)}
                                <th scope="col" aria-label={text.actions} />
                            </tr>
                        </thead>
                        <tbody>
                            {query.data.results.map(row => <MazeRow key={row.id} row={row} onOpen={onOpen} />)}
                        </tbody>
                    </table>
                </div>
            ) : <div className="admin-panel admin-loading" role="status">{status ? text.noResults : text.empty}</div>)}
            {((count ?? 0) > defaultPageSize || size !== defaultPageSize) && (
                <Pagination page={page} size={size} total={count} onChange={changePage} />
            )}
        </section>
    );
}
