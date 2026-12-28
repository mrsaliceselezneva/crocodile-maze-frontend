import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { createServer } from "vite";
import { mazeLabel } from "../src/api/mazeName.ts";
import { sessionQuery } from "../src/auth/session.ts";
import { mazes } from "../src/i18n/index.ts";
import { defaultPageSize } from "../src/pagination.ts";
import { candidates } from "../src/pages/Admin/groups/requests.ts";
import { emptyMaze, readMaze, saveRequest, setCell } from "../src/pages/Admin/mazes/model.ts";
import { refreshMaze, renameMaze } from "../src/pages/Admin/mazes/requests.ts";

const map = {
    ...emptyMaze(3, 2), id: 8, code: "MZ-0008", name: "Сады", status: "IN_USE", revision: 3, can_edit: true,
    camps: 0, chests: 0, merchants: 0, monsters: [], mimics: [], path_length: 3,
    objects: [{ index: 0, type: "START" }, { index: 5, type: "FINISH" }],
};

test("название сохраняется вместе с картой и может быть удалено без изменения кода", () => {
    assert.equal(mazeLabel(map), "MZ-0008 · Сады");
    for (const name of ["", "  ", undefined]) assert.equal(mazeLabel({ ...map, name }), map.code);
    for (const name of ["  Сады  ", "   ", "д".repeat(100)]) {
        const newMap = setCell({ ...emptyMaze(3, 2), name }, 0, "START");
        assert.equal(saveRequest(newMap, "DRAFT").body.name, name.trim());
        const original = readMaze({ ...map, status: "READY" });
        const changed = setCell({ ...original, name }, 1, "CAMP");
        const { body } = saveRequest(changed, "READY", original);
        assert.equal(body.name, name.trim());
        assert.equal(original.name, "Сады");
        assert.equal(body.revision, original.revision);
        assert.ok(!("code" in body));
    }
    assert.throws(() => saveRequest({ ...map, name: "д".repeat(101) }, "DRAFT"), { message: mazes.nameLimit });
    assert.throws(() => readMaze({ ...map, name: 123 }), { message: mazes.invalid });
});

test("переименование отправляет только название и ревизию, даже для используемой карты", async t => {
    const client = new QueryClient();
    t.after(() => client.clear());
    const fetch = t.mock.method(globalThis, "fetch", async (_, options) =>
        Response.json({ ...map, name: JSON.parse(options.body).name, revision: 4 }));
    for (const role of ["ADMIN", "TEACHER"]) {
        client.setQueryData(sessionQuery.queryKey, { user: { id: 2, role }, access: role });
        for (const name of [" Ущелье ", ""]) {
            const result = await renameMaze(client, 2, map, name);
            const [url, options] = fetch.mock.calls.at(-1).arguments;
            assert.equal(url, "/api/admin/mazes/8/rename/");
            assert.equal(options.method, "POST");
            assert.equal(options.headers.Authorization, "Bearer " + role);
            assert.deepEqual(JSON.parse(options.body), { name: name.trim(), revision: 3 });
            assert.equal(result.revision, 4);
            assert.equal(result.name, name.trim());
            assert.equal(result.status, "IN_USE");
        }
    }
    await assert.rejects(renameMaze(client, 2, { ...map, can_edit: false }, "Лес"), { message: mazes.viewOnly });
    await assert.rejects(renameMaze(client, 2, map, "a".repeat(101)), { message: mazes.nameLimit });
    client.setQueryData(sessionQuery.queryKey, { user: { id: 2, role: "STUDENT" }, access: "student" });
    await assert.rejects(renameMaze(client, 2, map, "Лес"));
    assert.equal(fetch.mock.callCount(), 4);
});

test("список выбора карт для группы ищет по названию и показывает его рядом с кодом", async t => {
    const client = new QueryClient();
    t.after(() => client.clear());
    client.setQueryData(sessionQuery.queryKey, { user: { id: 2, role: "TEACHER" }, access: "teacher" });
    const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ count: 1, results: [map] }));
    const page = await candidates(client, 2, "mazes", { page: 1, size: 10, search: " Сад " }, new AbortController().signal, true);
    const params = new URLSearchParams(fetch.mock.calls[0].arguments[0].split("?")[1]);
    assert.equal(params.get("search"), "Сад");
    assert.equal(params.get("mine"), "true");
    assert.equal(params.get("status"), "READY,IN_USE");
    assert.equal(page.results[0].title, "MZ-0008 · Сады");
});

test("после переименования обновляются список лабиринтов, группы и личная игра", t => {
    const client = new QueryClient();
    t.after(() => client.clear());
    const keys = [["admin-mazes", 2, {}], ["admin-group", 2, 1], ["game", 2, "personal", "list"]];
    for (const key of keys) client.setQueryData(key, {});
    refreshMaze(client, 2, map);
    assert.equal(client.getQueryData(["admin-maze", 2, 8]).name, map.name);
    for (const key of keys) assert.equal(client.getQueryState(key).isInvalidated, true);
});

test("создание, заголовок, поиск, группа и экран игрока показывают название с кодом", async t => {
    const vite = await createServer({
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        cacheDir: "node_modules/.vite-maze-name-test", optimizeDeps: { noDiscovery: true, include: [] },
    });
    t.after(() => vite.close());
    const { ToastContext } = await vite.ssrLoadModule("/src/components/Controls/useToast.ts");
    const { default: NewMaze } = await vite.ssrLoadModule("/src/pages/Admin/mazes/NewMaze.tsx");
    const { MazeHeading } = await vite.ssrLoadModule("/src/pages/Admin/mazes/MazeName.tsx");
    const { default: MazeList } = await vite.ssrLoadModule("/src/pages/Admin/mazes/MazeList.tsx");
    const { default: GroupDetails } = await vite.ssrLoadModule("/src/pages/Admin/groups/GroupDetails.tsx");
    const { default: GamePage } = await vite.ssrLoadModule("/src/pages/Game/GamePage.tsx");
    const client = new QueryClient();
    t.after(() => client.clear());
    const render = (node, url = "/game") => renderToStaticMarkup(h(QueryClientProvider, { client },
        h(ToastContext.Provider, { value: () => {} }, h(MemoryRouter, { initialEntries: [url] }, node))));
    assert.match(render(h(NewMaze, { userId: 2 })), /Название лабиринта.*maxLength="100"/i);
    for (const can_edit of [true, false]) {
        const heading = render(h(MazeHeading, { userId: 2, maze: { ...map, can_edit }, name: map.name }));
        assert.match(heading, /MZ-0008.*Сады/);
        assert.equal(heading.includes('aria-label="Переименовать"'), can_edit);
    }
    client.setQueryData(["admin-mazes", 2, { page: 1, size: defaultPageSize, status: "IN_USE", search: "Сад" }],
        { count: 1, results: [map] });
    const list = render(h(MazeList, { userId: 2 }), "/game?search=Сад&status=IN_USE");
    assert.match(list, /type="search".*value="Сад"/);
    assert.match(list, /MZ-0008.*Сады/);
    const maze = { ...map, maze_id: map.id, group_id: 1, group_name: "Лес", started: false, moves: 0, progress: [] };
    const group = { id: 1, students: [], invitations: [], assignments: [maze], maze_count: 1, student_count: 0 };
    assert.match(render(h(GroupDetails, { group })), /MZ-0008 · Сады/);
    for (const personal of [true, false]) {
        const scope = personal ? ["game", 2, "personal"] : ["game", 2];
        client.setQueryData([...scope, "list"], { results: [maze], steps: 1 });
        const game = h(GamePage, { userId: 2, personal });
        if (!personal) assert.match(render(game, "/game"), /MZ-0008 · Сады/);
        assert.match(render(game, personal ? "/groups?group=1&run=8" : "/game?run=8"), /MZ-0008 · Сады/);
    }
});
