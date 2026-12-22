import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { admissionRoles } from "../src/api/auth.ts";
import { sessionQuery } from "../src/auth/session.ts";
import { readUserFilter } from "../src/pages/Admin/listFilters.ts";
import {
    actionConsequence, deleteUser, initialFilter, profileBody, readAdminUser, roleChanges, rowActions, userParams,
} from "../src/pages/Admin/users/users.ts";
import { adminUsers } from "../src/i18n/index.ts";

const admin = {
    id: 8, role: "ADMIN", registration_status: null,
    username: "test_admin", first_name: "Анна", last_name: "Лисова", avatar: null,
};

test("создание предлагает только ученика и учителя и отправляет выбранную роль сразу", () => {
    assert.deepEqual(admissionRoles, ["STUDENT", "TEACHER"]);
    const form = {
        first_name: " Мария ", last_name: " Лисова ", username: " fox ",
        password: "Spruce71!", repeat: "Spruce71!",
    };
    const profile = { first_name: "Мария", last_name: "Лисова", username: "fox" };
    for (const role of admissionRoles) {
        assert.deepEqual(profileBody(form, role), { ...profile, role, password: form.password });
        assert.equal(actionConsequence({ action: "create" }, admin.id, role), adminUsers.consequence.create[role]);
        assert.ok(adminUsers.success.create[role].startsWith(adminUsers.roles[role]));
    }
    assert.equal(actionConsequence({ action: "create" }, admin.id), adminUsers.consequence.create.STUDENT);
    assert.deepEqual(profileBody(form), profile);
});

test("список пользователей передаёт фильтры, сортировку и страницу отдельными параметрами", () => {
    assert.deepEqual(Object.fromEntries(userParams(initialFilter)), {
        page: "1", page_size: "10", ordering: "-id",
    });
    const search = "Иван + fox&role=ADMIN";
    const params = userParams({
        page: 2, size: 25, order: "username", descending: false, search, role: "GUEST",
    });
    assert.deepEqual(Object.fromEntries(new URLSearchParams(params.toString())), {
        page: "2", page_size: "25", ordering: "username", search, role: "GUEST",
    });
});

test("список и фильтр пользователей принимают роль учителя без статуса заявки", () => {
    const teacher = { ...admin, id: 9, role: "TEACHER" };
    assert.deepEqual([admin, teacher].map(readAdminUser), [admin, teacher]);
    assert.throws(() => readAdminUser({ ...teacher, registration_status: "PENDING" }));
    const filter = readUserFilter(new URLSearchParams("role=TEACHER"));
    assert.equal(userParams(filter).get("role"), "TEACHER");
});

test("неизвестный аватар заменяется заглушкой, лишние поля не попадают в кэш", () => {
    const row = { ...admin, avatar: { frame: "unknown" }, is_active: false, extra: "omitted" };
    assert.deepEqual(readAdminUser(row), admin);
    for (const invalid of [{ registration_status: "PENDING" }, { role: "ROOT" }, { id: -1 }]) {
        assert.throws(() => readAdminUser({ ...admin, ...invalid }));
    }
});

test("нельзя удалить себя и администратора или изменить их роль", () => {
    assert.deepEqual(rowActions(admin, admin.id), ["password"]);
    assert.deepEqual(rowActions(admin, 10), ["password"]);
    assert.deepEqual(rowActions({ ...admin, role: "TEACHER" }, admin.id), ["password"]);
});

test("гостя можно сделать учителем независимо от статуса заявки", () => {
    const guest = { ...admin, id: admin.id + 1, role: "GUEST" };
    assert.deepEqual(rowActions({ ...guest, registration_status: "PENDING" }, admin.id), ["approve", "makeTeacher", "password", "delete"]);
    assert.deepEqual(rowActions({ ...guest, registration_status: "REJECTED" }, admin.id), ["accept", "makeTeacher", "password", "delete"]);
    assert.deepEqual(rowActions(guest, admin.id), ["makeTeacher", "password", "delete"]);
});

test("ученик и учитель могут поменять роль или вернуться в гости", () => {
    assert.deepEqual(rowActions({ ...admin, role: "STUDENT" }, 10), ["makeTeacher", "returnToGuest", "password", "delete"]);
    assert.deepEqual(rowActions({ ...admin, role: "TEACHER" }, 10), ["makeStudent", "returnToGuest", "password", "delete"]);
});

test("удаление требует точного хендла и проверяет состояние аккаунта из диалога", async t => {
    const client = new QueryClient();
    t.after(() => client.clear());
    client.setQueryData(sessionQuery.queryKey, { user: admin, access: "valid" });
    const fetch = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 204 }));
    const target = { ...admin, id: 12, role: "TEACHER", username: "@Fox" };
    const remove = (row, input = row.username) => deleteUser(client, admin.id, row, input);
    for (const row of [{ ...target, id: admin.id }, { ...target, role: "ADMIN" }]) {
        await assert.rejects(remove(row), { message: adminUsers.deleteProtected });
    }
    for (const input of ["", "Fox", "@fox", " @Fox", "@Fox "]) {
        await assert.rejects(remove(target, input), { message: adminUsers.deleteMismatch });
    }
    assert.equal(fetch.mock.callCount(), 0);
    for (const [role, registration_status] of [["TEACHER"], ["STUDENT", null], ["GUEST", "PENDING"], ["GUEST", "REJECTED"]]) {
        await remove({ ...target, role, registration_status });
        const [url, options] = fetch.mock.calls.at(-1).arguments;
        assert.equal(url, "/api/admin/users/12/delete/");
        assert.equal(options.method, "POST");
        assert.deepEqual(JSON.parse(options.body), { username: "@Fox", role, registration_status: registration_status ?? null });
    }
    fetch.mock.mockImplementation(async () => Response.json({ detail: "Заявка уже принята" }, { status: 409 }));
    await assert.rejects(remove({ ...target, role: "GUEST", registration_status: "PENDING" }), /Заявка уже принята/);
    assert.equal(fetch.mock.callCount(), 5);
});

test("удаление из заявок и отказов отличается от отказа и требует отдельного подтверждения", async t => {
    const vite = await createServer({
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        cacheDir: "node_modules/.vite-admin-users-test", optimizeDeps: { noDiscovery: true, include: [] },
    });
    t.after(() => vite.close());
    const { default: Requests } = await vite.ssrLoadModule("/src/pages/AccountPage/RegistrationRequests.tsx");
    const { default: UserDialog } = await vite.ssrLoadModule("/src/pages/Admin/users/UserDialog.tsx");
    const client = new QueryClient();
    t.after(() => client.clear());
    const row = { ...admin, id: 9, username: "@Owl", role: "GUEST", registration_status: "PENDING" };
    const render = element => renderToStaticMarkup(h(QueryClientProvider, { client }, element));
    const requests = status => render(h(Requests, {
        adminId: admin.id, decision: {}, requests: {
            rows: [{ ...row, registration_status: status }], filter: { status }, query: {},
        },
    }));
    const pending = requests("PENDING"), rejected = requests("REJECTED");
    assert.match(pending, /aria-label="Отказать @Owl"/);
    assert.doesNotMatch(rejected, /aria-label="Отказать/);
    for (const html of [pending, rejected]) assert.match(html, /aria-label="Удалить пользователя @Owl"/);
    const dialog = render(h(UserDialog, { adminId: admin.id, dialog: { action: "delete", row } }));
    assert.match(dialog, /хендл «@Owl»/);
    assert.match(dialog, /Группы и лабиринты сохранятся/);
    assert.match(dialog, /name="confirmation"[^>]*value=""/);
    assert.match(dialog, /<button[^>]*disabled[^>]*>Удалить навсегда<\/button>/);
    assert.doesNotMatch(dialog, /type="password"|type="radio"|→/);
});

test("подтверждение назначения учителем учитывает состояние заявки", () => {
    const guest = { ...admin, id: 12, role: "GUEST" };
    const explain = row => actionConsequence({ action: "makeTeacher", row }, admin.id);
    assert.equal(explain({ ...guest, registration_status: "PENDING" }), adminUsers.consequence.approve.TEACHER);
    assert.equal(explain({ ...guest, registration_status: "REJECTED" }), adminUsers.consequence.accept.TEACHER);
    assert.equal(explain({ ...guest, role: "STUDENT" }), adminUsers.consequence.makeTeacher);
});

test("приём из заявки и из отказов по умолчанию предлагает ученика и поясняет выбранную роль", () => {
    for (const [action, registration_status] of [["approve", "PENDING"], ["accept", "REJECTED"]]) {
        const dialog = { action, row: { ...admin, role: "GUEST", id: 12, registration_status } };
        assert.equal(actionConsequence(dialog, admin.id), adminUsers.consequence[action].STUDENT);
        for (const role of admissionRoles) {
            const hint = actionConsequence(dialog, admin.id, role);
            assert.match(hint, role === "TEACHER" ? /учител/i : /ученик/i);
        }
    }
});

test("каждая кнопка смены роли соответствует переходу API и имеет тексты для подтверждения и результата", () => {
    for (const [action, endpoint, target] of [
        ["makeTeacher", "make-teacher", "TEACHER"],
        ["makeStudent", "make-student", "STUDENT"],
        ["returnToGuest", "return-to-guest", "GUEST"],
    ]) {
        assert.deepEqual(roleChanges[action], { endpoint, target });
        for (const group of ["action", "consequence", "success"]) assert.ok(adminUsers[group][action]);
    }
});
