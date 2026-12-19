import assert from "node:assert/strict";
import { test } from "node:test";
import { avatarOptions, isAvatar } from "../src/api/avatar.ts";
import { frameStyle } from "../src/components/DiceAvatar/frameStyle.ts";
import { faces } from "../src/components/DiceAvatar/geometry.ts";
import { palettes } from "../src/components/DiceAvatar/palettes.ts";

const owner = { dice_type: "D20", color: "moss", accessory: "wizard_beard", frame: "moss" };

test("рамка зависит только от поля frame, зелёный К20 с бородой допускает и золото", () => {
    assert.ok(isAvatar(owner));
    for (const frame of ["gold", "ice", "fire", "vine", "stone", "stars", "moss"]) {
        assert.ok(isAvatar({ ...owner, frame }));
        assert.equal(frameStyle(frame), frame);
    }
});

test("прежние коды сохраняют рисунки, очки с бронзой не дают моховую рамку", () => {
    assert.ok(isAvatar({ ...owner, accessory: "round_glasses", frame: "bronze" }));
    assert.ok(isAvatar({ ...owner, accessory: "curled_mustache", frame: "amber" }));
    assert.equal(frameStyle("bronze"), "gold");
    assert.equal(frameStyle("amber"), "stone");
});

test("все сочетания четырёх характеристик независимы, у каждой грани есть цвет", () => {
    for (const dice_type of avatarOptions.dice_type) {
        for (const color of avatarOptions.color) {
            for (const [tone] of faces[dice_type]) {
                if (tone !== "light") assert.match(palettes[color][tone], /^#[a-f0-9]{6}$/i);
            }
            for (const accessory of avatarOptions.accessory) {
                for (const frame of avatarOptions.frame) {
                    assert.ok(isAvatar({ dice_type, color, accessory, frame }));
                }
            }
        }
    }
});

test("нет аватара, пропущено поле, неизвестный код или несколько аксессуаров — заглушка", () => {
    for (const value of [undefined, null, {}, "D20", { ...owner, accessory: ["crown", "flower"] }]) {
        assert.equal(isAvatar(value), false);
    }
    for (const key of Object.keys(owner)) {
        const part = { ...owner };
        delete part[key];
        assert.equal(isAvatar(part), false);
        assert.equal(isAvatar({ ...owner, [key]: "other" }), false);
    }
});
