import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { canPlay, spellBlocked } from "../src/pages/Game/model.ts";
import { automaticSpell, magicLabel, validMagic } from "../src/components/ItemCard/item.ts";

const drain = { id: 1, mana_cost: 2, magic_effect: "DRAIN", value: 2 };
const bone = { id: 2, mana_cost: 1, magic_effect: "BONE", value: 0 };
const raise = { id: 3, mana_cost: 1, magic_effect: "RAISE", value: 0 };
const hero = { spells: [drain, bone, raise], health: 3, mana: 2 };
const run = { started: true, fallen: true, hero };
const summon = { action: "RAISE", item_id: 3 };

test("некромантия расходует и здоровье, и ману, чары нельзя наложить на снаряжение", () => {
    for (const spell of hero.spells) {
        assert.equal(validMagic({ ...spell, category: "WEAPON" }), false);
        assert.equal(validMagic({ ...spell, category: "SPELL" }), true);
        assert.match(magicLabel(spell), /1 здоровье/);
        assert.equal(automaticSpell(spell.magic_effect), spell !== drain);
    }
    const fight = { ...run, battle: { remaining: 1 }, encounter: {} };
    for (const spell of hero.spells) {
        const command = { action: "CAST", item_id: spell.id };
        assert.equal(canPlay(fight, command), spell !== raise);
        for (const patch of [{ mana: 0 }, { health: 1 }]) {
            assert.equal(canPlay({ ...fight, hero: { ...hero, ...patch } }, command), false);
        }
    }
    assert.ok(spellBlocked(bone, hero, { hero_effects: ["BONE"] }));
    assert.ok(!spellBlocked(bone, hero, { hero_effects: ["ECHO"] }));
    assert.equal(canPlay(fight, summon), false);
});

test("подъём требует свою книгу, останки и свободного спутника", () => {
    assert.ok(canPlay(run, summon));
    assert.ok(!canPlay(run, { ...summon, item_id: 1 }));
    for (const patch of [{ started: false }, { fallen: false }, { camping: true }, { respawn_pending: true }]) {
        assert.ok(!canPlay({ ...run, ...patch }, summon));
    }
    for (const patch of [{ spells: [] }, { mana: 0 }, { health: 1 }, { skeleton_turns: 2 }]) {
        assert.ok(!canPlay({ ...run, hero: { ...hero, ...patch } }, summon));
    }
});

async function components(t) {
    const vite = await createServer({
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        cacheDir: "node_modules/.vite-necromancy-test", optimizeDeps: { noDiscovery: true, include: [] },
    });
    t.after(() => vite.close());
    return name => vite.ssrLoadModule("/src/pages/Game/" + name + ".tsx");
}

test("у останков отображаются цена призыва, причина недоступности и остаток ударов", async t => {
    const component = await components(t);
    const { RaiseSkeleton } = await component("Necromancy");
    const render = patch => renderToStaticMarkup(h(RaiseSkeleton, { run: { ...run, ...patch } }));
    assert.equal(render({ fallen: false }), "");
    assert.equal(render({ hero: { ...hero, spells: [bone] } }), "");
    assert.match(render({}), /data-action="RAISE".*Поднять скелета.*battle-card__blood/);
    assert.match(render({ hero: { ...hero, health: 1 } }), /disabled.*Нужно хотя бы 2 здоровья/);
    assert.match(render({ hero: { ...hero, skeleton_turns: 2 } }), /Осталось ударов 2/);
});

test("при полном поглощении урона кубик показывает блок щитом", async t => {
    const component = await components(t);
    const { default: DiceThrow } = await component("DiceThrow");
    const rolls = [{ side: "MONSTER", face: 18, bonus: 3, target: 12, damage: 0, dodged: false, absorbed: 2 }];
    const blocked = renderToStaticMarkup(h(DiceThrow, { rolls }));
    assert.match(blocked, /Костяной щит поглотил 2 ед. урона/);
    assert.doesNotMatch(blocked, /Промах/);
});

test("кубик показывает итоговый урон, снижение уклонением и поглощение щитом вместе", async t => {
    const component = await components(t);
    const { default: DiceThrow } = await component("DiceThrow");
    for (const damage of [0, 3]) {
        const rolls = [{ side: "MONSTER", face: 18, bonus: 3, target: 12, damage, dodged: true, reduced: 4, absorbed: 2 }];
        const html = renderToStaticMarkup(h(DiceThrow, { rolls }));
        assert.ok(html.includes("<strong>" + damage + " урона</strong>"));
        assert.match(html, /Уклонение сняло 4 урона.*Костяной щит поглотил 2 ед. урона/);
        assert.doesNotMatch(html, /Промах/);
    }
});
