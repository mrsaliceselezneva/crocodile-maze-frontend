import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import Icon, { type IconName } from "@/components/Controls/Icon";
import { mazes as text } from "@/i18n";
import { drawField, drawMini } from "./draw";
import { baseScale, hitTest, maxScale, screenRow, viewport, zoomAt, type Hit, type Point, type View, type WindowRect } from "./geometry";
import { coordinates, edgeAt, setCell, toggleWall, type Direction, type MazeGrid } from "./model";
import "./MazeBoard.css";

type Props = {
    grid: MazeGrid;
    selected: number;
    onSelect: (index: number) => void;
    onChange?: (grid: MazeGrid) => void;
    children: ReactNode;
    tools?: ReactNode;
};

export function Tool({ name, label, action, disabled, pressed }: {
    name: IconName; label: string; action: () => void; disabled?: boolean; pressed?: boolean;
}) {
    return <button className="maze-button maze-button--icon" type="button" title={label} aria-label={label}
        aria-pressed={pressed} disabled={disabled} onClick={action}><Icon name={name} /></button>;
}

function MiniMap({ grid, view, move }: { grid: MazeGrid; view: WindowRect; move: (v: View) => void }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    useLayoutEffect(() => {
        const node = canvas.current!;
        const observer = new ResizeObserver(() => drawMini(node, grid));
        observer.observe(node);
        drawMini(node, grid);
        return () => observer.disconnect();
    }, [grid]);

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

type Drag = { origin: Point; view: View; moved: boolean; id: number };

export default function MazeBoard({ grid, selected, onSelect, onChange, children, tools }: Props) {
    const field = useRef<HTMLCanvasElement>(null);
    const board = useRef<HTMLElement>(null);
    const drag = useRef<Drag | null>(null);
    const [pan, setPan] = useState(false);
    const [full, setFull] = useState(false);
    const [panel, setPanel] = useState(false);
    const [hover, setHover] = useState<Hit | null>(null);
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
        drawField(field.current!, grid, objects, view, editable ? selected : null, hover, gutter);
    });

    useEffect(() => {
        const node = field.current!;
        function wheel(event: WheelEvent) {
            if (!event.ctrlKey && !event.metaKey) return;
            event.preventDefault();
            const rect = node.getBoundingClientRect();
            const offset = { x: event.clientX - rect.left - gutter - area.width / 2, y: event.clientY - rect.top - gutter - area.height / 2 };
            move(zoomAt(view, view.scale * Math.exp(-event.deltaY * .01), offset));
            setHover(null);
        }
        node.addEventListener("wheel", wheel, { passive: false });
        return () => node.removeEventListener("wheel", wheel);
    }, [area.width, area.height, gutter, view]);

    useLayoutEffect(() => {
        if (!full) return;
        const header = board.current?.closest(".account")?.querySelector("header");
        const previous = document.activeElement;
        if (header) header.inert = true;
        field.current?.focus({ preventScroll: true });
        function escape(event: globalThis.KeyboardEvent) {
            if (event.key === "Escape" && !event.defaultPrevented) setFull(false);
        }
        document.addEventListener("keydown", escape);
        return () => {
            document.removeEventListener("keydown", escape);
            if (header) header.inert = false;
            if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
        };
    }, [full]);

    function pick(event: PointerEvent<HTMLCanvasElement>) {
        const rect = event.currentTarget.getBoundingClientRect();
        const point = { x: event.clientX - rect.left - gutter, y: event.clientY - rect.top - gutter };
        if (point.x < 0 || point.y < 0 || point.y >= area.height) return null;
        return hitTest(grid, view, point);
    }

    function pointerMove(event: PointerEvent<HTMLCanvasElement>) {
        const start = drag.current;
        if (!start) {
            if (editable && !pan && event.pointerType !== "touch") {
                const hit = pick(event);
                if (hit?.index !== hover?.index || hit?.edge?.bit !== hover?.edge?.bit
                    || hit?.edge?.index !== hover?.edge?.index) setHover(hit);
            }
            return;
        }
        if (event.pointerId !== start.id) return;
        const dx = event.clientX - start.origin.x;
        const dy = event.clientY - start.origin.y;
        if (!start.moved && Math.hypot(dx, dy) < 5) return;
        start.moved = true;
        setHover(null);
        move({ x: start.view.x - dx / view.scale, y: start.view.y - dy / view.scale, scale: view.scale });
    }

    function pointerUp(event: PointerEvent<HTMLCanvasElement>) {
        const start = drag.current;
        if (!start || event.pointerId !== start.id) return;
        drag.current = null;
        if (start.moved || pan || !onChange) return;
        const hit = pick(event);
        if (!hit) return;
        if (hit.edge) onChange(toggleWall(grid, hit.edge));
        else onSelect(hit.index);
    }

    function keyDown(event: KeyboardEvent<HTMLCanvasElement>) {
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
        onSelect(index);
        const x = index % grid.width, y = screenRow(index, grid);
        if (x < view.left || x + 1 > view.left + view.cols || y < view.top || y + 1 > view.top + view.rows) {
            move({ x: x + .5, y: y + .5, scale: view.scale });
        }
    }

    return (
        <section className={"maze-board" + (full ? " maze-board--full" : "")} ref={board}>
            <div className="admin-panel board-main">
                <div className="board-tools">
                    {!full && <><span className="board-size" title={text.fieldSize}>
                        <Icon name="ruler" />{grid.width} × {grid.height}</span>
                        {tools}
                        <Tool name="pan" label={text.pan} pressed={pan} action={() => { setPan(!pan); setHover(null); }} />
                    </>}
                    {full && <Tool name="panel" pressed={panel} label={editable ? text.cellType : text.parameters}
                        action={() => setPanel(!panel)} />}
                    <div className="board-zoom">
                        <Tool name="minus" label={text.zoomOut} disabled={view.scale <= Math.min(12, view.fit)}
                            action={() => zoom(.8)} />
                        <button className="maze-button" type="button" aria-label={text.fit} title={text.fit}
                            onClick={() => move({ x: grid.width / 2, y: grid.height / 2, scale: view.fit })}>
                            {Math.round(view.scale / baseScale * 100)}%
                        </button>
                        <Tool name="plus" label={text.zoomIn} disabled={view.scale >= maxScale} action={() => zoom(1.25)} />
                    </div>
                    <Tool name={full ? "collapse" : "expand"} label={full ? text.collapse : text.fullscreen}
                        action={() => { setFull(!full); setPanel(false); setPan(false); setHover(null); }} />
                </div>
                <canvas className="board-field" tabIndex={0} ref={field}
                    aria-label={text.field + " · " + coordinates(selected, grid.width) + " · " + text.types[cell?.type ?? "EMPTY"]}
                    aria-description={editable ? text.keyboard : undefined}
                    style={{ cursor: !editable || pan ? "grab" : hover?.edge ? "crosshair" : "pointer" }}
                    onPointerDown={event => {
                        if (event.button !== 0 || !event.isPrimary) return;
                        event.currentTarget.setPointerCapture(event.pointerId);
                        drag.current = { origin: { x: event.clientX, y: event.clientY }, view, moved: false, id: event.pointerId };
                    }}
                    onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerLeave={() => setHover(null)}
                    onLostPointerCapture={() => { drag.current = null; }} onKeyDown={keyDown} />
            </div>
            {(!full || panel) && (
                <aside className="admin-panel board-side">
                    {children}
                    <MiniMap grid={grid} view={view} move={move} />
                </aside>
            )}
        </section>
    );
}
