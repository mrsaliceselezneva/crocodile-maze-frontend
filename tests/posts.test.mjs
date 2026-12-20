import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient } from "@tanstack/react-query";
import { AccessDeniedError, SessionExpiredError } from "../src/api/auth.ts";
import { ChangedPostError, deletePost, getPosts, publishPost, updatePost } from "../src/api/posts.ts";
import { sessionQuery } from "../src/auth/session.ts";
import { errors } from "../src/i18n/index.ts";
import text from "../src/i18n/ru/posts.json" with { type: "json" };
import { applyChange, parseRules } from "../src/pages/Posts/model.ts";

const admin = { id: 8, role: "ADMIN", username: "user8" };
const post = {
    id: 12, revision: 1, author: "user8", title: "Новая карта", body: "Первый абзац.\n\nВторой абзац.",
    is_rules: false, created_at: "2026-12-20T11:00:00Z",
};
const rules = { ...post, id: 1, revision: 2, title: "Правила", is_rules: true, author: null };
const signal = new AbortController().signal;

function api(t, role, ...responses) {
    const client = new QueryClient();
    t.after(() => client.clear());
    client.setQueryData(sessionQuery.queryKey, { user: { ...admin, role }, access: "valid" });
    const calls = [];
    t.mock.method(globalThis, "fetch", async (url, options) => {
        calls.push({ url, ...options });
        const response = responses.shift();
        if (response instanceof Error) throw response;
        return response;
    });
    return { client, calls };
}

test("лента читается с авторизацией по десять постов, правила отличает флаг, а не имя автора", async t => {
    const page = { count: 15, results: [rules, post, { ...post, id: 2, author: null }] };
    const { client, calls } = api(t, "STUDENT", Response.json(page), Response.json({ count: 0, results: [] }));
    assert.deepEqual(await getPosts(client, 8, 1, signal), page);
    assert.deepEqual(await getPosts(client, 8, 2, signal), { count: 0, results: [] });
    assert.deepEqual(calls.map(call => call.url), ["/api/posts/?page=1&page_size=10", "/api/posts/?page=2&page_size=10"]);
    assert.ok(calls.every(call => call.method === "GET" && !call.body && call.headers.Authorization === "Bearer valid"));
});

test("отменённый запрос, чужой сеанс и некорректная страница не обращаются к ленте", async t => {
    const { client, calls } = api(t, "TEACHER");
    await assert.rejects(getPosts(client, 8, 1, AbortSignal.abort()), { name: "AbortError" });
    await assert.rejects(getPosts(client, 9, 1, signal), SessionExpiredError);
    for (const page of [0, -1, 1.1, NaN]) await assert.rejects(getPosts(client, 8, page, signal), { message: text.invalid });
    assert.equal(calls.length, 0);
});

test("неверный формат страницы и неполные записи отклоняются", async t => {
    const invalid = [
        null, [], { count: 1 }, { count: -1, results: [] }, { count: 0, results: [post] },
        { count: 11, results: Array(11).fill(post) },
        ...[{ id: 0 }, { revision: 0 }, { revision: 2.5 }, { revision: undefined }, { author: 7 },
            { title: " " }, { body: null }, { is_rules: 1 }, { created_at: "вчера" }]
            .map(change => ({ count: 1, results: [{ ...post, ...change }] })),
    ];
    const { client } = api(t, "TEACHER", ...invalid.map(value => Response.json(value)));
    for (const _ of invalid) await assert.rejects(getPosts(client, 8, 1, signal), { message: text.invalid });
});

test("ученик, учитель, гость и пользователь с другим id не могут изменить ленту", async t => {
    const { client, calls } = api(t, "ADMIN");
    await assert.rejects(publishPost(client, 9, post), SessionExpiredError);
    await assert.rejects(updatePost(client, 9, rules, post), SessionExpiredError);
    await assert.rejects(deletePost(client, 9, rules), SessionExpiredError);
    for (const role of ["STUDENT", "TEACHER", "GUEST"]) {
        client.setQueryData(sessionQuery.queryKey, { user: { ...admin, role }, access: "valid" });
        await assert.rejects(publishPost(client, 8, post), SessionExpiredError);
        await assert.rejects(updatePost(client, 8, rules, post), SessionExpiredError);
        await assert.rejects(deletePost(client, 8, post), SessionExpiredError);
    }
    assert.equal(calls.length, 0);
});

test("изменение и удаление правил и чужих постов используют актуальную версию", async t => {
    const original = { ...post, author: "owl" };
    const changes = { title: "Изменения правил", body: "Вступление.\n\nЗелья\nОдно действие." };
    const saved = [rules, original].map(item => ({ ...item, ...changes, revision: item.revision + 1 }));
    const { client, calls } = api(t, "ADMIN",
        ...saved.flatMap(item => [Response.json(item), new Response(null, { status: 204 })]));
    for (const [i, source] of [rules, original].entries()) {
        const updated = await updatePost(client, 8, source, { ...post, ...changes, title: " " + changes.title, body: changes.body + "\n" });
        assert.deepEqual(updated, saved[i]);
        await deletePost(client, 8, updated);
        const [patch, remove] = calls.slice(2 * i);
        assert.equal(patch.method, "PATCH");
        assert.equal(patch.url, "/api/posts/" + source.id + "/?revision=" + source.revision);
        assert.deepEqual(JSON.parse(patch.body), changes);
        assert.equal(remove.method, "DELETE");
        assert.equal(remove.url, "/api/posts/" + source.id + "/?revision=" + updated.revision);
        assert.equal(remove.body, undefined);
    }
    assert.ok(calls.every(call => call.headers.Authorization === "Bearer valid"));
});

test("конфликт версии и уже удалённый пост не вызывают повтор запроса", async t => {
    const { client, calls } = api(t, "ADMIN", new Response(null, { status: 409 }), new Response(null, { status: 404 }));
    await assert.rejects(updatePost(client, 8, rules, post), new ChangedPostError(text.conflict));
    await assert.rejects(deletePost(client, 8, rules), new ChangedPostError(text.missing));
    assert.deepEqual(calls.map(call => call.method), ["PATCH", "DELETE"]);
});

test("ошибки ввода, неверный id или версия не приводят к изменению постов", async t => {
    const { client, calls } = api(t, "ADMIN", Response.json(post), Response.json({ ...rules, revision: 3 }));
    await assert.rejects(updatePost(client, 8, post, { ...post, title: "  " }), { message: text.required });
    await assert.rejects(updatePost(client, 8, post, { ...post, body: "x".repeat(10001) }), { message: text.tooLong });
    for (const version of [{ ...post, id: 0 }, { ...post, revision: -1 }, { id: 8 }]) {
        await assert.rejects(updatePost(client, 8, version, post), { message: text.invalid });
        await assert.rejects(deletePost(client, 8, version), { message: text.invalid });
    }
    assert.equal(calls.length, 0);
    // Успех требует того же id и более новой версии.
    await assert.rejects(updatePost(client, 8, post, post), { message: text.invalid });
    await assert.rejects(updatePost(client, 8, post, post), { message: text.invalid });
    assert.equal(calls.length, 2);
});

test("публикация остаётся под правилами, правка не меняет порядок, удаление освобождает первое место", () => {
    const page = { count: 10, results: [rules, ...Array.from({ length: 9 }, (_, i) => ({ ...post, id: i + 2 }))] };
    const published = applyChange(page, { kind: "publish", post });
    assert.deepEqual(published.results.map(row => row.id), [1, 12, 2, 3, 4, 5, 6, 7, 8, 9]);
    assert.equal(published.count, 11);
    assert.equal(page.results[1].id, 2);
    assert.equal(applyChange(published, { kind: "publish", post }), published);
    const newer = { ...rules, title: "Новые правила", revision: 3 };
    const edited = applyChange(published, { kind: "edit", post: newer });
    assert.deepEqual(edited.results[0], newer);
    assert.equal(applyChange(edited, { kind: "edit", post: rules }), edited);
    const deleted = applyChange(edited, { kind: "delete", post: newer });
    assert.equal(deleted.count, 10);
    assert.deepEqual(deleted.results[0], post);
    assert.equal(applyChange(deleted, { kind: "delete", post: newer }), deleted);
    assert.equal(applyChange(deleted, { kind: "publish", post: { ...post, id: 13 } }).results[0].id, 13);
});

test("секции правил допускают одинаковые заголовки, обычный текст остаётся целым", () => {
    assert.deepEqual(parseRules("Вступление\r\n\r\nШаги\r\nПервая строка\r\nВторая строка\r\n\r\nШаги\r\nЕщё текст"), {
        intro: "Вступление", sections: [
            { heading: "Шаги", content: "Первая строка\nВторая строка" },
            { heading: "Шаги", content: "Ещё текст" },
        ],
    });
    for (const body of ["Одна строка", "Раз\nДва\n\nТри", "Раз\n\nЗаголовок\nТекст\n\nЕщё один абзац"]) {
        assert.equal(parseRules(body), null);
    }
});

test("публикация отправляет только текст и заголовок, сохраняя абзацы и обрезая пробелы по краям", async t => {
    const { client, calls } = api(t, "ADMIN", Response.json(post, { status: 201 }));
    const result = await publishPost(client, 8, { ...rules, title: "  " + post.title, body: "\n" + post.body + "  " });
    assert.deepEqual(result, post);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, "POST");
    assert.equal(calls[0].url, "/api/posts/");
    assert.equal(calls[0].headers.Authorization, "Bearer valid");
    assert.equal(calls[0].headers["Content-Type"], "application/json");
    assert.deepEqual(JSON.parse(calls[0].body), { title: post.title, body: post.body });
});

test("пределы заголовка и текста учитываются после обрезки пробелов", async t => {
    const max = { ...post, title: "я".repeat(150), body: "🧩".repeat(10_000) };
    const { client, calls } = api(t, "ADMIN", Response.json(max, { status: 201 }));
    for (const field of ["title", "body"]) {
        await assert.rejects(publishPost(client, 8, { ...post, [field]: " \t\n " }), { message: text.required });
        await assert.rejects(publishPost(client, 8, { ...max, [field]: max[field] + "я" }), { message: text.tooLong });
    }
    assert.equal(calls.length, 0);
    assert.deepEqual(await publishPost(client, 8, { title: " " + max.title, body: max.body + " " }), max);
});

test("ошибки видны, при конфликте, сбое сети или неверном ответе публикация не повторяется", async t => {
    const { client, calls } = api(t, "ADMIN",
        Response.json({ title: ["Заголовок занят."], body: ["Уточни текст."] }, { status: 400 }),
        Response.json({ detail: "Конфликт." }, { status: 409 }), new TypeError("disconnected"),
        new Response("html", { status: 502 }), Response.json({ id: 7 }, { status: 201 }),
        new Response("html", { status: 500 }));
    for (const message of ["Заголовок занят. Уточни текст.", "Конфликт.", errors.noResponse, text.publishError, text.invalid]) {
        await assert.rejects(publishPost(client, 8, post), { message });
    }
    assert.equal(calls.length, 5);
    await assert.rejects(getPosts(client, 8, 1, signal), { message: text.error });
});

test("после отзыва прав клиент возвращает сообщение сервера и повторно проверяет роль", async t => {
    const { client, calls } = api(t, "ADMIN",
        Response.json({ detail: "Только для администратора." }, { status: 403 }),
        Response.json({ ...admin, role: "TEACHER" }));
    await assert.rejects(publishPost(client, 8, post),
        error => error instanceof AccessDeniedError && error.message === "Только для администратора.");
    await assert.rejects(publishPost(client, 8, post), SessionExpiredError);
    assert.deepEqual(calls.map(call => call.url), ["/api/posts/", "/api/auth/me/"]);
});
