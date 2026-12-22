import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient } from "@tanstack/react-query";
import { sessionQuery } from "../src/auth/session.ts";
import { cancelPendingMove, gameApi } from "../src/pages/Game/api.ts";
import { canPlay, directions, mapDirection, queueAfterRun, relativeDirection, runInterval, squadSteps } from "../src/pages/Game/model.ts";

const player = { id: 7, username: "owl", steps: 4 };
const companion = { id: 8, username: "fox", steps: 2 };
const nearby = { id: 9, username: "lynx" };
const squad = {
    members: [player, companion], nearby: [nearby], invited: [], invited_by: null,
    proposal: null, order: [], can_skip: false, turn_id: null,
};
const run = {
    started: true, steps: 4, directions: ["UP"], cell: "CHEST", can_open: true, squad,
    hero: { health: 3, max_health: 5, potions: [{ id: 2 }], tent_id: 3, coins: 5 },
};
const move = { direction: "UP" };
const open = { action: "OPEN" };
const leave = { squad: "LEAVE" };
const confirm = { squad: "CONFIRM" };
const cancel = { squad: "CANCEL" };
const invite = { squad: "INVITE", student_id: nearby.id };
const pitch = { action: "PITCH", item_id: 3 };
const proposal = { direction: "UP", confirmed: [8], proposer_id: 8 };
const voting = { ...run, squad: { ...squad, proposal } };

test("команды отряда передают ревизию, id ученика нужен только для приглашения и отзыва", async t => {
    const client = new QueryClient();
    client.setQueryData(sessionQuery.queryKey, { user: { id: player.id, role: "STUDENT" }, access: "token" });
    const calls = [];
    t.mock.method(globalThis, "fetch", async (url, options) => {
        calls.push([url, options.method, JSON.parse(options.body)]);
        return Response.json({ ...run, revision: 15 });
    });
    const api = gameApi(client, player.id);
    for (const action of ["INVITE", "REVOKE", "ACCEPT", "DECLINE", "CONFIRM", "CANCEL", "LEAVE", "SKIP"]) {
        const response = await api.squad(13, { squad: action, student_id: 9 }, 14);
        assert.equal(response.revision, 15);
        const body = { action, revision: 14 };
        if (action === "INVITE" || action === "REVOKE") body.student_id = 9;
        assert.deepEqual(calls.shift(), ["/api/game/13/squad/", "POST", body]);
    }
    await api.action(13, { action: "LEAVE", item_id: 9 }, 15);
    assert.deepEqual(calls.shift(), ["/api/game/13/action/", "POST", { action: "LEAVE", item_id: 9, revision: 15 }]);
    client.clear();
});

test("уход из игры отзывает только свой подтверждённый переход без повтора и обновления токена", async t => {
    const client = new QueryClient();
    const session = { user: { id: player.id, role: "STUDENT" }, access: "token" };
    const calls = [];
    t.mock.method(globalThis, "fetch", async (url, options) => {
        calls.push([url, options.method, options.keepalive, options.headers.Authorization, JSON.parse(options.body)]);
        return new Response(null, { status: 401 });
    });
    const agreed = { ...proposal, confirmed: [8, 7] };
    const current = { ...run, id: 5, revision: 15, squad: { ...squad, proposal: agreed } };
    await cancelPendingMove(client, 7, current);
    client.setQueryData(sessionQuery.queryKey, session);
    await cancelPendingMove(client, 8, current);
    for (const patch of [{ squad: null }, { squad }, { squad: voting.squad }, { finished_at: "today" },
        { closed: true }, { squad: { ...squad, proposal: { ...agreed, direction: "OPEN" } } }]) {
        await cancelPendingMove(client, 7, { ...current, ...patch });
    }
    assert.deepEqual(calls, []);
    await cancelPendingMove(client, 7, current);
    assert.deepEqual(calls, [["/api/game/5/squad/", "POST", true, "Bearer token", { action: "CANCEL", revision: 15 }]]);
    assert.equal(client.getQueryData(sessionQuery.queryKey), session);
    client.clear();
});

test("в отряде три места с учётом приглашённых, принять и отозвать можно только действующее приглашение", () => {
    const solo = { ...run, squad: { ...squad, members: [] } };
    const pending = { ...run, squad: { ...squad, invited: [nearby], nearby: [] } };
    assert.ok(canPlay(solo, invite, 7));
    assert.ok(canPlay(run, invite, 7));
    assert.ok(!canPlay(run, { squad: "INVITE", student_id: 8 }, 7));
    assert.ok(!canPlay({ ...run, squad: { ...squad, invited: [companion] } }, invite, 7));
    assert.ok(!canPlay(solo, leave, 7));
    assert.ok(canPlay(run, leave, 7));
    const revoke = { squad: "REVOKE", student_id: 9 };
    assert.ok(canPlay(pending, revoke, 7));
    assert.ok(!canPlay(solo, revoke, 7));
    for (const action of ["ACCEPT", "DECLINE"]) {
        assert.ok(!canPlay(solo, { squad: action }, 7));
        assert.ok(canPlay({ ...solo, squad: { ...solo.squad, invited_by: companion } }, { squad: action }, 7));
    }
    for (const patch of [{ squad: null }, { camping: true }, { closed: true }, { locked: true },
        { respawn_pending: true }, { finished_at: "today" }, { camp_pending: true }, { hero: { loot: { id: 9 } } }]) {
        for (const cmd of [invite, leave]) assert.ok(!canPlay({ ...run, ...patch }, cmd, 7));
    }
});

test("аватар виден и у занятых игроков, пригласить можно только доступного соседа", () => {
    const cell = { ...squad, members: [], cellmates: [nearby, companion] };
    assert.ok(canPlay({ ...run, squad: cell }, invite, 7));
    for (const patch of [{ nearby: [] }, { invited_by: companion }, { invited: [nearby] },
        { members: [player, { ...nearby, steps: 4 }] }, { proposal }]) {
        assert.ok(!canPlay({ ...run, squad: { ...cell, ...patch } }, invite, 7));
    }
    assert.ok(!canPlay({ ...run, squad: cell }, { squad: "INVITE", student_id: companion.id }, 7));
    assert.ok(!canPlay({ ...run, squad: cell, movement_locked_until: "today" }, invite, 7));
});

test("голосование блокирует второй шаг и открытие сундука, личные шаги не складываются", () => {
    for (const facing of directions) {
        for (const dir of directions) assert.equal(relativeDirection(mapDirection(dir, facing), facing), dir);
    }
    assert.ok(canPlay(run, move, 7));
    assert.ok(canPlay(run, open, 7));
    assert.ok(canPlay({ ...run, squad: null }, pitch, 7));
    assert.ok(!canPlay(run, pitch, 7));
    const stopped = { ...run, squad: { ...squad, members: [player, { ...companion, steps: 0 }] } };
    assert.ok(!canPlay(stopped, move, 7));
    assert.ok(canPlay(stopped, open, 7));
    assert.ok(!canPlay({ ...run, squad: { ...stopped.squad, proposal } }, confirm, 7));
    assert.ok(canPlay({ ...run, squad: { ...stopped.squad, proposal: { ...proposal, direction: "OPEN" } } }, confirm, 7));
    for (const direction of ["UP", "OPEN"]) {
        const current = { ...run, squad: { ...squad, proposal: { ...proposal, direction } } };
        for (const cmd of [move, open, invite]) assert.ok(!canPlay(current, cmd, 7));
        assert.ok(canPlay(current, confirm, 7));
        assert.ok(!canPlay(current, confirm, 8));
        for (const user of [7, 8]) assert.ok(canPlay(current, cancel, user));
    }
    assert.ok(!canPlay(run, confirm, 7));
    assert.ok(!canPlay(run, cancel, 7));
});

test("лимит отряда равен меньшему запасу и не меняет личный баланс или бесплатные действия", () => {
    assert.equal(squadSteps(), null);
    assert.equal(squadSteps({ ...squad, members: [], steps: null }), null);
    assert.equal(squadSteps(squad), 2);
    assert.equal(squadSteps({ ...squad, members: [player, companion, { ...nearby, steps: 1 }] }), 1);
    assert.equal(squadSteps({ ...squad, steps: 1 }), 1);
    assert.equal(squadSteps({ ...squad, steps: 4 }), 2);
    const stopped = { ...run, squad: { ...squad, steps: 0 } };
    assert.equal(squadSteps(stopped.squad), 0);
    assert.equal(queueAfterRun({ steps: 5, results: [] }, stopped).steps, 4);
    assert.ok(!canPlay(stopped, move, 7));
    assert.ok(!canPlay({ ...run, squad: { ...stopped.squad, proposal } }, confirm, 7));
    assert.ok(canPlay({ ...run, squad: { ...stopped.squad, proposal: { ...proposal, direction: "OPEN" } } }, confirm, 7));
    for (const cmd of [open, leave, { action: "USE", item_id: 2 }]) {
        assert.ok(canPlay(stopped, cmd, 7));
    }
    const fight = { ...stopped, encounter: {}, battle: { remaining: 2 }, squad: { ...stopped.squad, turn_id: 7 } };
    assert.ok(canPlay(fight, { action: "DODGE" }, 7));
    assert.ok(canPlay(fight, { action: "FLEE" }, 7));
});

test("после согласия на переход покупки закончены, до подтверждения можно торговать", () => {
    const buy = { action: "BUY", item_id: 3, offer_index: 2 };
    const market = { ...voting, cell: "MERCHANT", shop: { buy: [{ id: 3, offer_index: 2, price: 4, remaining: 1 }] } };
    assert.ok(canPlay(market, buy, 7));
    assert.ok(!canPlay(market, buy, 8));
});

test("карты и побег только в свой ход, пропуск хода другого игрока разрешает сервер", () => {
    const battle = { ...run, encounter: {}, battle: { remaining: 2 },
        squad: { ...squad, order: [8, 7], turn_id: 8 } };
    for (const cmd of [{ action: "DODGE" }, { action: "FLEE" }, { action: "USE", item_id: 2 }, { action: "END_TURN" }]) {
        assert.ok(!canPlay(battle, cmd, 7));
        assert.ok(canPlay(battle, cmd, 8));
    }
    for (const cmd of [leave, invite, cancel]) assert.ok(!canPlay(battle, cmd, 8));
    const skip = { squad: "SKIP" };
    assert.ok(!canPlay(battle, skip, 7));
    const timedOut = { ...battle, squad: { ...battle.squad, can_skip: true } };
    assert.ok(canPlay(timedOut, skip, 7));
    assert.ok(!canPlay(timedOut, skip, 8));
    assert.ok(!canPlay(timedOut, skip, 9));
});

test("активные отряды и приглашения обновляются чаще, без отрядов остаётся обычный интервал", () => {
    const now = Date.parse("2026-12-20T19:00:00Z");
    const alone = { ...run, squad: { ...squad, members: [] } };
    assert.equal(runInterval({ ...run, squad: null }, now), 30_000);
    assert.equal(runInterval(alone, now), 5_000);
    for (const state of [squad, { ...alone.squad, invited_by: companion }, { ...alone.squad, invited: [nearby] }]) {
        assert.equal(runInterval({ ...run, squad: state }, now), 1_500);
    }
    assert.equal(runInterval(run, now + 3_600_000 - 300), 400);
    assert.equal(runInterval({ ...run, closed: true }, now), 30_000);
});
