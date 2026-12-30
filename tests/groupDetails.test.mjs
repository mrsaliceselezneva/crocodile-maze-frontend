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

test("из просмотра можно редактировать свою готовую карту и черновик, но не выданную или чужую карту", async () => {
    const { MazeViewActions } = await vite.ssrLoadModule("/src/pages/Admin/mazes/MazeList.tsx");
    for (const status of ["READY", "DRAFT", "IN_USE"]) {
        for (const can_edit of [true, false]) {
            const html = renderToStaticMarkup(h(MazeViewActions, { maze: { status, can_edit }, edit: () => {} }));
            assert.ok(html.includes('data-status="' + status + '"'));
            if (can_edit && status !== "IN_USE") assert.match(html, /<button [^>]+>.*Редактировать<\/button>/);
            else assert.doesNotMatch(html, /<button/);
        }
    }
});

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

test("в списках и карточках виден создатель, в группе отдельно указан назначенный учитель", async t => {
    const { default: GroupsPage } = await vite.ssrLoadModule("/src/pages/Admin/groups/GroupsPage.tsx");
    const { default: MazeList } = await vite.ssrLoadModule("/src/pages/Admin/mazes/MazeList.tsx");
    const { Parameters } = await vite.ssrLoadModule("/src/pages/Admin/mazes/BoardPanel.tsx");
    const { ToastContext } = await vite.ssrLoadModule("/src/components/Controls/useToast.ts");
    const client = new QueryClient();
    t.after(() => client.clear());
    const creator = { id: 5, username: "@creator", first_name: "Лев", last_name: "Тестов" };
    const teacher = { id: 3, username: "guide", first_name: "Анна", last_name: "Миронова" };
    const group = { id: 1, name: "7А", teacher, creator, allow_squads: true, invitations: [], student_count: 0, maze_count: 0,
        students: [], assignments: [] };
    const maze = { id: 4, code: "MZ-0004", creator, width: 7, height: 7, generation: "MANUAL", min_path: null,
        can_edit: true, status: "DRAFT", objects: [], monsters: [], chests: 0, mimics: [], merchants: 0, camps: 0 };
    const render = (node, url) => renderToStaticMarkup(h(QueryClientProvider, { client },
        h(ToastContext.Provider, { value: () => {} }, h(MemoryRouter, { initialEntries: [url] }, node))));
    const filter = { page: 1, size: defaultPageSize };
    client.setQueryData(["admin-groups", 3, { ...filter, search: "" }], { count: 1, results: [group] });
    client.setQueryData(["admin-mazes", 3, { ...filter, status: "" }], { count: 1, results: [maze] });
    client.setQueryData(["admin-group", 3, 1], group);
    const list = render(h(GroupsPage, { userId: 3, teacher: true }), "/groups");
    assert.match(list, /Учитель · Анна Миронова/);
    assert.ok(list.includes(groups.squadsAllowed));
    for (const html of [list, render(h(MazeList, { userId: 3 }), "/game")]) {
        assert.match(html, /Создатель<\/th>/);
        assert.match(html, /@creator<\/td>/);
        assert.doesNotMatch(html, /@@creator/);
    }
    for (const html of [
        render(h(GroupsPage, { userId: 3, teacher: true }), "/groups?group=1"),
        render(h(Parameters, { maze }), "/game"),
    ]) assert.match(html, /Лев Тестов @creator/);
    client.setQueryData(["admin-group", 3, 1], { ...group, creator: null });
    const old = render(h(GroupsPage, { userId: 3, teacher: false }), "/groups?group=1");
    assert.match(old, /Создатель<\/span>Неизвестен/);
    assert.match(old, /Анна Миронова/);
    client.setQueryData(["admin-group", 3, 1], { ...group, teacher: null });
    const noTeacher = render(h(GroupsPage, { userId: 3, teacher: false }), "/groups?group=1");
    assert.ok(noTeacher.includes(groups.assignTeacher));
    assert.ok(noTeacher.includes(groups.squadsAllowed));
    assert.match(noTeacher, /Лев Тестов @creator/);
    assert.doesNotMatch(noTeacher, /Анна Миронова/);
    assert.match(render(h(Parameters, { maze: { ...maze, creator: undefined } }), "/game"), /Неизвестен/);
});

test("личная игра взрослого открывается по назначению, отдельно от карты учеников и их финишей", async t => {
    const { default: GroupsPage } = await vite.ssrLoadModule("/src/pages/Admin/groups/GroupsPage.tsx");
    const { ToastContext } = await vite.ssrLoadModule("/src/components/Controls/useToast.ts");
    const { gameScope } = await vite.ssrLoadModule("/src/pages/Game/api.ts");
    const client = new QueryClient();
    t.after(() => client.clear());
    const map = { id: 71, maze_id: 4, code: "MZ-0004", name: "Север", width: 6, height: 4, progress: [],
        closed: false, winner: null, closes_at: null, won_at: null };
    const player = { id: 99, username: "gold", first_name: "Лев", last_name: "Тестов" };
    const group = { id: 12, name: "8Б", teacher: null, invitations: [], student_count: 0, maze_count: 1,
        students: [], assignments: [map], players: [player] };
    client.setQueryData(["admin-group", 3, 12], group);
    const key = [...gameScope(3, true), "list"];
    const own = { ...map, group_id: 12, group_name: "8Б", can_manage: true, moves: 0, started: false, locked: false };
    const render = (url, teacher = true) => renderToStaticMarkup(h(QueryClientProvider, { client },
        h(ToastContext.Provider, { value: () => {} }, h(MemoryRouter, { initialEntries: [url] },
            h(GroupsPage, { userId: 3, teacher })))));
    const detail = "/groups?group=12";
    for (const teacher of [true, false]) {
        for (const [state, label] of [[{}, game.start], [{ started: true }, game.continue],
            [{ moves: 14, finished_at: "2026-12-20T10:30:00Z" }, game.done]]) {
            client.setQueryData(key, { results: [{ ...own, ...state }] });
            const html = render(detail, teacher);
            assert.ok(html.includes('aria-label="' + label + ' · MZ-0004 · Север"'));
            assert.ok(html.includes('href="/groups?group=12&amp;run=71"'));
            assert.ok(html.includes('href="/game?maze=4&amp;edit=0&amp;group=12&amp;assignment=71"'));
            assert.match(html, /0 из 0/);
            if (state.moves) assert.match(html, /Ходов · 14/);
            assert.match(html, /Взрослые игроки.*Добавить игрока.*Лев Тестов.*Убрать доступ · gold/);
            assert.ok(html.includes(groups.playersHint));
        }
    }
    for (const state of [{ locked: true }, { closed: true }, { group_id: 51 }, { id: 4 }]) {
        client.setQueryData(key, { results: [{ ...own, ...state }] });
        assert.doesNotMatch(render(detail), /run=/);
    }
    client.setQueryData(["admin-groups", 3, { page: 1, size: defaultPageSize, search: "" }], { count: 0, results: [] });
    client.setQueryData(key, { results: [own, { ...own, group_id: 51, group_name: "9В", id: 102, can_manage: false }] });
    const list = render("/groups");
    assert.match(list, /Группы для игры.*9В.*MZ-0004 · Север/);
    assert.ok(list.includes('href="/groups?run=102"'));
    assert.doesNotMatch(list, /group=51|run=71|Групп пока нет|Добавить игрока/);
    assert.equal(client.getQueryState(["admin-group", 3, 51]), undefined);
});

test("добавление взрослого по хендлу и снятие доступа отличаются от приглашений ученикам", async () => {
    const { default: GroupDialogs } = await vite.ssrLoadModule("/src/pages/Admin/groups/GroupDialogs.tsx");
    const player = { id: 44, username: "guide", first_name: "Анна", last_name: "Миронова" };
    for (const teacher of [true, false]) {
        const dialog = action => renderToStaticMarkup(h(GroupDialogs, {
            teacher, dialog: { action, groupId: 12, player }, busy: false, error: "",
        }));
        assert.ok(dialog("addPlayer").includes(groups.playerHandle));
        assert.ok(dialog("addPlayer").includes(groups.playerHint));
        assert.ok(dialog("invite").includes(groups.inviteHandle));
        assert.match(dialog("removePlayer"), /Анна Миронова @guide.*Убрать доступ/);
    }
});

test("скрытый или удалённый победитель остаётся с датой финиша без ссылки на профиль", async () => {
    const { default: GroupDetails } = await vite.ssrLoadModule("/src/pages/Admin/groups/GroupDetails.tsx");
    const assignment = { id: 7, maze_id: 4, code: "MZ-0004", width: 5, height: 7, progress: [],
        closed: false, winner: null, closes_at: null, won_at: null };
    const group = { id: 3, invitations: [], student_count: 0, students: [], maze_count: 2, assignments: [
        assignment, { ...assignment, id: 8, maze_id: 5, code: "MZ-0005",
            winners: [], won_at: "2026-12-30T09:34:00Z", closes_at: "2027-01-01T00:00:00+04:00" },
    ] };
    const html = renderToStaticMarkup(h(MemoryRouter, null, h(GroupDetails, { group, busy: false })));
    assert.match(html, /Игрок недоступен<small><time [^>]+>30\.12\.2026, 13:34<\/time>/);
    assert.match(html, /<td>—<\/td>/);
    assert.doesNotMatch(html, /codeforces\.com/);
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
    assert.match(html, /aria-label="История начислений и списаний · owl"/);
    for (const label of ["шаги · owl · 3", "золото · owl · 11", "баллы развития · owl · 4"]) {
        assert.ok(html.includes('aria-label="Начислить или списать ' + label + '"'));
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
        const remaining = { ...group, students: students.slice(1), student_count: 3,
            assignments: [{ ...map, winners: map.winners.slice(1), progress: map.progress.slice(1) }] };
        const after = renderToStaticMarkup(h(MemoryRouter, null, h(GroupDetails, { group: remaining, teacher, busy: false })));
        const winners = after.match(/<table class="group-maps">.*?<\/table>/)[0];
        assert.deepEqual([...winners.matchAll(/profile\/(\w+)"/g)].map(match => match[1]), ["owl", "lynx"]);
        assert.match(winners, /31\.12\.2026, 23:58/);
        assert.match(winners, /02\.01\.2027, 00:00/);
        assert.match(winners, /3 из 3/);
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

test("учитель приглашает и меняет балансы только в своей группе, история скрыта", async () => {
    const { default: GroupDetails } = await vite.ssrLoadModule("/src/pages/Admin/groups/GroupDetails.tsx");
    const student = { id: 9, username: "red", first_name: "Саша", last_name: "Лис", steps: 4, coins: 5, points: 1 };
    const group = { id: 3, teacher: { id: 7 }, student_count: 1, students: [student], maze_count: 0, assignments: [],
        invitations: [{ id: 41, student: { ...student, id: 11, username: "guest7" } }] };
    const render = userId => renderToStaticMarkup(h(MemoryRouter, null,
        h(GroupDetails, { group, userId, teacher: true, busy: false })));
    const html = render(7);
    assert.match(html, /Пригласить ученика/);
    assert.match(html, /Отозвать приглашение · guest7/);
    for (const resource of ["steps", "coins", "points"]) {
        assert.ok(html.includes('data-resource="' + resource + '" title="' + groups.adjust[resource] + '"'));
    }
    assert.doesNotMatch(html, /Добавить учеников|Назначить учителя|История начислений/);
    assert.doesNotMatch(render(101), /Начислить или списать|История начислений/);
    assert.match(html, /Добавить лабиринты/);
});

test("учитель и администратор видят характеристики действующих учеников группы, в списке пользователей кнопка только у учеников", async () => {
    const { default: GroupDetails } = await vite.ssrLoadModule("/src/pages/Admin/groups/GroupDetails.tsx");
    const { default: UsersTable } = await vite.ssrLoadModule("/src/pages/Admin/users/UsersTable.tsx");
    const student = { id: 8, username: "owl", first_name: "Анна", last_name: "Орлова", steps: 2, coins: 7, points: 3 };
    const group = { id: 3, teacher: { id: 7 }, student_count: 2, maze_count: 0, assignments: [], invitations: [],
        students: [student, { ...student, id: 9, username: "fox", can_view_stats: false }] };
    const check = node => {
        const html = renderToStaticMarkup(h(MemoryRouter, null, node));
        assert.deepEqual(html.match(/aria-label="Характеристики · [^"]+"/g), ['aria-label="Характеристики · owl"']);
    };
    for (const teacher of [true, false]) {
        check(h(GroupDetails, { group, userId: teacher ? 7 : 1, teacher, busy: false }));
    }
    const rows = [{ ...student, role: "STUDENT" }, ...["TEACHER", "ADMIN", "GUEST"].map((role, i) =>
        ({ ...student, id: 10 + i, username: role.toLowerCase(), role }))];
    check(h(UsersTable, { rows, adminId: 1, order: "id", descending: false }));
});

test("в характеристиках ученика видны параметры и баллы без управления развитием, вне прохождения указаны максимумы", async t => {
    const { StudentStatsDialog } = await vite.ssrLoadModule("/src/pages/Admin/StudentStatsButton.tsx");
    const student = { id: 8, username: "owl", first_name: "Анна", last_name: "Орлова" };
    const client = new QueryClient();
    t.after(() => client.clear());
    const stats = { strength: 4, dexterity: 7, intellect: 12, points: 16, in_battle: false,
        max_health: 10, health_limit: 11, health: null, max_mana: 8, mana_limit: 9, mana: null };
    client.setQueryData(["admin-student-stats", 1, student.id, undefined, undefined], stats);
    client.setQueryData(["admin-student-stats", 1, student.id, 3, 7], { ...stats, health: 9, mana: 5 });
    const render = (groupId, assignmentId) => renderToStaticMarkup(h(QueryClientProvider, { client },
        h(StudentStatsDialog, { userId: 1, student, groupId, assignmentId, onClose: () => {} })));
    const html = render(3, 7);
    const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    for (const label of ["Характеристики", "@owl", "Здоровье", "9/11", "Мана", "5/9", "Сила", "Ловкость",
        "Интеллект", "Баллы развития", " 4 ", " 7 ", " 12 ", " 16 "]) assert.ok(text.includes(label), label);
    assert.doesNotMatch(html, /Улучшить|<button[^>]*>\+1|<form/);
    const summary = render();
    assert.match(summary, /Макс\. здоровье/);
    assert.match(summary, /Макс\. мана/);
    assert.doesNotMatch(summary, /9\/11|5\/9|Улучшить/);
});

test("форма изменения баланса открывается в режиме начисления, сумма пуста, история только для администратора", async () => {
    const { BalanceDialog } = await vite.ssrLoadModule("/src/pages/Admin/groups/StudentBalances.tsx");
    const student = { id: 9, username: "red", first_name: "Саша", last_name: "Лис", steps: 4, coins: 5, points: 0 };
    for (const resource of ["steps", "coins", "points"]) {
        const render = onHistory => renderToStaticMarkup(h(BalanceDialog, { userId: 7, student, resource, onHistory }));
        const form = render();
        assert.match(form, /Саша Лис.*@red/);
        assert.match(form, /aria-pressed="true"[^>]*>Начислить/);
        assert.match(form, /aria-pressed="false"[^>]*>Списать/);
        assert.match(form, /Количество.*inputMode="numeric".*value=""/);
        assert.match(form, /type="submit"[^>]*disabled/);
        assert.equal(form.includes('data-deduct="true" disabled=""'), student[resource] === 0);
        assert.ok(form.includes("Сейчас <strong>" + student[resource]));
        assert.doesNotMatch(form, /История|Подтверждаю списание/);
        assert.ok(render(() => {}).includes(groups.historyFor[resource]));
    }
});

test("в журнале видны вид и время выдачи, источник и идентификатор операции", async () => {
    const { default: GroupDialogs } = await vite.ssrLoadModule("/src/pages/Admin/groups/GroupDialogs.tsx");
    const student = { id: 8, username: "owl", first_name: "Анна", last_name: "Орлова" };
    const dialog = { action: "history", groupId: 3, student };
    const client = new QueryClient();
    const render = teacher => renderToStaticMarkup(h(QueryClientProvider, { client },
        h(GroupDialogs, { dialog, userId: 1, teacher })));
    const key = ["group-grants", 1, 3, student.id, { page: 1, size: defaultPageSize, source: "ALL" }];
    client.setQueryData(key, { count: 0, results: [] });
    assert.match(render(false), /ещё нет начислений и списаний/);
    const row = { request_id: crypto.randomUUID(), amount: 2, resource: "steps", administrator: "fox",
        created_at: "2027-01-11T20:01:00Z", group_id: 5, group_name: "Вечер", source: "MANUAL", detail: "" };
    client.setQueryData(key, { count: 11, results: [row,
        { ...row, request_id: crypto.randomUUID(), resource: "coins", group_id: null, group_name: null },
        { ...row, request_id: crypto.randomUUID(), resource: "points" },
        { ...row, request_id: crypto.randomUUID(), resource: "points", amount: -2, administrator: "teacher" }] });
    const html = render(false);
    for (const hint of ["Шаги +2", "Золото +2", "Баллы развития +2", "@fox", "12.01.2027, 00:01",
        "Группа удалена", "Вечер", "1 / 2", row.request_id]) assert.ok(html.includes(hint), hint);
    assert.match(html, /data-deduct="true">Баллы развития −2.*Кто изменил баланс.*@teacher/);
    assert.doesNotMatch(html, /\+[-−]2|title="Администратор"/);
    assert.equal(render(true), "");
    dialog.resource = "points";
    const auto = { ...row, administrator: null, group_id: null, group_name: null, resource: "points", source: "CODEFORCES",
        detail: "Задачи за прошлый период", created_at: null };
    client.setQueryData([...key.slice(0, -1), { ...key.at(-1), resource: "points" }],
        { count: 2, results: [{ ...row, request_id: crypto.randomUUID(), administrator: null, resource: "points",
            source: "VICTORY", detail: "Хранитель" }, auto] });
    const journal = render(false);
    for (const hint of ["Все источники", "Автоматически · Codeforces", "Задачи за прошлый период", "Ранее",
        "Победа в бою · Вечер", "Хранитель", "Баллы развития +2"]) assert.ok(journal.includes(hint), hint);
    assert.doesNotMatch(journal, /Группа удалена|@fox|Шаги \+|Золото \+/);
    client.clear();
});
