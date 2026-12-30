import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient } from "@tanstack/react-query";
import { sessionQuery } from "../src/auth/session.ts";
import {
    balancePreview, batchLimit, courseFor, maxSteps, readGroup, readGroupRow, studentResult, toggleChoice,
} from "../src/pages/Admin/groups/model.ts";
import { candidates, changeGroup, grantAttempt, grantHistory, groupRequest } from "../src/pages/Admin/groups/requests.ts";

const student = { id: 8, username: "owl", first_name: "Анна", last_name: "Орлова", steps: 3, coins: 7, points: 2 };
const map = { id: 7, maze_id: 23, code: "MZ-0023", width: 5, height: 7, path_length: 14,
    winner: null, won_at: null, closes_at: null, closed: false, progress: [] };
const group = { teacher: null, invitations: [], id: 12, name: "7А", allow_squads: false,
    student_count: 1, maze_count: 1, students: [student], assignments: [map] };

function api(t, ...responses) {
    const client = new QueryClient();
    client.setQueryData(sessionQuery.queryKey, { user: { id: 1, role: "ADMIN" }, access: "token" });
    const calls = [];
    t.mock.method(globalThis, "fetch", async (url, options) => {
        calls.push({ url, ...options });
        const answer = responses.shift();
        return answer instanceof Response ? answer : Response.json(answer);
    });
    return { client, calls };
}

test("создание и переименование группы сохраняют только непустое название", () => {
    assert.deepEqual(groupRequest({ action: "create", name: " 7А ", id: 200 }),
        { path: "groups", method: "POST", body: { name: "7А" } });
    assert.deepEqual(groupRequest({ action: "rename", groupId: 12, name: " 8Б" }),
        { path: "groups/12", method: "PATCH", body: { name: "8Б" } });
    for (const name of ["    ", "a".repeat(151)]) assert.throws(() => groupRequest({ action: "create", name }));
});

test("доступ взрослому выдаётся по хендлу и снимается по id, не меняя состав учеников", async t => {
    const player = { id: 91, username: "Player", first_name: "Лев", last_name: "Лис" };
    const added = { ...group, players: [player] };
    const removed = { ...group, players: [] };
    const { client, calls } = api(t, added, removed, added, removed);
    const add = { action: "addPlayer", groupId: 12, username: "  @Player  " };
    const remove = { action: "removePlayer", groupId: 12, id: 91 };
    for (const role of ["ADMIN", "TEACHER"]) {
        client.setQueryData(sessionQuery.queryKey, { user: { id: 1, role }, access: "token" });
        assert.deepEqual(await changeGroup(client, 1, add), added);
        assert.equal(calls.at(-1).url, "/api/admin/groups/12/players/");
        assert.equal(calls.at(-1).method, "POST");
        assert.deepEqual(JSON.parse(calls.at(-1).body), { username: "Player" });
        assert.deepEqual(await changeGroup(client, 1, remove), removed);
        assert.equal(calls.at(-1).url, "/api/admin/groups/12/players/91/");
        assert.equal(calls.at(-1).method, "DELETE");
    }
    for (const username of ["", " @ ", "a".repeat(151)]) assert.throws(() => groupRequest({ ...add, username }));
    for (const id of [0, -1, 1.5]) assert.throws(() => groupRequest({ ...remove, id }));
    for (const players of [null, {}, [null], [player, player], [{ ...player, id: 0 }]]) {
        assert.throws(() => readGroup({ ...group, players }));
    }
});

test("учитель меняет только разрешение на отряды, не перезаписывая название группы и учителя", async t => {
    const enabled = { ...group, allow_squads: true };
    const { client, calls } = api(t, enabled, group);
    client.setQueryData(sessionQuery.queryKey, { user: { id: 1, role: "TEACHER" }, access: "token" });
    const created = await changeGroup(client, 1, { action: "create", name: "7А", allowSquads: true });
    assert.equal(created.allow_squads, true);
    assert.deepEqual(JSON.parse(calls[0].body), { name: "7А", allow_squads: true });
    const disabled = await changeGroup(client, 1, { action: "rename", groupId: group.id, allowSquads: false });
    assert.equal(disabled.allow_squads, false);
    assert.equal(calls[1].method, "PATCH");
    assert.equal(calls[1].url, "/api/admin/groups/12/");
    assert.deepEqual(JSON.parse(calls[1].body), { allow_squads: false });
    assert.deepEqual(groupRequest({ action: "rename", groupId: 12, teacherId: 22, allowSquads: true }).body,
        { teacher_id: 22, allow_squads: true });
    assert.throws(() => groupRequest({ action: "rename", groupId: 12 }));
    for (const value of ["false", 1, null]) {
        assert.throws(() => readGroup({ ...group, allow_squads: value }));
        assert.throws(() => groupRequest({ action: "rename", groupId: 12, allowSquads: value }));
    }
});

test("создатель группы не зависит от назначенного учителя и не передаётся при записи", () => {
    const creator = { id: 1, username: "admin", first_name: "", last_name: "" };
    const teacher = { id: 3, username: "maple", first_name: "Анна", last_name: "Соколова" };
    const row = { ...group, creator, teacher };
    assert.equal(readGroupRow(row).creator, creator);
    assert.equal(readGroup({ ...row, teacher: null }).creator, creator);
    assert.equal(readGroup({ ...row, creator: null }).creator, null);
    assert.equal(readGroup({ ...group, teacher }).creator, undefined);
    for (const invalid of [false, "admin", {}, { ...creator, id: 0 }, { ...creator, username: "" }]) {
        assert.throws(() => readGroupRow({ ...row, creator: invalid }));
    }
    for (const action of ["create", "rename"]) {
        const request = groupRequest({ action, groupId: group.id, name: "7А", teacherId: teacher.id, creator });
        assert.deepEqual(request.body, { name: "7А", teacher_id: teacher.id });
    }
});

test("очередь сохраняет порядок выбора с разных страниц, повторный выбор переносит карту в конец", () => {
    const first = toggleChoice(new Map(), { id: 23 });
    const second = toggleChoice(first, { id: 3 });
    const last = toggleChoice(toggleChoice(second, { id: 23 }), { id: 23 });
    assert.deepEqual([...first.keys()], [23]);
    assert.deepEqual([...second.keys()], [23, 3]);
    assert.deepEqual([...last.keys()], [3, 23]);
    const body = groupRequest({ action: "mazes", groupId: 12, ids: [23, 3, 23, 5] }).body;
    assert.deepEqual(body, { maze_ids: [23, 3, 5] });
    assert.deepEqual(groupRequest({ action: "students", groupId: 12, ids: [8, 8] }).body, { student_ids: [8] });
    for (const ids of [[], [0], [1.5], Array.from({ length: batchLimit + 1 }, (_, i) => i + 1)]) {
        assert.throws(() => groupRequest({ action: "students", groupId: 12, ids }));
    }
});

test("выбор учеников запрашивает активную роль STUDENT, выбор лабиринтов исключает черновики", async t => {
    const row = { ...map, id: map.maze_id, can_edit: true, revision: 1, status: "IN_USE",
        creator: { id: 1, username: "@birch", first_name: "Анна", last_name: "" },
        camps: 0, merchants: 0, chests: 0, monsters: [], mimics: [] };
    const { client, calls } = api(t,
        { count: 13, results: [{ ...student, role: "STUDENT" }] }, { count: 13, results: [row] },
        { count: 1, results: [{ ...student, role: "TEACHER" }] }, { count: 1, results: [{ ...row, status: "DRAFT" }] });
    const filter = { page: 2, size: 12, search: "  Аня + &page=1 " };
    const choose = kind => candidates(client, 1, kind, filter, new AbortController().signal);
    assert.equal((await choose("students")).results[0].id, student.id);
    const choice = (await choose("mazes")).results[0];
    assert.equal(choice.id, map.maze_id);
    assert.equal(choice.subtitle, "5 × 7 · @birch");
    const [users, mazes] = calls.map(call => new URL(call.url, "http://localhost"));
    assert.equal(users.pathname, "/api/admin/users/");
    assert.equal(mazes.pathname, "/api/admin/mazes/");
    assert.equal(users.searchParams.get("role"), "STUDENT");
    assert.equal(users.searchParams.get("is_active"), "true");
    assert.equal(mazes.searchParams.get("status"), "READY,IN_USE");
    for (const url of [users, mazes]) {
        assert.equal(url.searchParams.get("page"), "2");
        assert.equal(url.searchParams.get("page_size"), "12");
        assert.equal(url.searchParams.get("search"), filter.search.trim());
    }
    await assert.rejects(choose("students"));
    await assert.rejects(choose("mazes"));
});

test("исключение из группы и снятие карты удаляют только связь по ID ученика или карты", async t => {
    const { client, calls } = api(t, { ...group, students: [], student_count: 0 },
        { ...group, assignments: [], maze_count: 0 });
    await changeGroup(client, 1, { action: "removeStudent", groupId: group.id, id: student.id });
    await changeGroup(client, 1, { action: "removeMaze", groupId: group.id, id: map.maze_id });
    assert.deepEqual(calls.map(call => [call.method, call.url]), [
        ["DELETE", "/api/admin/groups/12/students/8/"],
        ["DELETE", "/api/admin/groups/12/mazes/23/"],
    ]);
});

test("форма принимает только количество без знака и учитывает текущий баланс и пределы ресурса", () => {
    for (const resource of ["steps", "coins", "points"]) {
        assert.deepEqual(balancePreview(resource, 7, "3", false), { amount: 3, after: 10 });
        assert.deepEqual(balancePreview(resource, 7, "7", true), { amount: -7, after: 0 });
        assert.match(balancePreview(resource, 7, "8", true).error, /списать не больше 7/);
        assert.ok(balancePreview(resource, 0, "1", true).error);
        const ceiling = resource === "steps" ? maxSteps : Number.MAX_SAFE_INTEGER;
        assert.ok(balancePreview(resource, ceiling, "1", false).error);
        assert.match(balancePreview(resource, ceiling - 1, "2", false).error, /начислить не больше 1/);
        assert.equal(balancePreview(resource, ceiling, "1", true).after, ceiling - 1);
        assert.equal(balancePreview(resource, ceiling, String(maxSteps), true).amount, -maxSteps);
        for (const input of ["", "0", "1.5", "-1", "+1", "1e2", "  ", String(maxSteps + 1)]) {
            assert.equal(balancePreview(resource, 0, input, false).amount, undefined);
            assert.equal(balancePreview(resource, ceiling, input, true).amount, undefined);
        }
    }
});

test("повтор сохраняет ключ только при совпадении группы, ученика, ресурса и суммы со знаком", () => {
    const add = grantAttempt(null, 12, 8, "points", 2);
    assert.equal(grantAttempt(add, 12, 8, "points", 2), add);
    const deduct = grantAttempt(add, 12, 8, "points", -2);
    assert.notEqual(deduct.requestId, add.requestId);
    assert.equal(grantAttempt(deduct, 12, 8, "points", -2), deduct);
    for (const args of [[12, 8, "points", 2], [12, 8, "points", -1], [12, 9, "points", -2],
        [13, 8, "points", -2], [12, 8, "coins", -2]]) {
        assert.notEqual(grantAttempt(deduct, ...args).requestId, deduct.requestId);
    }
});

for (const resource of ["steps", "coins", "points"]) {
    test("повтор начисления после сбоя сохраняет ключ, сумму и ресурс " + resource, async t => {
        const fresh = { ...student, [resource]: student[resource] + 7 };
        const { client, calls } = api(t, {}, { ...group, students: [fresh] });
        const operation = {
            action: "grant", groupId: group.id, studentId: student.id, resource, amount: 7, requestId: crypto.randomUUID(),
        };
        await assert.rejects(changeGroup(client, 1, operation));
        const updated = await changeGroup(client, 1, operation);
        assert.deepEqual(updated.students, [fresh]);
        assert.equal(calls.length, 2);
        for (const call of calls) {
            assert.equal(call.method, "POST");
            assert.equal(call.url, "/api/admin/groups/12/steps/");
            assert.deepEqual(JSON.parse(call.body), {
                student_id: 8, amount: 7, resource: resource.toUpperCase(), request_id: operation.requestId,
            });
        }
        assert.throws(() => groupRequest({ ...operation, resource: "level" }));
        for (const amount of [-maxSteps, -1, 1, maxSteps]) {
            assert.equal(groupRequest({ ...operation, amount }).body.amount, amount);
        }
        for (const amount of [-maxSteps - 1, -3.5, 0, 3.5, maxSteps + 1, NaN, "-2"]) {
            assert.throws(() => groupRequest({ ...operation, amount }));
        }
    });

    test("учитель может начислить и списать " + resource + " до нуля, запрос уходит со знаком", async t => {
        const own = { ...group, teacher: { id: 1, username: "teacher", first_name: "", last_name: "" } };
        const credited = { ...student, [resource]: student[resource] + 1 };
        const { client, calls } = api(t, { ...own, students: [credited] }, {},
            { ...own, students: [{ ...student, [resource]: 0 }] });
        client.setQueryData(sessionQuery.queryKey, { user: { id: 1, role: "TEACHER" }, access: "token" });
        const add = grantAttempt(null, group.id, student.id, resource, 1);
        assert.equal((await changeGroup(client, 1, add)).students[0][resource], credited[resource]);
        const deduct = grantAttempt(null, group.id, student.id, resource, -credited[resource]);
        await assert.rejects(changeGroup(client, 1, deduct));
        assert.equal((await changeGroup(client, 1, deduct)).students[0][resource], 0);
        assert.deepEqual(calls.map(call => JSON.parse(call.body).amount), [1, -credited[resource], -credited[resource]]);
        assert.equal(calls[1].body, calls[2].body);
        assert.equal(calls[1].method, "POST");
        assert.equal(calls[1].url, "/api/admin/groups/12/steps/");
        assert.equal(JSON.parse(calls[1].body).resource, resource.toUpperCase());
    });
}

test("журнал одного ученика запрашивается постранично и допускает записи удалённых групп", async t => {
    const row = {
        request_id: crypto.randomUUID(), created_at: "2027-01-03T19:58:02Z", administrator: "fox", student_id: 8,
        group_id: null, group_name: null, resource: "POINTS", amount: 25, source: "MANUAL", detail: "",
    };
    const page = { count: 11, results: [row] };
    const { client, calls } = api(t, page, { count: 0, results: [] }, ...[
        { student_id: 7 }, { resource: "COINS" }, { amount: 0 }, { created_at: "bad" }, { group_name: "Лес" },
    ].map(fields => ({ count: 1, results: [{ ...row, ...fields }] })));
    const history = resource => grantHistory(client, 1, 12, 8,
        { page: 2, size: 10, resource, source: "ALL" }, new AbortController().signal);
    assert.deepEqual(await history("points"), { count: 11, results: [{ ...row, resource: "points" }] });
    assert.equal(calls[0].method, "GET");
    const path = "/api/admin/groups/12/students/8/grants/?page=2&page_size=10&source=ALL";
    assert.equal(calls[0].url, path + "&resource=POINTS");
    assert.deepEqual(await history(), { count: 0, results: [] });
    assert.equal(calls[1].url, path);
    for (let i = 0; i < 5; i++) await assert.rejects(history("points"));
});

test("автоматические начисления отделены от ручных, у сводки Codeforces может не быть даты", async t => {
    const row = {
        request_id: crypto.randomUUID(), created_at: null, administrator: null, student_id: 8,
        group_id: null, group_name: null, resource: "POINTS", amount: 45, source: "CODEFORCES", detail: "За прошлый период",
    };
    const victory = { ...row, request_id: crypto.randomUUID(), source: "VICTORY", created_at: "2027-01-03T19:58:02Z",
        detail: "Хранитель", group_id: 12, group_name: "Лес" };
    const manual = { ...victory, source: "MANUAL", detail: "", administrator: "fox" };
    const invalid = [manual, { ...victory, amount: -1 }, { ...row, source: "INVENTED" }, { ...victory, created_at: null },
        { ...row, administrator: "fox" }, { ...row, detail: null }, { ...row, amount: 2 ** 53 }];
    const page = (...results) => ({ count: results.length, results });
    const { client, calls } = api(t, page(row, victory), page(manual), page(victory), ...invalid.map(item => page(item)));
    const history = source => grantHistory(client, 1, 12, 8,
        { page: 1, size: 10, resource: "points", source }, new AbortController().signal);
    assert.deepEqual((await history("AUTO")).results.map(x => x.source), ["CODEFORCES", "VICTORY"]);
    assert.deepEqual((await history("MANUAL")).results.map(x => x.source), ["MANUAL"]);
    assert.match(calls[0].url, /&source=AUTO&resource=POINTS$/);
    assert.match(calls[1].url, /&source=MANUAL&resource=POINTS$/);
    await assert.rejects(history("MANUAL"));
    for (const _ of invalid) await assert.rejects(history("AUTO"));
});

test("отрицательная запись в истории допустима только при ручном списании с автором", async t => {
    const row = { request_id: crypto.randomUUID(), created_at: "2027-01-03T19:58:02Z",
        administrator: "teacher", student_id: 8, group_id: 12, group_name: "Лес", resource: "POINTS",
        amount: -7, source: "MANUAL", detail: "" };
    const invalid = [{ source: "VICTORY", administrator: null }, { administrator: null },
        { amount: -maxSteps - 1 }, { amount: 0 }, { amount: -1.5 }];
    const { client } = api(t, ...[{}, {}, ...invalid].map(fields => ({ count: 1, results: [{ ...row, ...fields }] })));
    const history = source => grantHistory(client, 1, 12, 8, { page: 1, size: 10, source }, new AbortController().signal);
    for (const source of ["ALL", "MANUAL"]) {
        assert.deepEqual((await history(source)).results, [{ ...row, resource: "points" }]);
    }
    for (const _ of invalid) await assert.rejects(history("ALL"));
});

test("журнал только для администратора, ученики и гости не могут менять баланс", async t => {
    const { client, calls } = api(t);
    for (const role of ["TEACHER", "STUDENT", "GUEST"]) {
        client.setQueryData(sessionQuery.queryKey, { user: { id: 1, role }, access: "token" });
        await assert.rejects(grantHistory(client, 1, 12, 8, { page: 1, size: 10, source: "ALL" }, new AbortController().signal));
        if (role !== "TEACHER") {
            for (const amount of [2, -2]) await assert.rejects(changeGroup(client, 1, grantAttempt(null, 12, 8, "coins", amount)));
        }
    }
    assert.deepEqual(calls, []);
});

test("даже победитель ждёт закрытия общей карты до конца следующего дня", () => {
    const progress = { student_id: 8, moves: 19, finished_at: "2026-12-20T14:00:00Z" };
    const course = courseFor([
        { ...map, progress: [progress], winner: "owl", won_at: progress.finished_at, closes_at: "2026-12-21T20:00:00Z" },
        { ...map, id: 8, maze_id: 4, code: "MZ-0004", progress: [{ student_id: 8, moves: 2, finished_at: null }] },
    ]);
    assert.deepEqual(course.map(row => [row.number, row.maze_id, row.finished]), [[1, 23, 1], [2, 4, 0]]);
    assert.equal(studentResult(course, 8).map.maze_id, 23);
    assert.equal(studentResult(course, 8).state, "finished");
    assert.equal(studentResult(course, 8, course[1]).state, "locked");
    assert.equal(studentResult(course, 8, course[0]).state, "finished");
    assert.equal(studentResult(course, 9).state, "notStarted");
    assert.equal(studentResult(course, 9, course[1]).state, "locked");
    assert.equal(studentResult(course.slice(0, 1), 8).state, "finished");
});

test("после закрытия открывается следующая карта без зачёта чужого финиша", () => {
    const closed = {
        ...map, closed: true, winner: "leader", won_at: "2026-12-31T23:55:00+04:00",
        closes_at: "2027-01-02T00:00:00+04:00", progress: [{ student_id: 8, moves: 6, finished_at: null }],
    };
    readGroup({ ...group, assignments: [closed] });
    const course = courseFor([
        { ...closed, progress: [...closed.progress, { student_id: 9, moves: 14, finished_at: closed.won_at }] },
        { ...map, id: 8, maze_id: 4, code: "MZ-0004" },
    ]);
    assert.equal(studentResult(course, 8).map.maze_id, 4);
    assert.equal(studentResult(course, 8).completed, 0);
    assert.equal(studentResult(course, 8, course[0]).state, "closed");
    assert.equal(studentResult(course, 8, course[0]).run.moves, 6);
    assert.equal(studentResult(course, 9, course[0]).state, "finished");
    assert.equal(studentResult(course, 9).completed, 1);
    assert.equal(studentResult(course.slice(0, 1), 8).state, "ended");
    assert.equal(studentResult(course.slice(0, 1), 9).state, "completed");
});

test("контроль ответа охватывает чужую группу, дубли назначений, недопустимый баланс и прогресс", () => {
    assert.equal(readGroup(group, group.id), group);
    assert.deepEqual(courseFor([{ ...map, winner: "owl" }])[0].winners, ["owl"]);
    assert.deepEqual(readGroup({ ...group, assignments: [{ ...map, winners: [] }] }).assignments[0].winners, []);
    assert.throws(() => readGroup(group, group.id + 1));
    for (const fields of [
        { student_count: 2 }, { maze_count: 2, assignments: [map, map] },
        { students: [{ ...student, steps: -1 }] }, { students: [{ ...student, steps: null }] },
        { students: [{ ...student, points: -1 }] }, { students: [{ ...student, coins: 1.5 }] },
        { students: [{ ...student, points: Number.MAX_SAFE_INTEGER + 1 }] }, { students: [{ ...student, coins: null }] },
        { assignments: [{ ...map, progress: [{ student_id: 9, moves: 1, finished_at: null }] }] },
        { assignments: [{ ...map, won_at: "bad" }] },
        { assignments: [{ ...map, winners: null }] },
        { assignments: [{ ...map, winners: "owl" }] },
        { assignments: [{ ...map, winners: ["owl", 7] }] },
        { assignments: [{ ...map, winners: ["owl", " "] }] },
        { assignments: [{ ...map, winners: ["owl", "owl"] }] },
        { assignments: [{ ...map, closes_at: "bad" }] },
        { assignments: [{ ...map, closed: true }] },
        { assignments: [{ ...map, closed: "false" }] },
    ]) assert.throws(() => readGroup({ ...group, ...fields }));
});

test("администратор читает характеристики из списка пользователей, учитель — только через группу", async t => {
    const { fetchStudentStats } = await import("../src/pages/Admin/studentStats.ts");
    const stats = { strength: 4, dexterity: 7, intellect: 12, points: 2, in_battle: false,
        max_health: 10, health_limit: 11, health: null, max_mana: 8, mana_limit: 9, mana: null };
    const run = { ...stats, health: 0, mana: 5 };
    const { client, calls } = api(t, stats, stats, run);
    const signal = new AbortController().signal;
    const read = (groupId, assignmentId) => fetchStudentStats(client, 1, student.id, signal, groupId, assignmentId);
    assert.deepEqual(await read(), stats);
    assert.deepEqual(await read(group.id), stats);
    client.setQueryData(sessionQuery.queryKey, { user: { id: 1, role: "TEACHER" }, access: "token" });
    assert.deepEqual(await read(group.id, map.id), run);
    await assert.rejects(read());
    for (const role of ["STUDENT", "GUEST"]) {
        client.setQueryData(sessionQuery.queryKey, { user: { id: 1, role }, access: "token" });
        await assert.rejects(read(group.id));
    }
    assert.deepEqual(calls.map(call => [call.method, call.url]), [
        ["GET", "/api/admin/users/8/stats/"],
        ["GET", "/api/admin/groups/12/students/8/stats/"],
        ["GET", "/api/admin/groups/12/students/8/stats/?assignment_id=7"],
    ]);
});

test("карта запрашивает позиции только для своего назначения и проверяет все три идентификатора", async t => {
    const { fetchPositions, readPositions, mapLink } = await import("../src/pages/Admin/groups/positions.ts");
    const target = { groupId: group.id, mazeId: map.maze_id, assignmentId: map.id };
    const roster = { group_id: group.id, group_name: group.name, maze_id: map.maze_id, assignment_id: map.id,
        closed: false, monsters: [], students: [{ ...student, position: 0, moves: 7, finished_at: null, in_battle: false, locked: false }] };
    const { client, calls } = api(t, roster);
    assert.equal(mapLink(group.id, map), "/game?maze=23&edit=0&group=12&assignment=7");
    assert.deepEqual(await fetchPositions(client, 1, target, 35, new AbortController().signal), roster);
    assert.equal(calls[0].url, "/api/admin/groups/12/mazes/23/positions/?assignment_id=7");
    assert.equal(calls[0].method, "GET");
    for (const change of [{ group_id: 17 }, { maze_id: 54 }, { assignment_id: 9 }, { closed: "нет" },
        { students: [...roster.students, ...roster.students] }]) {
        assert.throws(() => readPositions({ ...roster, ...change }, target, 35));
    }
    for (const position of [-1, 35, null, 2.2, "2", undefined]) {
        assert.throws(() => readPositions({ ...roster, students: [{ ...roster.students[0], position }] }, target, 35));
    }
});

test("несколько учеников на старте видны вместе, ученик без ходов не получает ложную позицию", async () => {
    const { positionStatus, studentsByCell } = await import("../src/pages/Admin/groups/positions.ts");
    const one = { ...student, position: 0, moves: 4, in_battle: true };
    const two = { ...one, id: 21, in_battle: false };
    const three = { ...two, id: 22, position: null, moves: 0 };
    const four = { ...two, id: 23, position: 34, finished_at: "2026-12-21T11:00:00Z" };
    assert.deepEqual([...studentsByCell([one, two, three, four])], [[0, [one, two]], [34, [four]]]);
    assert.equal(positionStatus(one, false), "В бою");
    assert.equal(positionStatus({ ...two, respawn_pending: true }, false), "Поражение");
    assert.equal(positionStatus(two, false), "В пути");
    assert.equal(positionStatus(three, false), "Не начат");
    assert.equal(positionStatus({ ...three, locked: true }, false), "Пока закрыт");
    assert.equal(positionStatus(two, true), "Закрыт");
    assert.equal(positionStatus(four, true), "Финиш");
});

const target = { groupId: group.id, mazeId: map.maze_id, assignmentId: map.id };
const player = { ...student, position: 0, moves: 7, finished_at: null, in_battle: false, locked: false, respawn_pending: true };
const other = { ...player, id: 21, username: "fox", respawn_pending: false };
const monsters = [{ type: "MONSTER", index: 4, monster_id: 18 }, { type: "CHEST", index: 9, monster_id: 5 }];
const roster = { group_id: group.id, group_name: group.name, maze_id: map.maze_id, assignment_id: map.id,
    closed: false, students: [player, other], monsters };
const encounters = { student_id: player.id, objects: [{ type: "CHEST", index: 8 }] };

test("выбор ученика запрашивает его сундуки и сохраняет общих монстров и метки группы", async t => {
    const { fetchPositions, studentsByCell } = await import("../src/pages/Admin/groups/positions.ts");
    const { client, calls } = api(t, roster, { ...roster, encounters });
    const shared = await fetchPositions(client, 1, target, 35, new AbortController().signal);
    assert.deepEqual(shared.monsters, monsters);
    const data = await fetchPositions(client, 1, target, 35, new AbortController().signal, player.id);
    assert.equal(calls[1].url, "/api/admin/groups/12/mazes/23/positions/?assignment_id=7&student_id=8");
    assert.deepEqual(data.monsters, shared.monsters);
    assert.deepEqual(data.encounters, encounters);
    assert.deepEqual(studentsByCell(data.students).get(0), [player, other]);
});

test("при исчезновении участника запрашиваем общий список, ошибку назначения не повторяем бесконечно", async t => {
    const { fetchPositions } = await import("../src/pages/Admin/groups/positions.ts");
    const missing = () => Response.json({}, { status: 404 });
    const remaining = { ...roster, students: [other] };
    const { client, calls } = api(t, missing(), remaining, missing(), missing(), Response.json({}, { status: 500 }));
    const fetch = () => fetchPositions(client, 1, target, 35, new AbortController().signal, player.id);
    assert.deepEqual(await fetch(), remaining);
    assert.equal(calls[1].url, "/api/admin/groups/12/mazes/23/positions/?assignment_id=7");
    await assert.rejects(fetch(), { status: 404 });
    assert.equal(calls.length, 4);
    await assert.rejects(fetch(), { status: 500 });
    assert.equal(calls.length, 5);
});

test("автовыбор только одного начавшего учитывает совпавшие позиции, сброс прохождения и уход участника", async () => {
    const { encounterOwner } = await import("../src/pages/Admin/groups/positions.ts");
    const idle = { ...other, position: null, moves: 0 };
    assert.equal(encounterOwner([idle]), undefined);
    assert.equal(encounterOwner([player, idle]), player);
    assert.equal(encounterOwner([player, other]), undefined);
    assert.equal(encounterOwner([player, other], other.id), other);
    assert.equal(encounterOwner([player, idle], other.id), player);
    assert.equal(encounterOwner([other], player.id), other);
    assert.equal(encounterOwner([player, other], 999), undefined);
});

test("при выборе ученика меняются только обычные сундуки, монстры и мимики остаются общими", async () => {
    const { groupGrid } = await import("../src/pages/Admin/groups/positions.ts");
    const fixed = [{ type: "START", index: 0 }, { type: "FINISH", index: 34 }, { type: "CAMP", index: 2 },
        { type: "MERCHANT", index: 3 }];
    const chests = [...encounters.objects, { type: "CHEST", index: 12 }];
    const maze = { width: 5, height: 7, walls: Array(35).fill(0), chests: 3,
        monsters: [{ monster_id: 18, name: "Волк", count: 2 }], mimics: [{ monster_id: 5, name: "Мимик", count: 1 }],
        objects: [...fixed, { type: "MONSTER", monster_id: 18, index: 6 },
            { type: "MONSTER", monster_id: 18, index: 7 }, monsters[1], ...chests] };
    const original = structuredClone(maze);
    const shared = [...fixed, ...monsters];
    assert.deepEqual(groupGrid(maze).objects, [...fixed, ...chests]);
    assert.deepEqual(groupGrid(maze, monsters).objects, [...shared, ...chests]);
    assert.deepEqual(groupGrid(maze, monsters, player.id).objects, shared);
    assert.deepEqual(groupGrid(maze, monsters, other.id, encounters).objects, shared);
    const selected = groupGrid(maze, monsters, player.id, encounters);
    assert.deepEqual(selected.objects, [...shared, ...encounters.objects]);
    assert.deepEqual(selected.monsters, [{ monster_id: 18, name: "Волк", count: 1 }]);
    assert.deepEqual(selected.mimics, maze.mimics);
    assert.equal(selected.chests, 2);
    assert.deepEqual(groupGrid(maze, monsters, player.id, { ...encounters, objects: [] }).objects, shared);
    assert.deepEqual(groupGrid(maze, monsters, player.id, { ...encounters, objects: [{ type: "CHEST", index: 2 }] }).objects, shared);
    const cleared = groupGrid(maze, [], player.id, encounters);
    assert.deepEqual(cleared.objects, [...fixed, ...encounters.objects]);
    assert.deepEqual(cleared.monsters, []);
    assert.deepEqual(cleared.mimics, []);
    assert.equal(cleared.chests, 1);
    assert.deepEqual(maze, original);
});

test("обязательные общие позиции проверяют координаты, типы и ID в том числе у мимиков", async () => {
    const { readPositions } = await import("../src/pages/Admin/groups/positions.ts");
    const valid = { ...roster, students: [], monsters: [...monsters, { ...monsters[0], index: 6 }] };
    assert.equal(readPositions(valid, target, 35), valid);
    for (const bad of [undefined, null, {}, [null], [{ type: "MONSTER", index: 2 }], [{ type: "CHEST", index: 2 }],
        [{ ...monsters[0], type: "CAMP" }], [{ ...monsters[0], index: 35 }], [{ ...monsters[1], index: -1 }],
        [{ ...monsters[0], monster_id: 0 }], [{ ...monsters[1], monster_id: "5" }], [...monsters, monsters[0]]]) {
        assert.throws(() => readPositions({ ...roster, monsters: bad }, target, 35));
    }
});

test("ученику принадлежат только обычные сундуки на свободных клетках", async () => {
    const { readPositions } = await import("../src/pages/Admin/groups/positions.ts");
    assert.throws(() => readPositions({ ...roster, encounters }, target, 35));
    for (const bad of [undefined, null, {}, { ...encounters, student_id: other.id }, { ...encounters, objects: null }]) {
        assert.throws(() => readPositions({ ...roster, encounters: bad }, target, 35, player.id));
    }
    for (const objects of [[null], [{ type: "MONSTER", index: 11, monster_id: 18 }], [{ type: "START", index: 0 }],
        [{ type: "CHEST", index: 10, monster_id: 5 }], [...encounters.objects, ...encounters.objects],
        [{ type: "CHEST", index: 35 }], [{ type: "CHEST", index: -1 }], [{ type: "CHEST", index: 2, monster_id: "1" }],
        [{ type: "MONSTER", index: 4, monster_id: 0 }], [...encounters.objects, { type: "CHEST", index: 4 }]]) {
        assert.throws(() => readPositions({ ...roster, encounters: { ...encounters, objects } }, target, 35, player.id));
    }
    assert.throws(() => readPositions({ ...roster, students: [{ ...player, respawn_pending: "нет" }] }, target, 35));
});

test("назначение и снятие учителя, приглашение по хендлу и удаление группы", async t => {
    const teacher = { id: 22, username: "owl_t", first_name: "Анна", last_name: "Миронова" };
    const pending = { id: 4, student: { ...student, id: 9, username: "panda" } };
    const assigned = { ...group, teacher };
    const { client, calls } = api(t, { count: 1, results: [{ ...teacher, role: "TEACHER" }] },
        assigned, { ...assigned, invitations: [pending] }, assigned, group, new Response(null, { status: 204 }));
    const groupId = group.id;
    const people = await candidates(client, 1, "teachers", { page: 1, size: 12, search: "" }, new AbortController().signal);
    assert.equal(people.results[0].id, teacher.id);
    assert.match(calls[0].url, /role=TEACHER.*is_active=true/);
    const change = command => changeGroup(client, 1, { groupId, ...command });
    assert.equal((await change({ action: "rename", teacherId: teacher.id, name: "7А" })).teacher.id, teacher.id);
    assert.deepEqual(JSON.parse(calls[1].body), { name: "7А", teacher_id: 22 });
    const result = await change({ action: "invite", username: " @panda " });
    assert.deepEqual(result.invitations, [pending]);
    assert.deepEqual(JSON.parse(calls[2].body), { username: "panda" });
    assert.equal(calls[2].url, "/api/admin/groups/12/invitations/");
    await change({ action: "revoke", id: 4 });
    assert.equal(calls[3].method, "DELETE");
    assert.equal(calls[3].url, "/api/admin/groups/12/invitations/4/");
    await change({ action: "rename", name: "7А", teacherId: null });
    assert.deepEqual(JSON.parse(calls[4].body), { name: "7А", teacher_id: null });
    assert.equal(await change({ action: "deleteGroup" }), null);
    assert.equal(calls[5].url, "/api/admin/groups/12/");
    assert.equal(calls[5].method, "DELETE");
    assert.throws(() => groupRequest({ action: "invite", groupId, username: " @" }));
    assert.throws(() => readGroup({ ...group, teacher: { id: -1 } }));
    assert.throws(() => readGroup({ ...group, invitations: [{ ...pending, student: {} }] }));
});

test("учитель выбирает только собственные карты во всех страницах списка", async t => {
    const { client, calls } = api(t, { count: 0, results: [] });
    client.setQueryData(sessionQuery.queryKey, { user: { id: 1, role: "TEACHER" }, access: "token" });
    await candidates(client, 1, "mazes", { page: 1, size: 12, search: "" }, new AbortController().signal, true);
    assert.match(calls[0].url, /mine=true/);
});
