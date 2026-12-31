import { mazePaths } from "@/components/Controls/mazePaths";
import { doorSymbols } from "@/components/doorSymbols";
import { cellIcons, type MazeGrid, type MazeObject } from "./model";
import { screenRow, type Hit, type WindowRect } from "./geometry";
import { cellColors } from "./palette";

const symbols = new Map(Object.entries(cellIcons).map(([type, key]) => [type, new Path2D(mazePaths[key])]));
const moss = "#b9d68f";
const floor = "#3b4544";
const objectFloor = "#232d2c";

function symbol(ctx: CanvasRenderingContext2D, item: MazeObject, x: number, y: number, size: number) {
    ctx.save();
    const scale = size * .6 / 24;
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.translate(-12, -12);
    ctx.lineWidth = Math.max(2, 1 / scale);
    ctx.strokeStyle = cellColors[item.type];
    ctx.stroke(symbols.get(item.type)!);
    ctx.restore();
}

// Путь хранится в координатах клеток. При сдвиге и зуме меняется только
// преобразование холста. Оставляем просветы вокруг значков объектов.
export function routePath(grid: MazeGrid, route: number[]) {
    const occupied = new Set(grid.objects.map(cell => cell.index));
    const path = new Path2D();
    for (let i = 1; i < route.length; i++) {
        const from = route[i - 1], to = route[i];
        const x = from % grid.width + .5, y = screenRow(from, grid) + .5;
        const dx = to % grid.width - from % grid.width;
        const dy = screenRow(to, grid) - screenRow(from, grid);
        if (occupied.has(from)) path.moveTo(x + dx * .3, y + dy * .3);
        const length = occupied.has(to) ? .7 : 1;
        path.lineTo(x + dx * length, y + dy * length);
    }
    return path;
}

function drawRoute(ctx: CanvasRenderingContext2D, path: Path2D, dx: number, dy: number) {
    ctx.save();
    ctx.scale(dx, dy);
    const width = Math.max(.11, Math.min(.64, 1.6 / Math.min(dx, dy)));
    ctx.lineWidth = width * 1.65;
    ctx.strokeStyle = "#123e3c";
    ctx.stroke(path);
    ctx.lineWidth = width;
    ctx.strokeStyle = "#71f4d3";
    ctx.stroke(path);
    ctx.restore();
}

export function prepare(canvas: HTMLCanvasElement) {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
    }
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    return ctx;
}

// Рисуем только видимые строки и столбцы, независимо от размеров всей карты.
export function drawField(
    canvas: HTMLCanvasElement, grid: MazeGrid, objects: Map<number, MazeObject>, view: WindowRect,
    selected: number | null, hover: Hit | null, gutter: number, path?: Path2D,
) {
    const ctx = prepare(canvas);
    const { left, top, scale: s, cols, rows } = view;
    const x0 = Math.max(0, Math.floor(left) - 1);
    const y0 = Math.max(0, Math.floor(top));
    const x1 = Math.min(grid.width, Math.ceil(left + cols));
    const y1 = Math.min(grid.height, Math.ceil(top + rows) + 1);
    ctx.save();
    ctx.translate(gutter, gutter);
    ctx.beginPath();
    ctx.rect(0, 0, cols * s, rows * s);
    ctx.clip();
    ctx.translate(-left * s, -top * s);
    const pad = s * .13;
    const side = s - pad * 2;
    const neck = s * .31;
    for (let row = y0; row < y1; row++) {
        for (let col = x0; col < x1; col++) {
            const index = (grid.height - 1 - row) * grid.width + col;
            const x = col * s, y = row * s;
            const bits = grid.walls[index];
            ctx.fillStyle = floor;
            if (!(bits & 1) && col + 1 < grid.width) ctx.fillRect(x + s - pad - .5, y + neck, 2 * pad + 1, s - 2 * neck);
            if (!(bits & 2) && row > 0) ctx.fillRect(x + neck, y - pad - .5, s - 2 * neck, 2 * pad + 1);
            const item = objects.get(index);
            const active = selected === index;
            const hovered = hover?.index === index && !hover.edge;
            // У выбранного объекта меняется рамка, цвет значка остаётся таким же, как в легенде.
            if (item) ctx.fillStyle = s < 15 ? cellColors[item.type] : hovered && !active ? floor : objectFloor;
            else if (active) ctx.fillStyle = moss;
            else if (hovered) ctx.fillStyle = "#53614e";
            if (s >= 15) {
                ctx.beginPath();
                ctx.roundRect(x + pad, y + pad, side, side, Math.min(4, s * .09));
                ctx.fill();
                ctx.strokeStyle = active ? "#d4efad" : "#4b5553";
                ctx.lineWidth = active ? Math.min(3, s * .08) : .75;
                ctx.stroke();
                if (item) symbol(ctx, item, x + s / 2, y + s / 2, s);
            } else {
                // При обзоре всех 40 000 клеток достаточно меток без трансформаций и обводок.
                ctx.fillRect(x + pad, y + pad, side, side);
                if (active && item) {
                    ctx.strokeStyle = "#d4efad";
                    ctx.lineWidth = Math.min(1.5, s * .15);
                    ctx.strokeRect(x + pad, y + pad, side, side);
                }
            }
        }
    }
    if (path) drawRoute(ctx, path, s, s);
    if (grid.doors_enabled) for (const { a, b, key, symbol } of grid.doors ?? []) {
        const mark = doorSymbols[symbol];
        const x = ((a % grid.width + b % grid.width) / 2 + .5) * s;
        const y = ((screenRow(a, grid) + screenRow(b, grid)) / 2 + .5) * s;
        const shared = objects.has(key);
        const keyX = (key % grid.width + (shared ? .75 : .5)) * s;
        const keyY = (screenRow(key, grid) + (shared ? .25 : .5)) * s;
        // Плашка на ребре и круг на клетке ключа несут тот же знак, что и в игре.
        for (const door of [true, false]) {
            ctx.save();
            ctx.translate(door ? x : keyX, door ? y : keyY);
            const size = Math.max(3, (door ? .39 : shared ? .33 : .55) * s);
            ctx.scale(size / 32, size / 32);
            ctx.beginPath();
            ctx.roundRect(-16, -16, 32, 32, door ? 3 : 16);
            ctx.fillStyle = "#191c17";
            ctx.fill();
            ctx.strokeStyle = ctx.fillStyle = mark.color;
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.translate(-12, -12);
            ctx.fill(new Path2D(mark.path));
            ctx.restore();
        }
    }
    if (hover?.edge) {
        const { index, bit } = hover.edge;
        const x = index % grid.width * s;
        const y = screenRow(index, grid) * s;
        ctx.fillStyle = grid.walls[index] & bit ? "#ff8668da" : "#b9d68fcb";
        if (bit === 1) ctx.fillRect(x + s - pad, y + pad, 2 * pad, side);
        else ctx.fillRect(x + pad, y - pad, side, 2 * pad);
    }
    ctx.restore();
    if (!gutter) return;
    ctx.fillStyle = "#c0c9bd";
    ctx.font = '12px "Maze Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const step = Math.ceil(27 / s);
    const axisX = gutter / 2 + Math.max(0, -left * s);
    const axisY = gutter / 2 + Math.max(0, -top * s);
    for (let col = x0; col < x1; col++) {
        const x = (col - left + .5) * s;
        if (col % step === 0 && x >= 9 && x <= cols * s - 10) ctx.fillText(String(col + 1), gutter + x, axisY);
    }
    for (let row = y0; row < y1; row++) {
        const y = (row - top + .5) * s;
        if ((grid.height - row - 1) % step === 0 && y >= 7 && y <= rows * s - 7) {
            ctx.fillText(String(grid.height - row), axisX, gutter + y);
        }
    }
}

export function drawMini(canvas: HTMLCanvasElement, grid: MazeGrid, path?: Path2D) {
    const ctx = prepare(canvas);
    const dx = canvas.clientWidth / grid.width, dy = canvas.clientHeight / grid.height;
    ctx.fillStyle = floor;
    ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    // На небольшом пустом поле тонкая сетка помогает ориентироваться при переходе.
    if (Math.min(dx, dy) > 5) {
        ctx.fillStyle = "#303938";
        for (let x = 1; x < grid.width; x++) ctx.fillRect(x * dx, 0, 1, canvas.clientHeight);
        for (let y = 1; y < grid.height; y++) ctx.fillRect(0, y * dy, canvas.clientWidth, 1);
    }
    ctx.fillStyle = "#171e1d";
    for (let i = 0; i < grid.walls.length; i++) {
        const x = i % grid.width * dx, y = screenRow(i, grid) * dy;
        if (grid.walls[i] & 1) ctx.fillRect(x + dx - .5, y, 1, dy);
        if (grid.walls[i] & 2) ctx.fillRect(x, y, dx, 1);
    }
    if (path) drawRoute(ctx, path, dx, dy);
    const size = Math.min(dx, dy);
    const dot = Math.max(2, size * .6);
    const endpoints: MazeObject[] = [];
    for (const cell of grid.objects) {
        if (cell.type === "FINISH" || cell.type === "START") {
            endpoints.push(cell);
            continue;
        }
        const x = (cell.index % grid.width + .5) * dx, y = (screenRow(cell.index, grid) + .5) * dy;
        if (size >= 15) symbol(ctx, cell, x, y, size);
        else {
            ctx.fillStyle = cellColors[cell.type];
            ctx.fillRect(x - dot / 2, y - dot / 2, dot, dot);
        }
    }
    // Рисуем края маршрута последними, чтобы соседние объекты не перекрыли их на большой карте.
    for (const cell of endpoints) {
        const x = (cell.index % grid.width + .5) * dx, y = (screenRow(cell.index, grid) + .5) * dy;
        if (size >= 15) {
            symbol(ctx, cell, x, y, size);
            continue;
        }
        const cx = Math.max(3, Math.min(canvas.clientWidth - 3, x));
        const cy = Math.max(3, Math.min(canvas.clientHeight - 3, y));
        ctx.beginPath();
        if (cell.type === "START") ctx.arc(cx, cy, 5, 0, 2 * Math.PI);
        else ctx.rect(cx - 4.5, cy - 4.5, 9, 9);
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#151817";
        ctx.stroke();
        ctx.fillStyle = cellColors[cell.type];
        ctx.fill();
    }
}
