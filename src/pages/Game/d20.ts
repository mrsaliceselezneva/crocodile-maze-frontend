// Правильный икосаэдр. Первая грань обращена к камере, остальные ищем по рёбрам длиной 2.
type Point = [number, number, number];
const phi = (1 + Math.sqrt(5)) / 2;
const vertices: Point[] = [];
for (const x of [1, -1]) for (const y of [phi, -phi]) {
    vertices.push([0, x, y], [y, 0, x], [x, y, 0]);
}
const edge = (a: Point, b: Point) => Math.abs(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) - 2) < 1e-6;
const faces: Point[] = [];
vertices.forEach((a, i) => vertices.forEach((b, j) => {
    if (i >= j || !edge(a, b)) return;
    vertices.forEach((c, k) => {
        if (j < k && edge(a, c) && edge(b, c)) faces.push([i, j, k]);
    });
}));

const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const up = (1 + phi) / 3;
const yAxis = vertices[0].map(v => (up - v) * Math.sqrt(3) / 2) as Point;
const xAxis = vertices[1].map((v, i) => (v - vertices[2][i]) / 2) as Point;
const mesh = vertices.map(p => [dot(p, xAxis), dot(p, yAxis), (p[0] + p[1] + p[2]) / Math.sqrt(3)] as Point);
const antipodes = vertices.map(([x, y, z]) => vertices.findIndex(p => p[0] === -x && p[1] === -y && p[2] === -z));
const oppositeFaces = faces.map(indices => faces.findIndex(face => indices.every(v => face.includes(antipodes[v]))));

// Противоположные грани в сумме дают 21. Результат всегда приходит с сервера.
export function faceValues(result: number) {
    const values: number[] = [];
    let next = 1;
    for (const [i, opposite] of oppositeFaces.entries()) {
        if (values[i]) continue;
        if (next === result || next === 21 - result) next++;
        const value = i === 0 ? result : next++;
        values[i] = value;
        values[opposite] = 21 - value;
    }
    return values;
}

export function projectDie(t: number) {
    const spin = (1 - t) ** 1.65;
    const pitch = spin * 10, yaw = spin * -7;
    const c = Math.cos(pitch), s = Math.sin(pitch), u = Math.cos(yaw), v = Math.sin(yaw);
    const rotated = mesh.map(([x, y, z]) => {
        const depth = y * s + z * c;
        return [x * u + depth * v, y * c - z * s, depth * u - x * v];
    });
    return faces.flatMap(([i, j, k], index) => {
        const [a, b, d] = [rotated[i], rotated[j], rotated[k]];
        const x = (a[0] + b[0] + d[0]) / 3;
        const y = (a[1] + b[1] + d[1]) / 3;
        const z = (a[2] + b[2] + d[2]) / 3;
        if (z <= 0) return [];
        const sign = (b[0] - d[0]) * (y - a[1]) > (b[1] - d[1]) * (x - a[0]) ? 1 : -1;
        const matrix = [(b[0] - d[0]) * sign / 2, (b[1] - d[1]) * sign / 2,
            (x - a[0]) * Math.sqrt(3) / 2, (y - a[1]) * Math.sqrt(3) / 2, x, y];
        return [{ index, matrix, light: Math.round(34 + z * 26 - y * 14 - x * 7),
            points: [a, b, d].map(p => p[0] + "," + p[1]).join(" ") }];
    });
}
