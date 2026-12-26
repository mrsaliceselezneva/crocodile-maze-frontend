import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { canPlay, spellBlocked } from "../src/pages/Game/model.ts";
import { automaticSpell, magicLabel, validMagic } from "../src/components/ItemCard/item.ts";

const drain = { id: 1, mana_cost: 2, magic_effect: "DRAIN", value: 2 };
const bone = { id: 2, mana_cost: 1, magic_effect: "BONE", value: 0 };
const raise = { id: 3, mana_cost: 5, magic_effect: "RAISE", value: 0 };
const hero = { spells: [drain, bone, raise], health: 3, mana: 5 };
const run = { started: true, fallen: true, hero };
const summon = { action: "RAISE", item_id: 3 };
const ent = { id: 4, mana_cost: 5, magic_effect: "ENT", value: 0 };
const wolf = { id: 5, mana_cost: 5, magic_effect: "WOLF", value: 0 };
const skeleton = { kind: "SKELETON", remaining: 2, attack: 3, defense: 2 };
const golem = { id: 6, mana_cost: 5, magic_effect: "GOLEM", value: 0 };
const forged = { id: 7, mana_cost: 0, magic_effect: "FORGED", value: 0 };
const banshee = { id: 8, mana_cost: 5, magic_effect: "BANSHEE", value: 0 };
const forge = { swords: [{ id: 31, name: "Клинок", value: 4 }], shields: [{ id: 32, name: "Щит", value: 2 }] };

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
    for (const patch of [{ spells: [] }, { mana: 4 }, { health: 1 }, { companion: skeleton }]) {
        assert.ok(!canPlay({ ...run, hero: { ...hero, ...patch } }, summon));
    }
});

test("друид призывает одного спутника без останков и крови, а отпускает вне боя", () => {
    for (const spell of [ent, wolf, golem]) {
        const command = { action: "SUMMON", item_id: spell.id };
        const druid = { ...hero, spells: [spell], health: 1 };
        const state = { ...run, fallen: false, hero: druid };
        const active = { ...state, hero: { ...druid, companion: { kind: spell.magic_effect } } };
        assert.ok(canPlay(state, command));
        assert.doesNotMatch(magicLabel(spell), /1 здоровье/);
        assert.ok(!canPlay(state, { action: "RAISE", item_id: spell.id }));
        assert.ok(!canPlay(run, { action: "SUMMON", item_id: raise.id }));
        assert.ok(!canPlay(active, command));
        assert.ok(canPlay(active, { action: "DISMISS" }));
        assert.ok(!canPlay(state, { action: "DISMISS" }));
        assert.ok(!canPlay({ ...state, hero: { ...druid, mana: 4 } }, command));
        for (const patch of [{ started: false }, { battle: {}, encounter: {} }, { closed: true },
            { camp_pending: true }, { respawn_pending: true }]) {
            assert.ok(!canPlay({ ...state, ...patch }, command));
            assert.ok(!canPlay({ ...active, ...patch }, { action: "DISMISS" }));
            assert.ok(!canPlay({ ...state, ...patch }, { action: "CAST", item_id: spell.id }));
        }
        assert.ok(!canPlay({ ...state, camping: true }, command));
    }
});

test("баньши призывают на месте победы, крик не требует оплаты, защита голема требует ману", () => {
    const mage = { ...hero, spells: [banshee], health: 1 };
    const summon = { action: "SUMMON", item_id: banshee.id };
    const state = { ...run, hero: mage, after_victory: true };
    assert.ok(canPlay(state, summon));
    assert.ok(!canPlay({ ...state, after_victory: false, event: "VICTORY" }, summon));
    assert.ok(!canPlay({ ...state, hero: { ...mage, mana: 4 } }, summon));
    const withAlly = (kind, mana, action) => canPlay({ ...state, battle: { remaining: 1 }, encounter: {},
        hero: { ...mage, mana, companion: { ...skeleton, kind } } }, { action });
    for (const kind of ["BANSHEE", "GOLEM", "FORGED"]) {
        assert.ok(withAlly(kind, 0, "COMPANION_ATTACK"));
        assert.equal(withAlly(kind, 0, "COMPANION_GUARD"), kind === "FORGED");
        assert.equal(withAlly(kind, 1, "COMPANION_GUARD"), kind !== "BANSHEE");
    }
});

test("для ковки нужны два доступных предмета и явное подтверждение, мана не нужна", () => {
    const mage = { ...hero, forge, mana: 0, spells: [forged, golem] };
    const state = { ...run, hero: mage };
    const command = { action: "FORGE", item_id: forged.id, sword_id: 31, shield_id: 32, confirmed: true };
    assert.match(magicLabel(forged), /не требует маны/);
    assert.ok(canPlay(state, command));
    for (const patch of [{ confirmed: false }, { confirmed: "true" }, { confirmed: undefined }, { sword_id: 30 },
        { shield_id: 31 }, { shield_id: 31, sword_id: 32 }, { item_id: golem.id }, { action: "SUMMON" }, { action: "RAISE" }]) {
        assert.ok(!canPlay(state, { ...command, ...patch }));
    }
    for (const patch of [{ companion: skeleton }, { spells: [] }, { forge: null }, { forge: { ...forge, swords: [] } }]) {
        assert.ok(!canPlay({ ...state, hero: { ...mage, ...patch } }, command));
    }
    for (const patch of [{ started: false }, { camping: true }, { battle: {}, encounter: {} }, { closed: true }]) {
        assert.ok(!canPlay({ ...state, ...patch }, command));
    }
});

test("действия спутника доступны в свой ход до окончания раунда и расходуют свой запас", () => {
    const squad = { members: [{ id: 3 }, { id: 4 }], turn_id: 3 };
    const fight = { ...run, battle: { remaining: 1 }, encounter: {}, squad };
    for (const kind of ["SKELETON", "ENT", "WOLF"]) {
        const companion = { ...skeleton, kind };
        for (const action of ["COMPANION_ATTACK", "COMPANION_GUARD"]) {
            const actor = { ...hero, companion };
            const state = { ...fight, hero: actor };
            const can = kind !== "WOLF" || action !== "COMPANION_GUARD";
            assert.equal(canPlay(state, { action }, 3), can);
            assert.equal(canPlay({ ...state, hero: { ...actor, health: 1 } }, { action }, 3), can && kind !== "SKELETON");
            assert.ok(!canPlay(state, { action }, 4));
            assert.ok(!canPlay({ ...run, hero: actor }, { action }, 3));
            assert.ok(!canPlay(fight, { action }, 3));
            const spent = { ...actor, companion: { ...companion, remaining: 0 } };
            assert.ok(!canPlay({ ...fight, hero: spent }, { action }, 3));
            assert.ok(canPlay({ ...fight, hero: spent }, { action: "END_TURN" }, 3));
        }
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

test("в палатке даже без шагов можно отпустить энта, но нельзя призвать нового компаньона", async t => {
    const { Summons } = await (await components(t))("Companions");
    const camping = { ...run, camping: true, steps: 0, hero: { ...hero, spells: [ent] } };
    const active = { ...camping, hero: { ...camping.hero, companion: { kind: "ENT" } } };
    assert.ok(canPlay(active, { action: "DISMISS" }));
    assert.match(renderToStaticMarkup(h(Summons, { run: active })), /Энт.*−1 шаг в день/);
    assert.ok(!canPlay(camping, { action: "SUMMON", item_id: ent.id }));
    assert.equal(renderToStaticMarkup(h(Summons, { run: camping })), "");
});

test("вне боя доступны свитки по ситуации, в бою видны действия, цена и запас спутника", async t => {
    const component = await components(t);
    const { Summons, BattleCompanion } = await component("Companions");
    const render = patch => renderToStaticMarkup(h(Summons, { run: { ...run, ...patch } }));
    assert.equal(render({ fallen: false }), "");
    assert.equal(render({ hero: { ...hero, spells: [bone] } }), "");
    assert.match(render({}), /Поднять скелета/);
    assert.match(render({ fallen: false, hero: { ...hero, spells: [raise, ent] } }), /Призвать энта/);
    assert.match(render({ hero: { ...hero, spells: [wolf] } }), /Призвать волка/);
    assert.match(render({ hero: { ...hero, spells: [raise, ent] } }), /Призвать компаньона/);
    assert.match(render({ hero: { ...hero, companion: skeleton } }), /Скелет.*−1 HP/);
    const necromancer = { ...hero, spells: [banshee] };
    assert.equal(render({ hero: necromancer }), "");
    assert.match(render({ hero: necromancer, after_victory: true }), /Призвать баньши/);
    assert.match(render({ hero: { ...hero, companion: { kind: "BANSHEE", daily_cost: 3 } } }), /Баньши.*−3 HP в день/);
    assert.match(render({ hero: { ...hero, spells: [forged], mana: 0, forge } }), /Создать Кованого/);
    const { default: Forge } = await component("Forge");
    const initial = renderToStaticMarkup(h(Forge, { spellId: forged.id, options: forge }));
    assert.match(initial, /Клинок.*Урон 4.*Щит.*Защита 2.*disabled.*Проверить выбор/);
    assert.doesNotMatch(initial, /checked|data-action="FORGE"/);
    const empty = renderToStaticMarkup(h(Forge, { spellId: forged.id, options: { swords: [], shields: [] } }));
    assert.match(empty, /Нет подходящего меча.*Нет подходящего щита/);
    const battle = patch => renderToStaticMarkup(h(BattleCompanion, { hero: { ...hero, companion: skeleton, ...patch } }));
    assert.match(battle({}), /Действия компаньона 2 \/ 2/);
    assert.match(battle({}), /COMPANION_ATTACK.*Атаковать · 3.*battle-card__blood/);
    assert.match(battle({}), /COMPANION_GUARD.*Прикрыть героя · \+2.*battle-card__blood/);
    assert.match(battle({ health: 1 }), /disabled.*Нужно хотя бы 2 здоровья/);
    assert.doesNotMatch(battle({ companion: { ...skeleton, kind: "WOLF" } }), /COMPANION_GUARD|battle-card__blood/);
    const cry = battle({ companion: { ...skeleton, kind: "BANSHEE" } });
    assert.doesNotMatch(cry, /COMPANION_GUARD|battle-card__blood/);
    assert.match(cry, /Крик/);
    assert.match(battle({ companion: { ...skeleton, kind: "GOLEM" }, mana: 0 }), /COMPANION_GUARD.*disabled.*Не хватает маны/);
    assert.doesNotMatch(battle({ companion: { ...skeleton, kind: "ENT" }, health: 1 }), /disabled|battle-card__blood/);
    assert.match(battle({ companion: { ...skeleton, remaining: 0 } }), /COMPANION_ATTACK.*disabled.*COMPANION_GUARD.*disabled/);
    const { default: DiceThrow } = await component("DiceThrow");
    const rolls = [{ side: "COMPANION", face: 14, target: 10, bonus: 2, damage: 2 }];
    assert.match(renderToStaticMarkup(h(DiceThrow, { rolls })), /Бросок компаньона/);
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
