import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient } from "@tanstack/react-query";
import { sessionQuery } from "../src/auth/session.ts";
import { inventoryRequest } from "../src/api/inventory.ts";
import { inventory } from "../src/i18n/index.ts";
import {
    exchangedItems, firstFreeCell, fits, occupiedSlots, occupants, secondHalf, slotLabel,
} from "../src/pages/Inventory/slots.ts";

const sword = {
    name: "Короткий меч", category: "WEAPON", description: "", rarity: "COMMON", image: null,
    action_type: "FULL", size: "SMALL", damage: 2, defense: null, effects: [],
};
const staff = { ...sword, name: "Посох", size: "LARGE" };
const potion = { ...sword, name: "Зелье", category: "CONSUMABLE", damage: null };
const armor = { ...staff, name: "Броня", category: "ARMOR", damage: null, defense: 2 };
const ring = { ...potion, name: "Кольцо", category: "ACCESSORY" };
const entry = (id, slot, item = sword) => ({ id, slot, item, destinations: [] });

function api(t, ...responses) {
    const client = new QueryClient();
    client.setQueryData(sessionQuery.queryKey, { user: { id: 8, role: "STUDENT" }, access: "valid" });
    const calls = [];
    t.mock.method(globalThis, "fetch", async (url, options) => {
        calls.push({ url, ...options });
        return responses.shift();
    });
    return { client, calls };
}

test("при смене оружия обе руки освобождаются для одного экземпляра посоха", () => {
    const pair = [entry(1, "right_hand"), entry(2, "left_hand")];
    const both = entry(3, "left_hand", staff);
    assert.deepEqual(occupiedSlots(both), ["right_hand", "left_hand"]);
    assert.deepEqual(occupants([both], "right_hand"), [both]);
    assert.deepEqual(exchangedItems(pair, both, "right_hand"), pair);
    assert.deepEqual(exchangedItems([both], pair[0], "right_hand"), [both]);
    assert.equal(secondHalf("right_hand"), "left_hand");
});

test("перемещение учитывает обе соседние ячейки, включая перекрытие со своим предметом", () => {
    const large = entry(1, "bag_2", staff);
    const small = entry(2, "bag_4");
    const bag = [large, small];
    assert.deepEqual(occupiedSlots(large), ["bag_2", "bag_3"]);
    assert.equal(firstFreeCell(bag, staff), "bag_5");
    assert.equal(firstFreeCell(bag, sword), "bag_1");
    assert.equal(firstFreeCell([...bag, entry(3, "bag_6")], staff), undefined);
    assert.equal(fits(staff, "bag_6"), false);
    assert.deepEqual(exchangedItems(bag, large, "bag_3"), [small]);
    assert.equal(slotLabel(secondHalf("bag_5")), "Ячейка 6");
});

test("в карман можно добавить второе зелье, большие вещи остаются снаружи", () => {
    const first = entry(1, "pocket_1", potion);
    assert.deepEqual(exchangedItems([first], entry(2, "bag_2", potion), "pocket_1"), []);
    assert.deepEqual(exchangedItems([first], entry(2, "bag_2"), "pocket_1"), [first]);
    assert.equal(fits(sword, "pocket_2"), true);
    assert.equal(fits(staff, "pocket_2"), false);
    assert.equal(fits(armor, "armor"), true);
    assert.equal(fits(ring, "accessory"), true);
    assert.equal(fits(armor, "accessory"), false);
    assert.equal(fits(potion, "right_hand"), false);
});

test("авторизованный запрос передаёт только номер вещи и целевой слот", async t => {
    const start = [entry(1, "pocket_2")];
    const after = [entry(1, "left_hand")];
    const { client, calls } = api(t, Response.json({ items: start }), Response.json({ items: after }));
    assert.deepEqual(await inventoryRequest(client, 8), start);
    assert.deepEqual(await inventoryRequest(client, 8, after[0]), after);
    assert.equal(calls[0].url, "/api/inventory/");
    assert.equal(calls[1].url, "/api/inventory/move/");
    assert.equal(calls[1].method, "POST");
    assert.equal(calls[1].headers.Authorization, "Bearer valid");
    assert.deepEqual(JSON.parse(calls[1].body), { id: 1, slot: "left_hand" });
    await assert.rejects(inventoryRequest(client, 9));
    assert.equal(calls.length, 2);
});

test("клиент показывает ответ сервера при конфликте и отклоняет несовместимые места", async t => {
    const message = "Освободи две соседние ячейки для двуручного оружия.";
    const bad = [
        [entry(1, "left_hand", staff), entry(2, "right_hand")],
        [entry(1, "pocket_1", armor)], [entry(1, "bag_6", armor)],
        [entry(1, "bag_1"), entry(1, "bag_2")], [entry(1, "bag_7")],
        [1, 2, 3].map(id => entry(id, "pocket_1", potion)),
    ];
    const good = [1, 2].map(id => entry(id, "pocket_1", potion));
    const { client } = api(t, Response.json({ detail: message }, { status: 409 }),
        ...[...bad, good].map(items => Response.json({ items })));
    await assert.rejects(inventoryRequest(client, 8, entry(1, "bag_1")), { message });
    for (const _ of bad) await assert.rejects(inventoryRequest(client, 8), { message: inventory.invalid });
    assert.deepEqual(await inventoryRequest(client, 8), good);
});

test("добыча из старого каталога не мешает открывать рюкзак", async t => {
    const old = [
        entry(1, "bag_1", { ...sword, rarity: "EPIC" }),
        entry(2, "bag_2", { ...ring, rarity: "LEGENDARY", category: "KEY" }),
    ];
    const { client } = api(t, Response.json({ items: old }));
    const gear = await inventoryRequest(client, 8);
    assert.deepEqual(gear.map(({ item }) => [item.category, item.rarity]), [["WEAPON", "RARE"], ["", "RARE"]]);
    client.clear();
});
