import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { createServer } from "vite";
import { sessionQuery } from "../src/auth/session.ts";
import { gameApi, rewardsKey } from "../src/pages/Game/api.ts";

const info = {
    steps: 35, multiplier_tenths: 13, coins: 9, handle: "player", active: true,
    solved: 90, yesterday: 2, settled_day: "2025-01-03", streak: 10, record_days: 14, remainder_tenths: 7,
};

test("баланс ученика загружается одним GET без ручного запуска начислений", async t => {
    const client = new QueryClient();
    t.after(() => client.clear());
    client.setQueryData(sessionQuery.queryKey, { user: { id: 8, role: "STUDENT" }, access: "valid" });
    const fetch = t.mock.method(globalThis, "fetch", async () => Response.json(info));
    const api = gameApi(client, 8);
    assert.equal("sync" in api, false);
    assert.deepEqual(await api.rewards(new AbortController().signal), info);
    assert.equal(fetch.mock.callCount(), 1);
    const [url, options] = fetch.mock.calls[0].arguments;
    assert.equal(url, "/api/game/rewards/");
    assert.equal(options.method ?? "GET", "GET");
    assert.equal(options.headers.Authorization, "Bearer valid");
});

test("шапка, ночная сводка и рюкзак ученика с двуручным луком", async t => {
    const vite = await createServer({
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        cacheDir: "node_modules/.vite-student-test", optimizeDeps: { noDiscovery: true, include: [] },
    });
    t.after(() => vite.close());
    const client = new QueryClient();
    t.after(() => client.clear());
    const { default: Rewards, RewardSummary } = await vite.ssrLoadModule("/src/pages/Game/Rewards.tsx");
    const { default: Inventory } = await vite.ssrLoadModule("/src/pages/Inventory/InventoryPage.tsx");
    const render = element => renderToStaticMarkup(h(QueryClientProvider, { client }, element));
    client.setQueryData(rewardsKey(8), info);
    assert.match(render(h(Rewards, { userId: 8 })), /Шаги 35 · Множитель ×1,3 · Золото 9/);
    assert.doesNotMatch(render(h(Rewards, { userId: 9 })), /Шаги 35|Золото 9/);
    const summary = render(h(RewardSummary, { info }));
    assert.match(summary, /00:00 до 01:00 по Москве/);
    assert.match(summary, /Решено за 03.01.2025<\/dt><dd>2/);
    assert.match(summary, /Дней подряд<\/dt><dd>10/);
    assert.match(summary, /Лучшая серия, дней<\/dt><dd>14/);
    assert.doesNotMatch(summary, /Проверить решения/);

    const bow = {
        category: "WEAPON", name: "Лук", illustration: "bow", size: "LARGE", damage: 2,
        rarity: "COMMON", action_type: "FULL", effects: [], image: null, description: "",
    };
    const items = [
        { id: 1, slot: "right_hand", item: bow, destinations: ["bag_1"] },
        { id: 2, slot: "pocket_2", item: { ...bow, name: "Кинжал", illustration: "dagger",
            damage: 1, action_type: "QUICK", size: "SMALL" }, destinations: [] },
        { id: 3, slot: "pocket_1", item: { ...bow, name: "Зелье", illustration: "potion",
            category: "CONSUMABLE", damage: null, effects: [{ code: "health", value: 2 }], size: "SMALL" }, destinations: [] },
    ];
    client.setQueryData(["inventory", 8], { items });
    const inventory = render(h(Inventory, { userId: 8 }));
    assert.match(inventory, /Обе руки · Лук · 2 урона · Большой · Полное действие/);
    assert.match(inventory, /viewBox="0 0 180 96"/);
    assert.match(inventory, /Карман I · Зелье · Здоровье \+2 · Маленький · Быстрое · 1 действие/);
    assert.match(inventory, /из кармана или рюкзака/);
    assert.match(inventory, /Карман II · Кинжал · 1 урона · Маленький · Быстрое действие/);
    assert.match(inventory, /0\/2/);
    assert.deepEqual([...inventory.matchAll(/data-slot="([^"]+)"/g)].map(match => match[1]),
        ["right_hand", "pocket_1", "pocket_2", "bag_1", "bag_2", "armor_1", "armor_2"]);
    assert.doesNotMatch(inventory, /Аксессуар/);

    const { default: Card } = await vite.ssrLoadModule("/src/components/ItemCard/ItemCard.tsx");
    const { default: Fields } = await vite.ssrLoadModule("/src/pages/Admin/items/ItemFields.tsx");
    const largePotion = { ...items[2].item, size: "LARGE" };
    const preview = render(h(Card, { item: largePotion }));
    assert.match(preview, /Быстрое · 1 действие/);
    assert.match(preview, /выпить прямо из рюкзака/);
    assert.doesNotMatch(preview, /Полное действие/);
    const editor = render(h(Fields, { values: largePotion, errors: {}, disabled: false }));
    assert.match(editor, /<input[^>]*id="item_action_type"[^>]*readOnly=""[^>]*value="Быстрое · 1 действие"/);
    assert.doesNotMatch(editor, /<button[^>]*id="item_action_type"/);
    const shield = { ...bow, name: "Страж", category: "SHIELD", illustration: null, size: "SMALL", damage: null, defense: 3 };
    const card = render(h(Card, { item: shield }));
    assert.match(card, /Щит/);
    assert.match(card, /Защита<\/dt><dd>3/);
    assert.match(card, /Маленький щит. Занимает одну руку/);
    assert.match(card, /<svg class="item-art"/);
    client.setQueryData(["inventory", 8], {
        in_battle: true, items: [{ id: 4, item: shield, slot: "left_hand", destinations: [] }],
    });
    const locked = render(h(MemoryRouter, null, h(Inventory, { userId: 8 })));
    assert.match(locked, /Левая рука · Страж · Защита 3/);
    assert.match(locked, /только для просмотра/);
    assert.match(locked, /за 1 действие/);
    assert.match(locked, /href="\/game"/);
    assert.doesNotMatch(locked, /draggable="true"|чтобы переместить его/);
});
