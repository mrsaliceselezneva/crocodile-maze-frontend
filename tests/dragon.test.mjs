import assert from "node:assert/strict";
import { test } from "node:test";
import { dragonProgress, treasureLevel } from "../src/pages/Posts/dragonProgress.ts";

test("дракон растёт по рекорду, путь до награды считается по текущей серии", () => {
    for (const [days, stage, bonus, next] of [[0, 0, "0,0", 30], [29, 0, "0,0", 30],
        [30, 1, "0,1", 90], [90, 2, "0,3", 180], [180, 3, "0,6", 365], [365, 4, "1,0", undefined]]) {
        const state = dragonProgress(days, days);
        assert.equal(state.stage, stage);
        assert.equal(state.bonus, bonus);
        assert.equal(state.goal, next);
    }
    assert.deepEqual(dragonProgress(2, 91), { stage: 2, best: 91, goal: 180, remaining: 178, bonus: "0,3" });
    assert.equal(dragonProgress(0, 400).remaining, 0);
});

test("сокровища зависят только от серии, после пропуска дракон остаётся взрослым", () => {
    for (const [level, days] of [1, 3, 7, 14, 30, 90, 180, 365].entries()) {
        assert.equal(treasureLevel(days - 1), level);
        assert.equal(treasureLevel(days), level + 1);
    }
    assert.equal(treasureLevel(0), 0);
    assert.equal(dragonProgress(0, 365).stage, 4);
});
