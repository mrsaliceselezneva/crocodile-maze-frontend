import assert from "node:assert/strict";
import { test } from "node:test";
import { prepareTorch } from "../src/components/TorchArt/wall.ts";

test("факел колышется только над чашей и не накапливает искажения", () => {
    const width = 32, height = 60;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
        data.set([242, 129, 31, 255], (y * width + 16) * 4);
    }
    const ctx = {
        drawImage() {},
        getImageData: () => ({ data, width, height }),
        putImageData(frame, left, top) {
            assert.deepEqual([left, top, frame.width, frame.height], [24, 10, 32, 60]);
        },
    };
    const draw = prepareTorch(ctx, {}, { x: 40, top: 10, base: 70, radius: 16 });
    const tip = () => data.slice(10 * width * 4, 11 * width * 4);
    draw(0);
    const first = data.slice();
    const start = tip();
    draw(0.7);
    assert.notDeepEqual(tip(), start);
    draw(0);
    assert.deepEqual(data, first);
});
