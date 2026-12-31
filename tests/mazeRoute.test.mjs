import assert from "node:assert/strict";
import { test } from "node:test";
import { mazes } from "../src/i18n/index.ts";
import { edgeAt, emptyMaze, setCell, toggleWall } from "../src/pages/Admin/mazes/model.ts";
import { editorRoute } from "../src/pages/Admin/mazes/route.ts";

function field(width, height, start, finish) {
    return setCell(setCell(emptyMaze(width, height), start, "START"), finish, "FINISH");
}

test("путь появляется после выбора старта и финиша и меняется при их переносе", () => {
    const empty = emptyMaze(3, 2);
    assert.equal(editorRoute(empty), mazes.noStart);
    const start = setCell(empty, 1, "START");
    assert.equal(editorRoute(start), mazes.noFinish);
    const grid = setCell(start, 2, "FINISH");
    assert.deepEqual(editorRoute(grid), [1, 2]);
    assert.deepEqual(editorRoute(setCell(grid, 3, "FINISH")), [1, 0, 3]);
    assert.equal(editorRoute(setCell(grid, 1, "EMPTY")), mazes.noStart);
});

test("после правки стены путь идёт в обход, при отмене возвращается кратчайший", () => {
    const grid = field(3, 2, 2, 3);
    assert.deepEqual(editorRoute(grid), [2, 1, 0, 3]);
    const edge = edgeAt(grid, 2, "Left");
    const detour = toggleWall(grid, edge);
    assert.deepEqual(editorRoute(detour), [2, 5, 4, 3]);
    const closed = toggleWall(detour, edgeAt(detour, 5, "Down"));
    assert.equal(editorRoute(closed), mazes.unreachable);
    assert.deepEqual(editorRoute(toggleWall(closed, edge)), [2, 1, 0, 3]);
});

test("маршрут учитывает ключи в тупиках, возвраты и двери в обоих направлениях", () => {
    const grid = {
        ...field(4, 2, 0, 3), walls: [0, 2, 0, 2, 1, 1, 1, 0], doors_enabled: true,
        doors: [{ a: 1, b: 0, key: 4, symbol: "SUN" }, { a: 2, b: 3, key: 6, symbol: "LEAF" }],
    };
    const original = structuredClone(grid);
    assert.deepEqual(editorRoute(grid), [0, 4, 0, 1, 2, 6, 2, 3]);
    assert.deepEqual(grid, original);
    assert.deepEqual(editorRoute({ ...grid, doors_enabled: false }), [0, 1, 2, 3]);
});

test("если ключ заперт за дверью, путь возможен только при наличии обхода", () => {
    const grid = { ...field(3, 2, 0, 2), doors_enabled: true, doors: [{ a: 0, b: 1, key: 1, symbol: "MOON" }] };
    assert.deepEqual(editorRoute(grid), [0, 3, 4, 5, 2]);
    assert.equal(editorRoute({ ...grid, walls: [2, 0, 0, 0, 0, 0] }), mazes.unreachableDoors);
});

test("длинный извилистый путь на поле 200 × 200 восстанавливается без рекурсии", () => {
    const grid = field(200, 200, 0, 39800);
    for (let row = 0; row < 199; row++) {
        grid.walls.fill(2, row * 200, (row + 1) * 200);
        grid.walls[row * 200 + (row % 2 ? 0 : 199)] = 0;
    }
    const route = editorRoute(grid);
    assert.equal(route.length, 40000);
    assert.deepEqual(route.slice(-3), [39802, 39801, 39800]);
});
