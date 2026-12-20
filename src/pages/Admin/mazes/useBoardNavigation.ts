import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import {
    edgeVelocity, hitTest, panBy, sameTarget, viewport, wheelPixels, zoomAt,
    type Hit, type Point, type Size, type View, type WindowRect,
} from "./geometry";
import type { MazeGrid } from "./model";

type Options = {
    field: RefObject<HTMLCanvasElement | null>;
    grid: MazeGrid;
    view: WindowRect;
    area: Size;
    gutter: number;
    editWalls: boolean;
    move: (view: View) => void;
    onPick?: (hit: Hit) => void;
};
type BoardPointer = PointerEvent<HTMLCanvasElement>;
type Drag = { origin: Point; view: WindowRect; moved: boolean; id: number; hit: Hit | null };

const dragThreshold = 3;
const afterScroll = 240;
const edgeDelay = 200;

export function useBoardNavigation({ field, grid, view, area, gutter, editWalls, move, onPick }: Options) {
    const [hover, setHover] = useState<Hit | null>(null);
    const drag = useRef<Drag | null>(null);
    const blockedUntil = useRef(0);
    const frame = useRef<number | null>(null);
    const velocity = useRef<Point>({ x: 0, y: 0 });
    // Несколько событий трекпада могут прийти до очередной отрисовки React.
    const current = useRef(view);
    useLayoutEffect(() => { current.current = view; });

    const stopEdge = useCallback(() => {
        if (frame.current !== null) cancelAnimationFrame(frame.current);
        frame.current = null;
    }, []);

    function protect() {
        blockedUntil.current = performance.now() + afterScroll;
        setHover(null);
    }

    function scroll(dx: number, dy: number) {
        const before = current.current;
        const next = panBy(grid, area, before, dx, dy);
        if (next.x === before.x && next.y === before.y) return false;
        current.current = next;
        move(next);
        return true;
    }

    const wheel = useEffectEvent((event: WheelEvent) => {
        stopEdge();
        drag.current = null;
        protect();
        if (event.ctrlKey || event.metaKey) {
            event.preventDefault();
            const rect = field.current!.getBoundingClientRect();
            const offset = {
                x: event.clientX - rect.left - gutter - area.width / 2,
                y: event.clientY - rect.top - gutter - area.height / 2,
            };
            const before = current.current;
            const zoom = zoomAt(before, before.scale * Math.exp(-event.deltaY * .01), offset);
            current.current = viewport(grid, area, zoom);
            move(current.current);
            return;
        }
        const { x, y } = wheelPixels(event, area);
        if ((x && view.cols < grid.width) || (y && view.rows < grid.height)) {
            event.preventDefault();
            scroll(x, y);
        }
    });

    useEffect(() => {
        const node = field.current!;
        const handleWheel = (event: WheelEvent) => wheel(event);
        function cancel() {
            stopEdge();
            drag.current = null;
        }
        node.addEventListener("wheel", handleWheel, { passive: false });
        window.addEventListener("blur", cancel);
        document.addEventListener("visibilitychange", cancel);
        return () => {
            cancel();
            node.removeEventListener("wheel", handleWheel);
            window.removeEventListener("blur", cancel);
            document.removeEventListener("visibilitychange", cancel);
        };
    }, [field, stopEdge, area.width, area.height, gutter]);

    function followEdge(event: BoardPointer) {
        const rect = event.currentTarget.getBoundingClientRect();
        const left = Math.max(0, rect.left), top = Math.max(0, rect.top);
        const speed = edgeVelocity({ x: event.clientX - left, y: event.clientY - top }, {
            width: Math.min(innerWidth, rect.right) - left,
            height: Math.min(innerHeight, rect.bottom) - top,
        });
        velocity.current = speed;
        if (!speed.x && !speed.y) return stopEdge();
        if (frame.current !== null) return;

        // Курсор может просто пересекать край по пути к панели инструментов.
        let previous = performance.now() + edgeDelay;
        function tick(time: number) {
            if (time > previous) {
                const dt = Math.min(40, time - previous) / 1000;
                previous = time;
                if (!scroll(velocity.current.x * dt, velocity.current.y * dt)) return stopEdge();
                protect();
            }
            frame.current = requestAnimationFrame(tick);
        }
        frame.current = requestAnimationFrame(tick);
    }

    function pick(event: BoardPointer) {
        if (!onPick || performance.now() < blockedUntil.current) return null;
        const rect = event.currentTarget.getBoundingClientRect();
        const point = { x: event.clientX - rect.left - gutter, y: event.clientY - rect.top - gutter };
        if (point.x < 0 || point.y < 0 || point.x >= area.width || point.y >= area.height) return null;
        return hitTest(grid, current.current, point, editWalls);
    }

    function pointerDown(event: BoardPointer) {
        stopEdge();
        if (event.button !== 0 || !event.isPrimary || drag.current) {
            drag.current = null;
            return;
        }
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = {
            origin: { x: event.clientX, y: event.clientY }, id: event.pointerId,
            moved: false, hit: pick(event), view: current.current,
        };
    }

    function pointerMove(event: BoardPointer) {
        const start = drag.current;
        if (!start) {
            if (event.pointerType === "mouse" && !event.buttons) followEdge(event);
            if (onPick && event.pointerType !== "touch" && !event.buttons) {
                const hit = pick(event);
                if (hit?.index !== hover?.index || !sameTarget(hover, hit)) setHover(hit);
            }
            return;
        }
        if (event.pointerId !== start.id) return;
        const dx = event.clientX - start.origin.x;
        const dy = event.clientY - start.origin.y;
        if (!start.moved && Math.hypot(dx, dy) < dragThreshold) return;
        start.moved = true;
        setHover(null);
        move(panBy(grid, area, start.view, -dx, -dy));
    }

    function pointerUp(event: BoardPointer) {
        const start = drag.current;
        if (!start || event.pointerId !== start.id) return;
        drag.current = null;
        const distance = Math.hypot(event.clientX - start.origin.x, event.clientY - start.origin.y);
        if (start.moved || distance >= dragThreshold) return protect();
        const hit = pick(event);
        if (hit && sameTarget(start.hit, hit)) onPick?.(hit);
    }

    function cancelDrag(event: BoardPointer) {
        if (drag.current?.id === event.pointerId) drag.current = null;
    }

    return {
        hover, setHover,
        handlers: {
            onPointerDown: pointerDown, onPointerMove: pointerMove, onPointerUp: pointerUp,
            onPointerCancel: cancelDrag, onLostPointerCapture: cancelDrag,
            onPointerLeave: () => { stopEdge(); setHover(null); },
        },
    };
}
