import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { createServer } from "vite";
import { sessionQuery } from "../src/auth/session.ts";
import { gameApi, rewardsKey, updateRewardPoints } from "../src/pages/Game/api.ts";

const info = {
    steps: 35, multiplier_tenths: 13, coins: 9, points: 10, handle: "player", active: true,
    solved: 90, yesterday: 2, settled_day: "2025-01-03", streak: 10, record_days: 14, remainder_tenths: 7,
};

test("каждый игрок загружает свой баланс и серию одним GET без ручного запуска начислений", async t => {
    const client = new QueryClient();
    t.after(() => client.clear());
    const fetch = t.mock.method(globalThis, "fetch", async () => Response.json(info));
    for (const role of ["STUDENT", "TEACHER", "ADMIN"]) {
        client.setQueryData(sessionQuery.queryKey, { user: { id: 8, role }, access: role });
        const api = gameApi(client, 8);
        assert.equal("sync" in api, false);
        assert.deepEqual(await api.rewards(new AbortController().signal), info);
        const [url, options] = fetch.mock.calls.at(-1).arguments;
        assert.equal(url, "/api/game/rewards/");
        assert.equal(options.method ?? "GET", "GET");
        assert.equal(options.headers.Authorization, "Bearer " + role);
    }
    assert.equal(fetch.mock.callCount(), 3);
});

test("после улучшения меняется только остаток баллов своего героя, в том числе при трате последнего балла", t => {
    const client = new QueryClient();
    t.after(() => client.clear());
    client.setQueryData(rewardsKey(8), info);
    client.setQueryData(rewardsKey(9), info);
    for (const points of [5, 0]) {
        updateRewardPoints(client, 8, points);
        assert.deepEqual(client.getQueryData(rewardsKey(8)), { ...info, points });
        assert.deepEqual(client.getQueryData(rewardsKey(9)), info);
    }
    updateRewardPoints(client, 11, 7);
    assert.equal(client.getQueryData(rewardsKey(11)), undefined);
});

test("улучшение отправляет только выбранную характеристику и версию", async t => {
    const client = new QueryClient();
    t.after(() => client.clear());
    client.setQueryData(sessionQuery.queryKey, { user: { id: 8, role: "STUDENT" }, access: "valid" });
    const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ points: 6, dexterity: 2 }));
    const api = gameApi(client, 8);
    await api.stats(new AbortController().signal);
    await api.upgrade("dexterity", 3);
    const [url, options] = fetch.mock.calls[1].arguments;
    assert.equal(url, "/api/game/stats/");
    assert.equal(options.method, "POST");
    assert.deepEqual(JSON.parse(options.body), { stat: "dexterity", revision: 3 });
    assert.equal(fetch.mock.calls[0].arguments[0], url);
    await api.stats(new AbortController().signal, 6);
    await api.upgrade("max_health", 4, 6);
    assert.equal(fetch.mock.calls[2].arguments[0], "/api/game/stats/?assignment_id=6");
    assert.equal(fetch.mock.calls[3].arguments[0], "/api/game/stats/?assignment_id=6");
    assert.deepEqual(JSON.parse(fetch.mock.calls[3].arguments[1].body), { stat: "max_health", revision: 4 });
    await api.upgrade("max_mana", 5, 6);
    assert.deepEqual(JSON.parse(fetch.mock.calls[4].arguments[1].body), { stat: "max_mana", revision: 5 });
});

test("шапка, компактный баланс с улучшениями и рюкзак ученика с двуручным луком", async t => {
    const vite = await createServer({
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        cacheDir: "node_modules/.vite-student-test", optimizeDeps: { noDiscovery: true, include: [] },
    });
    t.after(() => vite.close());
    const client = new QueryClient();
    t.after(() => client.clear());
    const { useRewards } = await vite.ssrLoadModule("/src/pages/Game/useRewards.ts");
    const { default: Rewards } = await vite.ssrLoadModule("/src/pages/Game/Rewards.tsx");
    const { default: Inventory } = await vite.ssrLoadModule("/src/pages/Inventory/InventoryPage.tsx");
    const { default: StudentGrowth, GrowthChoices } = await vite.ssrLoadModule("/src/pages/Game/StudentGrowth.tsx");
    const render = element => renderToStaticMarkup(h(QueryClientProvider, { client }, element));
    const base = {
        points: 10, health: 3, health_limit: 5, max_health: 5, strength: 1, dexterity: 1, intellect: 1, in_battle: false,
        costs: { strength: 5, dexterity: 5, intellect: 5, max_health: 6 },
    };
    const growth = (stats, busy = false) => render(h(GrowthChoices, { stats: { ...base, ...stats }, busy }));
    assert.equal(growth().match(/<button\b(?![^>]*disabled)/g).length, 4);
    const lockedGrowth = growth({ in_battle: true });
    assert.equal(lockedGrowth.match(/ disabled/g).length, 4);
    assert.doesNotMatch(lockedGrowth, />Заверши бой/);
    assert.equal(lockedGrowth.match(/aria-description="Заверши бой/g).length, 4);
    assert.equal(growth({}, true).match(/ disabled/g).length, 4);
    assert.equal(growth({ points: 4 }).match(/ disabled/g).length, 4);
    assert.equal(growth({ points: 5 }).match(/ disabled/g).length, 1);
    const advanced = growth({ max_health: 21, intellect: 10, strength: 5, points: 6,
        costs: { max_health: 9, strength: 6, dexterity: 5, intellect: 7 } });
    assert.equal(advanced.match(/ disabled/g).length, 2);
    const perks = growth({ strength: 9, dexterity: 20, intellect: 19 });
    assert.match(perks, /Ячейки рюкзака <b>\+0<\/b>/);
    assert.match(perks, /Шаги в день <b>\+2<\/b>/);
    assert.match(perks, /Клетки в памяти <b>\+1<\/b>/);
    assert.match(perks, /Каждые 10 единиц дают/);
    assert.match(advanced, /Улучшить 10 → 11 · 7 баллов/);
    assert.match(advanced, /Улучшить 5 → 6 · 6 баллов/);
    assert.match(advanced, /Улучшить 21 → 22 · 9 баллов/);
    assert.match(growth({ costs: { ...base.costs, strength: 21 } }), /Улучшить 1 → 2 · 21 балл"/);
    client.setQueryData(rewardsKey(8), info);
    function Wallet({ userId }) {
        return h(Rewards, { info: useRewards(userId, true), trigger: { expanded: false, disabled: false } });
    }
    const header = render(h(Wallet, { userId: 8 }));
    assert.match(header, /Шаги 35 · Множитель ×1,3 · Золото 9 · Баллы развития 10/);
    assert.match(header, /title="Баллы развития"><svg.*?<\/svg>10<\/span>/);
    assert.match(header, /aria-controls="account-menu"/);
    assert.doesNotMatch(render(h(Wallet, { userId: 9 })), /Шаги 35|Золото 9|Баллы развития 10/);
    assert.match(render(h(Rewards, { info: { ...info, points: 0 } })), /title="Баллы развития"><svg.*?<\/svg>0<\/span>/);
    assert.ok(growth({ health: 0 }).includes(">0/5<"));
    assert.ok(growth({ health: 11, health_limit: 13 }).includes(">11/13<"));
    assert.match(growth({ health: null }), /Макс. здоровье/);
    const magic = { max_mana: 5, mana_limit: 7, mana: 0, costs: { ...base.costs, max_mana: 6 } };
    assert.match(growth(magic), /Мана · Улучшить 5 → 6 · 6 баллов/);
    assert.match(growth(magic), />0\/7</);
    assert.match(growth({ ...magic, mana: null }), /Макс. мана/);
    assert.equal(growth({ ...magic, in_battle: true }).match(/ disabled/g).length, 5);
    client.setQueryData(["student-stats", 8, 6], base);
    client.setQueryData(["student-stats", 8, 7], { ...base, health: 4 });
    const summary = render(h("div", null, h(Rewards, { info }), h(StudentGrowth, { userId: 8, assignmentId: 6 })));
    assert.ok(summary.includes(">3/5<"));
    assert.ok(!summary.includes(">4/5<"));
    assert.doesNotMatch(summary, /dialog|Закрыть/);
    assert.equal(summary.match(/<button\b/g).length, 4);
    assert.match(summary, /Шаги 35 · Множитель ×1,3 · Золото 9 · Баллы развития 10/);
    assert.match(summary, /title="Баллы развития"><svg.*?<\/svg>10<\/span>/);
    assert.doesNotMatch(summary, /growth-points|>Баллы развития/);
    assert.match(summary, /Улучшить 1 → 2 · 5 баллов/);
    assert.match(summary, /Здоровье · Улучшить 5 → 6 · 6 баллов/);
    assert.doesNotMatch(summary, /\+2/);
    assert.ok(summary.indexOf("3/5") < summary.indexOf("Сила"));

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
    const inventory = render(h(MemoryRouter, null, h(Inventory, { userId: 8 })));
    assert.match(inventory, /Обе руки · Лук · 2 урона · Большой · Полное действие/);
    assert.match(inventory, /viewBox="0 0 180 96"/);
    assert.match(inventory, /Карман I · Зелье · Здоровье \+2 · Маленький · Быстрое · 1 действие/);
    assert.match(inventory, /из кармана или рюкзака/);
    assert.match(inventory, /Карман II · Кинжал · 1 урон · Маленький · Быстрое действие/);
    assert.match(inventory, /0\/3/);
    assert.deepEqual([...inventory.matchAll(/data-slot="([^"]+)"/g)].map(match => match[1]),
        ["right_hand", "pocket_1", "pocket_2", "bag_1", "bag_2", "bag_3", "armor_3", "armor_1", "armor_2",
            "spell_1", "spell_2", "spell_3", "spell_4"]);
    assert.match(inventory, /Книга заклинаний/);
    assert.match(inventory, /0\/4/);
    assert.doesNotMatch(inventory, /Аксессуар/);
    const plate = { ...bow, category: "ARMOR", armor_part: "BODY", name: "Латы", damage: null, defense: 3, illustration: null };
    const helm = { ...plate, size: "SMALL", armor_part: "HELMET", name: "Шлем" };
    const scroll = { ...bow, name: "Отзвук", category: "SPELL", magic_effect: "ECHO", mana_cost: 2,
        action_type: "QUICK", allowed_stats: ["intellect"], damage: 0, illustration: null };
    client.setQueryData(["inventory", 8], { items: [
        { id: 1, slot: "bag_2", item: bow, destinations: ["bag_1"] },
        { ...items[1], slot: "bag_1" },
        { id: 4, slot: "armor_1", item: plate, destinations: [] },
        { id: 5, slot: "armor_3", item: helm, destinations: [] },
        { id: 6, slot: "spell_2", item: scroll, destinations: ["spell_1", "spell_3"] },
    ] });
    const packed = render(h(MemoryRouter, null, h(Inventory, { userId: 8 })));
    assert.match(packed, /3\/3/);
    assert.match(packed, /2\/4/);
    assert.match(packed, /Стр. 2–3 · Отзвук · Без броска d20 · Эхо · Мана −2/);
    assert.doesNotMatch(packed, /data-slot="spell_3"/);
    assert.match(packed, /Ячейки 2–3 · Лук/);
    assert.match(packed, /Доспех и ботинки · Латы/);
    assert.match(packed, /Шлем · Шлем/);
    assert.doesNotMatch(packed, /data-slot="(?:bag_3|armor_2)"/);
    const boots = { ...helm, armor_part: "BOOTS", name: "Сапоги" };
    client.setQueryData(["inventory", 8], { items: [
        { id: 4, slot: "armor_3", item: plate, destinations: ["armor_1"] },
        { id: 5, slot: "armor_2", item: boots, destinations: [] },
    ] });
    const shifted = render(h(MemoryRouter, null, h(Inventory, { userId: 8 })));
    assert.match(shifted, /Шлем и доспех · Латы/);
    assert.match(shifted, /Ботинки · Сапоги/);
    assert.doesNotMatch(shifted, /data-slot="armor_1"/);

    const { default: Card } = await vite.ssrLoadModule("/src/components/ItemCard/ItemCard.tsx");
    const { default: Fields } = await vite.ssrLoadModule("/src/pages/Admin/items/ItemFields.tsx");
    const largePotion = { ...items[2].item, size: "LARGE" };
    const preview = render(h(Card, { item: largePotion }));
    assert.match(preview, /Быстрое · 1 действие/);
    assert.match(preview, /выпить прямо из рюкзака/);
    assert.doesNotMatch(preview, /Полное действие/);
    const editor = render(h(Fields, { values: scroll, errors: {}, disabled: false }));
    assert.match(editor, /<input[^>]*id="item_action_type"[^>]*readOnly=""[^>]*value="Без затрат действий"/);
    assert.doesNotMatch(editor, /item_damage|item_allowed_stats|Добавить эффект/);
    assert.match(editor, /без урона и броска d20/);
    const spellCard = render(h(Card, { item: scroll }));
    assert.match(spellCard, /Эхо · Мана −2/);
    assert.doesNotMatch(spellCard, /Характеристики атаки|Урон/);
    const shield = { ...bow, name: "Страж", category: "SHIELD", illustration: null, size: "SMALL", damage: null, defense: 3 };
    const card = render(h(Card, { item: shield }));
    assert.match(card, /Щит/);
    assert.match(card, /Защита<\/dt><dd>3/);
    assert.match(card, /Маленький щит. Занимает одну руку/);
    assert.match(card, /<svg class="item-art"/);
    client.setQueryData(["inventory", 8], {
        in_battle: true, items: [{ id: 4, item: shield, slot: "left_hand", destinations: [] }],
    });
    const locked = render(h(MemoryRouter, null, h(Inventory, { userId: 8, gamePath: "/game" })));
    assert.match(locked, /Левая рука · Страж · Защита 3/);
    assert.match(locked, /только для просмотра/);
    assert.match(locked, /за 1 действие/);
    for (const gamePath of ["/game", "/groups"]) {
        const bag = h(Inventory, { userId: 8, gamePath });
        assert.ok(render(h(MemoryRouter, null, bag)).includes('href="' + gamePath + '"'));
        const fromFight = render(h(MemoryRouter, { initialEntries: [{ pathname: "/backpack", state: { assignment: 4 } }] }, bag));
        assert.ok(fromFight.includes('href="' + gamePath + '?run=4"'));
        assert.match(fromFight, />Вернуться в бой/);
        const fromGroup = render(h(MemoryRouter, { initialEntries: [
            { pathname: "/backpack", state: { assignment: 4, groupId: 2 } },
        ] }, bag));
        assert.ok(fromGroup.includes(gamePath === "/groups" ? 'href="/groups?group=2&amp;run=4"' : 'href="/game?run=4"'));
    }
    client.setQueryData(["inventory", 8], { in_battle: false, items: [] });
    const fromMaze = render(h(MemoryRouter, { initialEntries: [
        { pathname: "/backpack", state: { assignment: 4, groupId: 2 } },
    ] }, h(Inventory, { userId: 8, gamePath: "/groups" })));
    assert.match(fromMaze, /href="\/groups\?group=2&amp;run=4"[^>]*>К лабиринту</);
    assert.doesNotMatch(locked, /draggable="true"|чтобы переместить его/);
});
