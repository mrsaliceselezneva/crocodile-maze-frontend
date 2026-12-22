import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { createServer } from "vite";

const bow = {
    name: "Лук", category: "WEAPON", size: "LARGE", damage: 2, illustration: "bow", effects: [],
    rarity: "COMMON", action_type: "FULL", image: null, description: "",
};
const sword = { ...bow, name: "Кинжал", size: "SMALL", illustration: "dagger" };
const entry = (id, slot, item, destinations = []) => ({ id, slot, item, destinations });

let vite, Inventory, MoveDialog, Loot;
before(async () => {
    vite = await createServer({
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        cacheDir: "node_modules/.vite-inventory-test", optimizeDeps: { noDiscovery: true, include: [] },
    });
    Inventory = (await vite.ssrLoadModule("/src/pages/Inventory/InventoryPage.tsx")).default;
    MoveDialog = (await vite.ssrLoadModule("/src/pages/Inventory/MoveDialog.tsx")).default;
    Loot = (await vite.ssrLoadModule("/src/pages/Game/Loot.tsx")).default;
});
after(() => vite?.close());

function render(t, component, capacity, entries, props = {}) {
    const client = new QueryClient();
    t.after(() => client.clear());
    client.setQueryData(["inventory", 8], { items: entries, bag_slots: capacity });
    return renderToStaticMarkup(h(QueryClientProvider, { client },
        h(MemoryRouter, null, h(component, { userId: 8, entries, capacity, ...props }))));
}

test("добавленные ячейки показываются в рюкзаке, при перемещении и при получении добычи", t => {
    const entries = [entry(1, "bag_1", bow), entry(2, "bag_3", sword)];
    const empty = render(t, Inventory, 5, entries);
    assert.match(empty, />3\/5</);
    assert.match(empty, /data-slot="bag_4"/);
    assert.match(empty, /data-slot="bag_5"/);
    assert.doesNotMatch(empty, /Если рюкзак заполнен/);
    const full = render(t, Inventory, 5, [...entries, entry(3, "bag_4", bow)]);
    assert.match(full, />5\/5</);
    assert.match(full, /Ячейки 4–5 · Лук/);
    assert.doesNotMatch(full, /data-slot="bag_5"/);
    assert.match(full, /Если рюкзак заполнен/);
    const moving = entry(3, "right_hand", bow, ["bag_4"]);
    const move = render(t, MoveDialog, 5, [...entries, moving], { entry: moving });
    assert.match(move, /data-destination="bag_4">Ячейки 4–5/);
    assert.doesNotMatch(move, /data-destination="bag_5"/);
    assert.match(move, />В рюкзак</);
    const loot = render(t, Loot, 5, entries, { assignment: 1, loot: { ...bow, id: 8, has_image: false } });
    assert.match(loot, /Место для находки · <strong>Ячейки 4–5/);
    assert.match(loot, /Место есть/);
});

test("большой рюкзак отдаёт только одну страницу, включая разрешённые диапазоны вне первой сотни", t => {
    const capacity = 214748367;
    const moving = { ...entry(1, "right_hand", bow), bag_ranges: [[101, capacity - 1]] };
    const view = render(t, Inventory, capacity, [moving, entry(2, "bag_120", bow)]);
    assert.match(view, />2\/214748367</);
    assert.match(view, /Страница рюкзака/);
    assert.equal(view.match(/data-slot="bag_/g).length, 24);
    const move = render(t, MoveDialog, capacity, [moving], { entry: moving });
    assert.match(move, /disabled="" data-destination="bag_100"/);
    assert.match(move, /class="maze-button" data-destination="bag_101">Ячейки 101–102/);
    const locked = render(t, MoveDialog, capacity, [moving], { entry: moving, inBattle: true });
    assert.doesNotMatch(locked, /data-destination|В рюкзак/);
});
