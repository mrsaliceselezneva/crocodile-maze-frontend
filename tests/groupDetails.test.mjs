import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { createServer } from "vite";
import game from "../src/i18n/ru/game.json" with { type: "json" };
import groups from "../src/i18n/ru/groups.json" with { type: "json" };
import { defaultPageSize } from "../src/pagination.ts";

let vite;
before(async () => {
    vite = await createServer({
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        cacheDir: "node_modules/.vite-group-details-test", optimizeDeps: { noDiscovery: true, include: [] },
    });
});
after(() => vite?.close());

test("разрешение на отряды есть у учителя и администратора, для новой группы оно выключено", async () => {
    const { default: GroupDialogs } = await vite.ssrLoadModule("/src/pages/Admin/groups/GroupDialogs.tsx");
    for (const teacher of [true, false]) {
        const dialogHtml = dialog => renderToStaticMarkup(h(GroupDialogs, { teacher, dialog, busy: false, error: "" }));
        const create = dialogHtml({ action: "create" });
        assert.match(create, /type="checkbox" aria-describedby="group-squads-hint"/);
        assert.doesNotMatch(create, /checked=""/);
        assert.ok(create.includes(groups.allowSquads));
        assert.ok(create.includes(groups.squadsHint));
        const edit = dialogHtml({ action: "rename", row: { name: "7А", teacher: null, allow_squads: true } });
        assert.match(edit, /type="checkbox"[^>]*checked=""/);
        assert.equal(edit.includes(groups.assignTeacher), !teacher);
        assert.match(edit, /form="group-name" disabled=""/);
    }
});

test("новые назначения идут первыми до пагинации, а номера и текущая карта ученика сохраняют порядок прохождения", async () => {
    const { default: GroupDetails } = await vite.ssrLoadModule("/src/pages/Admin/groups/GroupDetails.tsx");
    const maze_count = defaultPageSize + 2;
    const student = { id: 8, username: "owl", first_name: "Анна", last_name: "Орлова", steps: 3, coins: 11, points: 4 };
    const assignments = Array.from({ length: maze_count }, (_, index) => ({
        id: 80 - index, maze_id: 50 - index, code: `MZ-${50 - index}`, width: 5, height: 7,
        progress: index === 0 ? [{ student_id: 8, moves: 17, finished_at: "2026-07-14T08:01:00Z" }] : [],
        closed: false, winner: null, closes_at: null, won_at: null,
    }));
    Object.assign(assignments.at(-1), {
        winner: "fox", won_at: "2026-12-31T19:58:00Z", closes_at: "2027-01-01T20:00:00Z",
    });
    const group = { invitations: [], teacher: null, id: 3, student_count: 1, students: [student], maze_count, assignments };
    const original = structuredClone(group);
    const html = renderToStaticMarkup(h(MemoryRouter, null, h(GroupDetails, { group, busy: false })));
    const rows = [...html.matchAll(/<td>(\d+)<\/td><th scope="row"><a[^>]*>(MZ-\d+)<\/a>/g)];
    assert.deepEqual(rows.map(([, number, code]) => [Number(number), code]),
        Array.from({ length: defaultPageSize }, (_, i) => [maze_count - i, assignments.at(-1 - i).code]));
    assert.match(html, /<small>MZ-50<\/small>/);
    assert.match(html, /aria-label="История начислений · owl"/);
    for (const label of ["Начислить шаги · owl · 3", "Начислить золото · owl · 11", "Начислить баллы развития · owl · 4"]) {
        assert.ok(html.includes('aria-label="' + label + '"'));
    }
    assert.deepEqual(group, original);
    for (const label of ["Добавить лабиринты", "Добавить учеников"]) {
        const button = html.match(new RegExp(`<button[^>]*aria-label="${label}"[^>]*>.*?</button>`))?.[0];
        assert.ok(button?.includes('aria-haspopup="dialog"'));
        assert.match(button, /<svg.*<\/svg>Добавить<\/button>$/);
    }
    assert.match(html, /31\.12\.2026, 23:58<\/time>/);
    assert.match(html, /До <time dateTime="2027-01-01T20:00:00Z">02\.01\.2027, 00:00<\/time>/);
    assert.doesNotMatch(html, /Москв|МСК|UTC/);
});

test("для учителя и администратора одна общая победа сохраняет все хендлы и личные финиши", async () => {
    const { default: GroupDetails } = await vite.ssrLoadModule("/src/pages/Admin/groups/GroupDetails.tsx");
    const students = ["fox", "owl", "lynx", "bear"].map((username, id) => ({
        id: id + 1, username, first_name: username, last_name: "", steps: 3, coins: 5, points: 2,
    }));
    const won_at = "2026-12-31T19:58:00Z";
    const map = { id: 11, maze_id: 7, code: "MZ-0007", width: 5, height: 7, closed: false, winner: null,
        winners: ["fox", "owl", "lynx"], won_at, closes_at: "2027-01-01T20:00:00Z",
        progress: students.map(s => ({ student_id: s.id, moves: 15,
            finished_at: s.username === "bear" ? "2026-12-31T19:59:00Z" : won_at })) };
    const group = { invitations: [], id: 3, student_count: students.length, students, maze_count: 1, assignments: [map] };
    for (const teacher of [true, false]) {
        const html = renderToStaticMarkup(h(MemoryRouter, null, h(GroupDetails, { group, teacher, busy: false })));
        const table = html.match(/<table class="group-maps">.*?<\/table>/)[0];
        assert.match(table, /Победители/);
        assert.deepEqual([...table.matchAll(/profile\/(\w+)"/g)].map(match => match[1]), map.winners);
        assert.equal(table.match(/31\.12\.2026, 23:58/g)?.length, 1);
        assert.match(table, /4 из 4/);
        assert.equal(html.match(/<strong>1 из 1<\/strong>/g)?.length, 4);
    }
});

test("летом время в ленте также опережает всемирное на четыре часа", async () => {
    const { default: Posts } = await vite.ssrLoadModule("/src/pages/Posts/Posts.tsx");
    const client = new QueryClient();
    const post = { id: 2, revision: 1, title: "Турнир", body: "Старт", author: "owl", is_rules: false,
        created_at: "2026-07-19T20:04:00Z" };
    client.setQueryData(["posts", 9, 1], { count: 1, results: [post] });
    const html = renderToStaticMarkup(h(QueryClientProvider, { client },
        h(MemoryRouter, null, h(Posts, { user: { id: 9, role: "STUDENT" } }))));
    client.clear();
    assert.match(html, /<time dateTime="2026-07-19T20:04:00Z">20 июля 2026.*00:04<\/time>/i);
});

test("после первого финиша остаётся весь следующий день, ежедневные обновления идут в полночь", () => {
    for (const hint of [groups.order, groups.sequence]) {
        assert.match(hint, /после первого финиша.*до конца следующего дня/i);
    }
    for (const hint of [game.noSteps, game.shopRefresh, groups.sequence]) {
        assert.match(hint, /в полночь/i);
        assert.doesNotMatch(hint, /Москв|МСК|UTC/);
    }
});

test("учитель приглашает и видит балансы без кнопок начисления", async () => {
    const { default: GroupDetails } = await vite.ssrLoadModule("/src/pages/Admin/groups/GroupDetails.tsx");
    const student = { id: 9, username: "red", first_name: "Саша", last_name: "Лис", steps: 4, coins: 5, points: 1 };
    const group = { id: 3, student_count: 1, students: [student], maze_count: 0, assignments: [],
        invitations: [{ id: 41, student: { ...student, id: 11, username: "guest7" } }] };
    const html = renderToStaticMarkup(h(MemoryRouter, null, h(GroupDetails, { group, teacher: true, busy: false })));
    assert.match(html, /Пригласить ученика/);
    assert.match(html, /Отозвать приглашение · guest7/);
    for (const resource of ["steps", "coins", "points"]) {
        assert.ok(html.includes('data-resource="' + resource + '" title="' + groups[resource] + '"'));
    }
    assert.doesNotMatch(html, /Добавить учеников|Начислить|Назначить учителя|История начислений/);
    assert.match(html, /Добавить лабиринты/);
});

test("в журнале видны вид и время выдачи, источник и идентификатор операции", async () => {
    const { default: GroupDialogs } = await vite.ssrLoadModule("/src/pages/Admin/groups/GroupDialogs.tsx");
    const student = { id: 8, username: "owl", first_name: "Анна", last_name: "Орлова" };
    const dialog = { action: "history", groupId: 3, student };
    const client = new QueryClient();
    const render = teacher => renderToStaticMarkup(h(QueryClientProvider, { client },
        h(GroupDialogs, { dialog, userId: 1, teacher })));
    const key = ["group-grants", 1, 3, student.id, { page: 1, size: defaultPageSize }];
    client.setQueryData(key, { count: 0, results: [] });
    assert.match(render(false), /ещё ничего не начисляли/);
    const row = { request_id: crypto.randomUUID(), amount: 2, resource: "steps", administrator: "fox",
        created_at: "2027-01-11T20:01:00Z", group_id: 5, group_name: "Вечер" };
    client.setQueryData(key, { count: 11, results: [row,
        { ...row, request_id: crypto.randomUUID(), resource: "coins", group_id: null, group_name: null },
        { ...row, request_id: crypto.randomUUID(), resource: "points" }] });
    const html = render(false);
    for (const hint of ["Шаги +2", "Золото +2", "Баллы развития +2", "@fox", "12.01.2027, 00:01",
        "Группа удалена", "Вечер", "1 / 2", row.request_id]) assert.ok(html.includes(hint), hint);
    assert.equal(render(true), "");
    client.clear();
});
