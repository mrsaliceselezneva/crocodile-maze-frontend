import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const small = {
    id: 0, offer_index: 0, remaining: 2, price: 4, name: "Маленькое зелье здоровья", size: "SMALL",
    category: "CONSUMABLE", rarity: "COMMON", illustration: "potion", action_type: "QUICK",
    effects: [{ code: "health", value: 2 }], description: "Настой трав.", has_image: false,
};
const large = {
    ...small, id: -4, price: 8, name: "Большое зелье здоровья", size: "LARGE", effects: [{ code: "health", value: 5 }],
};
const sword = {
    id: 7, name: "Меч", category: "WEAPON", rarity: "COMMON", size: "SMALL",
    action_type: "QUICK", effects: [], damage: 2, price: 12, has_image: false,
};

let vite, MarketGrid, Player, ItemList;
before(async () => {
    vite = await createServer({
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        cacheDir: "node_modules/.vite-merchant-test", optimizeDeps: { noDiscovery: true, include: [] },
    });
    ({ MarketGrid } = await vite.ssrLoadModule("/src/pages/Game/Merchant.tsx"));
    ({ Player } = await vite.ssrLoadModule("/src/pages/Game/Adventure.tsx"));
    ItemList = (await vite.ssrLoadModule("/src/pages/Admin/items/ItemList.tsx")).default;
});
after(() => vite?.close());

function render(t, component, props, inventory = []) {
    const client = new QueryClient();
    t.after(() => client.clear());
    client.setQueryData(["inventory", 8], { items: inventory });
    return renderToStaticMarkup(h(QueryClientProvider, { client }, h(component, { userId: 8, ...props })));
}

test("без снаряжения в каталоге продаётся только одна пара одинаковых зелий", t => {
    for (const [item, space, art] of [[small, "1 ячейка", "-12 -12 120 120"], [large, "2 ячейки", "0 0 96 96"]]) {
        const shop = { buy: [item] };
        const html = render(t, MarketGrid, { shop, coins: item.price });
        assert.equal(html.match(/<article/g)?.length, 1);
        assert.ok(html.includes('viewBox="' + art + '"'));
        assert.doesNotMatch(html.replace(/<[^>]*>/g, ""), new RegExp(space + "| · 1 действие"));
        assert.match(html, /item-card__size/);
        assert.match(html, /item-card__action/);
        assert.match(html, /<p>Настой трав\.<\/p>/);
        assert.ok(html.includes("Купить · " + item.name + " · " + item.price));
        assert.ok(html.includes("+" + item.effects[0].value + "</b>"));
        assert.match(html, /В наличии · 2/);
        assert.doesNotMatch(html, /disabled/);
        assert.match(render(t, MarketGrid, { shop, coins: item.price - 1 }), /disabled/);
    }
});

test("витрина с синим зельем и большим свитком показывает тип ресурса, стоимость и место", t => {
    const mana = { ...large, id: -7, illustration: "mana_potion", offer_index: 4, name: "Большое зелье маны",
        effects: [{ code: "mana", value: 5 }] };
    const scroll = { ...sword, category: "SPELL", size: "LARGE", offer_index: 5, name: "Вспышка", remaining: 1,
        allowed_stats: ["intellect"], magic_effect: "THUNDER", mana_cost: 4 };
    const html = render(t, MarketGrid, { shop: { buy: [small, mana, scroll] }, coins: 15 });
    assert.match(html, /#3685dc/);
    assert.match(html, /Мана <b>\+5/);
    assert.doesNotMatch(html.replace(/<[^>]*>/g, ""), /2 соседние страницы книги|Без затрат действий| · 1 действие/);
    assert.match(html, /aria-label="Две соседние страницы книги/);
    assert.match(html, /Гром · Мана −4/);
    assert.match(html, /Купить · Вспышка · 12 · Монеты · Позиция №6/);
    const potion = { name: mana.name, id: 67, resource: "mana", speed: 1, slot: "bag_1", value: 5 };
    const hero = { potions: [potion], weapons: [], shields: [], swaps: [], health: 5, max_health: 5, mana: 0, max_mana: 5 };
    assert.match(render(t, Player, { hero, battle: null }), /\+5 маны/);
    const active = render(t, Player, { hero, battle: { remaining: 1 } }, [{ id: 67, item: mana, slot: "bag_1" }]);
    assert.match(active, /data-action="USE" title=/);
    assert.match(active, /\+5 маны/);
    const full = { ...hero, mana: 5, health: 2 };
    assert.equal(render(t, Player, { hero: full, battle: null }), "");
    assert.match(render(t, Player, { hero: full, battle: { remaining: 2 } }), /data-action="USE" disabled[^>]*Мана уже полная/);
});

test("на витрине три одинаковых меча, покупка одного не блокирует остальные", t => {
    const buy = [small, ...[1, 2, 3].map(offer_index => ({
        ...sword, offer_index, remaining: offer_index === 2 ? 0 : 1,
    }))];
    const html = render(t, MarketGrid, { shop: { buy }, coins: 12 });
    assert.equal(html.match(/<article/g)?.length, 4);
    assert.equal(html.match(/<h3>Меч<\/h3>/g)?.length, 3);
    assert.equal(html.match(/disabled/g)?.length, 1);
    for (const position of [2, 4]) assert.ok(html.includes("Купить · Меч · 12 · Монеты · Позиция №" + position));
    assert.match(html, /Раскуплено · Меч · 12 · Монеты · Позиция №3/);
});

test("оба размера зелий видны при 9/10, в бою и вне его, с источником и лечением", t => {
    const inventory = [{ id: 51, item: small, slot: "pocket_1" }, { id: 52, item: large, slot: "bag_1" }];
    const potions = inventory.map(({ id, item, slot }) => ({
        id, slot, speed: 1, value: item.effects[0].value, name: item.name, description: item.description,
    }));
    const hero = { potions, weapons: [], shields: [], swaps: [], health: 9, max_health: 10 };
    const combat = render(t, Player, { hero, battle: { remaining: 1 } }, inventory);
    assert.match(combat, /<strong>Малое зелье<\/strong>/);
    assert.match(combat, /<strong>Большое зелье<\/strong>/);
    assert.match(combat, /Карманы и рюкзак/);
    for (const html of [combat, render(t, Player, { hero, battle: null }, inventory)]) {
        assert.equal(html.match(/<button\b(?![^>]*disabled)[^>]*data-action="USE"/g)?.length, 2);
        assert.match(html, /Из кармана/);
        assert.match(html, /Из рюкзака/);
        assert.match(html, /\+2 здоровья/);
        assert.match(html, /\+5 здоровья/);
    }
});

test("в каталоге администратора цена видна только у снаряжения с ценой", t => {
    const items = [{ ...sword, merchant_price: 12 }, { ...small, id: 9, merchant_price: null }];
    const html = render(t, ItemList, { items });
    assert.equal(html.match(/title="Цена у торговца"/g)?.length, 1);
    assert.match(html, /aria-label="Цена у торговца · 12"/);
});
