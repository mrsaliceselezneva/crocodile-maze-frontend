import assert from "node:assert/strict";
import { test } from "node:test";
import { mazes } from "../src/i18n/index.ts";
import {
    bindChests, canEditMaze, coordinates, edgeAt, emptyMaze, isEncounter, mazeActions, monsterForCell, readGrid, readMaze, readyError, saveRequest,
    setCell, toggleWall,
} from "../src/pages/Admin/mazes/model.ts";
import {
    edgeVelocity, hitTest, maxScale, panBy, sameTarget, screenRow, viewport, wheelPixels, zoomAt,
} from "../src/pages/Admin/mazes/geometry.ts";

const draft = {
    id: 8, revision: 3, code: "M-008", status: "DRAFT", path_length: null, can_edit: true,
    camps: 0, chests: 0, merchants: 0, monsters: [], mimics: [],
};

test("двери включаются по желанию, раскладку ключей определяет сервер", () => {
    const doors = [{ a: 2, b: 5, key: 3, symbol: "LEAF" }];
    const maze = readMaze({ ...emptyMaze(3, 2), ...draft, doors_enabled: true, doors });
    const { body } = saveRequest(maze, "DRAFT", maze);
    assert.equal(body.doors_enabled, true);
    assert.ok(!("doors" in body));
    assert.equal(saveRequest({ ...maze, doors_enabled: false }, "DRAFT", maze).body.doors_enabled, false);
    assert.deepEqual(toggleWall(maze, { index: 0, bit: 1 }).doors, []);
    assert.deepEqual(setCell(maze, 5, "FINISH").doors, []);
    assert.throws(() => readMaze({ ...maze, doors: [{ ...doors[0], key: 6 }] }), { message: mazes.invalid });
});

test("создатель читается с сервера, но не попадает в сохранение лабиринта", () => {
    const creator = { id: 7, username: "fox", first_name: "Иван", last_name: "Лис" };
    const data = { ...emptyMaze(3, 2), ...draft };
    for (const value of [creator, null, undefined]) {
        const maze = readMaze({ ...data, creator: value });
        assert.equal(maze.creator, value);
        assert.ok(!("creator" in saveRequest(maze, "DRAFT", maze).body));
    }
    for (const value of [0, "fox", {}, { ...creator, id: 0 }, { ...creator, username: "" }]) {
        assert.throws(() => readMaze({ ...data, creator: value }), { message: mazes.invalid });
    }
});

test("ручное создание позволяет сохранить неполный черновик и продолжить с его ревизии", () => {
    const empty = emptyMaze(3, 2);
    assert.deepEqual(empty.walls, [0, 0, 0, 0, 0, 0]);
    assert.equal(readyError(empty), mazes.noStart);
    const first = setCell(empty, 0, "START");
    assert.equal(readyError(first), mazes.noFinish);
    const request = saveRequest(first, "DRAFT");
    assert.deepEqual(request, { method: "POST", path: "mazes", body: { ...first, status: "DRAFT" } });
    const loaded = readMaze({ ...request.body, ...draft });
    const ready = setCell(setCell(loaded, 5, "FINISH"), 1, "CAMP");
    assert.equal(readyError(ready), undefined);
    assert.deepEqual(saveRequest(ready, "READY", loaded), {
        method: "PUT", path: "mazes/8", body: { ...first, objects: ready.objects, revision: 3, status: "READY" },
    });
});

test("используемую карту можно переименовать, просмотреть и скопировать", () => {
    assert.deepEqual(mazeActions.IN_USE, ["view", "rename", "copy"]);
    for (const status of ["DRAFT", "READY"]) {
        assert.deepEqual(mazeActions[status], ["view", "edit", "rename", "copy", "remove"]);
    }
});

test("чужой лабиринт доступен учителю только для просмотра при любом статусе", () => {
    const grid = setCell(setCell(emptyMaze(3, 2), 0, "START"), 5, "FINISH");
    for (const status of ["DRAFT", "READY", "IN_USE"]) {
        const row = readMaze({ ...grid, ...draft, status, path_length: 3, can_edit: false });
        assert.equal(canEditMaze(row), false);
        assert.equal(canEditMaze({ ...row, can_edit: true }), status !== "IN_USE");
        assert.throws(() => saveRequest(grid, "READY", row), { message: mazes.viewOnly });
        assert.throws(() => saveRequest(grid, "DRAFT", row), { message: mazes.viewOnly });
    }
    for (const can_edit of [null, undefined, 0, "true"]) {
        assert.throws(() => readMaze({ ...grid, ...draft, can_edit }), { message: mazes.invalid });
    }
});

test("готовая карта сохраняется под тем же кодом, а используемая защищена от изменений", () => {
    const grid = setCell(setCell(emptyMaze(3, 2), 0, "START"), 5, "FINISH");
    const original = readMaze({ ...grid, ...draft, status: "READY", path_length: 3 });
    const changed = setCell(grid, 1, "CAMP");
    for (const status of ["DRAFT", "READY"]) {
        assert.deepEqual(saveRequest(changed, status, original), {
            method: "PUT", path: "mazes/8", body: { ...changed, revision: 3, status },
        });
        assert.throws(() => saveRequest(changed, status, { ...original, status: "IN_USE" }), { message: mazes.readOnly });
    }
});

test("правка сгенерированной карты сохраняет параметры генерации и не меняет исходную заготовку", () => {
    for (const generation of ["QUICK", "FULL"]) {
        const objects = [{ index: 0, type: "START" }, { index: 5, type: "FINISH" }];
        if (generation === "FULL") objects.push({ index: 2, type: "MONSTER", monster_id: 7 });
        const grid = readGrid({ width: 3, height: 2, min_path: 3, generation, walls: [2, 2, 0, 0, 0, 0], objects });
        const original = structuredClone(grid);
        const changed = setCell(toggleWall(grid, edgeAt(grid, 1, "Up")), 2, "CHEST", 12);
        const { body } = saveRequest(changed, "READY");
        assert.equal(readyError(changed), undefined);
        assert.equal(body.min_path, 3);
        assert.equal(body.generation, generation);
        assert.deepEqual(body.objects.find(cell => cell.index === 2), { index: 2, type: "CHEST", monster_id: 12 });
        assert.deepEqual(body.walls, [2, 0, 0, 0, 0, 0]);
        assert.deepEqual(grid, original);
    }
});

test("карточка берёт характеристики выбранного вида по ID, в том числе при замене и отмене", () => {
    const guard = { id: 8, name: "Страж", kind: "MONSTER", health: 9, defense: 0, coins: 3,
        attacks: [{ effect: "DAMAGE", value: 4, speed: 2, description: "Укус" }] };
    const other = { ...guard, id: 9, health: 20 };
    const mimic = { ...guard, id: 10, kind: "MIMIC", drop_item_name: "Ключ", drop_chance: 35 };
    const catalog = [other, mimic, guard];
    const first = setCell(emptyMaze(3, 2), 1, "MONSTER", guard.id);
    const changed = setCell(first, 1, "MONSTER", other.id);
    const chest = setCell(changed, 1, "CHEST", mimic.id);
    const selected = grid => monsterForCell(grid.objects.find(cell => cell.index === 1), catalog);
    assert.equal(selected(first), guard);
    assert.equal(selected(changed), other);
    assert.equal(selected(chest), mimic);
    assert.equal(selected(first), guard);
    assert.equal(selected(setCell(chest, 1, "CAMP")), undefined);
    assert.equal(selected(setCell(chest, 1, "EMPTY")), undefined);
});

test("старый сундук, удалённый или сменивший тип монстр не показывают чужие статы", () => {
    const catalog = [{ id: 8, kind: "MONSTER" }, { id: 9, kind: "MIMIC" }];
    assert.equal(monsterForCell({ type: "CHEST", index: 0 }, catalog), undefined);
    assert.equal(monsterForCell({ type: "MONSTER", index: 0, monster_id: 7 }, catalog), undefined);
    assert.equal(monsterForCell({ type: "CHEST", index: 1, monster_id: 8 }, catalog), undefined);
    assert.equal(monsterForCell({ type: "MONSTER", index: 2, monster_id: 9 }, catalog), undefined);
});

test("сундук требует мимика, смена типа клетки сбрасывает предыдущую привязку", () => {
    const empty = emptyMaze(3, 2);
    for (const id of [undefined, null, 0, -1, 1.5, "12"]) {
        assert.throws(() => setCell(empty, 1, "CHEST", id), { message: mazes.chooseMimic });
        const cell = { index: 1, type: "CHEST", monster_id: id };
        assert.throws(() => readGrid({ ...empty, objects: [cell] }));
    }
    const chest = setCell(empty, 1, "CHEST", 12);
    assert.deepEqual(readGrid(chest).objects, [{ index: 1, type: "CHEST", monster_id: 12 }]);
    assert.equal(setCell(chest, 1, "CHEST", 12), chest);
    const replaced = setCell(chest, 1, "CHEST", 14);
    assert.equal(chest.objects[0].monster_id, 12);
    assert.equal(saveRequest(replaced, "DRAFT").body.objects[0].monster_id, 14);
    assert.deepEqual(setCell(replaced, 1, "MONSTER", 8).objects, [{ index: 1, type: "MONSTER", monster_id: 8 }]);
    assert.deepEqual(setCell(replaced, 1, "CAMP").objects, [{ index: 1, type: "CAMP" }]);
    assert.deepEqual(setCell(replaced, 1, "EMPTY"), empty);
});

test("старые сундуки читаются без подстановки, групповой выбор затрагивает только свободные", () => {
    const source = readMaze({
        ...emptyMaze(3, 2), ...draft, chests: 3,
        mimics: [{ monster_id: 15, name: "Мимик", count: 1 }],
        objects: [
            { index: 0, type: "CHEST" }, { index: 1, type: "CHEST", monster_id: 15 },
            { index: 2, type: "CHEST" }, { index: 3, type: "START" }, { index: 5, type: "FINISH" },
        ],
    });
    for (const status of ["DRAFT", "READY"]) {
        assert.throws(() => saveRequest(source, status, source), { message: mazes.unboundChests });
    }
    assert.throws(() => bindChests(source, 0));
    const fixed = bindChests(source, 19);
    const { body } = saveRequest(fixed, "READY", source);
    assert.deepEqual(body.objects.slice(0, 3).map(c => c.monster_id), [19, 15, 19]);
    assert.deepEqual(body.objects.slice(3), source.objects.slice(3));
    assert.equal(source.objects[0].monster_id, undefined);
    assert.equal(bindChests(fixed, 22), fixed);
    assert.throws(() => readMaze({ ...source, chests: 0 }));
    assert.throws(() => readMaze({ ...source, mimics: [{ monster_id: 0, name: "Мимик", count: 1 }] }));
});

test("стена общая для соседей, путь не перескакивает с конца строки в начало следующей", () => {
    const grid = setCell(setCell(emptyMaze(3, 2), 2, "START"), 3, "FINISH");
    assert.equal(edgeAt(grid, 2, "Right"), null);
    assert.equal(edgeAt(grid, 3, "Left"), null);
    assert.equal(edgeAt(grid, 1, "Down"), null);
    assert.equal(edgeAt(grid, 4, "Up"), null);
    const first = toggleWall(grid, edgeAt(grid, 2, "Left"));
    const closed = toggleWall(first, edgeAt(grid, 4, "Right"));
    assert.equal(readyError(closed), mazes.unreachable);
    assert.equal(readyError(toggleWall(closed, edgeAt(closed, 1, "Right"))), undefined);
    assert.deepEqual(toggleWall(closed, edgeAt(closed, 5, "Left")), first);
});

test("повторная установка старта или финиша переносит клетку, тип монстра можно заменить и убрать", () => {
    let grid = emptyMaze(3, 2);
    for (const [index, type] of [[0, "START"], [1, "FINISH"], [2, "START"], [3, "FINISH"]]) {
        grid = setCell(grid, index, type);
    }
    assert.deepEqual(grid.objects, [{ index: 2, type: "START" }, { index: 3, type: "FINISH" }]);
    assert.throws(() => setCell(grid, 1, "MONSTER"));
    const changed = setCell(setCell(grid, 1, "MONSTER", 8), 1, "MONSTER", 9);
    assert.deepEqual(changed.objects.at(-1), { index: 1, type: "MONSTER", monster_id: 9 });
    assert.deepEqual(setCell(changed, 1, "EMPTY"), grid);
});

test("редактор отвергает неверные размеры, внешние стены, неизвестные и дублирующиеся клетки", () => {
    const grid = emptyMaze(2, 2);
    const start = { index: 0, type: "START" };
    for (const patch of [
        emptyMaze(1, 2), emptyMaze(201, 2), { walls: [0] }, { walls: [4, 0, 0, 0] },
        { walls: [0, 1, 0, 0] }, { walls: [0, 0, 2, 0] }, { objects: [{ index: 4, type: "CHEST" }] },
        { objects: [start, { index: 1, type: "START" }] }, { objects: [start, { index: 0, type: "CAMP" }] },
        { objects: [{ index: 0, type: "MONSTER" }] }, { objects: [{ index: 0, type: "UNKNOWN" }] },
    ]) assert.throws(() => readGrid({ ...grid, ...patch }));
    for (const patch of [
        { revision: 0 }, { status: "READY" }, { generation: "QUICK", min_path: 4 }, { min_path: 1 },
    ]) assert.throws(() => readMaze({ ...grid, ...draft, ...patch }));
});

test("нумерация начинается снизу слева, нажатия с двух сторон грани выбирают одну стену", () => {
    const grid = emptyMaze(3, 2);
    const view = viewport(grid, { width: 120, height: 80 }, { x: 0, y: 0, scale: 40 });
    const at = (x, y) => hitTest(grid, view, { x, y });
    assert.equal(coordinates(0, 3), "1 · 1");
    assert.equal(coordinates(5, 3), "3 · 2");
    assert.equal(screenRow(0, grid), 1);
    assert.deepEqual(at(20, 60), { index: 0, edge: null });
    assert.deepEqual(at(100, 20), { index: 5, edge: null });
    for (const x of [39, 41]) assert.deepEqual(at(x, 60).edge, { index: 0, bit: 1 });
    for (const y of [39, 41]) assert.deepEqual(at(20, y).edge, { index: 0, bit: 2 });
    assert.equal(at(-1, 60), null);
    assert.equal(at(120, 60), null);
});

test("масштабирование большого поля удерживает клетку под курсором, масштаб ограничен", () => {
    const grid = emptyMaze(120, 80);
    const area = { width: 600, height: 400 };
    const view = viewport(grid, area, { x: 60, y: 40, scale: 20 });
    const offset = { x: 90, y: -70 };
    const pointer = { x: 390, y: 130 };
    const zoomed = viewport(grid, area, zoomAt(view, 60, offset));
    assert.deepEqual(hitTest(grid, view, pointer), hitTest(grid, zoomed, pointer));
    assert.equal(zoomAt(view, 1000, offset).scale, maxScale);
    assert.equal(zoomAt(view, 0, offset).scale, view.fit);
    const fit = viewport(grid, area, { x: 0, y: 0, scale: view.fit });
    assert.equal(fit.cols, grid.width);
    assert.equal(fit.rows, grid.height);
});

test("смахивание сохраняет обе оси трекпада, Shift с колесом сдвигает карту по горизонтали", () => {
    const area = { width: 600, height: 400 };
    const wheel = { deltaMode: 0, deltaX: 24.5, deltaY: -10, shiftKey: false };
    assert.deepEqual(wheelPixels(wheel, area), { x: 24.5, y: -10 });
    assert.deepEqual(wheelPixels({ ...wheel, deltaMode: 1, deltaX: 0, shiftKey: true }, area), { x: -160, y: 0 });
    assert.deepEqual(wheelPixels({ ...wheel, deltaMode: 2, deltaX: 0, deltaY: 1 }, area), { x: 0, y: 400 });
    const grid = { width: 120, height: 80 };
    const view = viewport(grid, area, { x: 60, y: 40, scale: 20 });
    const moved = panBy(grid, area, view, 25, -10);
    assert.equal(moved.x, 61.25);
    assert.equal(moved.y, 39.5);
    assert.equal(moved.scale, view.scale);
    const limit = panBy(grid, area, moved, -10000, 10000);
    assert.equal(limit.left, 0);
    assert.equal(limit.top + limit.rows, grid.height);
    assert.deepEqual(panBy(grid, area, limit, -1, 1), limit);
    const fit = viewport(grid, area, { ...view, scale: view.fit });
    assert.deepEqual(panBy(grid, area, fit, 30, -40), fit);
});

test("карта прокручивается со скоростью, зависящей от близости курсора к краю", () => {
    const speed = (x, y) => edgeVelocity({ x, y }, { width: 600, height: 400 });
    assert.deepEqual(speed(300, 180), { x: 0, y: 0 });
    assert.ok(speed(1, 200).x < speed(14, 200).x && speed(14, 200).x < 0);
    assert.ok(speed(590, 390).x > 0 && speed(590, 390).y > 0);
    assert.ok(speed(300, 2).y < 0);
});

test("при просмотре клик у границы выбирает объект, переход через границу отменяет выбор", () => {
    const grid = setCell(setCell(emptyMaze(3, 2), 0, "MONSTER", 8), 1, "CHEST", 9);
    const view = viewport(grid, { width: 120, height: 80 }, { x: 0, y: 0, scale: 40 });
    const at = x => hitTest(grid, view, { x, y: 60 }, false);
    assert.deepEqual(at(39), { index: 0, edge: null });
    assert.deepEqual(at(41), { index: 1, edge: null });
    assert.equal(sameTarget(at(32), at(34)), true);
    assert.equal(sameTarget(at(39), at(41)), false);
    assert.equal(at(-1), null);
    assert.ok(grid.objects.every(isEncounter));
    assert.ok(isEncounter({ index: 2, type: "CHEST" }));
    for (const type of ["START", "FINISH", "MERCHANT", "CAMP"]) {
        assert.equal(isEncounter({ index: 2, type }), false);
    }
    assert.equal(isEncounter(undefined), false);
});

test("нажатие мимо грани и отпускание на ней не считаются щелчком по стене", () => {
    const grid = emptyMaze(3, 2);
    const view = viewport(grid, { width: 120, height: 80 }, { x: 0, y: 0, scale: 40 });
    const at = (x, y) => hitTest(grid, view, { x, y });
    assert.equal(sameTarget(at(32, 60), at(34, 60)), false);
    assert.equal(sameTarget(at(39, 60), at(41, 60)), true);
    assert.equal(sameTarget(at(39, 42), at(38, 41)), false);
    assert.equal(sameTarget(null, at(39, 60)), false);
    assert.equal(sameTarget(at(20, 60), at(20, 60)), true);
});
