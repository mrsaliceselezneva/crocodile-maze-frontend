import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient } from "@tanstack/react-query";
import { sessionQuery } from "../src/auth/session.ts";
import { inventoryRequest } from "../src/api/inventory.ts";
import { inventory } from "../src/i18n/index.ts";
import {
    bagCandidates, book, canMove, exchangedItems, firstFreeCell, fits, fixedSlots, itemStat, occupiedSlots, occupants,
    secondHalf, slotLabel,
} from "../src/pages/Inventory/slots.ts";

const sword = {
    name: "Короткий меч", category: "WEAPON", description: "", rarity: "COMMON", image: null,
    action_type: "FULL", size: "SMALL", damage: 2, defense: null, effects: [],
};
const staff = { ...sword, name: "Посох", size: "LARGE" };
const potion = { ...sword, name: "Зелье", category: "CONSUMABLE", action_type: "QUICK", damage: null };
const armor = { ...staff, name: "Броня", category: "ARMOR", damage: null, defense: 2 };
const vest = { ...armor, name: "Жилет", size: "SMALL" };
const shield = { ...vest, name: "Щит", category: "SHIELD" };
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

test("книга хранит только свитки, большой занимает любую пару соседних страниц", async t => {
    const spell = { ...sword, category: "SPELL", magic_effect: "THUNDER", mana_cost: 3,
        allowed_stats: ["intellect"], action_type: "QUICK" };
    const large = { ...spell, size: "LARGE" };
    assert.deepEqual(book, ["spell_1", "spell_2", "spell_3", "spell_4"]);
    for (const slot of [...fixedSlots, "bag_1", "bag_2", "bag_3", "bag_4"]) {
        assert.equal(fits(spell, slot), book.includes(slot));
        assert.equal(fits(large, slot), book.slice(0, -1).includes(slot));
    }
    for (const slot of book) {
        for (const item of [sword, armor, potion, staff]) assert.equal(fits(item, slot), false);
    }
    assert.equal(firstFreeCell([], spell), undefined);
    const center = entry(1, "spell_2", large);
    const other = entry(2, "spell_4", spell);
    assert.deepEqual(occupiedSlots(center), ["spell_2", "spell_3"]);
    assert.deepEqual(exchangedItems([center, other], center, "spell_3"), [other]);
    assert.equal(secondHalf("spell_3"), "spell_4");
    assert.equal(slotLabel("spell_3", true), "Стр. 3–4");
    const { client } = api(t, ...[
        [center, other], [center, entry(3, "spell_3", spell)], [entry(4, "bag_1", spell)],
        [entry(5, "spell_4", large)], [entry(6, "spell_1", potion)],
    ].map(items => Response.json({ items })));
    assert.deepEqual((await inventoryRequest(client, 8)).items, [center, other]);
    for (let i = 0; i < 4; i++) await assert.rejects(inventoryRequest(client, 8), /рюкзака/);
    client.clear();
});

test("Путеводная звезда сохраняет легендарную редкость в книге и показывает срок действия", async t => {
    const star = { ...staff, name: "Путеводная звезда", category: "SPELL", magic_effect: "GUIDANCE", mana_cost: 5,
        rarity: "LEGENDARY", damage: 0, allowed_stats: ["intellect"], action_type: "QUICK" };
    const { client } = api(t, Response.json({ items: [entry(1, "spell_2", star)] }));
    const { items: [scroll] } = await inventoryRequest(client, 8);
    assert.deepEqual(scroll.item, star);
    assert.deepEqual(occupiedSlots(scroll), ["spell_2", "spell_3"]);
    assert.equal(itemStat(scroll.item), "Путь на 1 ч");
    client.clear();
});

test("при смене оружия обе руки освобождаются для одного экземпляра посоха", () => {
    const pair = [entry(1, "right_hand"), entry(2, "left_hand")];
    const both = entry(3, "left_hand", staff);
    assert.deepEqual(occupiedSlots(both), ["right_hand", "left_hand"]);
    assert.deepEqual(occupants([both], "right_hand"), [both]);
    assert.deepEqual(exchangedItems(pair, both, "right_hand"), pair);
    assert.deepEqual(exchangedItems([both], pair[0], "right_hand"), [both]);
    assert.equal(secondHalf("right_hand"), "left_hand");
});

test("три ячейки рюкзака вмещают большую и маленькую вещь или три маленьких, затем доступны карманы", () => {
    const large = entry(1, "bag_1", staff);
    const small = [entry(2, "bag_1"), entry(3, "bag_2"), entry(4, "bag_3")];
    assert.deepEqual(occupiedSlots(large), ["bag_1", "bag_2"]);
    assert.equal(firstFreeCell([], staff), "bag_1");
    assert.equal(firstFreeCell(small.slice(0, 1), staff), "bag_2");
    assert.equal(firstFreeCell([small[1]], staff), undefined);
    assert.equal(firstFreeCell(small.slice(0, 1), sword), "bag_2");
    assert.equal(firstFreeCell(small, potion), "pocket_1");
    const full = [large, small[2], entry(5, "pocket_1", potion)];
    assert.equal(firstFreeCell(full, sword), "pocket_2");
    assert.equal(firstFreeCell([...full, entry(6, "pocket_2")], sword), undefined);
    assert.equal(fits(staff, "bag_2"), true);
    assert.equal(fits(staff, "bag_3"), false);
    assert.deepEqual(exchangedItems(small, large, "bag_1"), small.slice(0, 2));
    assert.deepEqual(exchangedItems(small, large, "bag_2"), small.slice(1));
    assert.equal(slotLabel(secondHalf("bag_1")), "Ячейка 2");
    assert.equal(slotLabel("bag_1", true), "Ячейки 1–2");
    assert.equal(slotLabel("bag_2", true), "Ячейки 2–3");
});

test("добавленные силой ячейки используются до карманов, большие предметы занимают любую свободную пару", async t => {
    const tent = { ...staff, category: "TENT", damage: null };
    const packed = [entry(1, "bag_1", staff), entry(2, "bag_3", potion)];
    assert.equal(firstFreeCell(packed, potion, 4), "bag_4");
    assert.equal(firstFreeCell(packed, tent, 4), undefined);
    assert.equal(firstFreeCell(packed, tent, 5), "bag_4");
    assert.equal(fits(tent, "bag_4", 5), true);
    assert.equal(fits(tent, "bag_5", 5), false);
    assert.equal(fits(tent, "bag_6", 5), false);
    assert.deepEqual(occupiedSlots(entry(3, "bag_10", tent)), ["bag_10", "bag_11"]);
    assert.equal(slotLabel("bag_10", true), "Ячейки 10–11");
    const after = { bag_slots: 5, items: [...packed, { ...entry(3, "bag_4", staff), destinations: ["bag_3"] }] };
    const { client, calls } = api(t, Response.json(after));
    assert.deepEqual(await inventoryRequest(client, 8, { id: 3, slot: "bag_4" }), after);
    assert.deepEqual(JSON.parse(calls[0].body), { id: 3, slot: "bag_4" });
    client.clear();
});

test("проверка размера рюкзака, допустимых перемещений и пересечений за третьей ячейкой", async t => {
    const invalid = [
        ...[2, 4.5, "5", null, 2 ** 31].map(bag_slots => ({ bag_slots, items: [] })),
        ...["bag_0", "bag_04", "bag_4.5", "bag_6", null].map(slot => ({ bag_slots: 5, items: [entry(1, slot)] })),
        { bag_slots: 5, items: [entry(1, "bag_4", staff), entry(2, "bag_5")] },
        { bag_slots: 5, items: [entry(1, "bag_5", staff)] },
        { bag_slots: 5, items: [{ ...entry(1, "bag_4"), destinations: ["bag_6"] }] },
        { bag_slots: 5, items: [{ ...entry(1, "bag_4", staff), destinations: ["bag_5"] }] },
        ...[null, [1, 2], [[-1, 3]], [[5, 4]], [[1, 7]], [[3, 5]], [[2.5, 4]]].map(bag_ranges =>
            ({ bag_slots: 5, items: [{ ...entry(1, "bag_1", staff), bag_ranges }] })),
    ];
    const { client } = api(t, ...invalid.map(data => Response.json(data)));
    for (const _ of invalid) await assert.rejects(inventoryRequest(client, 8), { message: inventory.invalid });
    client.clear();
});

test("в большом рюкзаке диапазон задаёт допустимые начала пар, без обхода пустых ячеек", async t => {
    const capacity = 214748367;
    const item = { ...entry(1, "bag_1", staff), destinations: ["bag_3"], bag_ranges: [[101, 108], [112, capacity - 1]] };
    const items = [item, entry(2, "bag_110", staff)];
    const data = { bag_slots: capacity, items };
    const { client } = api(t, Response.json(data));
    assert.deepEqual(await inventoryRequest(client, 8), data);
    for (const slot of ["bag_3", "bag_101", "bag_108", "bag_112", "bag_214748366"]) assert.ok(canMove(item, slot));
    for (const slot of ["bag_100", "bag_109", "bag_111", "bag_214748367", "spell_1"]) assert.ok(!canMove(item, slot));
    assert.deepEqual(bagCandidates(items, capacity), ["bag_1", "bag_2", "bag_3", "bag_109", "bag_110", "bag_111", "bag_112"]);
    assert.equal(firstFreeCell(items, staff, capacity), "bag_3");
    client.clear();
});

test("большому зелью нужны две свободные ячейки рюкзака, маленькое помещается и в карман", () => {
    const large = { ...potion, size: "LARGE" };
    assert.equal(firstFreeCell([], large), "bag_1");
    assert.deepEqual(occupiedSlots(entry(1, "bag_1", large)), ["bag_1", "bag_2"]);
    assert.deepEqual(occupiedSlots(entry(1, "bag_2", large)), ["bag_2", "bag_3"]);
    assert.equal(firstFreeCell([entry(1, "bag_1")], large), "bag_2");
    assert.equal(firstFreeCell([entry(1, "bag_2")], large), undefined);
    assert.equal(fits(large, "bag_2"), true);
    for (const slot of ["pocket_1", "pocket_2"]) {
        assert.equal(fits(large, slot), false);
        assert.equal(fits(potion, slot), true);
    }
    assert.equal(firstFreeCell([entry(1, "bag_1", large)], potion), "bag_3");
});

test("палатка занимает пару соседних мест только в рюкзаке", () => {
    const tent = { ...staff, category: "TENT", damage: null };
    for (const slot of ["bag_1", "bag_2"]) assert.ok(fits(tent, slot));
    for (const slot of ["bag_3", "armor_1", "pocket_2", "left_hand"]) assert.ok(!fits(tent, slot));
});

test("шлем остаётся при обмене лёгкого доспеха и ботинок на тяжёлый доспех", async t => {
    const pieces = ["BODY", "BOOTS", "HELMET"].map((armor_part, index) =>
        entry(index + 1, "armor_" + (index + 1), { ...vest, armor_part }));
    for (const piece of pieces) {
        for (const target of pieces) assert.equal(fits(piece.item, target.slot), piece === target);
    }
    const plate = entry(4, "bag_2", { ...armor, armor_part: "BODY" });
    assert.ok(!fits(plate.item, "armor_2"));
    assert.ok(fits(plate.item, "armor_3"));
    assert.deepEqual(exchangedItems(pieces, plate, "armor_1"), pieces.slice(0, 2));
    assert.deepEqual(exchangedItems(pieces, plate, "armor_3"), [pieces[0], pieces[2]]);
    const above = { ...plate, slot: "armor_3" };
    const below = { ...plate, slot: "armor_1" };
    assert.deepEqual(occupiedSlots(above), ["armor_3", "armor_1"]);
    assert.equal(secondHalf("armor_3"), "armor_1");
    assert.equal(slotLabel("armor_3", true), inventory.armorHelmet);
    assert.deepEqual(exchangedItems([above], pieces[2], "armor_3"), []);
    assert.deepEqual(exchangedItems([above, pieces[1]], pieces[2], "armor_3"), [pieces[1]]);
    assert.deepEqual(exchangedItems([below, pieces[2]], pieces[1], "armor_2"), [pieces[2]]);
    assert.deepEqual(exchangedItems([above, pieces[1]], above, "armor_1"), [pieces[1]]);
    const items = [...pieces, plate, entry(5, "bag_1")];
    const { client } = api(t, Response.json({ items }));
    assert.deepEqual(await inventoryRequest(client, 8), { items });
    client.clear();
});

test("крупная броня занимает обе ячейки даже при размещении во второй", () => {
    const large = entry(1, "armor_2", armor);
    const pair = [entry(2, "armor_1", vest), entry(3, "armor_2", vest)];
    assert.deepEqual(occupiedSlots(large), ["armor_1", "armor_2"]);
    assert.deepEqual(occupants([large], "armor_1"), [large]);
    assert.deepEqual(exchangedItems(pair, large, "armor_2"), pair);
    assert.equal(secondHalf("armor_1"), "armor_2");
    assert.equal(slotLabel("armor_2", true), inventory.bothArmor);
    assert.equal(fits(armor, "armor_2"), true);
    assert.equal(fits(vest, "armor_1"), true);
    assert.equal(fits(sword, "armor_1"), false);
});

test("в кармане может быть только одна маленькая вещь, даже если это зелье", () => {
    const first = entry(1, "pocket_1", potion);
    assert.deepEqual(exchangedItems([first], entry(2, "bag_2", potion), "pocket_1"), [first]);
    assert.deepEqual(exchangedItems([first], entry(2, "bag_2"), "pocket_1"), [first]);
    assert.equal(fits(sword, "pocket_2"), true);
    assert.equal(fits(staff, "pocket_2"), false);
    assert.equal(fits(vest, "pocket_2"), true);
    assert.equal(fits(potion, "right_hand"), false);
});

test("щит размещается в руках или на хранении, ячейки брони остаются для брони", async t => {
    const large = { ...shield, size: "LARGE" };
    const pair = [entry(1, "left_hand", shield), entry(2, "right_hand")];
    const both = [entry(3, "left_hand", large)];
    for (const slot of ["right_hand", "left_hand", "bag_1", "bag_2", "pocket_1", "pocket_2"]) {
        assert.equal(fits(shield, slot), true);
    }
    assert.equal(fits(shield, "armor_1"), false);
    assert.equal(fits(large, "armor_2"), false);
    assert.equal(fits(large, "pocket_1"), false);
    assert.deepEqual(occupiedSlots(both[0]), ["right_hand", "left_hand"]);
    assert.equal(itemStat(shield), "Защита 2");
    const { client } = api(t, Response.json({ items: pair }), Response.json({ items: both, in_battle: true }),
        Response.json({ detail: "В бою нельзя перемещать предметы." }, { status: 409 }));
    assert.deepEqual(await inventoryRequest(client, 8), { items: pair });
    assert.deepEqual(await inventoryRequest(client, 8), { items: both, in_battle: true });
    await assert.rejects(inventoryRequest(client, 8, entry(3, "bag_1")), /В бою нельзя перемещать предметы/);
    client.clear();
});

test("авторизованный запрос передаёт только номер вещи и целевой слот", async t => {
    const start = [entry(1, "pocket_2")];
    const after = [entry(1, "left_hand")];
    const { client, calls } = api(t, Response.json({ items: start }), Response.json({ items: after }));
    assert.deepEqual(await inventoryRequest(client, 8), { items: start });
    assert.deepEqual(await inventoryRequest(client, 8, after[0]), { items: after });
    assert.equal(calls[0].url, "/api/inventory/");
    assert.equal(calls[1].url, "/api/inventory/move/");
    assert.equal(calls[1].method, "POST");
    assert.equal(calls[1].headers.Authorization, "Bearer valid");
    assert.deepEqual(JSON.parse(calls[1].body), { id: 1, slot: "left_hand" });
    await assert.rejects(inventoryRequest(client, 9));
    assert.equal(calls.length, 2);
});

test("выбрасывание отправляет только id выбранного экземпляра и возвращает остаток рюкзака", async t => {
    const remaining = [entry(8, "pocket_1", potion), entry(6, "left_hand")];
    const { client, calls } = api(t, Response.json({ items: remaining }));
    const discard = { ...entry(9, "pocket_2", potion), discard: true };
    assert.deepEqual(await inventoryRequest(client, 8, discard), { items: remaining });
    assert.equal(calls[0].url, "/api/inventory/discard/");
    assert.equal(calls[0].method, "POST");
    assert.equal(calls[0].headers.Authorization, "Bearer valid");
    assert.deepEqual(JSON.parse(calls[0].body), { id: 9 });
    await assert.rejects(inventoryRequest(client, 12, discard));
    assert.equal(calls.length, 1);
    client.clear();
});

test("при запрете выбрасывания клиент возвращает причину и не повторяет POST", async t => {
    const messages = ["Нельзя выбросить последнее оружие.", "Идёт бой. Рюкзак доступен только для просмотра."];
    const { client, calls } = api(t,
        ...messages.map(detail => Response.json({ detail }, { status: 409 })),
        Response.json({ id: ["Предмет уже выброшен."] }, { status: 400 }),
        Response.json({}, { status: 500 }));
    const command = { id: 3, discard: true };
    for (const message of [...messages, "Предмет уже выброшен.", inventory.discardError]) {
        await assert.rejects(inventoryRequest(client, 8, command), { message });
    }
    assert.equal(calls.length, 4);
    assert.ok(calls.every(call => call.url === "/api/inventory/discard/" && call.method === "POST"));
    client.clear();
});

test("клиент показывает ответ сервера при конфликте и отклоняет несовместимые места", async t => {
    const message = "Освободи две соседние ячейки для двуручного оружия.";
    const bad = [
        [entry(1, "left_hand", staff), entry(2, "right_hand")],
        [entry(1, "pocket_1", armor)], [entry(1, "bag_3", armor)], [entry(1, "bag_4")],
        [entry(1, "bag_2", armor), entry(2, "bag_3")],
        [entry(1, "armor_3", { ...vest, armor_part: "BOOTS" })],
        [entry(1, "armor_2", armor), entry(2, "armor_1", vest)],
        [entry(1, "bag_1", staff), entry(2, "bag_2")], [entry(1, "accessory")],
        [entry(1, "bag_1"), entry(1, "bag_2")], [entry(1, "bag_7")],
        [1, 2].map(id => entry(id, "pocket_1", potion)),
    ];
    const good = [1, 2].map(id => entry(id, "pocket_" + id, potion));
    const { client } = api(t, Response.json({ detail: message }, { status: 409 }),
        ...[...bad, good].map(items => Response.json({ items })));
    await assert.rejects(inventoryRequest(client, 8, entry(1, "bag_1")), { message });
    for (const _ of bad) await assert.rejects(inventoryRequest(client, 8), { message: inventory.invalid });
    assert.deepEqual(await inventoryRequest(client, 8), { items: good });
});

test("зелья старого образца в рюкзаке и кармане занимают одно действие", async t => {
    const legacy = { ...potion, action_type: "FULL" };
    const old = [entry(1, "bag_1", { ...legacy, size: "LARGE" }), entry(2, "pocket_2", legacy)];
    const { client } = api(t, Response.json({ items: old }));
    const { items } = await inventoryRequest(client, 8);
    assert.deepEqual(items.map(({ item }) => item.action_type), ["QUICK", "QUICK"]);
    assert.deepEqual(items.map(({ item }) => item.size), ["LARGE", "SMALL"]);
    client.clear();
});

test("добыча из старого каталога не мешает открывать рюкзак", async t => {
    const old = [
        entry(1, "bag_1", { ...sword, rarity: "EPIC" }),
        entry(2, "bag_2", { ...potion, name: "Ключ", rarity: "LEGENDARY", category: "KEY" }),
    ];
    const { client } = api(t, Response.json({ items: old }));
    const { items: gear } = await inventoryRequest(client, 8);
    assert.deepEqual(gear.map(({ item }) => [item.category, item.rarity]), [["WEAPON", "RARE"], ["", "RARE"]]);
    client.clear();
});

test("обмен со спутником использует отдельные запросы и не смешивает ячейки с вещами героя", async t => {
    const items = [entry(1, "right_hand"), entry(2, "pocket_1", potion)];
    const state = { kind: "SKELETON", items: [entry(1, "left_hand", shield)], pending_loot: false,
        equip: [], pack: [2], take: [1] };
    const packed = { items: [items[0]], companion: { ...state, items: [...state.items, entry(2, "bag_1", potion)],
        pack: [], take: [1, 2] } };
    const { client, calls } = api(t, Response.json({ items, companion: state }),
        Response.json(packed), Response.json({ items, companion: state }));
    assert.deepEqual(await inventoryRequest(client, 8), { items, companion: state });
    assert.deepEqual(await inventoryRequest(client, 8, { id: 2, operation: "PACK" }), packed);
    assert.deepEqual(await inventoryRequest(client, 8, { id: 2, operation: "TAKE" }), { items, companion: state });
    assert.deepEqual(calls.slice(1).map(call => [call.url, call.method, JSON.parse(call.body)]), [
        ["/api/inventory/companion/", "POST", { id: 2, operation: "PACK" }],
        ["/api/inventory/companion/", "POST", { id: 2, operation: "TAKE" }],
    ]);
    client.clear();
});

test("спутнику недоступны лишние ячейки, обмен в бою и чужие предметы", async t => {
    const items = [entry(1, "right_hand")];
    const state = { kind: "ENT", items: [entry(1, "bag_1", staff)], pending_loot: false,
        equip: [], pack: [], take: [1] };
    const invalid = [
        { companion: { ...state, items: [entry(1, "bag_2", staff)] } },
        { companion: { ...state, items: [entry(1, "bag_3")] } },
        { companion: { ...state, items: [entry(1, "right_hand")] } },
        { companion: { ...state, items: [...state.items, entry(2, "bag_2")] } },
        { companion: { ...state, equip: [1] } },
        ...["WOLF", "GOLEM", "FORGED", "BANSHEE"].map(kind => ({ companion: { ...state, kind } })),
        { companion: { ...state, pending_loot: true } },
        { companion: { ...state, take: [12] } },
        { companion: { ...state, pack: [12] } },
        { companion: state, in_battle: true },
    ];
    const { client } = api(t, ...invalid.map(bad => Response.json({ items, ...bad })));
    for (const _ of invalid) await assert.rejects(inventoryRequest(client, 8), { message: inventory.invalid });
    client.clear();
});
