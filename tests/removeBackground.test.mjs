import assert from "node:assert/strict";
import { test } from "node:test";
import { removeBackground } from "../src/pages/Admin/monsters/removeBackground.ts";

const white = [255, 255, 255, 255];
const ink = [30, 55, 17, 255];

function frame(width, height, background = white) {
    const data = new Uint8ClampedArray(width * height * 4);
    const at = (x, y) => (y * width + x) * 4;
    for (let i = 0; i < data.length; i += 4) data.set(background, i);
    return {
        data,
        set: (x, y, color) => data.set(color, at(x, y)),
        get: (x, y) => Array.from(data.subarray(at(x, y), at(x, y) + 4)),
        apply: (tolerance = 32, automatic = true) => removeBackground(data, width, height, tolerance, automatic),
    };
}

test("цвет фона определяется по краям, даже когда углы заняты рисунком", () => {
    const image = frame(17, 11, [96, 130, 170, 255]);
    for (const x of [0, 16]) {
        for (const y of [0, 10]) image.set(x, y, ink);
    }
    for (let y = 0; y < 11; y++) image.set(8, y, ink);
    image.set(15, 5, [101, 121, 164, 255]);
    assert.equal(image.apply(), "removed");
    for (const x of [0, 8, 16]) {
        for (const y of [0, 10]) assert.deepEqual(image.get(x, y), ink);
    }
    for (const x of [0, 7, 9, 15, 16]) assert.equal(image.get(x, 5)[3], 0);
    assert.deepEqual(image.get(8, 5), ink);
});

test("светлая деталь за контуром сохраняется даже при касании фона по диагонали", () => {
    const image = frame(7, 7);
    for (const [x, y] of [[2, 3], [3, 2], [4, 3], [3, 4]]) image.set(x, y, ink);
    assert.equal(image.apply(), "removed");
    assert.equal(image.get(2, 2)[3], 0);
    assert.deepEqual(image.get(3, 3), white);
    assert.deepEqual(image.get(3, 4), ink);
});

test("граница удаления задаётся расстоянием RGB, смягчение ограничено одним слоем", () => {
    const image = frame(11, 9);
    for (let y = 2; y <= 6; y++) {
        for (let x = 3; x <= 7; x++) image.set(x, y, ink);
    }
    const near = [232, 232, 232, 255];
    image.set(2, 4, [223, 255, 255, 255]);
    image.set(3, 4, near);
    image.set(4, 4, near);
    assert.equal(image.apply(), "removed");
    assert.equal(image.get(2, 4)[3], 0);
    const [red, , , alpha] = image.get(3, 4);
    assert.ok(alpha > 0 && alpha < 255);
    assert.ok(red < near[0]);
    assert.deepEqual(image.get(4, 4), near);
    assert.deepEqual(image.get(5, 4), ink);
});

test("пёстрый край требует ручного выбора, отказ сохраняет исходные байты", () => {
    const image = frame(16, 8);
    for (let y = 0; y < 8; y++) {
        for (let x = 10; x < 16; x++) image.set(x, y, ink);
    }
    const original = image.data.slice();
    assert.equal(image.apply(), "complex");
    assert.deepEqual(image.data, original);
    assert.equal(image.apply(32, false), "removed");
    assert.equal(image.get(6, 4)[3], 0);
    assert.deepEqual(image.get(12, 4), ink);
});

test("полное и почти полное удаление не меняет ни одного пикселя", () => {
    const image = frame(100, 100);
    for (const color of [white, ink]) {
        image.set(40, 42, color);
        const original = image.data.slice();
        assert.equal(image.apply(100, false), "empty");
        assert.deepEqual(image.data, original);
    }
    assert.equal(removeBackground(new Uint8ClampedArray(), 0, 0, 32, true), "empty");
});

test("едва видимая кромка сама по себе не считается готовым рисунком", () => {
    const image = frame(20, 20);
    for (let x = 2; x < 18; x++) image.set(x, 8, [223, 254, 255, 255]);
    const original = image.data.slice();
    assert.equal(image.apply(), "empty");
    assert.deepEqual(image.data, original);
});

test("любая исходная прозрачность сохраняется в обоих режимах", () => {
    for (const alpha of [0, 128, 254]) {
        const image = frame(10, 10);
        image.set(8, 8, ink);
        image.set(4, 5, [20, 25, 30, alpha]);
        const original = image.data.slice();
        assert.equal(image.apply(), "transparent");
        assert.equal(image.apply(70, false), "transparent");
        assert.deepEqual(image.data, original);
    }
});

test("длинные проходы обходятся без рекурсии, повторная обработка пропускается", () => {
    const image = frame(4096, 8);
    for (let x = 0; x < 4096; x++) image.set(x, 4, ink);
    assert.equal(image.apply(1), "removed");
    assert.equal(image.get(4095, 3)[3], 0);
    assert.equal(image.get(0, 5)[3], 0);
    const processed = image.data.slice();
    assert.equal(image.apply(), "transparent");
    assert.deepEqual(image.data, processed);
});
