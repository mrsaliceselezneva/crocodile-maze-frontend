import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import Icon, { type IconName } from "@/components/Controls/Icon";
import { mazes as text } from "@/i18n";
import groups from "@/i18n/ru/groups.json";
import PositionMarkers, { type Tracking } from "./PositionMarkers";
import { Inspection } from "./BoardPanel";
import { drawField, drawMini, routePath } from "./draw";
import { baseScale, maxScale, screenRow, viewport, zoomAt, type View, type WindowRect } from "./geometry";
import { coordinates, edgeAt, isEncounter, setCell, toggleWall, type Direction, type MazeGrid } from "./model";
import { editorRoute } from "./route";
import { useBoardNavigation } from "./useBoardNavigation";
import "./MazeBoard.css";

type Props = {
    userId: number;
    grid: MazeGrid;
    selected: number;
    onSelect: (index: number) => void;
    onChange?: (grid: MazeGrid) => void;
    children: ReactNode;
    tools?: ReactNode;
    tracking?: Tracking;
};

export function Tool({ name, label, action, disabled, pressed }: {
    name: IconName; label: string; action: () => void; disabled?: boolean; pressed?: boolean;
}) {
    return <button className="maze-button maze-button--icon" type="button" title={label} aria-label={label}
        aria-pressed={pressed} disabled={disabled} onClick={action}><Icon name={name} /></button>;
}

function MiniMap({ grid, view, move, path }: {
    grid: MazeGrid; view: WindowRect; move: (v: View) => void; path?: Path2D;
}) {
    const canvas = useRef<HTMLCanvasElement>(null);
    useLayoutEffect(() => {
        const node = canvas.current!;
        const observer = new ResizeObserver(() => drawMini(node, grid, path));
        observer.observe(node);
        drawMini(node, grid, path);
        return () => observer.disconnect();
    }, [grid, path]);

    function jump(event: PointerEvent<HTMLCanvasElement>) {
        const rect = event.currentTarget.getBoundingClientRect();
        move({
            x: (event.clientX - rect.left) / rect.width * grid.width,
            y: (event.clientY - rect.top) / rect.height * grid.height,
            scale: view.scale,
        });
    }
    return (
        <div className="board-mini">
            <h3>{text.mini}</h3>
            <div style={{ aspectRatio: String(Math.max(.6, Math.min(3, grid.width / grid.height))) }}>
                <canvas aria-label={text.mini} ref={canvas}
                    onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); jump(event); }}
                    onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) jump(event); }} />
                <span style={{
                    left: Math.max(0, view.left / grid.width * 100) + "%",
                    top: Math.max(0, view.top / grid.height * 100) + "%",
                    width: Math.min(100, view.cols / grid.width * 100) + "%",
                    height: Math.min(100, view.rows / grid.height * 100) + "%",
                }} />
            </div>
        </div>
    );
}

export default function MazeBoard({ userId, grid, selected, onSelect, onChange, children, tools, tracking }: Props) {
    const field = useRef<HTMLCanvasElement>(null);
    const board = useRef<HTMLElement>(null);
    const [pan, setPan] = useState(false);
    const [full, setFull] = useState(false);
    const [panel, setPanel] = useState(false);
    const [showPath, setShowPath] = useState(false);
    const pathLabel = showPath ? text.hidePath : text.showPath;
    const route = useMemo(() => {
        if (!showPath) return;
        const cells = editorRoute(grid);
        return typeof cells === "string" ? { error: cells } : { path: routePath(grid, cells), steps: cells.length - 1 };
    }, [grid, showPath]);
    const [inspecting, setInspecting] = useState(false);
    const [size, setSize] = useState({ width: 400, height: 300 });
    const [camera, move] = useState<View>(() => ({
        x: selected % grid.width + .5, y: screenRow(selected, grid) + .5, scale: 0,
    }));
    const gutter = full ? 0 : 30;
    const area = { width: Math.max(1, size.width - gutter), height: Math.max(1, size.height - gutter) };
    // Короткие поля удобно открывать целиком, на больших начинаем со старта.
    const initialScale = Math.max(36, Math.min(area.width / grid.width, area.height / grid.height));
    const view = viewport(grid, area, { ...camera, scale: camera.scale || initialScale });
    const objects = useMemo(() => new Map(grid.objects.map(obj => [obj.index, obj])), [grid.objects]);
    const cell = objects.get(selected);
    const editable = !!onChange;
    const inspected = !editable && inspecting && isEncounter(cell) ? cell : undefined;
    const followed = tracking?.follow ? tracking.target : undefined;
    const trackingView = useRef<{ id: number; index: number; paused: boolean } | null>(null);

    // У карты группы обновляются и сами объекты. Они не должны сдвигать камеру или закрывать панель.
    useLayoutEffect(() => {
        const last = trackingView.current;
        if (!followed || followed.position === null) {
            trackingView.current = null;
            return;
        }
        const index = followed.position;
        const first = last?.id !== followed.id;
        if (!first && (last.paused || last.index === index)) return;
        trackingView.current = { id: followed.id, index, paused: false };
        move(camera => ({
            x: index % grid.width + .5, y: screenRow(index, grid) + .5,
            scale: first ? Math.max(camera.scale || initialScale, 48) : camera.scale,
        }));
        if (!first) return;
        setInspecting(false);
        setPanel(false);
        if (window.matchMedia("(max-width: 910px)").matches) {
            board.current?.querySelector(".board-main")?.scrollIntoView({ block: "nearest" });
        }
    }, [followed, grid, initialScale]);

    // После ручного сдвига оставляем зелёную метку, а камеру возвращаем только при новом выборе.
    function moveByHand(next: View) {
        if (trackingView.current) trackingView.current.paused = true;
        move(next);
    }

    function selectCell(index: number) {
        onSelect(index);
        const encounter = isEncounter(objects.get(index));
        const occupied = tracking?.cells.has(index);
        if (!editable) setInspecting(encounter && !occupied);
        if (full && (encounter || occupied)) setPanel(true);
    }

    function closeInspection() {
        setInspecting(false);
        if (full) setPanel(false);
        field.current?.focus({ preventScroll: true });
    }

    const { hover, setHover, handlers } = useBoardNavigation({
        field, grid, area, gutter, view, move: moveByHand, editWalls: editable,
        onPick: pan ? undefined : hit => {
            if (hit.edge && onChange) onChange(toggleWall(grid, hit.edge));
            else selectCell(hit.index);
        },
    });
    const highlight = editable || (hover && !hover.edge &&
        (isEncounter(objects.get(hover.index)) || tracking?.cells.has(hover.index))) ? hover : null;
    const zoom = (factor: number) => {
        setHover(null);
        move(zoomAt(view, view.scale * factor, { x: 0, y: 0 }));
    };

    useLayoutEffect(() => {
        const node = field.current!;
        const resize = () => setSize({ width: node.clientWidth, height: node.clientHeight });
        const observer = new ResizeObserver(resize);
        observer.observe(node);
        resize();
        return () => observer.disconnect();
    }, []);

    useLayoutEffect(() => {
        drawField(field.current!, grid, objects, view, editable || inspected || tracking?.target || tracking?.cell != null
            ? selected : null, highlight, gutter, route?.path);
    });

    useLayoutEffect(() => {
        if (!full) return;
        const header = board.current?.closest(".account")?.querySelector("header");
        const previous = document.activeElement;
        if (header) header.inert = true;
        field.current?.focus({ preventScroll: true });
        function escape(event: globalThis.KeyboardEvent) {
            if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector("dialog[open]")) setFull(false);
        }
        document.addEventListener("keydown", escape);
        return () => {
            document.removeEventListener("keydown", escape);
            if (header) header.inert = false;
            if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
        };
    }, [full]);

    function keyDown(event: KeyboardEvent<HTMLCanvasElement>) {
        if (!editable && event.key === "Enter" && (isEncounter(cell) || tracking?.cells.has(selected))) {
            event.preventDefault();
            selectCell(selected);
            return;
        }
        if (event.key === "Delete" || event.key === "Backspace") {
            event.preventDefault();
            onChange?.(setCell(grid, selected, "EMPTY"));
            return;
        }
        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
        event.preventDefault();
        const side = event.key.slice(5) as Direction;
        const edge = edgeAt(grid, selected, side);
        if (!edge) return;
        if (event.shiftKey && onChange) {
            onChange(toggleWall(grid, edge));
            return;
        }
        const index = selected + { Left: -1, Right: 1, Up: grid.width, Down: -grid.width }[side];
        selectCell(index);
        const x = index % grid.width, y = screenRow(index, grid);
        if (x < view.left || x + 1 > view.left + view.cols || y < view.top || y + 1 > view.top + view.rows) {
            move({ x: x + .5, y: y + .5, scale: view.scale });
        }
    }

    return (
        <section className={"maze-board" + (full ? " maze-board--full" : "")} ref={board}
            onKeyDown={event => {
                if (event.key === "Escape" && inspected && (!full || panel)) {
                    event.preventDefault();
                    closeInspection();
                }
            }}>
            <div className="admin-panel board-main">
                <div className="board-tools">
                    {(!full || !tracking) && <div className="board-overview">
                        {!full && <span className="board-size" title={text.fieldSize}>
                            <Icon name="ruler" />{grid.width} × {grid.height}</span>}
                        {!tracking && <button className="maze-button board-route" type="button" aria-pressed={showPath}
                            aria-label={pathLabel} title={route?.path ? text.pathSteps + " · " + route.steps : pathLabel}
                            onClick={() => setShowPath(!showPath)}>
                            <svg aria-hidden="true" viewBox="0 0 24 24" width="1em" height="1em" fill="none"
                                stroke="currentColor" strokeWidth="1.8">
                                <circle cx="5" cy="19" r="2.5" /><circle cx="19" cy="5" r="2.5" />
                                <path d="M7.5 19h9a3.5 3.5 0 0 0 0-7h-9a3.5 3.5 0 0 1 0-7h9" />
                            </svg>
                            <span>{pathLabel}</span>
                        </button>}
                    </div>}
                    <div className="board-actions">
                        {!full && <>
                            {tools}
                            <Tool name="pan" label={text.pan} pressed={pan} action={() => { setPan(!pan); setHover(null); }} />
                        </>}
                        {full && <Tool name="panel" pressed={panel} label={editable ? text.cellType : tracking ? groups.students : text.parameters}
                            action={() => setPanel(!panel)} />}
                        <div className="board-zoom">
                            <Tool name="minus" label={text.zoomOut} disabled={view.scale <= Math.min(12, view.fit)}
                                action={() => zoom(.8)} />
                            <button className="maze-button" type="button" aria-label={text.fit} title={text.fit}
                                onClick={() => moveByHand({ x: grid.width / 2, y: grid.height / 2, scale: view.fit })}>
                                {Math.round(view.scale / baseScale * 100)}%
                            </button>
                            <Tool name="plus" label={text.zoomIn} disabled={view.scale >= maxScale} action={() => zoom(1.25)} />
                        </div>
                        <Tool name={full ? "collapse" : "expand"} label={full ? text.collapse : text.fullscreen}
                            action={() => { setFull(!full); setPanel(false); setPan(false); setHover(null); }} />
                    </div>
                </div>
                <div className="board-viewport">
                    <canvas className="board-field" tabIndex={0} ref={field}
                        aria-label={text.field + " · " + coordinates(selected, grid.width) + " · " + text.types[cell?.type ?? "EMPTY"]}
                        aria-description={editable ? text.keyboard : undefined}
                        style={{ cursor: pan || (!editable && !highlight) ? "grab" : highlight?.edge ? "crosshair" : "pointer" }}
                        {...handlers} onKeyDown={keyDown} />
                    {route?.error && <span className="board-route-error" role="status">{route.error}</span>}
                    {tracking && <PositionMarkers tracking={tracking} grid={grid} view={view}
                        gutter={gutter} objects={objects} hover={hover?.index} />}
                </div>
            </div>
            {(!full || panel) && (
                <aside className="admin-panel board-side">
                    {inspected ? <Inspection key={selected} userId={userId} cell={inspected}
                        width={grid.width} close={closeInspection} /> : children}
                    {tracking && !inspected && isEncounter(cell) && tracking.cells.has(selected) &&
                        <button className="maze-button" type="button" onClick={() => setInspecting(true)}>
                            <Icon name="eye" />{groups.showObject}
                        </button>}
                    {!tracking && <MiniMap grid={grid} view={view} move={move} path={route?.path} />}
                </aside>
            )}
        </section>
    );
}
