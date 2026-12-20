import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient } from "@tanstack/react-query";
import { AdminApiError, adminImage, adminRequest } from "../src/api/admin.ts";
import { AccessDeniedError, SessionExpiredError } from "../src/api/auth.ts";
import { sessionQuery } from "../src/auth/session.ts";
import { admin, auth } from "../src/i18n/index.ts";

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
        new AdminApiError("Ошибка", { name: [auth.validation.required], effects: ["Повтор эффекта"] }));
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
