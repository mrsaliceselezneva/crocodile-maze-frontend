import assert from "node:assert/strict";
import { test } from "node:test";
import {
    blend, chooseGesture, dieTransform, durations, eyeTransform, idlePose, rest, trackingPose,
} from "../src/components/DiceAvatar/motion.ts";

test("взгляд точнее реагирует вблизи центра, амплитуда ограничена на всей странице", () => {
    assert.deepEqual(trackingPose(0, 0), rest);
    for (const [dx, dy] of [[35, 40], [-40, 510], [4000, -3000], [-5, -12]]) {
        const pose = trackingPose(dx, dy);
        assert.equal(Math.sign(pose.x), Math.sign(dx));
        assert.equal(Math.sign(pose.y), Math.sign(dy));
        assert.ok(Math.abs(pose.gazeX) > Math.abs(pose.x));
        assert.ok(Math.abs(pose.gazeY) > Math.abs(pose.y));
        assert.ok(Math.hypot(pose.gazeX, pose.gazeY) <= 1);
    }
});

test("шесть движений начинаются и заканчиваются в покое", () => {
    for (const gesture of Object.keys(durations)) {
        for (const direction of [-1, 1]) {
            assert.equal(idlePose(gesture, 0, direction), rest);
            assert.notDeepEqual(idlePose(gesture, .3, direction), rest);
            assert.equal(idlePose(gesture, 1, direction), rest);
        }
    }
    const blink = idlePose("blink", .5, 1);
    assert.ok(blink.open < .1);
    assert.equal(dieTransform(blink), "");
    assert.notEqual(eyeTransform(blink), "");
    assert.ok(idlePose("hop", .5, 1).lift > 0);
    assert.ok(idlePose("glance", .3, 1).gazeX * idlePose("glance", .7, 1).gazeX < 0);
});

test("оборот не повторяется подряд, прерывание идёт по короткой дуге", () => {
    for (const gesture of Object.keys(durations)) assert.notEqual(chooseGesture(gesture), gesture);
    for (const direction of [-1, 1]) {
        assert.equal(idlePose("spin", .5, direction).roll, 180 * direction);
        const spinning = idlePose("spin", .95, direction);
        assert.ok(direction * spinning.roll > 355);
        const halfway = blend(spinning, rest, .5, .5);
        assert.ok(Math.abs(halfway.roll) < 3);
    }
});

test("по завершении перехода не остаётся ни наклона, ни смещения глаз", () => {
    let pose = trackingPose(-600, 450);
    for (let step = 0; step < 60; step++) pose = blend(pose, rest, .82, .7);
    assert.equal(pose, rest);
    assert.equal(dieTransform(pose), "");
    assert.equal(eyeTransform(pose), "");
});
