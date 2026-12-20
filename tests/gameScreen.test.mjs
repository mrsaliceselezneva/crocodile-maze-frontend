import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { createServer } from "vite";

test("экран ученика различает сундук, бой, результат, торговца и закрытую карту", async t => {
    // Собираем компоненты в памяти с теми же путями и CSS, что и у приложения. Сеть не нужна.
    const vite = await createServer({
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        cacheDir: "node_modules/.vite-game-test", optimizeDeps: { noDiscovery: true, include: [] },
    });
    t.after(() => vite.close());
    const Game = (await vite.ssrLoadModule("/src/pages/Game/GamePage.tsx")).default;
    const potion = { id: 100, name: "Зелье", speed: 1, value: 2, description: "Настой" };
    const hero = {
        max_health: 10, health: 10, defense: 2, coins: 3, pending: [],
        potions: [potion, { ...potion, id: 101 }], weapons: [{ ...potion, id: 0, name: "Удар рукой" }],
    };
    const battle = {
        encounter: { health: 20, kind: "MIMIC", name: "Клык", coins: 7, intelligence: "STATIC", has_image: true,
            attacks: [{ effect: "DAMAGE", value: 2, speed: 1 }] },
        battle: { health: 17, defense: 1, remaining: 1, attack_index: 0 },
    };
    function render(state) {
        const run = {
            id: 1, group_id: 7, group_name: "А", code: "MZ-0001", width: 4, height: 3, moves: 3, revision: 3,
            steps: 0, log: [], cell: "CHEST", hero, visited: [0], visited_exits: [1], directions: ["UP"],
            position: 0, checkpoint: null, ...state,
        };
        const client = new QueryClient();
        client.setQueryData(["game", 1, "list"], { steps: run.steps, results: [run] });
        client.setQueryData(["game", 1, 1], run);
        const html = renderToStaticMarkup(h(QueryClientProvider, { client },
            h(MemoryRouter, { initialEntries: ["/game?run=1"] }, h(Game, { userId: 1 }))));
        client.clear();
        return html;
    }
    const chest = render({ can_open: true });
    assert.match(chest, /Открыть сундук/);
    assert.doesNotMatch(chest, /Мимик|Клык/);
    assert.match(chest, /Зелье ×2/);
    assert.match(chest, /data-action="USE" disabled/);
    const combat = render({ ...battle, hero: { ...hero, health: 5 } });
    assert.match(combat, /Мимик/);
    assert.match(combat, /Клык/);
    assert.match(combat, /Удар рукой/);
    assert.doesNotMatch(combat, /passage__arrows|Открыть сундук|Шаги закончились|data-action="USE" disabled/);
    const victory = render({
        cell: "EMPTY", event: "VICTORY", log: ["Получено 7 мон."],
        hero: { ...hero, pending: [{ id: 7, name: "Перстень" }] },
    });
    assert.match(victory, /Победа!/);
    assert.match(victory, /Получено 7 мон/);
    assert.match(victory, /Забрать · Перстень/);
    assert.match(render({ cell: "CAMP", event: "CAMP", checkpoint: 0 }), /Костёр зажжён/);
    const death = render({ cell: "START", event: "DEATH", log: ["Возвращение на старт."] });
    assert.match(death, /Поражение/);
    assert.match(death, /Возвращение на старт/);
    assert.match(render({ cell: "MERCHANT", shop: { buy: [], sell: [] } }), /Торговать/);
    assert.doesNotMatch(render({ ...battle, closed: true }), /Атаковать|Выпить|Торговать|Открыть сундук|Забрать/);
});
