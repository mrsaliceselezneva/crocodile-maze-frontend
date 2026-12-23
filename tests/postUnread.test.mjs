import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { SessionExpiredError } from "../src/api/auth.ts";
import { sessionQuery } from "../src/auth/session.ts";
import text from "../src/i18n/ru/posts.json" with { type: "json" };
import { markPostsRead, unreadQuery } from "../src/pages/Posts/unreadQuery.ts";

const latest = { id: 17, page: 2, title: "Новый лабиринт" };
const status = { ids: [17, 7, 5], latest };
const empty = { ids: [], latest: null };
const accepted = () => new Response(null, { status: 204 });

function api(t, ...responses) {
    const client = new QueryClient();
    t.after(() => client.clear());
    const signIn = role => client.setQueryData(sessionQuery.queryKey, { user: { role, id: 4 }, access: "valid" });
    signIn("STUDENT");
    const calls = [];
    t.mock.method(globalThis, "fetch", async (url, options) => {
        calls.push({ url, ...options });
        return responses.shift();
    });
    const query = unreadQuery(client, 4);
    return { client, calls, query, signIn, key: query.queryKey };
}

test("статус постов запрашивается для текущего пользователя каждые 30 секунд и при возврате в окно", async t => {
    const { client, calls, query, signIn, key } = api(t, Response.json(status), Response.json(empty), Response.json(status));
    assert.deepEqual(key, ["post-unread", 4]);
    assert.equal(query.refetchInterval, 30_000);
    assert.equal(query.refetchOnWindowFocus, "always");
    assert.equal(query.retry, false);
    for (const role of ["STUDENT", "TEACHER", "ADMIN"]) {
        signIn(role);
        assert.deepEqual(await client.fetchQuery(query), role === "TEACHER" ? empty : status);
    }
    assert.equal(calls.length, 3);
    for (const call of calls) {
        assert.equal(call.url, "/api/posts/unread/");
        assert.equal(call.method, "GET");
        assert.equal(call.headers.Authorization, "Bearer valid");
    }
});

test("гостю и чужому аккаунту нельзя запрашивать или менять статус, отменённый запрос не отправляется", async t => {
    const { client, calls, query, signIn } = api(t);
    await assert.rejects(query.queryFn({ signal: AbortSignal.abort() }), { name: "AbortError" });
    for (const userId of [8, 4]) {
        if (userId === 4) signIn("GUEST");
        await assert.rejects(client.fetchQuery(unreadQuery(client, userId)), SessionExpiredError);
        await assert.rejects(markPostsRead(client, userId, [7]), SessionExpiredError);
    }
    assert.equal(calls.length, 0);
});

test("нарушенный формат ответа и расхождение списка с последней публикацией не попадают в кэш", async t => {
    const invalid = [null, {}, { ids: [] }, { ids: [], latest }, { ids: [17], latest: null },
        { ids: [17, 17], latest }, { ids: [17, 0], latest }, { ids: [7, 17], latest },
        { ...status, latest: { ...latest, title: " " } }, { ...status, latest: { ...latest, page: -1 } }];
    const { client, query, key } = api(t, ...invalid.map(value => Response.json(value)), new Response("", { status: 503 }));
    client.setQueryData(key, status);
    for (const _ of invalid) await assert.rejects(client.fetchQuery(query), { message: text.invalid });
    await assert.rejects(client.fetchQuery(query), { message: text.error });
    assert.deepEqual(client.getQueryData(key), status);
});

test("отметки отправляют уникальные ID по 100, сохраняют чужой счётчик и убирают старый заголовок", async t => {
    const { client, calls, key } = api(t, accepted(), accepted(), accepted());
    const ids = Array.from({ length: 201 }, (_, i) => i + 1);
    client.setQueryData(key, { ids: [17, 7, 5, 250], latest });
    client.setQueryData(["post-unread", 8], status);
    await markPostsRead(client, 4, [...ids, 7, 201]);
    assert.equal(calls.length, 3);
    for (const [i, call] of calls.entries()) {
        assert.equal(call.url, "/api/posts/read/");
        assert.equal(call.method, "POST");
        assert.equal(call.headers.Authorization, "Bearer valid");
        assert.equal(call.headers["Content-Type"], "application/json");
        assert.deepEqual(JSON.parse(call.body), { ids: ids.slice(i * 100, (i + 1) * 100) });
    }
    assert.deepEqual(client.getQueryData(key), { ids: [250], latest: null });
    assert.equal(client.getQueryState(key).isInvalidated, true);
    assert.deepEqual(client.getQueryData(["post-unread", 8]), status);
    assert.equal(client.getQueryState(["post-unread", 8]).isInvalidated, false);
});

test("до 204 статус сохраняется, ошибка второй пачки оставляет непрочитанными только её посты", async t => {
    const { client, calls, key } = api(t, Response.json({}), accepted(), new Response("", { status: 500 }));
    client.setQueryData(key, status);
    for (const ids of [[], Array(1), [0], [1, -3], ["7"], [2.4], [Number.MAX_SAFE_INTEGER + 1]]) {
        await assert.rejects(markPostsRead(client, 4, ids), { message: text.invalid });
    }
    assert.equal(calls.length, 0);
    await assert.rejects(markPostsRead(client, 4, [17]), { message: text.invalid });
    assert.deepEqual(client.getQueryData(key), status);
    const batch = [7, 5, ...Array.from({ length: 98 }, (_, i) => 100 + i)];
    await assert.rejects(markPostsRead(client, 4, [...batch, 17]), { message: text.readError });
    assert.deepEqual(client.getQueryData(key), { ids: [17], latest });
    assert.equal(client.getQueryState(key).isInvalidated, true);
});

test("после отметки самой новой публикации активный счётчик запрашивает следующий заголовок и страницу", async t => {
    const next = { ids: [7, 5], latest: { id: 7, page: 3, title: "Игровой день" } };
    const { client, calls, key, query } = api(t, accepted(), Response.json(next));
    client.setQueryData(key, status);
    const observer = new QueryObserver(client, { ...query, refetchOnMount: false });
    t.after(observer.subscribe(() => {}));
    await markPostsRead(client, 4, [17]);
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(calls.map(call => call.method), ["POST", "GET"]);
    assert.deepEqual(client.getQueryData(key), next);
});

test("устаревший GET не возвращает прочитанное, параллельные ответы POST сохраняют новые публикации", async t => {
    const stale = Promise.withResolvers();
    const first = Promise.withResolvers();
    const { client, calls, key, query } = api(t, stale.promise, first.promise, accepted());
    client.setQueryData(key, status);
    const request = client.fetchQuery(query).catch(() => undefined);
    const pending = markPostsRead(client, 4, [17]);
    assert.deepEqual(client.getQueryData(key), status);
    const newer = { id: 99, title: "Соревнования", page: 1 };
    client.setQueryData(key, { ids: [99, ...status.ids], latest: newer });
    await markPostsRead(client, 4, [5]);
    assert.equal(calls[0].signal.aborted, true);
    first.resolve(accepted());
    await pending;
    stale.resolve(Response.json(status));
    await request;
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(client.getQueryData(key), { ids: [99, 7], latest: newer });
});
