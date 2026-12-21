import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { initialDraft as createItem, categoryDefaults } from "../src/pages/Admin/items/model.ts";
import { initialDraft as createMonster } from "../src/pages/Admin/monsters/model.ts";

test("редакторы и карточки показывают выбор характеристик только для оружия и приёмов с уроном", async t => {
    const vite = await createServer({
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        cacheDir: "node_modules/.vite-catalog-test", optimizeDeps: { noDiscovery: true, include: [] },
    });
    t.after(() => vite.close());
    const component = async path => (await vite.ssrLoadModule(path)).default;
    const ItemFields = await component("/src/pages/Admin/items/ItemFields.tsx");
    const ItemCard = await component("/src/components/ItemCard/ItemCard.tsx");
    const MonsterFields = await component("/src/pages/Admin/monsters/MonsterFields.tsx");
    const MonsterCard = await component("/src/components/MonsterCard/MonsterCard.tsx");
    const render = (view, props) => renderToStaticMarkup(h(view, props));
    const allowed_stats = ["dexterity", "intellect"];
    const item = { ...createItem({ mode: "create" }), image: null, allowed_stats };
    const props = { errors: {}, userId: 1, disabled: false };
    const weapons = render(ItemFields, { ...props, values: item });
    assert.match(weapons, /id="item_allowed_stats"/);
    assert.equal(weapons.match(/type="checkbox"/g).length, 3);
    assert.equal(weapons.match(/checked=""/g).length, 2);
    assert.match(render(ItemCard, { item }), /Ловкость \/ Интеллект/);
    for (const category of ["ARMOR", "SHIELD", "CONSUMABLE"]) {
        const values = { ...item, category, ...categoryDefaults(category) };
        assert.doesNotMatch(render(ItemFields, { ...props, values }), /item_allowed_stats/);
        assert.doesNotMatch(render(ItemCard, { item: values }), /Характеристики атаки/);
    }

    const monster = { ...createMonster({ mode: "create" }), strength: 4, dexterity: 2, intellect: 5 };
    const action = monster.attacks[0];
    monster.attacks = [
        { ...action, effect: "DEFENSE", allowed_stats: [] },
        { ...action, effect: "POISON", allowed_stats },
        { ...action, effect: "HEAL", allowed_stats: [] },
    ];
    const form = render(MonsterFields, { ...props, values: monster, errors: { attacks_1_allowed_stats: "Выбери атрибут" } });
    assert.match(form, /Поведение/);
    for (const name of ["strength", "dexterity", "intellect"]) {
        const input = form.match(new RegExp('<input[^>]*id="monster_' + name + '"[^>]*>'))?.[0];
        assert.ok(input?.includes('min="1"') && input.includes('max="6"') && input.includes('value="' + monster[name] + '"'));
    }
    assert.doesNotMatch(form, /monster_attacks_[02]_allowed_stats/);
    assert.match(form, /aria-describedby="monster_attacks_1_allowed_stats_error"/);
    assert.match(form, /Выбери атрибут/);
    assert.equal(form.match(/checked=""/g).length, 2);
    for (const compact of [false, true]) {
        const card = render(MonsterCard, { monster, image: null, compact });
        assert.match(card, /Сила <b>4<\/b>/);
        assert.match(card, /Ловкость <b>2<\/b>/);
        assert.match(card, /Интеллект <b>5<\/b>/);
        assert.equal(card.match(/Ловкость \/ Интеллект/g).length, 1);
    }
});
