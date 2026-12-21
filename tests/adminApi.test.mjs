import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient } from "@tanstack/react-query";
import { AdminApiError, adminImage, adminRequest } from "../src/api/admin.ts";
import { AccessDeniedError, SessionExpiredError } from "../src/api/auth.ts";
import { sessionQuery } from "../src/auth/session.ts";
import { admin, auth, mazes } from "../src/i18n/index.ts";
import { changeMaze, inspectMonster } from "../src/pages/Admin/mazes/requests.ts";

const user = { id: 8, role: "ADMIN", username: "admin" };

function api(t, ...responses) {
    const client = new QueryClient();
    client.setQueryData(sessionQuery.queryKey, { user, access: "first" });
    const calls = [];
    t.mock.method(globalThis, "fetch", async (url, options) => {
        calls.push({ url, ...options });
        return responses.shift();
    });
    return { client, calls };
}

const draft = {
    id: 21, code: "MZ-0021", revision: 1, status: "DRAFT", width: 3, height: 2, can_edit: true,
    path_length: null, camps: 0, chests: 0, merchants: 0, monsters: [], mimics: [],
};

test("учитель работает с группами и лабиринтами, монстров читает только для редактора", async t => {
    const empty = { count: 0, results: [] };
    const { client, calls } = api(t, Response.json(empty), Response.json(draft), Response.json(draft),
        Response.json(empty), Response.json({ id: 6 }), new Response(new Blob(["file"], { type: "image/png" })));
    client.setQueryData(sessionQuery.queryKey, { user: { ...user, role: "TEACHER" }, access: "teacher" });
    await adminRequest(client, 8, "groups");
    await adminRequest(client, 8, "mazes/generate", { method: "POST", body: { width: 3 } });
    await changeMaze(client, 8, { action: "copy", row: { ...draft, id: 3 } });
    await adminRequest(client, 8, "monsters", { query: new URLSearchParams({ is_active: "true" }) });
    await adminRequest(client, 8, "monsters/6");
    await adminImage(client, 8, "monsters/6/image");
    for (const path of ["items", "users", "monsters", "users/2"]) {
        await assert.rejects(adminRequest(client, 8, path), SessionExpiredError);
    }
    await assert.rejects(adminRequest(client, 8, "monsters/6", { method: "PATCH" }), SessionExpiredError);
    await assert.rejects(adminImage(client, 8, "items/6/image"), SessionExpiredError);
    for (const action of ["remove", "copy"]) {
        await assert.rejects(changeMaze(client, 8, { action, row: { ...draft, can_edit: false } }), { message: mazes.viewOnly });
    }
    for (const role of ["GUEST", "STUDENT"]) {
        client.setQueryData(sessionQuery.queryKey, { user: { ...user, role }, access: role });
        await assert.rejects(adminRequest(client, 8, "groups"), SessionExpiredError);
        await assert.rejects(adminRequest(client, 8, "mazes"), SessionExpiredError);
    }
    assert.equal(calls.length, 6);
    assert.ok(calls.every(call => call.headers.Authorization === "Bearer teacher"));
});

test("просмотр клетки читает архивного монстра, награду мимика и баллы за босса", async t => {
    const guard = {
        id: 8, name: "Страж", description: "", image: null, is_active: false, is_archived: true, updated_at: "2026-12-20",
        kind: "MONSTER", intelligence: "STATIC", radius: 0, health: 9, defense: 0, coins: 3,
        strength: 4, dexterity: 3, intellect: 2, points: 0,
        attacks: [{ effect: "DAMAGE", value: 4, speed: 2, description: "Укус", allowed_stats: ["strength", "dexterity"] }],
        drop_item_id: null, drop_item_name: null, drop_item_available: false, drop_chance: 0,
    };
    const mimic = { ...guard, id: 9, name: "Мимик", kind: "MIMIC", is_active: true, is_archived: false,
        drop_item_id: 14, drop_item_name: "Ключ", drop_item_available: true, drop_chance: 35 };
    const boss = { ...guard, id: 11, name: "Король", intelligence: "BOSS", intellect: 10, radius: 5, points: 4, is_archived: false,
        is_active: true, drop_item_id: 17, drop_item_name: "Латы", drop_item_available: true, drop_chance: 100 };
    const { client, calls } = api(t, ...[guard, mimic, boss, guard, mimic].map(row => Response.json(row)));
    const view = (type, monster_id) => inspectMonster(client, user.id, { type, monster_id, index: 3 });
    assert.equal(await view("CHEST"), null);
    assert.equal(calls.length, 0);
    assert.deepEqual(await view("MONSTER", 8), guard);
    assert.deepEqual(await view("CHEST", 9), mimic);
    assert.deepEqual(await view("MONSTER", 11), boss);
    await assert.rejects(view("CHEST", 8), /данные монстра/);
    await assert.rejects(view("CHEST", 10), /данные монстра/);
    assert.deepEqual(calls.map(c => c.url), [8, 9, 11, 8, 10].map(id => `/api/admin/monsters/${id}/`));
    assert.ok(calls.every(c => c.method === "GET" && !c.body));
});

test("копирование из списка передаёт версию исходника и получает отдельный черновик", async t => {
    const statuses = ["DRAFT", "READY", "IN_USE"];
    const { client, calls } = api(t, ...statuses.map(() => Response.json(draft, { status: 201 })));
    for (const status of statuses) {
        const row = { ...draft, id: 7, code: "MZ-0007", revision: 3, status, path_length: 2 };
        assert.deepEqual(await changeMaze(client, 8, { row, action: "copy" }), draft);
        assert.equal(row.status, status);
        assert.equal(row.revision, 3);
    }
    assert.equal(calls.length, statuses.length);
    for (const call of calls) {
        assert.equal(call.method, "POST");
        assert.equal(call.url, "/api/admin/mazes/7/copy/");
        assert.deepEqual(JSON.parse(call.body), { revision: 3 });
    }
});

test("удаление проверяет версию из подтверждения и не повторяется при конфликте", async t => {
    const { client, calls } = api(t, Response.json({ detail: "Карта изменена" }, { status: 409 }),
        new Response(null, { status: 204 }));
    const remove = revision => changeMaze(client, 8, { row: { ...draft, revision }, action: "remove" });
    await assert.rejects(remove(3), /Карта изменена/);
    assert.equal(calls.length, 1);
    await remove(4);
    assert.deepEqual(calls.map(c => [c.method, c.url]), [
        ["DELETE", "/api/admin/mazes/21/?revision=3"],
        ["DELETE", "/api/admin/mazes/21/?revision=4"],
    ]);
});

test("используемый лабиринт нельзя удалить, исходник не выдаётся за копию", async t => {
    const { client, calls } = api(t, Response.json(draft));
    const row = { ...draft, status: "IN_USE", path_length: 2 };
    await assert.rejects(changeMaze(client, 8, { action: "remove", row }), { message: mazes.readOnly });
    assert.equal(calls.length, 0);
    await assert.rejects(changeMaze(client, 8, { row: draft, action: "copy" }), /некорректный лабиринт/);
});

test("список валидируется, одиночные записи и ответы без тела поддерживаются", async t => {
    const record = { id: 1, name: "Ключ" };
    const { client, calls } = api(t, Response.json({ count: 0, results: [record] }), Response.json(record),
        new Response(null, { status: 204 }));
    const query = new URLSearchParams({ is_archived: "false", page: "3" });
    await assert.rejects(adminRequest(client, 8, "items", { query }), { message: admin.invalid });
    assert.equal(calls[0].url, "/api/admin/items/?is_archived=false&page=3");
    assert.deepEqual(await adminRequest(client, 8, "items/1"), record);
    assert.equal(await adminRequest(client, 8, "items/1/archive", { method: "POST" }), undefined);
});

test("ошибки отдельных полей и эффектов сохраняются вместе с сообщением сервера", async t => {
    const { client } = api(t, Response.json({
        name: ["This field may not be blank."], effects: [{}, { code: ["Повтор эффекта"] }], detail: "Ошибка",
    }, { status: 400 }));
    await assert.rejects(adminRequest(client, 8, "items", { method: "POST", body: {} }),
        new AdminApiError("Ошибка", { name: [auth.validation.required], effects: ["Повтор эффекта"] }, 400));
});

test("картинка загружается с авторизацией, при отправке файла границу multipart задаёт браузер", async t => {
    const { client, calls } = api(t, Response.json({ id: 2 }), new Response("png", { headers: { "Content-Type": "image/png" } }),
        Response.json({}), new Response(null, { status: 204 }));
    const path = "items/2/image";
    const body = new FormData();
    body.append("image", new Blob(["png"], { type: "image/png" }), "key.png");
    await adminRequest(client, 8, path, { method: "PUT", body });
    assert.equal(calls[0].body, body);
    assert.equal(calls[0].headers["Content-Type"], undefined);
    assert.equal((await adminImage(client, 8, path)).type, "image/png");
    assert.equal(calls[1].headers.Accept, "image/*");
    await assert.rejects(adminImage(client, 8, path), { message: admin.invalid });
    await adminRequest(client, 8, path, { method: "DELETE" });
    for (const call of calls) {
        assert.equal(call.url, "/api/admin/items/2/image/");
        assert.equal(call.headers.Authorization, "Bearer first");
    }
});

test("административная операция повторяется после обновления токена один раз", async t => {
    globalThis.document = { cookie: "csrftoken=test" };
    t.after(() => { delete globalThis.document; });
    const { client, calls } = api(t, new Response(null, { status: 401 }), Response.json({ access: "second" }),
        Response.json(user), new Response(null, { status: 204 }));
    await adminRequest(client, 8, "users/2/return-to-guest", { method: "POST" });
    assert.deepEqual(calls.map(c => c.url), ["/api/admin/users/2/return-to-guest/", "/api/auth/refresh/",
        "/api/auth/me/", "/api/admin/users/2/return-to-guest/"]);
    assert.equal(calls[3].headers.Authorization, "Bearer second");
});

test("после отзыва прав запрос не повторяется, новые обращения блокируются", async t => {
    const { client, calls } = api(t, Response.json({ detail: "Отказано" }, { status: 403 }),
        Response.json({ ...user, role: "STUDENT" }));
    await assert.rejects(adminRequest(client, 8, "users/2/approve", { method: "POST" }), AccessDeniedError);
    await assert.rejects(adminRequest(client, 8, "users"), SessionExpiredError);
    await assert.rejects(adminImage(client, 8, "items/2/image"), SessionExpiredError);
    assert.deepEqual(calls.map(c => c.url), ["/api/admin/users/2/approve/", "/api/auth/me/"]);
});
