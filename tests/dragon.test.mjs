import assert from "node:assert/strict";
import { test } from "node:test";
import { dragonProgress, treasureLevel } from "../src/pages/Posts/dragonProgress.ts";

test("стадия дракона определяется рекордом с учётом текущей серии", () => {
    for (const [days, stage] of [[0, 0], [29, 0], [30, 1], [89, 1], [90, 2],
        [179, 2], [180, 3], [364, 3], [365, 4], [400, 4]]) {
        assert.deepEqual(dragonProgress(days, days), { stage, best: days });
        assert.deepEqual(dragonProgress(0, days), { stage, best: days });
        assert.deepEqual(dragonProgress(days, 0), { stage, best: days });
    }
});

test("сокровища зависят только от серии, после пропуска дракон остаётся взрослым", () => {
    for (let day = 0; day <= 7; day++) assert.equal(treasureLevel(day), day);
    assert.equal(treasureLevel(8), 7);
    assert.equal(treasureLevel(365), 7);
    assert.equal(dragonProgress(0, 365).stage, 4);
});
