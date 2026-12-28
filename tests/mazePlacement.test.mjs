import assert from "node:assert/strict";
import { test } from "node:test";
import { mazes } from "../src/i18n/index.ts";
import { addObjects, emptyMaze, placementSpace, saveRequest, setCell } from "../src/pages/Admin/mazes/model.ts";
import { emptyCounts, objectTotal } from "../src/pages/Admin/mazes/objectCounts.ts";

const grid = {
    ...emptyMaze(4, 3), name: "Север", generation: "FULL", min_path: 3,
    walls: [0, 0, 0, 0, 2, 2, 2, 2, 0, 0, 0, 0],
    objects: [{ index: 0, type: "START" }, { index: 3, type: "FINISH" }, { index: 4, type: "CAMP" }],
    doors_enabled: true, doors: [{ a: 1, b: 2, key: 1, symbol: "SUN" }],
};

test("авторасстановка учитывает проходы, ключи и несохранённые правки", () => {
    const edited = setCell(grid, 6, "MERCHANT");
    const space = placementSpace(edited);
    assert.deepEqual(space.keys, [1]);
    assert.equal(space.count, 3);
    assert.deepEqual([...space.cells], [0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0]);
    const counts = { ...emptyCounts, monsters: [{ monster_id: 7, count: 1 }], mimics: [{ monster_id: 8, count: 2 }] };
    const rows = [
        { index: 2, type: "MONSTER", monster_id: 7 },
        { index: 5, type: "CHEST", monster_id: 8 }, { index: 7, type: "CHEST", monster_id: 8 },
    ];
    const next = addObjects(edited, space.cells, rows, objectTotal(counts));
    assert.deepEqual(next, { ...edited, objects: [...edited.objects, ...rows] });
    assert.equal(edited.objects.length, 4);
    assert.equal(placementSpace(next).error, mazes.noSpace);
    assert.deepEqual(saveRequest(next, "READY").body.objects, next.objects);
    assert.equal(objectTotal({ ...counts, camps: 3, merchants: 2 }), 8);
});

test("за финишем и в изолированных комнатах объекты не размещаются", () => {
    const maze = { ...emptyMaze(4, 2), walls: [2, 2, 2, 2, 0, 0, 0, 0],
        objects: [{ index: 0, type: "START" }, { index: 2, type: "FINISH" }] };
    const { cells } = placementSpace(maze);
    assert.deepEqual([...cells], [0, 1, 0, 0, 0, 0, 0, 0]);
    assert.equal(placementSpace(emptyMaze(3, 2)).error, mazes.noStart);
    assert.equal(placementSpace({ ...maze, walls: [3, ...maze.walls.slice(1)] }).error, mazes.unreachable);
    for (const index of [0, 2, 3, 6, 12]) {
        assert.throws(() => addObjects(maze, cells, [{ index, type: "CAMP" }], 1), { message: mazes.invalid });
    }
    assert.throws(() => addObjects(maze, cells, [], 1), { message: mazes.invalid });
    assert.throws(() => addObjects(maze, cells, [{ index: 1, type: "CHEST" }], 1), { message: mazes.invalid });
    assert.throws(() => addObjects(maze, cells, Array(2).fill({ index: 1, type: "CAMP" }), 2), { message: mazes.invalid });
});
