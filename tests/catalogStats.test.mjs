import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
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
    const MazeMonsterCard = await component("/src/pages/Admin/mazes/MazeMonsterCard.tsx");
    const render = (view, props) => renderToStaticMarkup(h(view, props));
    const allowed_stats = ["dexterity", "intellect"];
    const item = { ...createItem({ mode: "create" }), image: null, allowed_stats, damage: 2_147_483_647 };
    const props = { errors: {}, userId: 1, disabled: false };
    const weapons = render(ItemFields, { ...props, values: item });
    assert.match(weapons, /id="item_allowed_stats"/);
    assert.equal(weapons.match(/type="checkbox"/g).length, 3);
    assert.equal(weapons.match(/checked=""/g).length, 2);
    assert.match(render(ItemCard, { item }), /Ловкость \/ Интеллект/);
    assert.match(weapons, /id="item_damage"[^>]*value="2147483647"/);
    assert.match(render(ItemCard, { item }), /<dd>2147483647<\/dd>/);
    for (const category of ["ARMOR", "SHIELD"]) {
        const values = { ...item, category, ...categoryDefaults(category) };
        assert.doesNotMatch(render(ItemFields, { ...props, values }), /item_allowed_stats/);
        assert.doesNotMatch(render(ItemCard, { item: values }), /Характеристики атаки/);
    }

    const spell = { ...item, category: "SPELL", ...categoryDefaults("SPELL"), magic_effect: "COLD" };
    const spellFields = render(ItemFields, { ...props, values: spell });
    assert.doesNotMatch(spellFields, /item_allowed_stats|Добавить эффект/);
    assert.match(spellFields, /item_magic_effect/);
    assert.match(spellFields, /item_mana_cost/);
    assert.doesNotMatch(weapons, /item_mana_cost/);
    const scroll = render(ItemCard, { item: spell });
    assert.match(scroll, /Интеллект/);
    assert.match(scroll, /Холод · Мана −1/);
    assert.match(scroll, /Ловкость −2/);

    const star = { ...spell, magic_effect: "GUIDANCE", mana_cost: 5, damage: 0, size: "LARGE", rarity: "LEGENDARY" };
    const starFields = render(ItemFields, { ...props, values: star });
    assert.match(starFields, /id="item_rarity"[^>]*disabled=""[^>]*><span>Легендарный/);
    assert.match(starFields, /id="item_size"[^>]*disabled=""[^>]*><span>Большой/);
    assert.match(starFields, /id="item_mana_cost"[^>]*readOnly=""[^>]*value="5"/);
    assert.match(starFields, /Путеводная звезда/);
    assert.doesNotMatch(starFields, /item_damage|item_allowed_stats/);
    const starCard = render(ItemCard, { item: star });
    assert.match(starCard, /Легендарный.*Вне боя.*Мана −5/);
    assert.match(starCard, /следующий шаг к финишу с учётом ключей.*час реального времени/);
    assert.doesNotMatch(starCard, /Урон|Характеристики атаки|d20/);

    const monster = {
        ...createMonster({ mode: "create" }), id: 8, name: "Страж", image: null, updated_at: "2026-12-21",
        strength: 2147483647, dexterity: 50000, intellect: 88, radius: 40000,
        health: 120000, defense: 98765, coins: 654321,
    };
    const action = { ...monster.attacks[0], value: 1000001 };
    monster.attacks = [
        { ...action, effect: "DEFENSE", allowed_stats: [] },
        { ...action, effect: "POISON", allowed_stats },
        { ...action, effect: "HEAL", allowed_stats: [] },
    ];
    const form = render(MonsterFields, { ...props, values: monster, errors: { attacks_1_allowed_stats: "Выбери атрибут" } });
    assert.match(form, /Поведение/);
    for (const name of ["strength", "dexterity", "intellect", "health", "defense", "coins", "radius"]) {
        const input = form.match(new RegExp('<input[^>]*id="monster_' + name + '"[^>]*>'))?.[0];
        assert.ok(input?.includes(name === "defense" ? 'min="0"' : 'min="1"'));
        assert.ok(!input.includes('max=') && input.includes('value="' + monster[name] + '"'));
    }
    assert.match(form, /id="monster_attacks_1_value"[^>]*value="1000001"/);
    const chest = { ...monster, kind: "MIMIC", radius: 0,
        drop_item_id: 7, drop_item_name: "Клинок", drop_item_available: true, drop_chance: 37 };
    const mimic = render(MonsterFields, { ...props, values: chest });
    assert.match(mimic, /Шанс после победы.*<output id="monster_drop_chance">37%<\/output>/);
    assert.match(mimic, /без боя — до 5%.*дороже оружие, тем ниже шанс.*Без боя монет нет/);
    assert.match(mimic, /один раз на всю группу.*отказался/);
    assert.match(render(MonsterCard, { monster: chest, image: null }), /Клинок.*Шанс после победы.*37%/);
    assert.doesNotMatch(mimic, /<input[^>]*id="monster_drop_chance"/);
    assert.doesNotMatch(mimic, /id="monster_radius"/);
    assert.doesNotMatch(form, /monster_attacks_[02]_allowed_stats/);
    assert.match(form, /aria-describedby="monster_attacks_1_allowed_stats_error"/);
    assert.match(form, /Выбери атрибут/);
    assert.equal(form.match(/checked=""/g).length, 2);
    const preview = render(MonsterCard, { monster, image: null });
    const client = new QueryClient();
    t.after(() => client.clear());
    const map = renderToStaticMarkup(h(QueryClientProvider, { client },
        h(MazeMonsterCard, { userId: 1, monster })));
    assert.match(map, /monster-card--compact/);
    for (const card of [preview, map]) {
        assert.match(card, /Сила <b>2147483647<\/b>/);
        assert.match(card, /Ловкость <b>50000<\/b>/);
        assert.match(card, /Интеллект <b>88<\/b>/);
        assert.match(card, /Радиус 40000/);
        for (const value of [monster.health, monster.coins, monster.defense, action.value]) {
            assert.ok(card.includes(String(value)));
        }
        assert.equal(card.match(/Ловкость \/ Интеллект/g).length, 1);
    }
});
