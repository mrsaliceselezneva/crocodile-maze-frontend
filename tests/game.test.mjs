import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient } from "@tanstack/react-query";
import { sessionQuery } from "../src/auth/session.ts";
import { sameWinners, winnerHandles } from "../src/api/mazeFinish.ts";
import {
    activeRun, byGroup, canPlay, groupPotions, guidanceDeadline, mapDirection, needsStart, nextMaze, passageIndex, queueAfterRun,
    queueInterval, refreshInterval, swipe,
} from "../src/pages/Game/model.ts";
import { gameApi, refreshStudentStats, rewardsKey, studentStatsKey } from "../src/pages/Game/api.ts";

test("список и прохождение сохраняют номер назначения и право управления группой", async t => {
    const client = new QueryClient();
    t.after(() => client.clear());
    client.setQueryData(sessionQuery.queryKey, { user: { id: 42, role: "TEACHER" }, access: "token" });
    const games = [true, false].map((can_manage, i) => ({ id: i + 15, group_id: i + 1, can_manage }));
    t.mock.method(globalThis, "fetch", async url => Response.json(url === "/api/game/"
        ? { results: games, steps: 1 } : games.find(game => url === "/api/game/" + game.id + "/")));
    const api = gameApi(client, 42);
    const { signal } = new AbortController();
    const queue = await api.queue(signal);
    assert.deepEqual(queue.results, games);
    for (const game of games) assert.deepEqual(await api.game(game.id, signal), game);
});

test("при возврате к добыче или костру меняется и группа для выхода из игры", () => {
    const one = { id: 11, group_id: 2, can_manage: true };
    const two = { id: 20, group_id: 4, can_manage: true };
    const queue = { results: [one, two] };
    assert.equal(activeRun(queue, 11, 2).groupId, 2);
    assert.equal(activeRun(queue, 11).groupId, undefined);
    assert.equal(activeRun(queue, 20, 2).groupId, 4);
    for (const key of ["loot_assignment_id", "camp_assignment_id"]) {
        const pending = { ...queue, [key]: 20 };
        assert.deepEqual(activeRun(pending, 11, 2), { id: 20, pending: 20, current: two, groupId: 4 });
        assert.equal(activeRun(pending, 11).groupId, undefined);
        assert.equal(activeRun({ ...pending, results: [one] }, 11, 2).groupId, undefined);
        const invited = queueAfterRun(pending, { ...two, can_manage: false, hero: {}, camp_pending: true });
        assert.equal(invited.results[1].can_manage, false);
        assert.equal(activeRun(invited, 11, 2).groupId, undefined);
    }
});

test("общий финиш переносит победителей в очередь целиком, не меняя другие назначения", () => {
    const blank = { id: 2, winner: null, winners: [], finished_at: null, closed: false };
    const other = { id: 3, winner: "solo" };
    const before = { steps: 4, results: [blank, other] };
    const won_at = "2026-12-22T19:58:00Z";
    const run = { ...blank, hero: { loot: null }, steps: 3, moves: 8, started: true, winners: ["owl", "fox", "lynx"],
        won_at, finished_at: won_at, closes_at: "2026-12-23T20:00:00Z" };
    const updated = queueAfterRun(before, run);
    assert.equal(updated.steps, 3);
    assert.equal(updated.results[1], other);
    assert.equal(updated.results[0].winner, null);
    assert.deepEqual(winnerHandles(updated.results[0]), run.winners);
    assert.equal(updated.results[0].finished_at, won_at);
    assert.equal(sameWinners(blank, run), false);
    const deleted = { ...run, winners: [] };
    assert.equal(sameWinners(blank, deleted), false);
    assert.equal(sameWinners(run, deleted), false);
    const [closedByDeleted] = queueAfterRun(updated, deleted).results;
    assert.deepEqual(winnerHandles(closedByDeleted), []);
    assert.equal(closedByDeleted.won_at, won_at);
    assert.equal(closedByDeleted.closes_at, run.closes_at);
    assert.equal(sameWinners(run, structuredClone(run)), true);
    assert.equal(sameWinners(run, { ...run, winners: ["owl", "fox", "bear"] }), false);
    assert.deepEqual(winnerHandles(blank), []);
    assert.deepEqual(winnerHandles(other), ["solo"]);
    assert.equal(sameWinners(other, { ...other, winners: ["solo"] }), true);
    const old = queueAfterRun(updated, { ...run, winners: undefined, winner: "owl" });
    assert.deepEqual(winnerHandles(old.results[0]), ["owl"]);
});

test("после победы обновляем баллы для профиля и всех карт только этого ученика", async () => {
    const client = new QueryClient();
    const keys = [undefined, 3, 5].map(id => [...studentStatsKey(7), id]);
    const other = [...studentStatsKey(8), 3];
    for (const key of [...keys, other]) client.setQueryData(key, { points: 2 });
    client.setQueryData(rewardsKey(7), { steps: 4, coins: 3 });
    await refreshStudentStats(client, 7);
    for (const key of keys) assert.equal(client.getQueryState(key).isInvalidated, true);
    assert.equal(client.getQueryState(other).isInvalidated, false);
    assert.deepEqual(client.getQueryData(rewardsKey(7)), { steps: 4, coins: 3 });
    client.clear();
});

test("после поражения только явный возврат, в том числе без шагов", () => {
    const run = { respawn_pending: true, steps: 0, movement_locked_until: "2027-01-20T00:00:00+04:00" };
    const back = { action: "RESPAWN" };
    assert.ok(canPlay(run, back));
    assert.ok(!canPlay({ ...run, steps: 2, directions: ["UP"] }, { direction: "UP" }));
    for (const action of ["ATTACK", "DODGE", "USE", "SKIP_CAMP", "OPEN"]) assert.ok(!canPlay(run, { action }));
    assert.ok(!canPlay({ ...run, closed: true }, back));
    assert.ok(!canPlay({ ...run, respawn_pending: false }, back));
});

test("очереди независимы, закрытая карта не задерживает следующую", () => {
    const list = [
        { id: 1, group_id: 7, started: true, finished_at: "today" },
        { id: 2, group_id: 8, started: false },
        { id: 3, group_id: 7, started: false, closed: true },
        { id: 4, group_id: 7, started: false },
        { id: 5, group_id: 7, started: false, locked: true },
    ];
    assert.deepEqual(byGroup(list).map(group => group.map(row => row.id)), [[1, 3, 4, 5], [2]]);
    assert.equal(nextMaze(list[0], list), undefined);
    assert.equal(nextMaze({ ...list[0], closed: true }, list)?.id, 4);
    assert.equal(nextMaze(list[3], list), undefined);
    assert.equal(nextMaze(list[1], list), undefined);
});

test("начисление шагов запрашивается только для первого входа в открытую карту", async t => {
    const row = { id: 8, started: false, moves: 0 };
    const queue = { steps: 0, results: [row] };
    assert.equal(needsStart(queue, 8), true);
    assert.equal(needsStart(queue, 9), false);
    for (const change of [{ locked: true }, { closed: true }, { started: true }, { finished_at: "today" }]) {
        assert.equal(needsStart({ ...queue, results: [{ ...row, ...change }] }, 8), false);
    }
    assert.equal(needsStart({ ...queue, camp_assignment_id: 8 }, 8), false);
    assert.equal(needsStart({ ...queue, loot_assignment_id: 9 }, 8), false);
    const client = new QueryClient();
    client.setQueryData(sessionQuery.queryKey, { user: { id: 42, role: "STUDENT" }, access: "token" });
    const calls = [];
    t.mock.method(globalThis, "fetch", async (url, options) => {
        calls.push([url, options.method ?? "GET", options.body]);
        return Response.json({ ...row, started: true, steps: 3 });
    });
    const api = gameApi(client, 42);
    const { signal } = new AbortController();
    const entered = await api.start(8, signal);
    assert.equal(entered.steps, 3);
    assert.equal(needsStart({ ...queue, results: [entered] }, 8), false);
    await api.game(8, signal);
    assert.deepEqual(calls, [["/api/game/8/start/", "POST", "{}"], ["/api/game/8/", "GET", undefined]]);
    client.clear();
});

test("свайп и короткое касание не путаются, диагональ не тратит шаг", () => {
    assert.equal(swipe(0, -32), "UP");
    assert.equal(swipe(-37, 3), "LEFT");
    assert.equal(swipe(100, 25), "RIGHT");
    assert.equal(swipe(-3, 100), "DOWN");
    assert.equal(swipe(23, 1), undefined);
    assert.equal(swipe(100, -90), undefined);
});

test("поворот ученика определяет направление шага на карте для всех четырёх стрелок", () => {
    const relative = ["UP", "RIGHT", "DOWN", "LEFT"];
    for (const [facing, expected] of Object.entries({
        UP: ["UP", "RIGHT", "DOWN", "LEFT"],
        RIGHT: ["RIGHT", "DOWN", "LEFT", "UP"],
        DOWN: ["DOWN", "LEFT", "UP", "RIGHT"],
        LEFT: ["LEFT", "UP", "RIGHT", "DOWN"],
    })) {
        assert.deepEqual(relative.map(dir => mapDirection(dir, facing)), expected);
    }
});

test("для трёх видимых сторон используются восемь разных карточек", () => {
    const codes = new Set();
    for (let i = 0; i < 8; i++) {
        const exits = ["LEFT", "UP", "RIGHT"].filter((_, bit) => (1 << bit) & i);
        const code = passageIndex(exits);
        assert.equal(passageIndex([...exits, "DOWN"]), code);
        codes.add(code);
    }
    assert.equal(codes.size, 8);
    assert.equal(passageIndex(["DOWN"]), 0);
});

test("ход отправляет только направление и ревизию, при конфликте запрос не повторяется", async t => {
    const client = new QueryClient();
    client.setQueryData(sessionQuery.queryKey, { user: { id: 42, role: "STUDENT" }, access: "token" });
    const calls = [];
    t.mock.method(globalThis, "fetch", async (url, options) => {
        calls.push({ url, ...options });
        return Response.json({ detail: "Этот ход уже обработан" }, { status: 409 });
    });
    const api = gameApi(client, 42);
    await assert.rejects(api.move(9, "UP", 3), /уже обработан/);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "/api/game/9/move/");
    assert.equal(calls[0].method, "POST");
    assert.deepEqual(JSON.parse(calls[0].body), { direction: "UP", revision: 3 });
    await assert.rejects(gameApi(client, 22).rewards(new AbortController().signal));
    assert.equal(calls.length, 1);
    client.clear();
});

test("предупреждение о бое сохраняет шаг и не предлагает обойти блокировку", async t => {
    const client = new QueryClient();
    client.setQueryData(sessionQuery.queryKey, { user: { id: 42, role: "STUDENT" }, access: "token" });
    const calls = [];
    t.mock.method(globalThis, "fetch", async (_, options) => {
        calls.push(JSON.parse(options.body));
        return calls.length === 1 ? Response.json({ code: "busy_cell", detail: "Идёт бой" }, { status: 409 })
            : Response.json({ revision: 5 });
    });
    const api = gameApi(client, 42);
    await assert.rejects(api.move(9, "UP", 4), /Идёт бой/);
    assert.equal(calls.length, 1);
    await api.move(9, "UP", 4);
    assert.deepEqual(calls[1], { revision: 4, direction: "UP" });
    client.clear();
});

const hero = {
    health: 6, max_health: 10, coins: 4, loot: null, weapons: [{ id: 5, speed: 2 }, { id: 9, speed: 1 }],
    potions: [{ id: 3, speed: 2, slot: "bag_2" }, { id: 7, speed: 1, slot: "pocket_1" }],
    shields: [{ id: 4, speed: 1 }], swaps: [{ item_id: 11, hand_id: 5 }],
};
const chest = { hero, steps: 1, cell: "CHEST", directions: ["UP"], encounter: null, can_open: true };
const opened = { ...chest, can_open: false, battle: { remaining: 2 }, encounter: { kind: "MIMIC" } };
const market = {
    hero, steps: 0, cell: "MERCHANT", shop: {
        buy: [
            { id: 0, offer_index: 0, price: 4, remaining: 2 },
            { id: 1, offer_index: 1, price: 8, remaining: 1 },
            { id: 1, offer_index: 2, price: 8, remaining: 0 },
            { id: 1, offer_index: 3, price: 8, remaining: 1 },
        ],
        resets_at: "2026-12-21T00:00:00+04:00",
    },
};
const open = { action: "OPEN" };
const hit = { action: "ATTACK", item_id: 5 };
const guard = { action: "GUARD", item_id: 4 };
const swap = { action: "SWAP", item_id: 11, hand_id: 5 };
const end = { action: "END_TURN" };
const potion = { action: "USE", item_id: 3 };
const reward = { ...chest, hero: { ...hero, loot: { id: 8 } } };
const take = { action: "TAKE", item_id: 8, discard_ids: [3, 11] };
const leave = { action: "LEAVE", item_id: 8 };
const buy = { action: "BUY", item_id: 0, offer_index: 0 };
const buyLarge = { ...buy, item_id: -4 };
const saveCamp = { action: "SAVE_CAMP" };
const skipCamp = { action: "SKIP_CAMP" };
const cast = { action: "CAST", item_id: 23 };

test("после возврата запрет действует только на переходы и снимается ответом сервера", () => {
    const lock = { movement_locked_until: "2027-01-20T00:00:00+04:00" };
    const run = { ...chest, ...lock, started: true, hero: { ...hero, tent_id: 17 } };
    const move = { direction: "UP" };
    assert.ok(!canPlay({ ...run, directions: [] }, move));
    assert.ok(!canPlay(run, move));
    assert.ok(canPlay({ ...run, movement_locked_until: null }, move));
    assert.ok(canPlay(run, open));
    assert.ok(canPlay(run, { action: "PITCH", item_id: 17 }));
    assert.ok(canPlay(run, potion));
    assert.ok(canPlay({ ...opened, ...lock }, hit));
    assert.ok(canPlay({ ...market, ...lock }, buy));
});

test("заклинание расходует только ману, чары без маны не блокируют оружие и щит", () => {
    const caster = { ...hero, mana: 2, max_mana: 5, spells: [{ id: 23, mana_cost: 2, speed: 0 }],
        weapons: [{ id: 5, mana_cost: 3, magic_effect: "POISON", speed: 1 }],
        shields: [{ id: 4, mana_cost: 4, magic_effect: "THUNDER", speed: 1 }] };
    const run = { ...opened, steps: 0, battle: { remaining: 1 }, hero: caster };
    assert.ok(canPlay(run, cast));
    assert.ok(canPlay(run, hit));
    assert.ok(canPlay(run, guard));
    assert.ok(!canPlay(run, { ...cast, item_id: 5 }));
    for (const patch of [{ battle: null, encounter: null }, { hero: { ...caster, mana: 1 } },
        { hero: { ...caster, spells: [] } }, { camp_pending: true }, { closed: true }, { respawn_pending: true }]) {
        assert.ok(!canPlay({ ...run, ...patch }, cast));
    }
});

test("нельзя повторно наложить активное заклинание без урона или совместить две удачи на одной стороне", () => {
    for (const [effect, side, conflicts] of [
        ["LUCK", "hero_effects", ["LUCK", "CRIT"]], ["CRIT", "hero_effects", ["LUCK", "CRIT"]],
        ["FUMBLE", "enemy_effects", ["JINX", "FUMBLE"]], ["JINX", "enemy_effects", ["JINX", "FUMBLE"]],
        ["ECHO", "hero_effects", ["ECHO"]], ["FEAR", "enemy_effects", ["FEAR"]],
        ["SILENCE", "enemy_effects", ["SILENCE"]], ["WEAKNESS", "enemy_effects", ["WEAKNESS"]],
        ["CURSE", "enemy_effects", ["CURSE"]], ["FIRE", "enemy_effects", []],
    ]) {
        const run = { ...opened, battle: { remaining: 2, [side]: [effect] } };
        for (const magic_effect of ["LUCK", "CRIT", "FUMBLE", "JINX", "ECHO", "FEAR", "SILENCE", "WEAKNESS", "CURSE", "FIRE"]) {
            const spells = [{ id: 23, mana_cost: 1, speed: 0, magic_effect }];
            assert.equal(canPlay({ ...run, hero: { ...hero, mana: 1, spells } }, cast), !conflicts.includes(magic_effect));
        }
    }
});

test("зелье маны доступно в бою и вне его независимо от здоровья", () => {
    const flask = { id: 3, name: "Эликсир", slot: "bag_2", value: 5 };
    const potions = [flask, { ...flask, id: 4, resource: "mana" }];
    assert.equal(groupPotions(potions).length, 2);
    for (const run of [opened, chest]) {
        const full = { ...hero, potions, mana: 4, max_mana: 5, health: 10 };
        const thirsty = { ...run, hero: full, steps: 0 };
        const hurt = { ...run, hero: { ...full, health: 9, mana: 5 } };
        assert.ok(canPlay(thirsty, { ...potion, item_id: 4 }));
        assert.ok(!canPlay(thirsty, potion));
        assert.ok(canPlay(hurt, potion));
        assert.ok(!canPlay(hurt, { ...potion, item_id: 4 }));
    }
});

test("у костра обязателен ответ даже без шагов, после возрождения повторного вопроса нет", () => {
    const camp = { ...chest, cell: "CAMP", can_open: false, camp_pending: true, position: 4, checkpoint: 0 };
    for (const command of [saveCamp, skipCamp]) {
        assert.equal(canPlay({ ...camp, event: "CAMP" }, command), true);
        assert.equal(canPlay({ ...camp, event: null, steps: 0, directions: [] }, command), true);
        for (const change of [{ camp_pending: false }, { camp_pending: false, event: "DEATH", checkpoint: 4 },
            { closed: true }, { locked: true }, { finished_at: "today" }, { cell: "START" }, { encounter: {} }]) {
            assert.equal(canPlay({ ...camp, ...change }, command), false);
        }
    }
    for (const command of [{ direction: "UP" }, open, potion, buy, hit, leave, take, swap, end]) {
        assert.equal(canPlay(camp, command), false);
    }
    assert.equal(canPlay({ ...camp, camp_pending: false }, { direction: "UP" }), true);
});

test("сундук можно пропустить или открыть, в бою запрещены даже доступные на карте направления", () => {
    assert.equal(canPlay(chest, { direction: "UP" }), true);
    assert.equal(canPlay(chest, { direction: "DOWN" }), false);
    assert.equal(canPlay(chest, open), true);
    assert.equal(canPlay({ ...chest, can_open: false }, open), false);
    assert.equal(canPlay(chest, hit), false);
    assert.equal(canPlay(opened, open), false);
    assert.equal(canPlay(opened, { direction: "UP" }), false);
});

test("манёвры возможны только в бою, побег требует полного хода, дважды уклоняться нельзя", () => {
    const dodge = { action: "DODGE" }, flee = { action: "FLEE" };
    for (const command of [dodge, flee]) {
        assert.equal(canPlay(chest, command), false);
        assert.equal(canPlay({ ...opened, closed: true }, command), false);
        assert.equal(canPlay({ ...opened, steps: 0 }, command), true);
    }
    const quick = { ...opened, battle: { remaining: 1 } };
    assert.equal(canPlay(quick, flee), false);
    assert.equal(canPlay(quick, dodge), true);
    assert.equal(canPlay({ ...opened, battle: { remaining: 1, dodging: true } }, dodge), false);
});

test("защита доступна без щита и после быстрого действия, повторная попытка запрещена даже при неудаче", () => {
    const defend = { action: "DEFEND" };
    const active = { ...opened, hero: { ...opened.hero, shields: [] }, battle: { remaining: 1, defend_chance: 65 } };
    assert.ok(canPlay(active, defend));
    assert.ok(canPlay({ ...active, battle: { ...active.battle, dodging: true } }, defend));
    assert.ok(!canPlay({ ...active, battle: { ...active.battle, defending: true, defense_gain: 0 } }, defend));
    assert.ok(!canPlay({ ...active, squad: { members: [{}], turn_id: 7 } }, defend, 3));
    assert.ok(!canPlay(opened, defend));
    assert.ok(!canPlay(chest, defend));
});

test("добычу можно забрать или оставить только сразу после победы", () => {
    for (const command of [take, leave, { ...take, discard_ids: [] }]) {
        assert.equal(canPlay(reward, command), true);
        assert.equal(canPlay(chest, command), false);
        assert.equal(canPlay(opened, command), false);
        assert.equal(canPlay(reward, { ...command, item_id: 77 }), false);
    }
    for (const command of [{ direction: "UP" }, open, potion, buy, hit]) {
        assert.equal(canPlay(reward, command), false);
    }
    for (const discard_ids of [undefined, [1, 1], [1, 2, 3], [0], [-4], [1.1]]) {
        assert.equal(canPlay(reward, { ...take, discard_ids }), false);
    }

});

test("без шагов доступны оружие в руке и зелья из карманов и рюкзака", () => {
    const run = { ...opened, steps: 0 };
    assert.equal(canPlay({ ...chest, steps: 0 }, { direction: "UP" }), false);
    assert.equal(canPlay(run, hit), true);
    assert.equal(canPlay(run, { ...hit, item_id: 0 }), false);
    assert.equal(canPlay(run, end), true);
    assert.equal(canPlay(chest, end), false);
    assert.equal(canPlay(run, guard), true);
    assert.equal(canPlay(run, swap), true);
    assert.equal(canPlay(run, { ...swap, hand_id: 9 }), false);
    const quick = { ...run, battle: { remaining: 1 } };
    assert.equal(canPlay(quick, hit), false);
    for (const command of [guard, swap, end, potion]) assert.equal(canPlay(quick, command), true);
    assert.equal(canPlay(run, { ...hit, item_id: 9 }), true);
    assert.equal(canPlay(run, { ...hit, item_id: 3 }), false);
    for (const state of [run, quick, { ...chest, steps: 0 }]) {
        for (const item_id of [3, 7]) assert.equal(canPlay(state, { action: "USE", item_id }), true);
        assert.equal(canPlay({ ...state, hero: { ...hero, health: 10 } }, potion), false);
    }
    assert.equal(canPlay(run, { ...potion, item_id: 9 }), false);
});

test("при 9/10 можно потратить последнее действие на любое зелье, даже если лечение больше потери", () => {
    const potions = [{ id: 3, value: 5, speed: 1, slot: "bag_1" }, { id: 4, value: 2, speed: 1, slot: "pocket_1" }];
    for (const state of [chest, { ...opened, battle: { remaining: 1 } }]) {
        const run = { ...state, steps: 0, hero: { ...hero, health: 9, potions } };
        for (const { id } of potions) {
            const command = { action: "USE", item_id: id };
            assert.equal(canPlay(run, command), true);
            assert.equal(canPlay({ ...run, hero: { ...run.hero, health: 10 } }, command), false);
        }
    }
});

test("одинаковые зелья группируются по отделению, включая старые зелья с двумя действиями", () => {
    const first = { id: 3, name: "Зелье", speed: 1, value: 2, description: "Настой трав.", slot: "pocket_1" };
    const other = { ...first, id: 4, slot: "pocket_2", speed: 2 };
    const bag = { ...first, id: 6, slot: "bag_1", speed: 2 };
    const second = { ...first, id: 7, slot: "bag_2" };
    assert.deepEqual(groupPotions([first, other, bag, second]),
        [{ ...first, count: 2, source: "pocket" }, { ...bag, speed: 1, count: 2, source: "bag" }]);
    const stronger = { ...first, id: 5, value: 3 };
    const legacy = { ...other, slot: undefined };
    assert.deepEqual(groupPotions([stronger, legacy]),
        [{ ...stronger, count: 1, source: "pocket" }, { ...legacy, speed: 1, count: 1, source: "pocket" }]);
    assert.equal(bag.speed, 2);
    assert.ok(!("count" in first));
});

test("общий ассортимент запрашивается каждые пять секунд и при наступлении полуночи UTC+4", () => {
    const midnight = Date.parse("2026-12-20T20:00:00Z");
    assert.equal(refreshInterval(market.shop, midnight - 8_000), 5_000);
    assert.equal(refreshInterval(market.shop, midnight - 500), 600);
    assert.equal(refreshInterval(market.shop, midnight + 100), 5_000);
    assert.equal(refreshInterval(null, midnight), 30_000);
    assert.equal(refreshInterval(null, midnight - 500), 600);
    assert.equal(refreshInterval(null, midnight - 500, market.shop.resets_at), 600);
    const serverEnd = new Date(midnight + 1_000).toISOString();
    assert.equal(refreshInterval(null, midnight, serverEnd), 1_100);
    assert.equal(refreshInterval(null, midnight, market.shop.resets_at), 30_000);
    assert.equal(queueInterval(midnight - 500), 600);
    assert.equal(queueInterval(midnight - 300_000), 30_000);
    assert.equal(queueInterval(midnight - 10_000, 5_000), 5_000);
});

test("у торговца проверяются остатки, монеты и режим игры, шаги не нужны", () => {
    assert.equal(canPlay(market, buy), true);
    assert.equal(canPlay(market, { ...buy, item_id: 1, offer_index: 1 }), false);
    const big = { ...market, shop: { buy: [{ id: -4, offer_index: 0, price: 8, remaining: 2 }] } };
    assert.equal(canPlay(big, buyLarge), false);
    assert.equal(canPlay({ ...big, hero: { ...hero, coins: 8 } }, buyLarge), true);
    assert.equal(canPlay(market, { action: "SELL", item_id: 0 }), false);
    for (const change of [{ cell: "CAMP" }, { encounter: {} }, { shop: null }]) {
        assert.equal(canPlay({ ...market, ...change }, buy), false);
    }
});

test("каждый из трёх одинаковых товаров имеет свой остаток и индекс позиции", () => {
    const run = { ...market, hero: { ...hero, coins: 8 } };
    for (const offer_index of [0, 1, 2, 3, 4, undefined]) {
        assert.equal(canPlay(run, { ...buy, item_id: 1, offer_index }), [1, 3].includes(offer_index));
        assert.equal(canPlay(run, { ...buy, offer_index }), offer_index === 0);
    }
});

test("на закрытой, пройденной и заблокированной карте доступны только результаты", () => {
    for (const end of [{ closed: true }, { finished_at: "today" }, { locked: true }]) {
        for (const [run, action] of [[chest, open], [chest, { direction: "UP" }], [opened, hit],
            [opened, potion], [market, buy], [reward, take], [reward, leave]]) {
            assert.equal(canPlay({ ...run, ...end }, action), false);
        }
    }
});

test("команды сохраняют позицию, нулевой и отрицательный ID, не отправляют цены и не повторяются после 409", async t => {
    const client = new QueryClient();
    client.setQueryData(sessionQuery.queryKey, { user: { id: 42, role: "STUDENT" }, access: "token" });
    const commands = [open, hit, potion, buy, buyLarge, { ...buy, offer_index: 3, item_id: 1 },
        take, leave, swap, guard, end, saveCamp, skipCamp, cast, { ...buy, item_id: -7, offer_index: 6 },
        { action: "DODGE" }, { action: "DEFEND" }, { action: "FLEE" }, { action: "RAISE", item_id: 24 },
        { action: "SUMMON", item_id: 25 }, { action: "DISMISS" }, { action: "COMPANION_ATTACK" }, { action: "COMPANION_GUARD" },
        { action: "FORGE", item_id: 26, sword_id: 127, shield_id: 128, confirmed: true }];
    const payloads = [];
    t.mock.method(globalThis, "fetch", async (url, options) => {
        assert.equal(url, "/api/game/12/action/");
        assert.equal(options.method, "POST");
        assert.equal(options.headers.Authorization, "Bearer token");
        payloads.push(JSON.parse(options.body));
        return payloads.length > commands.length
            ? Response.json({ detail: "Обнови состояние игры." }, { status: 409 })
            : Response.json({ revision: payloads.length, log: ["Событие"] });
    });
    const api = gameApi(client, 42);
    for (const [revision, command] of commands.entries()) {
        const run = await api.action(12, { item_id: 1, offer_index: 1, price: 2, coins: 900,
            sword_id: 11, shield_id: 12, confirmed: false, ...command }, revision);
        assert.equal(run.revision, revision + 1);
        assert.deepEqual(run.log, ["Событие"]);
        assert.deepEqual(payloads[revision], { ...command, revision });
    }
    await assert.rejects(api.action(12, buy, 3), /Обнови состояние/);
    await assert.rejects(gameApi(client, 7).action(12, buy, 6));
    assert.equal(payloads.length, commands.length + 1);
    client.clear();
});

test("изображения врага, товара и вещи из рюкзака загружаются с токеном по отдельным адресам", async t => {
    const { inventoryImage } = await import("../src/api/inventory.ts");
    const client = new QueryClient();
    client.setQueryData(sessionQuery.queryKey, { user: { id: 8, role: "STUDENT" }, access: "valid" });
    const calls = [];
    const images = ["image/png", "image/jpeg", "image/webp", "text/html"];
    t.mock.method(globalThis, "fetch", async (url, options) => {
        calls.push({ url, ...options });
        return new Response("picture", { headers: { "Content-Type": images.shift() } });
    });
    const api = gameApi(client, 8);
    const { signal } = new AbortController();
    assert.equal((await api.enemyImage(7, signal)).type, "image/png");
    assert.equal((await api.offerImage(7, 31, signal)).type, "image/jpeg");
    assert.equal((await inventoryImage(client, 8, 41, signal)).type, "image/webp");
    assert.deepEqual(calls.map(call => call.url), [
        "/api/game/7/enemy-image/", "/api/game/7/offer-image/31/", "/api/inventory/41/image/",
    ]);
    assert.ok(calls.every(call => call.headers.Authorization === "Bearer valid" && call.headers.Accept === "image/*"));
    await assert.rejects(api.offerImage(7, 32, signal));
    await assert.rejects(gameApi(client, 9).enemyImage(7, signal));
    assert.equal(calls.length, 4);
    client.clear();
});

test("Путеводная звезда доступна только из книги вне боя до первой активации и после истечения часа", () => {
    const spell = { id: 12, mana_cost: 5, magic_effect: "GUIDANCE" };
    const hero = { mana: 5, spells: [spell] };
    const run = { started: true, steps: 1, hero };
    const command = { action: "GUIDANCE", item_id: 12 };
    assert.ok(canPlay(run, command));
    assert.equal(canPlay(run, { ...command, item_id: 13 }), false);
    for (const changed of [{ started: false }, { steps: 0 }, { camping: true }, { movement_locked_until: "later" },
        { hero: { ...hero, mana: 4 } }, { hero: { ...hero, spells: [{ ...spell, magic_effect: "ECHO" }] } },
        { guidance: { until: new Date(Date.now() + 60000).toISOString() } }, { battle: {}, encounter: {} }]) {
        assert.equal(canPlay({ ...run, ...changed }, command), false);
    }
    assert.ok(canPlay({ ...run, guidance: { until: new Date(Date.now() - 1).toISOString() } }, command));
    assert.equal(canPlay({ ...run, battle: {}, encounter: {} }, { ...command, action: "CAST" }), false);
});

test("запрос на подсказку передаёт ID свитка, серверное время учитывает расхождение часов", async t => {
    const client = new QueryClient();
    t.after(() => client.clear());
    client.setQueryData(sessionQuery.queryKey, { user: { id: 42, role: "STUDENT" }, access: "token" });
    const guidance = { direction: "UP", server_time: "2025-01-01T23:45:00Z", until: "2025-01-02T00:45:00Z" };
    const command = { action: "GUIDANCE", item_id: 42 };
    t.mock.method(globalThis, "fetch", async (url, init) => {
        assert.equal(url, "/api/game/7/action/");
        assert.deepEqual(JSON.parse(init.body), { ...command, revision: 12 });
        return Response.json({ guidance });
    });
    const run = await gameApi(client, 42).action(7, command, 12);
    assert.ok(Number.isFinite(run.guidance.receivedAt));
    assert.equal(guidanceDeadline(run.guidance), run.guidance.receivedAt + 3600000);
});
