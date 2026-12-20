import { mazePaths } from "@/components/Controls/mazePaths";
import { cellIcons, type MazeGrid, type MazeObject } from "./model";
import { screenRow, type Hit, type WindowRect } from "./geometry";

const symbols = new Map(Object.entries(cellIcons).map(([type, key]) => [type, new Path2D(mazePaths[key])]));
const moss = "#b9d68f";
const floor = "#3b4544";

function symbol(ctx: CanvasRenderingContext2D, item: MazeObject, size: number, active: boolean) {
    ctx.fillStyle = active ? "#1b2419" : moss;
    if (size < 11) {
        ctx.fillRect(-size * .3, -size * .3, size * .6, size * .6);
        return;
    }
    ctx.save();
    const scale = size * .56 / 24;
    ctx.scale(scale, scale);
    ctx.translate(-12, -12);
    ctx.lineWidth = 2;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke(symbols.get(item.type)!);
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
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    return ctx;
}

// Рисуем только видимые строки и столбцы, независимо от размеров всей карты.
export function drawField(
    canvas: HTMLCanvasElement, grid: MazeGrid, objects: Map<number, MazeObject>, view: WindowRect,
    selected: number | null, hover: Hit | null, gutter: number,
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
            const active = selected === index;
            if (active) ctx.fillStyle = moss;
            else if (hover?.index === index && !hover.edge) ctx.fillStyle = "#53614e";
            if (s >= 15) {
                ctx.beginPath();
                ctx.roundRect(x + pad, y + pad, side, side, Math.min(4, s * .09));
                ctx.fill();
                ctx.strokeStyle = active ? "#d4efad" : "#4b5553";
                ctx.lineWidth = .75;
                ctx.stroke();
            } else ctx.fillRect(x + pad, y + pad, side, side);
            const item = objects.get(index);
            if (item) {
                ctx.save();
                ctx.translate(x + s / 2, y + s / 2);
                symbol(ctx, item, s, active);
                ctx.restore();
            }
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

export function drawMini(canvas: HTMLCanvasElement, grid: MazeGrid) {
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
    for (const cell of grid.objects) {
        ctx.fillStyle = cell.type === "FINISH" || cell.type === "START" ? "#ecf9ac" : "#97b881";
        const dot = Math.max(2, Math.min(5, dx * .5));
        ctx.fillRect((cell.index % grid.width + .5) * dx - dot / 2, (screenRow(cell.index, grid) + .5) * dy - dot / 2, dot, dot);
    }
}
