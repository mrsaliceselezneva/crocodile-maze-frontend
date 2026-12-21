import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { createServer } from "vite";
import { rewardsKey } from "../src/pages/Game/api.ts";

const info = { handle: "player", active: true, pending: false, error: "", settled_day: "2026-12-20",
    yesterday: 3, earned: 4, steps: 123, coins: 20, solved: 51, multiplier_tenths: 13 };
let vite, Status, LoginPage;
before(async () => {
    vite = await createServer({
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        cacheDir: "node_modules/.vite-profile-test", optimizeDeps: { noDiscovery: true, include: [] },
    });
    Status = (await vite.ssrLoadModule("/src/pages/AccountPage/CodeforcesStatus.tsx")).default;
    LoginPage = (await vite.ssrLoadModule("/src/pages/LoginPage/LoginPage.tsx")).default;
});
after(() => vite?.close());

function profile(t) {
    const client = new QueryClient();
    t.after(() => client.clear());
    const key = rewardsKey(8);
    function render(username = "@Player", userId = 8) {
        return renderToStaticMarkup(h(QueryClientProvider, { client }, h(Status, { userId, username })));
    }
    return { client, key, render, show: fields => {
        client.setQueryData(key, { ...info, ...fields });
        return render();
    } };
}

test("профиль читает общий кэш баланса, учитывает @ и регистр, скрывает данные прежнего хендла и другого ученика", t => {
    const { client, key, show, render } = profile(t);
    assert.match(render(), /Загрузка/);
    assert.equal(client.getQueryCache().getAll().length, 0);
    const html = show({});
    assert.match(html, /20\.12<\/time> · Зачтено 3/);
    assert.match(html, /\+4 шага<\/span> · <span>\+4 балла/);
    assert.doesNotMatch(html, /<button|123|51/);
    assert.match(render("PLAYER"), /Зачтено 3/);
    for (const other of [render("new_handle"), render("player", 9)]) {
        assert.doesNotMatch(other, /20\.12|Зачтено|\+4/);
    }
    assert.deepEqual(client.getQueryCache().getAll().map(query => query.queryKey), [key]);
    assert.equal(client.getQueryState(key).fetchStatus, "idle");
});

test("профиль различает отсутствие проверки, ноль решений, проверку в процессе и сбой", async t => {
    const { client, key, show, render } = profile(t);
    assert.match(show({ settled_day: null }), /Ожидаем первую проверку/);
    assert.doesNotMatch(show({ settled_day: null }), /Зачтено|\+4/);
    const zero = show({ yesterday: 0, earned: 0, last_sync: "2026-12-20T20:32:00Z" });
    assert.match(zero, /Проверка <time[^>]*>21\.12\.2026, 00:32/);
    assert.match(zero, /20\.12<\/time> · Нет зачтённых решений/);
    assert.doesNotMatch(zero, /\+0|Ожидаем/);
    assert.match(show({ pending: true }), /Идёт проверка решений/);
    assert.match(show({ error: "Ошибка сервера" }), /Не удалось проверить решения/);
    const inactive = show({ active: false, error: "старые данные" });
    assert.match(inactive, /Хендл не указан/);
    assert.doesNotMatch(inactive, /20\.12|Зачтено|\+4|старые данные/);
    await assert.rejects(client.fetchQuery({ queryKey: key, queryFn: async () => { throw new Error("offline"); } }));
    assert.match(render(), /Не удалось обновить данные/);
});

test("профиль не пересчитывает неизвестную награду из множителя и склоняет шаги и баллы", t => {
    const { show } = profile(t);
    const unknown = show({ earned: null });
    assert.match(unknown, /Зачтено 3/);
    assert.doesNotMatch(unknown, /\+\d/);
    for (const [earned, steps, points] of [[1, "шаг", "балл"], [2, "шага", "балла"], [11, "шагов", "баллов"],
        [21, "шаг", "балл"], [102, "шага", "балла"]]) {
        const html = show({ earned });
        assert.ok(html.includes(`+${earned} ${steps}</span>`));
        assert.ok(html.includes(`+${earned} ${points}</span>`));
    }
});

test("вход и регистрация запрашивают только пароль лабиринта и сохраняют имена полей", () => {
    for (const register of [false, true]) {
        const html = renderToStaticMarkup(h(MemoryRouter, null, h(LoginPage, { register })));
        assert.match(html, /Хендл Codeforces<\/label>/);
        assert.ok(html.includes((register ? "Придумай пароль для лабиринта" : "Пароль от лабиринта") + "</label>"));
        assert.equal(html.match(/<input\b/g)?.length, register ? 4 : 2);
        assert.match(html, /name="username"/);
        assert.match(html, /<input\b(?=[^>]*name="password")[^>]*type="password"/);
        assert.ok(html.includes(register ? "new-password" : "current-password"));
    }
});
