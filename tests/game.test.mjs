import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient } from "@tanstack/react-query";
import { sessionQuery } from "../src/auth/session.ts";
import { byGroup, corridors, nextMaze, passageIndex, swipe, coordinates } from "../src/pages/Game/model.ts";
import { gameApi } from "../src/pages/Game/api.ts";

test("очереди независимы, закрытая карта не задерживает следующую", () => {
    const list = [
        { id: 1, group_id: 7, finished_at: "today" },
        { id: 2, group_id: 8 },
        { id: 3, group_id: 7, closed: true },
        { id: 4, group_id: 7 },
        { id: 5, group_id: 7, locked: true },
    ];
    assert.deepEqual(byGroup(list).map(group => group.map(row => row.id)), [[1, 3, 4, 5], [2]]);
    assert.equal(nextMaze(list[0], list)?.id, 4);
    assert.equal(nextMaze(list[3], list), undefined);
    assert.equal(nextMaze(list[1], list), undefined);
});

test("свайп и короткое касание не путаются, диагональ не тратит шаг", () => {
    assert.equal(swipe(0, -32), "UP");
    assert.equal(swipe(-37, 3), "LEFT");
    assert.equal(swipe(100, 25), "RIGHT");
    assert.equal(swipe(-3, 100), "DOWN");
    assert.equal(swipe(23, 1), undefined);
    assert.equal(swipe(100, -90), undefined);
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

test("следы используют координаты редактора, рисуются только известные проходы", () => {
    assert.equal(coordinates(0, 3), "1 · 1");
    assert.equal(coordinates(5, 3), "3 · 2");
    assert.equal(corridors({ width: 3, visited: [0, 3], visited_exits: [1, 10] }), "M0 0v-.5M0 -1v.5M0 -1h.5");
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
    await assert.rejects(gameApi(client, 22).sync());
    assert.equal(calls.length, 1);
    client.clear();
});
