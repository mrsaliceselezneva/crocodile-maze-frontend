import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createServer } from "vite";
import { pagesFor } from "../src/pages/AccountPage/routes.ts";

let vite, SectionDeck;
before(async () => {
    vite = await createServer({
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        cacheDir: "node_modules/.vite-post-badges-test", optimizeDeps: { noDiscovery: true, include: [] },
    });
    SectionDeck = (await vite.ssrLoadModule("/src/pages/AccountPage/SectionDeck.tsx")).default;
});
after(() => vite.close());

test("лента выделяет только непрочитанные записи и предлагает отметить все", async t => {
    const Posts = (await vite.ssrLoadModule("/src/pages/Posts/Posts.tsx")).default;
    const client = new QueryClient();
    t.after(() => client.clear());
    const item = { id: 7, title: "Новости", body: "Описание", revision: 1, author: "admin",
        is_rules: false, created_at: "2026-07-19T10:00:00Z" };
    client.setQueryData(["posts", 9, 1], { count: 3, results: [
        { ...item, id: 1, is_rules: true, title: "Правила" }, item, { ...item, id: 6 },
    ] });
    const view = unread => renderToStaticMarkup(h(QueryClientProvider, { client },
        h(MemoryRouter, null, h(Posts, { user: { id: 9, role: "STUDENT" }, unread }))));
    const html = view({ ids: [7], latest: { id: 7, title: item.title, page: 1 } });
    assert.match(html, /Отметить все прочитанными/);
    assert.match(html, /data-new-post="7"/);
    assert.equal(html.match(/class="post-new"/g).length, 1);
    assert.doesNotMatch(view({ ids: [], latest: null }), /Отметить все прочитанными|data-new-post=/);
});

function render(role, expanded, props) {
    const links = pagesFor(role).filter(page => page.icon);
    const current = links[1];
    return renderToStaticMarkup(h(MemoryRouter, { initialEntries: [current.path] }, h(SectionDeck, {
        links, current, expanded, pendingSection: role === "STUDENT" ? "maze" : "users", pendingCount: 0, ...props,
    })));
}

for (const [role, notice, path] of [
    ["STUDENT", "Приглашения в группы", "/game"],
    ["ADMIN", "Заявки на регистрацию", "/users"],
]) {
    test(`свёрнутое меню · новые посты и ${notice} озвучиваются отдельно с точным числом`, () => {
        const html = render(role, false, { pendingCount: 125, unreadPosts: 103, latestTitle: "Бой и магия" });
        const toggle = html.match(/<button.*?<\/button>/)[0];
        assert.ok(toggle.includes(`aria-description="Новые посты · 103 · Бой и магия. ${notice} · 125"`));
        assert.equal(toggle.match(/>99\+<\/span>/g).length, 2);
        assert.equal(html.match(/class="post-count"/g).length, 1);
        assert.equal(html.match(/class="request-count"/g).length, 1);
    });

    test(`раскрытое меню · новые посты только на главной, ${notice} на своём разделе`, () => {
        const html = render(role, true, { pendingCount: 2, unreadPosts: 99, latestTitle: "Сундуки" });
        const links = html.match(/<a\b.*?<\/a>/g);
        const home = links.find(link => link.includes('href="/"'));
        const requests = links.find(link => link.includes(`href="${path}"`));
        assert.match(home, /aria-description="Новые посты · 99 · Сундуки"/);
        assert.match(home, /Главная.*class="post-count" aria-hidden="true" title="Новые посты · 99 · Сундуки">99</);
        assert.ok(requests.includes(`aria-description="${notice} · 2"`));
        assert.match(requests, /class="request-count" aria-hidden="true"[^>]*>2</);
        assert.equal(html.match(/class="(?:post|request)-count"/g).length, 2);
        assert.doesNotMatch(html.match(/<button.*?<\/button>/)[0], /aria-description/);
    });
}

test("нулевой счётчик скрывается вместе с заголовком, а при отсутствии заголовка остаётся число", () => {
    for (const expanded of [true, false]) {
        const empty = render("TEACHER", expanded, { unreadPosts: 0, latestTitle: "Прочитано" });
        assert.doesNotMatch(empty, /post-count|Прочитано|Новые посты|aria-description/);
        const one = render("TEACHER", expanded, { unreadPosts: 1 });
        assert.match(one, /aria-description="Новые посты · 1"/);
        assert.match(one, /class="post-count"[^>]*>1</);
        assert.doesNotMatch(one, /request-count|undefined/);
    }
});
