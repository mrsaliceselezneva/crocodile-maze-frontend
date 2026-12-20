import { edgeAt, type Edge, type MazeGrid, type Direction } from "./model.ts";

export type Point = { x: number; y: number };
export type Size = { width: number; height: number };
export type View = Point & { scale: number };
export type Hit = { index: number; edge: Edge | null };
export const baseScale = 24;
export const maxScale = 90;

// Внутри окна ось Y направлена вниз. Нумерацию клеток переводим в игровую
// систему только на границе между экраном и моделью.
export function screenRow(index: number, grid: Size) {
    return grid.height - 1 - Math.floor(index / grid.width);
}

export function viewport(grid: Size, area: Size, view: View) {
    const fit = Math.min(maxScale, area.width / grid.width, area.height / grid.height);
    const scale = Math.max(Math.min(fit, 12), Math.min(maxScale, view.scale));
    const cols = area.width / scale;
    const rows = area.height / scale;
    const left = cols >= grid.width ? (grid.width - cols) / 2 : Math.max(0, Math.min(grid.width - cols, view.x - cols / 2));
    const top = rows >= grid.height ? (grid.height - rows) / 2 : Math.max(0, Math.min(grid.height - rows, view.y - rows / 2));
    return { left, top, cols, rows, fit, scale, x: left + cols / 2, y: top + rows / 2 };
}

export type WindowRect = ReturnType<typeof viewport>;

export function hitTest(grid: MazeGrid, view: WindowRect, point: Point, editWalls = true): Hit | null {
    const x = view.left + point.x / view.scale;
    const y = view.top + point.y / view.scale;
    const col = Math.floor(x);
    const row = Math.floor(y);
    if (col < 0 || col >= grid.width || row < 0 || row >= grid.height) return null;
    const index = (grid.height - 1 - row) * grid.width + col;
    // В просмотре вся клетка принадлежит объекту, включая область у границы.
    if (!editWalls) return { index, edge: null };
    const dx = x - col - .5;
    const dy = y - row - .5;
    const side: Direction = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "Right" : "Left") : (dy > 0 ? "Down" : "Up");
    const nearEdge = (.5 - Math.max(Math.abs(dx), Math.abs(dy))) * view.scale <= Math.min(9, .18 * view.scale);
    return { index, edge: nearEdge ? edgeAt(grid, index, side) : null };
}

export function zoomAt(view: WindowRect, target: number, offset: Point): View {
    const scale = Math.min(maxScale, Math.max(Math.min(12, view.fit), target));
    const shift = 1 / view.scale - 1 / scale;
    return { x: view.x + offset.x * shift, y: view.y + offset.y * shift, scale };
}

// Трекпад отдаёт пиксели по обеим осям, мышь может передавать строки или страницы.
export function wheelPixels(event: Pick<WheelEvent, "deltaMode" | "deltaX" | "deltaY" | "shiftKey">, area: Size): Point {
    const { deltaMode, deltaX, deltaY, shiftKey } = event;
    const horizontal = shiftKey && !deltaX;
    const unit = (size: number) => deltaMode === 2 ? size : deltaMode === 1 ? 16 : 1;
    return {
        x: (horizontal ? deltaY : deltaX) * unit(area.width),
        y: (horizontal ? 0 : deltaY) * unit(area.height),
    };
}

// Расстояние от курсора до края задаёт скорость в пикселях в секунду.
export function edgeVelocity(point: Point, size: Size): Point {
    function speed(position: number, length: number) {
        const band = Math.min(30, length / 4);
        if (band <= 0 || position < 0 || position >= length) return 0;
        const distance = Math.min(position, length - position);
        if (distance >= band) return 0;
        return (position < length / 2 ? -480 : 480) * (1 - distance / band);
    }
    return { x: speed(point.x, size.width), y: speed(point.y, size.height) };
}

export function panBy(grid: Size, area: Size, view: WindowRect, dx: number, dy: number) {
    return viewport(grid, area, { x: view.x + dx / view.scale, y: view.y + dy / view.scale, scale: view.scale });
}

// Одна грань принадлежит двум клеткам. Сравниваем саму стену, даже если
// курсор за время щелчка сместился на пиксель в соседнюю клетку.
export function sameTarget(down: Hit | null, up: Hit | null) {
    if (!down || !up) return false;
    if (!down.edge && !up.edge) return down.index === up.index;
    return down.edge?.index === up.edge?.index && down.edge?.bit === up.edge?.bit;
}
