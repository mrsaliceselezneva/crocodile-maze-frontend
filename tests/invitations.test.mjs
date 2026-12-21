import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { createServer } from "vite";
import { SessionExpiredError } from "../src/api/auth.ts";
import { sessionQuery } from "../src/auth/session.ts";
import { pagesFor } from "../src/pages/AccountPage/routes.ts";
import { answerInvitation, invitationsQuery } from "../src/pages/Game/invitationQuery.ts";

const invite = {
    id: 8, group_id: 20, group_name: "Лицей 7А",
    teacher: { id: 4, username: "@birch", first_name: "Анна", last_name: "Иванова" },
};
const second = { ...invite, id: 10, group_id: 23, group_name: "Кружок" };
const queue = ["game", 7, "list"];

function api(t, ...responses) {
    const client = new QueryClient();
    t.after(() => client.clear());
    client.setQueryData(sessionQuery.queryKey, { user: { id: 7, role: "STUDENT" }, access: "valid" });
    client.setQueryData(queue, { steps: 0, results: [] });
    const calls = [];
    t.mock.method(globalThis, "fetch", async (url, options) => {
        calls.push({ url, ...options });
        return responses.shift();
    });
    return { client, calls, list: invitationsQuery(client, 7) };
}

test("оба ответа ученика отправляют только accept и обновляют приглашения и очередь лабиринтов", async t => {
    const { client, calls, list } = api(t, Response.json([invite, second]),
        new Response(null, { status: 204 }), new Response(null, { status: 204 }));
    assert.deepEqual(await client.fetchQuery(list), [invite, second]);
    assert.equal(calls[0].url, "/api/game/invitations/");
    assert.equal(calls[0].headers.Authorization, "Bearer valid");
    for (const [id, accept] of [[8, true], [10, false]]) {
        await answerInvitation(client, 7, id, accept);
        const request = calls.at(-1);
        assert.equal(request.method, "POST");
        assert.equal(request.url, "/api/game/invitations/" + id + "/");
        assert.deepEqual(JSON.parse(request.body), { accept });
        assert.deepEqual(client.getQueryData(list.queryKey), accept ? [second] : []);
        assert.equal(client.getQueryState(list.queryKey).isInvalidated, true);
        assert.equal(client.getQueryState(queue).isInvalidated, true);
    }
    assert.equal(calls.length, 3);
});

test("отозванное приглашение исчезает, при отказе сервера можно ответить снова, без автоматического повтора", async t => {
    const { client, calls, list } = api(t, new Response(null, { status: 404 }),
        Response.json({ detail: "Группа заполнена" }, { status: 400 }));
    client.setQueryData(list.queryKey, [invite, second]);
    await assert.rejects(answerInvitation(client, 7, 8, true), /больше не действует/);
    assert.deepEqual(client.getQueryData(list.queryKey), [second]);
    await assert.rejects(answerInvitation(client, 7, 10, true), /Группа заполнена/);
    assert.deepEqual(client.getQueryData(list.queryKey), [second]);
    assert.equal(calls.length, 2);
});

test("не показываем некорректные данные и не отправляем ответы другого пользователя или роли", async t => {
    const invalid = [{}, [null], [invite, invite], [{ ...invite, teacher: null }], [{ ...invite, id: 0 }]];
    const { client, calls, list } = api(t, ...invalid.map(value => Response.json(value)));
    for (const _ of invalid) await assert.rejects(client.fetchQuery(list), /Не удалось загрузить/);
    await assert.rejects(answerInvitation(client, 7, 0, true));
    await assert.rejects(answerInvitation(client, 7, 8, "false"));
    await assert.rejects(answerInvitation(client, 9, 8, true), SessionExpiredError);
    for (const role of ["GUEST", "ADMIN", "TEACHER"]) {
        client.setQueryData(sessionQuery.queryKey, { user: { id: 7, role }, access: "other" });
        await assert.rejects(client.fetchQuery(list), SessionExpiredError);
        await assert.rejects(answerInvitation(client, 7, 8, true), SessionExpiredError);
    }
    assert.equal(calls.length, invalid.length);
});

test("приглашения видны в списке даже без карт, счётчик есть в обоих состояниях меню, чужая карта только для просмотра", async t => {
    const vite = await createServer({
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        cacheDir: "node_modules/.vite-invitations-test", optimizeDeps: { noDiscovery: true, include: [] },
    });
    t.after(() => vite.close());
    const component = async path => (await vite.ssrLoadModule("/src/pages/" + path + ".tsx")).default;
    const Game = await component("Game/GamePage");
    const Menu = await component("AccountPage/SectionDeck");
    const Actions = await component("Admin/mazes/MazeActions");
    const NoMimics = await component("Admin/mazes/NoMimics");
    const client = new QueryClient();
    t.after(() => client.clear());
    client.setQueryData(queue, { steps: 0, results: [] });
    client.setQueryData(invitationsQuery(client, 7).queryKey, [invite]);
    const render = (node, url = "/game") => renderToStaticMarkup(h(QueryClientProvider, { client },
        h(MemoryRouter, { initialEntries: [url] }, node)));
    const list = render(h(Game, { userId: 7 }));
    assert.match(list, /Приглашения в группы/);
    assert.match(list, /Анна Иванова @birch/);
    assert.match(list, /Принять · Лицей 7А/);
    assert.match(list, /Отклонить · Лицей 7А/);
    assert.doesNotMatch(render(h(Game, { userId: 7 }), "/game?run=12"), /Приглашения в группы/);
    const links = pagesFor("STUDENT").filter(page => page.icon);
    for (const expanded of [true, false]) {
        const menu = render(h(Menu, { links, current: links[0], expanded, pendingSection: "maze", pendingCount: 2 }));
        assert.equal(menu.match(/class="request-count"/g)?.length, 1);
        assert.match(menu, /title="Приглашения в группы">2/);
    }
    const readOnly = render(h(Actions, { row: { can_edit: false, status: "IN_USE", code: "MZ-0003" } }));
    assert.match(readOnly, /Просмотреть · MZ-0003/);
    assert.doesNotMatch(readOnly, /aria-haspopup="menu"/);
    for (const role of ["TEACHER", "ADMIN"]) {
        client.setQueryData(sessionQuery.queryKey, { user: { id: 7, role } });
        assert.equal(render(h(NoMimics)).includes('href="/monsters"'), role === "ADMIN");
    }
});
