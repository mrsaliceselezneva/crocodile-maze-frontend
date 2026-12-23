import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient } from "@tanstack/react-query";
import { sessionQuery } from "../src/auth/session.ts";
import { gameApi } from "../src/pages/Game/api.ts";
import { canPlay } from "../src/pages/Game/model.ts";

const squad = {
    leader_id: 1, members: [{ id: 1, username: "owl", steps: 4 }, { id: 2, username: "fox", steps: 2 }],
    signals: [], ballots: [], proposal: null, gift: null, invited: [], invited_by: null, nearby: [],
};
const run = { started: true, steps: 4, directions: ["UP"], hero: {}, squad };
const note = { squad: "NOTE", note: "Вижу следы" };
const elect = { squad: "ELECT", student_id: 2 };
const collective = { squad: "CONSENSUS" };
const offer = { squad: "OFFER", student_id: 2, item_id: 19 };
const receive = { squad: "RECEIVE", item_id: 19 };
const refuse = { squad: "REFUSE", item_id: 19 };
const withdraw = { squad: "WITHDRAW", item_id: 19 };

test("голосовать могут участники, а пометки видны в интерфейсе ведомого", () => {
    assert.ok(canPlay(run, elect, 1));
    assert.ok(canPlay(run, collective, 2));
    assert.ok(!canPlay(run, { ...elect, student_id: 4 }, 2));
    assert.ok(!canPlay(run, elect, 4));
    assert.ok(!canPlay(run, note, 1));
    assert.ok(canPlay(run, note, 2));
    assert.ok(canPlay(run, { ...note, note: "" }, 2));
    assert.ok(!canPlay(run, { ...note, note: "!".repeat(101) }, 2));
    assert.ok(!canPlay({ ...run, squad: { ...squad, leader_id: null } }, note, 2));
    assert.ok(canPlay(run, { direction: "UP" }, 2));
});

test("предмет может принять или отклонить только адресат, отозвать только отправитель", () => {
    const pending = { ...run, squad: { ...squad, gift: { sender_id: 1, recipient_id: 2, item_id: 19 } } };
    assert.ok(canPlay(run, offer, 1));
    assert.ok(!canPlay(run, offer, 2));
    assert.ok(!canPlay(pending, offer, 1));
    assert.ok(canPlay(pending, withdraw, 1));
    assert.ok(!canPlay(pending, withdraw, 2));
    for (const cmd of [receive, refuse]) {
        assert.ok(!canPlay(run, cmd, 2));
        assert.ok(!canPlay(pending, cmd, 1));
        assert.ok(canPlay(pending, cmd, 2));
        assert.ok(!canPlay(pending, { ...cmd, item_id: 20 }, 2));
    }
    for (const patch of [{ battle: {} }, { camp_pending: true }, { closed: true }, { movement_locked_until: "today" }]) {
        for (const cmd of [offer, receive, refuse, withdraw, note, elect, collective]) {
            for (const id of [1, 2]) assert.ok(!canPlay({ ...pending, ...patch }, cmd, id));
        }
    }
});

test("отдельные команды отправляют только выбранные данные и ревизию", async t => {
    const client = new QueryClient();
    client.setQueryData(sessionQuery.queryKey, { user: { id: 1, role: "STUDENT" }, access: "token" });
    const api = gameApi(client, 1);
    const calls = [];
    t.mock.method(globalThis, "fetch", async (url, init) => {
        calls.push([url, init.method, JSON.parse(init.body)]);
        return Response.json(run);
    });
    for (const cmd of [note, elect, collective, offer, receive, refuse, withdraw]) {
        await api.squad(13, { price: 999, ...cmd }, 15);
        const { squad: action, ...params } = cmd;
        assert.deepEqual(calls.shift(), ["/api/game/13/squad/", "POST", { action, ...params, revision: 15 }]);
    }
    client.clear();
});
