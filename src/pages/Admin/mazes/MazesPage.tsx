import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useBlocker, useSearchParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AdminApiError, adminRequest } from "@/api/admin";
import Confirm from "@/components/Controls/Confirm";
import Icon from "@/components/Controls/Icon";
import { ToastProvider } from "@/components/Controls/Toast";
import { useToast } from "@/components/Controls/useToast";
import { account, admin, common, mazes as text } from "@/i18n";
import { creatorName } from "../person";
import { CellPanel, Parameters } from "./BoardPanel";
import GroupMaze from "./GroupMaze";
import MazeBoard, { Tool } from "./MazeBoard";
import MazeList, { MazeViewActions } from "./MazeList";
import { MazeHeading } from "./MazeName";
import { refreshMaze } from "./requests";
import NewMaze from "./NewMaze";
import { canEditMaze, readMaze, readyError, saveRequest, type MazeGrid, type SavedMaze } from "./model";
import "../AdminLayout.css";
import "./MazesPage.css";

type Props = { header: HTMLElement; userId: number; dirty: RefObject<boolean> };
type Navigation = { back: () => void; edit: () => void; saved: (maze: SavedMaze) => void };

function Back({ onClick }: { onClick: () => void }) {
    return <button className="maze-button maze-back" type="button" onClick={onClick} aria-label={text.back} title={text.back}>
        <Icon name="back" /><span>{text.back}</span>
    </button>;
}

function Editor({ initial, editing, header, userId, dirty, back, edit, saved }: Props & Navigation & {
    initial: MazeGrid | SavedMaze;
    editing?: boolean;
}) {
    const client = useQueryClient();
    const notify = useToast();
    // Отдельная версия защищает от фонового обновления данных во время редактирования.
    const [original, setOriginal] = useState("id" in initial ? initial : undefined);
    const [grid, setGrid] = useState<MazeGrid>(initial);
    const [selected, select] = useState(() => grid.objects.find(c => c.type === "START")?.index ?? 0);
    const [past, setPast] = useState<MazeGrid[]>([]);
    const [future, setFuture] = useState<MazeGrid[]>([]);
    const [error, setError] = useState("");
    const locked = original && (!canEditMaze(original) || !(editing ?? (original.status === "DRAFT")));
    const changed = !locked && grid !== original;
    const allowExit = useRef(false);
    const blocker = useBlocker(() => changed && !allowExit.current);
    const save = useMutation({
        retry: false,
        networkMode: "always",
        gcTime: 0,
        mutationFn: async (status: "READY" | "DRAFT") => {
            const { path, ...options } = saveRequest(grid, status, original);
            return readMaze(await adminRequest<SavedMaze>(client, userId, path, options));
        },
        onSuccess: maze => {
            setOriginal(maze);
            setGrid(maze);
            setError("");
            if (maze.status === "READY") {
                setPast([]);
                setFuture([]);
            }
            if (blocker.state === "blocked") blocker.reset();
            allowExit.current = true;
            saved(maze);
            notify(maze.status === "DRAFT" ? text.saved : text.completed);
        },
        onError: reason => {
            const fields = reason instanceof AdminApiError ? Object.values(reason.fields).flat().join(" ") : "";
            setError(fields || reason.message);
        },
    });

    useEffect(() => {
        if (!changed) return;
        dirty.current = true;
        function stop(event: BeforeUnloadEvent) {
            event.preventDefault();
            event.returnValue = true;
        }
        window.addEventListener("beforeunload", stop);
        return () => {
            dirty.current = false;
            window.removeEventListener("beforeunload", stop);
        };
    }, [changed, dirty]);

    function replace(next: MazeGrid, before: MazeGrid[], after: MazeGrid[]) {
        if (locked || save.isPending || next === grid) return;
        allowExit.current = false;
        setPast(before.slice(-50));
        setFuture(after);
        setError("");
        setGrid(next);
    }
    function change(next: MazeGrid) {
        replace(next, [...past, grid], []);
    }
    const undo = () => past.length && replace(past[past.length - 1], past.slice(0, -1), [grid, ...future]);
    const redo = () => future.length && replace(future[0], [...past, grid], future.slice(1));

    function submit(status: "DRAFT" | "READY") {
        const problem = status === "READY" && readyError(grid);
        if (problem) setError(problem);
        else save.mutate(status);
    }

    return (
        <>
            {createPortal(<MazeHeading userId={userId} maze={original} name={grid.name} disabled={save.isPending}
                onChange={locked ? undefined : name => change({ ...grid, name })}
                onSaved={updated => {
                    setOriginal(updated);
                    setGrid(updated);
                    setPast([]);
                    setFuture([]);
                }} />, header)}
            <div className="maze-toolbar">
                <Back onClick={back} />
                {locked ? <MazeViewActions maze={original} edit={edit} /> : <>
                    <button className="maze-button" type="button"
                        disabled={save.isPending || (!changed && original?.status !== "READY")}
                        onClick={() => submit("DRAFT")}><Icon name="save" />{text.save}</button>
                    <button className="maze-button maze-button--primary" type="button" disabled={save.isPending}
                        onClick={() => submit("READY")}><Icon name="check" />{text.ready}</button>
                </>}
            </div>
            {error && <p className="maze-error maze-board-error" role="alert">{error}</p>}
            <div inert={save.isPending} aria-busy={save.isPending}>
                <MazeBoard userId={userId} grid={grid} selected={selected} onSelect={select} onChange={locked ? undefined : change}
                    tools={!locked && <>
                        <Tool name="restore" label={text.undo} action={undo} disabled={!past.length} />
                        <Tool name="redo" label={text.redo} action={redo} disabled={!future.length} />
                    </>}>
                    {locked ? <Parameters maze={original} /> :
                        <CellPanel userId={userId} selected={selected} grid={grid} change={change} />}
                    {!locked && original && (
                        <small className="board-creator">{admin.creator} · {creatorName(original.creator)}</small>
                    )}
                </MazeBoard>
            </div>
            {blocker.state === "blocked" && (
                <Confirm className="maze-discard" title={text.leave} description={text.loseChanges} label={text.discard}
                    onClose={blocker.reset} onConfirm={blocker.proceed} disabled={save.isPending} />
            )}
        </>
    );
}

function MazeScreen(props: Props) {
    const { userId, header } = props;
    const client = useQueryClient();
    const [url, setUrl] = useSearchParams();
    const route = url.get("maze");
    const id = Number(route);
    const groupId = Number(url.get("group"));
    const assignmentId = Number(url.get("assignment"));
    const fromGroup = Number.isSafeInteger(groupId) && groupId > 0
        && Number.isSafeInteger(assignmentId) && assignmentId > 0;
    const existing = Number.isSafeInteger(id) && id > 0;
    const [draft, setDraft] = useState<MazeGrid>();
    // После первого сохранения меняется адрес, но выбранная клетка, история и масштаб остаются.
    const createdId = useRef<number | null>(null);
    const query = useQuery({
        queryKey: ["admin-maze", userId, id],
        enabled: existing,
        queryFn: async ({ signal }) =>
            readMaze(await adminRequest<SavedMaze>(client, userId, "mazes/" + id, { signal })),
        gcTime: 0,
        retry: false,
        networkMode: "always",
        refetchOnWindowFocus: false,
    });

    function open(value?: number | "new", edit?: boolean) {
        const next = new URLSearchParams(url);
        if (value) next.set("maze", String(value));
        else next.delete("maze");
        if (edit === undefined) next.delete("edit");
        else next.set("edit", edit ? "1" : "0");
        // Сохраняем в истории исходный список с фильтрами, но не промежуточные режимы редактора.
        setUrl(next, { replace: route !== null });
    }

    const back = () => open();
    function saved(maze: SavedMaze) {
        refreshMaze(client, userId, maze);
        if (maze.id !== id) createdId.current = maze.id;
        if (maze.id !== id || url.has("edit")) open(maze.id);
    }

    if (existing || route === "new") {
        const grid = existing ? query.data : draft;
        if (fromGroup && existing && query.data) {
            return <GroupMaze key={[id, groupId, assignmentId].join("-")} userId={userId} header={header}
                maze={query.data} map={{ groupId, assignmentId, mazeId: id }} />;
        }
        if (grid) {
            const key = existing && createdId.current !== id ? id : "new";
            const editing = url.has("edit") ? url.get("edit") === "1" : undefined;
            return <Editor key={key} {...props} initial={grid} editing={editing} back={back}
                edit={() => open(id, true)} saved={saved} />;
        }
        return (
            <>
                {createPortal(<h1>{existing ? account.sections.mazes : text.new}</h1>, header)}
                <div className="maze-toolbar"><Back onClick={back} /></div>
                {!existing ? <NewMaze userId={userId} onCreate={setDraft} />
                    : query.error ? <p className="maze-error" role="alert">{query.error.message}{" "}
                        <button type="button" className="maze-button" onClick={() => void query.refetch()}>{common.retry}</button>
                    </p> : <p role="status">{common.loading}</p>}
            </>
        );
    }

    return <>
        {createPortal(<h1>{account.sections.mazes}</h1>, header)}
        <MazeList userId={userId} onOpen={open} />
    </>;
}

export default function MazesPage(props: Props) {
    const [url] = useSearchParams();
    return (
        <ToastProvider>
            <div className="admin-content">
                <MazeScreen key={url.has("maze") ? "board" : "list"} {...props} />
            </div>
        </ToastProvider>
    );
}
