import assert from "node:assert/strict";
import { test } from "node:test";
import { faceValues, projectDie } from "../src/pages/Game/d20.ts";

test("на d20 всегда ровно 20 разных чисел, лицом к игроку выпадает результат сервера", () => {
    const landed = projectDie(1);
    const center = landed.find(({ matrix }) => Math.hypot(...matrix.slice(4)) < 1e-8);
    assert.ok(center);
    const all = Array.from({ length: 20 }, (_, i) => i + 1);
    for (const result of all) {
        const values = faceValues(result);
        assert.deepEqual([...values].sort((a, b) => a - b), all);
        assert.equal(values[center.index], result);
    }
});

test("у вращающегося кубика нет зеркальных чисел и невидимых граней поверх лицевых", () => {
    for (let frame = 0; frame <= 60; frame++) {
        const visible = projectDie(frame / 60);
        assert.equal(visible.length, 10);
        for (const { matrix: [a, b, c, d] } of visible) assert.ok(a * d - b * c > 0);
    }
});
