import assert from "node:assert/strict";
import { test } from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { createServer } from "vite";

async function components(t) {
    // Собираем компоненты в памяти с теми же путями и CSS, что и у приложения. Сеть не нужна.
    const vite = await createServer({
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        cacheDir: "node_modules/.vite-game-test", optimizeDeps: { noDiscovery: true, include: [] },
    });
    t.after(() => vite.close());
    return async path => (await vite.ssrLoadModule(path)).default;
}

function assertOverlay(html, name) {
    // Проверяем сами изображения в карточке, а не ссылки на предзагрузку из React.
    const images = html.match(/<img\b[^>]*>/g) ?? [];
    const layers = images.filter(tag => tag.includes("passage__overlay"));
    assert.equal(layers.length, 1);
    const classes = layers[0].match(/class="([^"]+)"/)[1].split(/\s+/);
    assert.ok(classes.includes("passage__overlay"));
    assert.ok(classes.includes("passage__overlay--" + name));
    assert.equal(classes.includes("torch-art"), name === "campfire" || name === "merchant");
    assert.ok(layers[0].includes("/" + name + '.png"'));
    const room = images.find(tag => tag.includes("maze-deck__art") && !tag.includes("passage__overlay"));
    assert.ok(room && images.indexOf(room) < images.indexOf(layers[0]));
}

test("экран ученика различает проход, сундук, костёр, бой, результат, торговца и закрытую карту", async t => {
    const component = await components(t);
    const Game = await component("/src/pages/Game/GamePage.tsx");
    const potion = { id: 100, name: "Зелье", speed: 1, value: 2, description: "Настой" };
    const hero = {
        max_health: 10, health: 10, defense: 2, coins: 3, loot: null,
        potions: [{ ...potion, slot: "pocket_1" }, { ...potion, id: 101, slot: "pocket_2" },
            { ...potion, id: 102, slot: "bag_1", speed: 2 }],
        weapons: [{ ...potion, id: 5, name: "Кинжал" }],
        shields: [{ ...potion, id: 8, name: "Щит" }],
        swaps: [{ item_id: 3, hand_id: 5, incoming: "Меч", outgoing: "Кинжал", to_bag: false }],
    };
    const battle = {
        encounter: { health: 20, kind: "MIMIC", name: "Клык", coins: 7, intelligence: "STATIC", radius: 0, has_image: true,
            attacks: [{ effect: "DAMAGE", value: 2, speed: 1 }] },
        battle: { health: 17, defense: 1, round: 3, remaining: 1, attack_index: 0, chances: [100], learned: false,
            dodge_chance: 60, flee_chance: 35, dodging: false },
    };
    function render(state, queue = {}, url = "/game?run=1") {
        const run = {
            id: 1, group_id: 7, group_name: "А", code: "MZ-0001", width: 4, height: 3, moves: 3, revision: 3,
            started: true, closed: false, locked: false, winner: null, finished_at: null,
            steps: 0, log: [], cell: "CHEST", can_open: false, hero, visited: [0], visited_exits: [1], directions: ["UP"],
            position: 0, checkpoint: null, camp_pending: false, respawn_pending: false,
            movement_locked_until: null, facing: "UP", ...state,
        };
        const client = new QueryClient();
        const personal = url.startsWith("/groups");
        const scope = personal ? ["game", 1, "personal"] : ["game", 1];
        client.setQueryData([...scope, "list"], { steps: run.steps, results: [run], ...queue });
        client.setQueryData([...scope, 1], run);
        if (personal) {
            client.setQueryData(["game", 1, "list"], { results: [{ ...run, code: "GROUP-ONLY" }] });
            client.setQueryData(["invitations", 1], [{
                id: 2, group_name: "Лицей", teacher: { first_name: "Анна", last_name: "Иванова", username: "owl" },
            }]);
        }
        const html = renderToStaticMarkup(h(QueryClientProvider, { client },
            h(MemoryRouter, { initialEntries: [url] }, h(Game, { userId: 1, personal }))));
        client.clear();
        return html;
    }
    const mapped = render({
        width: 3, facing: "RIGHT", position: 4, hero: { ...hero, intellect: 10 },
        visited: [0, 3, 4], visited_exits: [1, 10, 14], memory: [{ index: 3, path: 8 }, { index: 4, path: 4 }],
    });
    assert.match(mapped, /Увеличить мини-карту. Клеток в памяти · 1 \/ 1/);
    assert.match(mapped, /mini-map__path" d="M0 -40l20 0M40 -40l-20 0"/);
    assert.match(mapped, /mini-map__branches" d="M0 -40l0 15M40 -40l0 15M40 -40l15 0"/);
    assert.match(mapped, /translate\(40 -40\) rotate\(90\)/);
    assert.equal(mapped.match(/mini-map__room/g).length, 1);
    const marked = render({ cell: "EMPTY", fallen: true, facing: "RIGHT", tracks: [{ direction: "UP", age: 1 }] });
    const bones = /<img [^>]*class="game-remains"[^>]*fallen-adventurer\.webp"[^>]*alt="Здесь погиб путешественник/;
    assert.match(marked, bones);
    assert.match(render({ ...battle, fallen: true }), bones);
    const summoned = render({ ...battle, fallen: true, hero: { ...hero, spells: ["ENT", "WOLF", "RAISE", "GOLEM", "FORGED", "BANSHEE"]
        .map((magic_effect, id) => ({ magic_effect, mana_cost: 5, id })),
        companion: { kind: "ENT", attack: 1, defense: 2, remaining: 2 } } });
    assert.match(summoned, /COMPANION_ATTACK.*COMPANION_GUARD/);
    assert.doesNotMatch(summoned, /data-action="CAST"|data-action="SUMMON"|data-action="RAISE"|data-action="DISMISS"/);
    assert.doesNotMatch(mapped, /game-remains|fallen-adventurer\.webp/);
    assert.match(marked, /Свежие следы · Влево/);
    assert.match(marked, /data-trail="LEFT" opacity="1"/);
    assert.match(marked, /<image [^>]*href="[^"]*monster-track\.webp"/);
    assert.doesNotMatch(mapped, /game-tracks|monster-track\.webp/);
    const crossing = render({ cell: "EMPTY", facing: "LEFT", tracks: [
        { direction: "LEFT", age: 1 }, { direction: "UP", age: 2 },
        { direction: "RIGHT", age: 3 }, { direction: "DOWN", age: 4 },
    ] });
    const trails = [...crossing.matchAll(/data-trail="(\w+)" opacity="([\d.]+)"/g)];
    assert.deepEqual(trails.map(([, dir]) => dir), ["UP", "RIGHT", "DOWN", "LEFT"]);
    assert.ok(trails.every(([, , opacity], i) => +opacity > 0 && (!i || +opacity < +trails[i - 1][2])));
    const star = { ...hero, mana: 5, max_mana: 5, spells: [{ id: 2, name: "Звезда", magic_effect: "GUIDANCE", mana_cost: 5 }] };
    const crossingWithStar = { hero: star, cell: "EMPTY", steps: 4, facing: "RIGHT", directions: ["RIGHT", "UP"] };
    const idleStar = render(crossingWithStar);
    assert.match(idleStar, /data-action="GUIDANCE"/);
    assert.match(idleStar, /Зажечь звезду.*Путь на 1 ч · Мана −5/);
    assert.doesNotMatch(idleStar, /data-guided/);
    assert.doesNotMatch(render({ ...battle, hero: star }), /data-action="(GUIDANCE|CAST)"/);
    const lit = render({ ...crossingWithStar, guidance: { direction: "UP", until: new Date(Date.now() + 120000).toISOString() } });
    assert.match(lit, /Путеводная звезда.*Влево.*role="timer"/);
    assert.match(lit, /data-direction="LEFT" data-guided="true" aria-label="Влево · Путеводная звезда"/);
    assert.equal(lit.match(/data-guided="true"/g).length, 1);
    assert.doesNotMatch(lit, /data-action="GUIDANCE"/);
    const expired = render({ ...crossingWithStar, guidance: { direction: "UP", until: new Date(0).toISOString() } });
    assert.doesNotMatch(expired, /data-guided|role="timer"/);
    assert.match(expired, /data-action="GUIDANCE"/);
    const gates = render({
        steps: 4, facing: "RIGHT", directions: ["RIGHT"],
        locks: { keys: ["SUN"], found: "SUN", doors: [
            { direction: "UP", symbol: "LEAF", locked: true },
            { direction: "RIGHT", symbol: "SUN", locked: false },
        ] },
    });
    assert.match(gates, /data-direction="LEFT" data-door="LEAF"[^>]*Лист · Нужен ключ/);
    assert.match(gates, /data-direction="UP" data-door="SUN"[^>]*Солнце · Проход открыт/);
    assert.match(gates, /Ключ найден.*aria-label="Ключ · Солнце"/);
    assert.doesNotMatch(mapped, /data-door=|door-keyring/);
    const empty = render({}, { results: [] }, "/game");
    assert.match(empty, /Пока нет лабиринтов/);
    const newMap = render({ started: false, moves: 0, revision: 0, width: 24, height: 11 }, {}, "/game");
    assert.match(newMap, /Шаги за старт · \+3/);
    assert.match(newMap, />Начать</);
    const returned = render({ moves: 0, revision: 0 }, {}, "/game");
    assert.match(returned, /aria-label="Продолжить"/);
    assert.doesNotMatch(returned, /Шаги за старт/);
    const deadline = { winner: "owl", won_at: "2026-12-22T19:58:00Z", closes_at: "2026-12-23T20:00:00Z" };
    const winner = { ...deadline, id: 1, group_id: 7, started: true, finished_at: deadline.won_at, cell: "FINISH" };
    const next = { id: 2, group_id: 7, started: false, moves: 0 };
    const waiting = render(winner, { results: [winner, { ...next, locked: true }] });
    assert.match(waiting, /Победитель<\/strong> · owl/);
    const shared = { ...deadline, winner: null, winners: ["fox", "owl", "lynx"] };
    const personal = { ...shared, group_id: 7, group_name: "Туристы", can_manage: true };
    const personalList = render(personal, {}, "/groups");
    assert.doesNotMatch(personalList, /MZ-0001|Продолжить|Начать|game-group/);
    const individual = render({ ...personal, steps: 5, squad: {
        members: [], invited: [], nearby: [], cellmates: [{ id: 3, username: "owl" }],
    } }, {}, "/groups?group=7&run=1");
    assert.match(individual, /data-direction="UP"/);
    assert.match(individual, /MZ-0001.*Туристы · Личное прохождение/);
    assert.match(individual, /aria-label="К группе"/);
    assert.match(individual, /Лабиринт открыт до <time dateTime="2026-12-23T20:00:00Z"/i);
    const complete = render({ ...winner, ...personal }, {}, "/groups?run=1");
    assert.match(complete, /Лабиринт пройден!/);
    assert.doesNotMatch(complete, /Лабиринт открыт до/);
    assert.match(complete, /Лабиринт пройден!.*>К группам<\/button>/);
    assert.match(render({ ...winner, ...personal }, {}, "/groups?group=7&run=1"), /Лабиринт пройден!.*>К группе<\/button>/);
    for (const html of [personalList, individual, complete]) {
        assert.doesNotMatch(html, /GROUP-ONLY|Приглашения в группы|Лицей|Победител|Собрать отряд|owl|squad-cell/);
    }
    for (const html of [render(shared), render({ ...winner, ...shared }), render(shared, {}, "/game")]) {
        assert.match(html, /Победители<\/strong> · fox, owl, lynx/);
        assert.match(html, /Лабиринт открыт до/);
        assert.doesNotMatch(html, /Следующий лабиринт/);
    }
    assert.doesNotMatch(render({ winners: [] }), /Победител/);
    assert.match(render({ ...shared, closed: true }), /Победители<\/strong> · fox, owl, lynx/);
    assert.doesNotMatch(render({ ...shared, closed: true }), /Лабиринт открыт до/);
    for (const html of [waiting, render(deadline), render(deadline, {}, "/game")]) {
        assert.match(html, /Лабиринт открыт до <time dateTime="2026-12-23T20:00:00Z">24\.12\.2026, 00:00<\/time>/);
    }
    assert.doesNotMatch(waiting, /Следующий лабиринт/);
    for (const url of ["/game", "/game?run=1"]) {
        const last = render({ ...shared, winners: ["lynx"] }, {}, url);
        assert.match(last, /Победитель<\/strong> · lynx/);
        assert.doesNotMatch(last, /Аккаунт победителя удалён/);
        const anonymous = render({ ...shared, winners: [] }, {}, url);
        assert.match(anonymous, /Аккаунт победителя удалён/);
        assert.match(anonymous, /Лабиринт открыт до <time [^>]+>24\.12\.2026, 00:00<\/time>/);
        assert.doesNotMatch(render({ ...shared, winners: [], closed: true }, {}, url), /Лабиринт открыт до/);
    }
    const closed = { ...winner, closed: true };
    const finished = render(closed, { results: [closed, next] });
    assert.match(finished, /Следующий лабиринт/);
    assert.doesNotMatch(finished, /Лабиринт открыт до/);
    assert.match(render({}, {}, "/game"), /aria-label="Продолжить"[^>]*><span class="game-resume">Продолжить<\/span>/);
    assert.match(empty, /<img\b(?=[^>]*entrance\.png)[^>]*torch-art[^>]*maze-deck__art/);
    for (const [directions, hasTorch] of [
        [["LEFT"], true], [["RIGHT"], true], [["UP"], true],
        [["LEFT", "UP"], true], [["RIGHT", "UP"], true],
        [["DOWN"], false], [["LEFT", "RIGHT"], false], [["LEFT", "UP", "RIGHT"], false],
    ]) {
        const room = render({ cell: "EMPTY", steps: 4, position: 5, directions });
        const art = room.match(/<img\b[^>]*maze-deck__art[^>]*>/)?.[0];
        assert.ok(art);
        assert.equal(art.includes("torch-art"), hasTorch, directions.join(", "));
    }
    for (const exits of [{ LEFT: "Влево", UP: "Вперёд", DOWN: "Назад" }, { RIGHT: "Вправо" }]) {
        const passage = render({ cell: "EMPTY", steps: 4, position: 5, directions: Object.keys(exits) });
        assert.doesNotMatch(passage, /Открытая часть карты|Открыто клеток|Твоя позиция|Твои показатели|Смахни/);
        assert.doesNotMatch(passage, />\s*Проход\s*</);
        const arrows = (passage.match(/<button\b[^>]*>/g) ?? [])
            .filter(button => button.includes("data-direction=") && !button.includes("disabled"));
        assert.equal(arrows.length, Object.keys(exits).length);
        for (const [direction, label] of Object.entries(exits)) {
            assert.ok(arrows.some(button => button.includes('data-direction="' + direction + '"')
                && button.includes('aria-label="' + label + '"')), label);
        }
    }
    const chest = render({ can_open: true });
    assertOverlay(chest, "chest");
    assert.match(chest, /Открыть сундук/);
    assert.doesNotMatch(chest, /Мимик|Клык|>\s*Сундук\s*<|Твои показатели|Зелье ×2|data-action="USE"/);
    assert.doesNotMatch(render({ cell: "CHEST", can_open: false }), /passage__overlay|Открыть сундук/);
    const sword = { id: 22, name: "Меч", category: "WEAPON", armor_part: null, size: "SMALL",
        rarity: "RARE", defense: null, damage: 5, allowed_stats: ["strength"], description: "", effects: [], action_type: "QUICK" };
    for (const event of ["OPEN", null]) {
        const opened = { event, battle: null, encounter: null, cell: "EMPTY", can_open: false };
        const found = render({ ...opened, log: ["Сундук открылся без боя.", "Получено «Меч»."] });
        assert.match(found, /game-journal.*Сундук открылся без боя\..*Получено «Меч»\./);
        assert.doesNotMatch(found, /passage__overlay|Открыть сундук|battle-player|role="dialog"|Новая добыча/);
        const pending = render({ ...opened, hero: { ...hero, loot: sword },
            log: ["Сундук открылся без боя.", "Освободи место в рюкзаке, чтобы забрать «Меч»."] }, { loot_assignment_id: 1 });
        assert.match(pending, /Новая добыча.*Сундук открылся без боя\..*Освободи место в рюкзаке, чтобы забрать «Меч»\./);
        assert.doesNotMatch(pending, /Открыть сундук|battle-player|data-direction=/);
    }
    const wounded = render({ cell: "EMPTY", hero: { ...hero, health: 5 } });
    assert.doesNotMatch(wounded, /Твои показатели/);
    const combat = render({ ...battle, event: "OPEN", hero: { ...hero, health: 5 } });
    const fox = { id: 2, username: "fox", steps: 3 };
    const solo = { members: [], nearby: [fox], invited_by: null, invited: [], proposal: null,
        order: [], can_skip: false, turn_id: null };
    const squad = { ...solo, nearby: [], members: [{ id: 1, username: "owl", steps: 4 }, fox] };
    assert.doesNotMatch(combat, /squad-order|squad-panel/);
    assert.match(render({ squad: solo }), /Собрать отряд.*Позвать · fox/);
    const avatar = { dice_type: "D8", color: "red", accessory: "flower", frame: "vine" };
    const crowded = { ...solo, cellmates: [
        { ...fox, avatar }, { id: 3, username: "@wolf", avatar: null }, { id: 1, username: "owl", avatar },
    ] };
    const occupants = render({ squad: crowded });
    assert.match(occupants, /На этой клетке · 2.*aria-label="@fox" aria-haspopup="dialog".*data-frame="vine"/);
    assert.match(occupants, /aria-label="@wolf" aria-haspopup="dialog".*data-frame="neutral"/);
    assert.doesNotMatch(occupants, /Позвать · @wolf|aria-label="@owl" aria-haspopup/);
    for (const patch of [battle, { movement_locked_until: deadline.closes_at }, { camping: true }]) {
        const stopped = render({ squad: { ...crowded, nearby: [] }, ...patch });
        assert.match(stopped, /На этой клетке · 2/);
        assert.doesNotMatch(stopped, /Никого рядом|Позвать · fox/);
    }
    for (const patch of [{ squad: null }, { closed: true }, { finished_at: deadline.won_at }, { started: false },
        { ...battle, squad: { ...squad, cellmates: [] } }]) {
        assert.doesNotMatch(render({ squad: crowded, ...patch }), /squad-avatar|На этой клетке ·/);
    }
    assert.match(render({ squad: { ...solo, nearby: [], invited_by: fox } }), /@fox зовёт тебя.*Вступить.*Отклонить/);
    const party = render({ squad, steps: 4, hero: { ...hero, tent_id: 3 } });
    assert.match(party, /owl · Шаги 4.*fox · Шаги 3.*Выйти из отряда/);
    assert.match(party, /squad-limit">3 шага</);
    assert.match(party, /Если закрыть игру, ты останешься в отряде/);
    for (const [steps, label] of [[1, "1 шаг"], [11, "11 шагов"], [22, "22 шага"]]) {
        const members = squad.members.map(person => ({ ...person, steps }));
        assert.ok(render({ squad: { ...squad, steps, members }, steps }).includes('squad-limit">' + label + '<'));
    }
    const stopped = { ...squad, steps: 0, members: [squad.members[0], { ...fox, steps: 0 }, { id: 3, username: "lynx", steps: 0 }] };
    const waitingSteps = render({ squad: stopped, steps: 4, facing: "RIGHT", directions: [], can_open: true });
    assert.match(waitingSteps, /squad-limit">0 шагов</);
    assert.match(waitingSteps, /Отряд ждёт. У @fox и @lynx закончились шаги/);
    assert.match(waitingSteps, /Выйти из отряда/);
    assert.match(waitingSteps, /<button[^>]*game-interact(?![^>]*disabled)[^>]*>.*Открыть сундук/);
    assert.match(waitingSteps, /class="passage__arrow" data-direction="LEFT"[^>]*disabled/);
    assert.match(waitingSteps, /left\.png/);
    assert.doesNotMatch(waitingSteps, /class="passage__arrow" data-direction="UP"/);
    assert.doesNotMatch(party, /game-pitch/);
    assert.doesNotMatch(render({ squad, respawn_pending: true }), /squad-panel/);
    assert.doesNotMatch(render({ squad, closed: true }), /squad-panel/);
    const vote = { ...squad, proposal: { direction: "UP", proposer_id: 2, confirmed: [2] } };
    const voting = render({ squad: vote, steps: 4, can_open: true, facing: "RIGHT" });
    assert.match(voting, /Влево.*Предложение от @fox.*Подтвердить.*Отменить/);
    assert.match(voting, /class="passage__arrow" data-direction="LEFT" data-proposed="true"[^>]*disabled/);
    assert.doesNotMatch(voting, /Открыть сундук/);
    const othersTurn = { ...squad, order: [2, 1], turn_id: 2 };
    const spectator = render({ ...battle, squad: { ...othersTurn, members: [squad.members[0], { ...fox, avatar, companion_kind: "SKELETON" }] } });
    const order = spectator.match(/<ol class="squad-order".*?<\/ol>/s)[0];
    assert.equal(order.match(/<li /g)?.length, 3);
    assert.equal(order.match(/monster-motion/g)?.length, 1);
    assert.match(order, /squad-order__ally" data-kind="SKELETON"/);
    assert.match(order, /aria-current="step".*data-frame="vine".*fox.*Ты.*squad-order__enemy/s);
    assert.match(spectator, /Порядок ходов в отряде.*aria-current="step".*fox.*Ты.*Раунд 3 · Ход @fox/s);
    assert.match(spectator, /data-action="DODGE" disabled/);
    assert.doesNotMatch(spectator, /battle-dodge/);
    assert.doesNotMatch(spectator, /Твой ход|data-action="END_TURN"|Выйти из отряда|Пропустить ход напарника/);
    assert.match(render({ ...battle, squad: { ...othersTurn, can_skip: true } }), /Пропустить ход напарника/);
    assert.match(render({ ...battle, squad: { ...othersTurn, turn_id: 1 } }), /Твой ход.*data-action="DODGE"(?! disabled)/);
    assert.match(combat, /<svg class="item-art monster-motion"/);
    assert.doesNotMatch(combat, /passage__overlay/);
    for (const html of [wounded, combat]) {
        assert.match(html, /Зелье ×2/);
        assert.match(html, /Из кармана/);
        assert.match(html, /Из рюкзака/);
        assert.equal(html.match(/<button\b(?![^>]*disabled)[^>]*data-action="USE"/g)?.length, 2);
    }
    assert.doesNotMatch(combat, /Мимик|<details|Действия и награды|Посмотреть рюкзак|17 \/ 20/);
    assert.match(combat, /Здоровье 5 \/ 10/);
    assert.match(combat, /Защита 11/);
    const spell = { id: 7, name: "Огненный шар", slot: "spell_1", mana_cost: 2, magic_effect: "FIRE",
        speed: 0, stat: "intellect", bonus: 0, value: 3 };
    const caster = { ...hero, mana: 2, max_mana: 5, defense: -2,
        spells: [spell, { ...spell, id: 8, name: "Отзвук", slot: "spell_2", magic_effect: "ECHO", value: 0, mana_cost: 4 }],
        weapons: [{ ...hero.weapons[0], stat: "dexterity", bonus: 0, magic_effect: "COLD", mana_cost: 3 }] };
    const casting = render({ ...battle, hero: caster, battle: { ...battle.battle, defense: -1,
        hero_effects: ["ECHO", "FIRE", "COLD"], enemy_effects: ["POISON", "THUNDER", "CURSE", "WEAKNESS", "SILENCE"] } });
    assert.match(casting, /Мана 2 \/ 5/);
    assert.match(casting, /Защита 8/);
    assert.match(casting, /Защита 9/);
    assert.match(casting, /data-fan="spells" data-count="2"/);
    assert.equal(casting.match(/data-action="CAST"/g).length, 2);
    assert.match(casting, /data-action="CAST" title="[^"]+Интеллект \+0[^"]+Огонь · Мана −2/);
    assert.match(casting, /data-action="CAST" disabled[^>]*Уже действует[^>]*Без броска d20/);
    assert.match(render({ ...battle, hero: caster }), /data-action="CAST" disabled[^>]*Не хватает маны/);
    assert.doesNotMatch(casting, /0 урона|undefined/);
    assert.match(casting, /data-action="ATTACK" title="[^"]+Ловкость \+0[^"]+без чар/);
    for (const effect of ["Слабость", "Эхо", "Яд", "Огонь", "Холод", "Гром", "Молчание", "Проклятие"]) {
        assert.ok(casting.includes(">" + effect + "<"));
    }
    assert.doesNotMatch(render({ cell: "EMPTY", hero: caster }), /data-action="CAST"/);
    for (const [health, hearts] of [[6, 3], [5, 3], [4, 2], [3, 2], [2, 1], [1, 1]]) {
        const html = render({ ...battle, encounter: { ...battle.encounter, health: 6 },
            battle: { ...battle.battle, health } });
        assert.equal(html.match(/data-filled="true"/g)?.length, hearts);
        assert.equal(html.match(/data-filled=/g)?.length, 3);
        assert.doesNotMatch(html, /Здоровье \d+ \/ 6|[1-6] \/ 6/);
    }
    assert.match(combat, /Клык/);
    assert.doesNotMatch(combat, /Удар рукой/);
    assert.match(combat, /Кинжал/);
    assert.match(combat, /data-action="SWAP"/);
    const options = render({ ...battle, hero: { ...hero, swaps: [...hero.swaps, {
        ...hero.swaps[0], hand_id: 8, outgoing: "Щит",
    }] } });
    assert.equal(options.match(/data-action="SWAP"/g).length, 1);
    assert.match(options, /Какой предмет заменить/);
    assert.deepEqual([...combat.matchAll(/data-fan="(\w+)"/g)].map(match => match[1]), ["pockets", "hands", "actions"]);
    assert.match(combat, /data-fan="pockets".*data-action="USE".*data-action="SWAP".*data-fan="hands".*data-action="ATTACK"/);
    assert.match(combat, /data-action="DODGE"(?! disabled).*Шанс 60%/);
    assert.match(combat, /battle-links.*battle-dodge[^>]*>Уклониться · 60%<\/button>.*data-action="END_TURN">Пропустить оставшийся ход</);
    assert.match(combat, /data-action="FLEE" disabled.*Шанс 35%/);
    assert.doesNotMatch(combat, /data-action="DEFEND"|maneuver-chances/);
    const modern = {
        ...battle.battle, defend_chance: 65, defense_bonus: 3, dodge_reduction: 2, defending: false, defense_gain: 0,
        maneuvers: { worn: 1, packed: 0, defend_bonus: 5, dodge_bonus: 0, flee_bonus: 0, dodge_penalty: 5, flee_penalty: 5 },
    };
    const maneuvers = render({ ...battle, battle: modern });
    assert.match(maneuvers, /Шансы на манёвры/);
    assert.match(maneuvers, /data-action="DODGE"(?! disabled).*60% · −2/);
    assert.match(maneuvers, /data-action="DEFEND"(?! disabled).*65% · \+3/);
    assert.match(maneuvers, /data-action="FLEE" disabled/);
    assert.equal(maneuvers.match(/data-action="DODGE"/g).length, 1);
    assert.doesNotMatch(maneuvers, /battle-dodge/);
    const guarded = render({ ...battle, battle: { ...modern, defending: true, defense_gain: 3 } });
    assert.match(guarded, /Защита \+3.*data-action="DEFEND" disabled/);
    assert.match(render({ ...battle, battle: { ...modern, defending: true } }), /Защита не сработала/);
    assert.match(render({ ...battle, battle: modern, defense_result: 3 }), /На прошлом ходу защита выросла на 3/);
    const Dice = await component("/src/pages/Game/DiceThrow.tsx");
    const result = damage => renderToStaticMarkup(h(Dice, { victory: false, defenseResult: 3,
        rolls: [{ side: "MONSTER", face: 14, bonus: 2, target: 13, damage, reduced: 2, dodged: true }] }));
    assert.match(result(1), /1 урона?.*Уклонение сняло 2 урона.*Защита \+3/);
    assert.match(result(0), /0 урона.*Уклонение сняло 2 урона/);
    const ready = render({ ...battle, battle: { ...battle.battle, dodging: true } });
    assert.match(ready, /data-action="DODGE" disabled.*Уклонение готово/);
    assert.doesNotMatch(ready, /battle-dodge/);
    assert.match(ready, /data-action="END_TURN">Пропустить оставшийся ход</);
    const fresh = render({ ...battle, battle: { ...battle.battle, remaining: 2, flee_chance: 39 } });
    assert.match(fresh, /data-action="FLEE"(?! disabled).*Шанс 39%/);
    assert.match(fresh, /data-action="END_TURN">Пропустить ход</);
    assert.doesNotMatch(fresh, /battle-dodge/);
    assert.match(combat, /data-action="GUARD"/);
    assert.match(combat, /Раунд 3 · Твой ход/);
    assert.match(combat, /Действия 1 \/ 2/);
    const full = render({ ...battle, hero: { ...hero, health: 5, potions: [{ ...potion, speed: 2, slot: "bag_2" }],
        weapons: [...hero.weapons, { ...potion, name: "Лук", speed: 2 }] } });
    assert.match(full, /<button\b(?![^>]*disabled)[^>]*data-action="USE"/);
    assert.match(full, /Из рюкзака/);
    assert.match(render(battle), /data-action="USE" disabled/);
    assert.match(full, /data-action="ATTACK" disabled/);
    assert.match(full, /Осталось одно действие/);
    assert.doesNotMatch(combat, /data-direction=|Открыть сундук|Шаги закончились|data-action="USE" disabled/);
    assert.doesNotMatch(combat, /Радиус|сохраняет опыт/);
    const hunt = {
        encounter: { ...battle.encounter, kind: "MONSTER", intelligence: "SMART", radius: 8,
            attacks: [...battle.encounter.attacks, { effect: "POISON", value: 3, speed: 2 }] },
        battle: { ...battle.battle, monster_first: true, remaining: 2, attack_index: 1, chances: [62.5, 37.5], learned: true },
    };
    const smart = render(hunt);
    assert.doesNotMatch(smart, /Монстр догнал тебя|Умный · Радиус|сохраняет опыт|Уже выбрано|62,5%|37,5%|Шансы в начале/);
    assert.match(smart, /battle-intent__face.*Яд/);
    const bossBattle = { ...hunt, encounter: { ...hunt.encounter, name: "Король", intelligence: "BOSS",
        points: 12, drop_item_name: "Латы", drop_chance: 100, drop_item_available: true, has_image: false } };
    const boss = render(bossBattle);
    assert.match(boss, /class="battle-boss"[^>]*aria-label="Босс · 4 единицы действия за ход"/);
    assert.match(boss, /Король/);
    assert.match(boss, /Действия 2 \/ 2/);
    assert.match(boss, /battle-intent__face.*Яд/);
    assert.doesNotMatch(boss, /Патрулирует|сохраняет опыт|Латы|Радиус|Действия 2 \/ 4/);
    const playerRoll = { side: "HERO", face: 14, bonus: 1, target: 10, damage: 2, stat: "strength" };
    const foeRoll = { ...playerRoll, side: "MONSTER", face: 8 };
    const rolled = render({ ...battle, rolls: [playerRoll, foeRoll, foeRoll] });
    assert.equal(rolled.match(/class="game-die"/g)?.length, 1);
    assert.match(rolled, /Твой бросок.*1 \/ 3.*Следующий бросок/);
    assert.doesNotMatch(rolled, /Бросок монстра/);
    const bossRolls = render({ ...bossBattle, rolls: [playerRoll, foeRoll, foeRoll, foeRoll, foeRoll] });
    assert.match(bossRolls, /Твой бросок.*1 \/ 5.*Следующий бросок/);
    const ambush = render({ ...battle, rolls: [foeRoll] });
    assert.match(ambush, /Бросок монстра.*Дальше/);
    assert.match(render({ ...battle, rolls: [{ ...foeRoll, bonus: -3 }] }), /d20 · 8 − 3 против 10/);
    assert.doesNotMatch(render({ ...battle, rolls: [{ ...foeRoll, bonus: -3, face: 1 }] }), /против 10/);
    const movement_locked_until = "2027-01-20T00:00:00+04:00";
    for (const checkpoint of [0, null]) {
        const fallen = { respawn_pending: true, movement_locked_until, directions: [], checkpoint };
        const dying = render({ ...fallen, event: "DEATH", rolls: [foeRoll] });
        assert.match(dying, /class="game-die"/);
        assert.match(dying, /class="maze-button maze-button--accent"[^>]*disabled/);
        const defeat = render({ ...fallen, event: null });
        assert.match(defeat, /Поражение/);
        assert.match(defeat, /После поражения нельзя ходить до полуночи/);
        assert.match(defeat, /<button\b(?![^>]*disabled)[^>]*class="maze-button maze-button--accent"/);
        assert.match(defeat, checkpoint === null ? /Вернуться на старт/ : /Вернуться к костру/);
        assert.doesNotMatch(defeat, /data-direction=|battle-player|game-journal/);
        const nextDay = render({ ...fallen, movement_locked_until: null });
        assert.doesNotMatch(nextDay, /После поражения нельзя ходить/);
        assert.match(nextDay, checkpoint === null ? /Вернуться на старт/ : /Вернуться к костру/);
    }
    const victory = render({
        cell: "EMPTY", event: "VICTORY", log: ["Получено 7 мон."],
    });
    assert.match(victory, /Победа!/);
    assert.equal(victory.match(/data-filled="false"/g)?.length, 3);
    assert.match(victory, /Получено 7 мон/);
    const reward = "Получено 7 мон. Баллы развития +12.";
    for (const event of ["VICTORY", "TAKE", "LEAVE", null]) {
        const result = render({ cell: "EMPTY", event, log: [reward] });
        assert.ok(result.includes(reward));
    }
    const loot = { id: 21, name: "Латы", category: "ARMOR", armor_part: "BODY", size: "LARGE",
        rarity: "RARE", defense: 6, damage: null, allowed_stats: [], description: "", effects: [], action_type: "FULL" };
    for (const event of ["VICTORY", null]) {
        const choice = render({ cell: "EMPTY", event, hero: { ...hero, loot }, log: ["Победа над боссом", reward] });
        assert.match(choice, /Новая добыча.*Получено 7 мон. Баллы развития \+12.*Латы/);
        assert.doesNotMatch(choice, /battle-player|data-direction=/);
    }
    assert.doesNotMatch(victory, /Отложенные награды|Забрать позже|passage__overlay|Открыть сундук/);
    // Пока ждём ответа, directions пуст. У клетки 4 выходы вверх, вниз и вправо (1 + 2 + 8).
    const camp = { cell: "CAMP", camp_pending: true, event: "CAMP", position: 4, directions: [],
        visited: [0, 4], visited_exits: [1, 11], facing: "RIGHT" };
    const queue = { camp_assignment_id: 1 };
    const first = render(camp, queue);
    const restored = render({ ...camp, event: null, checkpoint: 0 }, queue, "/game?run=2");
    const same = render({ ...camp, checkpoint: 4 }, queue, "/game");
    for (const html of [first, restored, same]) {
        const dialog = html.match(/<dialog\b.*?<\/dialog>/s)?.[0];
        assert.ok(dialog);
        assertOverlay(dialog, "campfire");
        assert.match(dialog, /<img\b[^>]*left-straight-right\.png/);
        assert.match(html, /<dialog\b.*Сохраниться у костра\?/s);
        assert.match(dialog, /Мана восстановлена/);
        assert.match(dialog, /в 00:00 \(UTC\+4\) ты будешь на клетке костра, здоровье полностью восстановится даже без сохранения/);
        assert.doesNotMatch(dialog, /Здоровье и мана восстановлены/);
        assert.match(html, /<button\b(?![^>]*disabled)[^>]*>Да<\/button>/);
        assert.match(html, /<button\b(?![^>]*disabled)[^>]*>Нет<\/button>/);
        assert.doesNotMatch(html, /Все лабиринты|Закрыть|data-direction=|Шаги закончились/);
    }
    assert.match(first, /со старта/);
    assert.match(restored, /ранее сохранённому костру/);
    assert.match(same, /уже служит точкой возрождения/);
    for (const event of ["SAVE_CAMP", "SKIP_CAMP", "RESPAWN", null]) {
        const answered = render({ ...camp, event, camp_pending: false, checkpoint: 4, steps: 1,
            directions: ["UP", "RIGHT", "DOWN"] });
        assertOverlay(answered, "campfire");
        assert.doesNotMatch(answered, /Сохраниться у костра/);
        assert.match(answered, /data-direction="UP"/);
    }
    assert.doesNotMatch(render({ ...camp, closed: true }), /Сохраниться у костра/);
    const recovering = { ...camp, camp_pending: false, checkpoint: 4, steps: 4, movement_locked_until,
        hero: { ...hero, tent_id: 17 } };
    for (const event of ["RESPAWN", null]) {
        const result = render({ ...recovering, event });
        assertOverlay(result, "campfire");
        assert.match(result, /<img\b[^>]*left-straight-right\.png/);
        assert.match(result, /data-active="false"/);
        const arrows = result.match(/<button\b[^>]*data-direction="[^"]+"[^>]*>/g) ?? [];
        assert.equal(arrows.length, 3);
        assert.ok(arrows.every(tag => tag.includes("disabled")));
        assert.match(result, /После поражения нельзя ходить до полуночи/);
        assert.doesNotMatch(result, /Вернуться к костру|Сохраниться у костра/);
        assert.match(result, /Поставить палатку/);
    }
    const unlocked = render({ ...recovering, movement_locked_until: null, directions: ["UP", "RIGHT", "DOWN"] });
    assert.doesNotMatch(unlocked, /После поражения нельзя ходить/);
    assert.equal(unlocked.match(/<button\b(?![^>]*disabled)[^>]*data-direction=/g)?.length, 3);
    const lockedStart = render({ cell: "START", movement_locked_until, directions: [] });
    assert.match(lockedStart, /После поражения нельзя ходить до полуночи/);
    assert.doesNotMatch(lockedStart, /Шаги закончились/);
    const respawn = render({ cell: "START", event: "RESPAWN", log: ["Ты вернулся на старт с полным здоровьем."] });
    assert.doesNotMatch(respawn, /Поражение|Вернуться на старт/);
    assert.match(respawn, /Ты вернулся на старт/);
    const turned = { steps: 4, facing: "RIGHT", directions: ["UP", "RIGHT", "LEFT"] };
    const shelter = render({ ...turned, camping: true, rest_at: "2027-01-20T00:00:00+04:00" });
    assert.match(shelter, /passage__tent/);
    assert.match(shelter, /В полночь здоровье и мана восстановятся/);
    assert.match(render({ ...turned, camping: true, rest_at: null }), /Здоровье и мана полностью восстановлены/);
    assert.match(render({ ...turned, hero: { ...hero, tent_id: 17 } }), /Поставить палатку/);
    assert.doesNotMatch(render({ ...battle, hero: { ...hero, tent_id: 17 } }), /Поставить палатку/);
    const shop = render({ ...turned, cell: "MERCHANT", shop: { buy: [] } });
    assert.match(shop, /Торговать/);
    assertOverlay(shop, "merchant");
    assert.match(shop, /<img\b[^>]*left-straight\.png/);
    assert.doesNotMatch(shop, /data-direction="RIGHT"|Продать/);
    for (const dir of ["UP", "LEFT", "DOWN"]) assert.ok(shop.includes('data-direction="' + dir + '"'));
    assert.doesNotMatch(render({ ...turned, cell: "EMPTY" }), /passage__overlay/);
    for (const cell of ["MERCHANT", "CAMP", "CHEST"]) {
        for (const end of [{ closed: true }, { finished_at: "today" }]) {
            assert.doesNotMatch(render({ ...turned, cell, can_open: cell === "CHEST", ...end }), /passage__overlay/);
        }
    }
    assert.doesNotMatch(render({ ...battle, closed: true }), /Атаковать|Выпить|Торговать|Открыть сундук|Забрать/);
});

test("редактор и обе карточки показывают радиус у патрулей и шансы каждого действия", async t => {
    const component = await components(t);
    const Fields = await component("/src/pages/Admin/monsters/MonsterFields.tsx");
    const Card = await component("/src/components/MonsterCard/MonsterCard.tsx");
    const { initialDraft } = await import("../src/pages/Admin/monsters/model.ts");
    const { behaviorFields } = await import("../src/components/MonsterCard/monster.ts");
    const defaults = initialDraft({ mode: "create" });
    for (const behavior of ["MOBILE", "SMART", "BOSS", "STATIC", "MIMIC"]) {
        const roaming = behavior === "MOBILE" || behavior === "SMART" || behavior === "BOSS";
        const values = { ...defaults, ...behaviorFields(behavior, 11),
            ...(behavior === "BOSS" && { points: 13, intellect: 14, drop_item_id: 7, drop_item_name: "Панцирь",
                drop_item_available: true, drop_chance: 100 }),
            attacks: [defaults.attacks[0], { ...defaults.attacks[0], effect: "DEFENSE" }] };
        const editor = renderToStaticMarkup(h(Fields, { values, errors: {}, userId: 1, disabled: false }));
        assert.equal(editor.includes('id="monster_radius"'), roaming);
        assert.equal(editor.includes('id="monster_points"'), behavior === "BOSS");
        if (behavior === "BOSS") {
            assert.match(editor, /Интеллект от 10.*id="monster_intellect"[^>]*min="10"[^>]*value="14"/);
            assert.match(editor, /Радиус.*без преследования.*учится между боями/);
            assert.match(editor, /Награда босса.*Панцирь/);
            assert.match(editor, /id="monster_points"[^>]*min="1"[^>]*value="13"/);
            assert.match(editor, /<output id="monster_drop_chance">100%<\/output>/);
            assert.doesNotMatch(editor, /Оружие мимика|Шанс после победы|без боя|до 5%/);
        }
        assert.doesNotMatch(editor, /_weight/);
        assert.equal(editor.split("50%").length - 1, 2);
        for (const compact of [false, true]) {
            const card = renderToStaticMarkup(h(Card, { monster: values, image: null, compact }));
            assert.match(card, /<svg class="item-art monster-motion"/);
            const uploaded = renderToStaticMarkup(h(Card, { monster: values, image: "blob:portrait", compact }));
            assert.match(uploaded, /<img class="item-art monster-motion" src="blob:portrait"/);
            assert.equal(card.includes("Радиус 11"), roaming);
            if (behavior === "BOSS") {
                assert.match(card, /4 единицы действия за ход/);
                assert.match(card, /Баллы развития <b>\+13<\/b>/);
                assert.match(card, /Панцирь.*100%/);
            }
            assert.equal(card.match(/class="monster-card__chance"[^>]*>50%/g)?.length, 2);
        }
    }
});

test("крокодил открывает сокровищницу ученику, учителю и администратору, у гостя остаётся картинкой", async t => {
    const Logo = await (await components(t))("/src/pages/AccountPage/AccountLogo.tsx");
    const plain = renderToStaticMarkup(h(Logo, { role: "GUEST", onOpen() {} }));
    assert.match(plain, /<span class="account-logo">/);
    assert.doesNotMatch(plain, /<button|<a /);
    for (const role of ["STUDENT", "TEACHER", "ADMIN"]) {
        const html = renderToStaticMarkup(h(MemoryRouter, null, h(Logo, { role, onOpen() {} })));
        assert.match(html, /<a [^>]+aria-label="Дракон и серия решений"/);
        assert.match(html, /href="\/dragon"/);
        assert.doesNotMatch(html, /dialog|hoard__|dragon\.png/);
    }
});

test("в сокровищнице живой дракон появляется за рекорд, осыпь монет зависит только от серии", async t => {
    const component = await components(t);
    const Dragon = await component("/src/pages/Posts/Dragon.tsx");
    const client = new QueryClient();
    for (const [stage, record_days] of [0, 30, 90, 180, 365].entries()) {
        for (const streak of [0, 1, 2, 3, 4, 5, 6, 7, 12]) {
            client.setQueryData(["solutions", 9], { streak, record_days: Math.max(streak, record_days) });
            const html = renderToStaticMarkup(h(QueryClientProvider, { client }, h(Dragon, { userId: 9 })));
            assert.ok(html.includes(`data-stage="${stage}"`));
            assert.ok(html.includes(`data-level="${Math.min(streak, 7)}"`));
            assert.equal(html.split("hoard__treasure").length - 1, 1);
            assert.ok(html.includes(stage < 2 ? "dragon-hatching.png" : "/dragon.png"));
            for (const effect of ["wing", "lid", "steam"]) {
                assert.equal(html.includes(`class="hoard__${effect}"`), stage > 0);
            }
            assert.equal(html.includes('class="hoard__egg"'), stage === 0);
            assert.equal(html.includes('class="hoard__fire"'), stage === 4);
            assert.equal(html.includes('class="hoard__coin"'), streak >= 5);
        }
    }
    client.setQueryData(["solutions", 9], { streak: 7, record_days: 184 });
    const guardian = renderToStaticMarkup(h(QueryClientProvider, { client }, h(Dragon, { userId: 9 })));
    assert.match(renderToStaticMarkup(h(QueryClientProvider, { client }, h(Dragon, { userId: 10 }))), /role="status"/);
    assert.match(guardian, /Страж сокровищ/);
    assert.match(guardian, /184 дня/);
    assert.match(guardian, /Рекорд<\/dt><dd>184 дня/);
    assert.match(guardian, /Серия<\/dt><dd>7 дней/);
    assert.doesNotMatch(guardian, /следующего этапа|hoard__levels|К множителю|7\/7/);
    assert.match(guardian, /hoard__guardian[^>]*data-stage="3"/);
    assert.match(guardian, /hoard__treasure[^>]*data-level="7"/);
    client.clear();
});

test("переход из правил доступен только ученику, администратор может редактировать пост", async t => {
    const component = await components(t);
    const Posts = await component("/src/pages/Posts/Posts.tsx");
    const rules = { id: 1, revision: 2, title: "Правила лабиринта", body: "Добро пожаловать!\n\nЛечение\nОдно действие.",
        author: null, is_rules: true, created_at: "2026-12-21T01:00:00Z" };
    const message = { ...rules, id: 2, title: "Объявление", body: "<b>Привет</b>\nВторая строка", author: "owl", is_rules: false };
    for (const role of ["ADMIN", "TEACHER", "STUDENT"]) {
        const client = new QueryClient();
        client.setQueryData(["solutions", 9], { streak: 7, record_days: 184 });
        client.setQueryData(["posts", 9, 1], { count: 2, results: [rules, message] });
        const html = renderToStaticMarkup(h(QueryClientProvider, { client },
            h(MemoryRouter, null, h(Posts, { user: { id: 9, role } }))));
        assert.doesNotMatch(html, /Страж сокровищ|hoard__guardian/);
        assert.match(html, /Правила лабиринта/);
        assert.doesNotMatch(html, /<img\b|entrance\.png|post-rules__art/);
        const toggles = [...html.matchAll(/class="post-toggle" aria-expanded="(true|false)" aria-controls="([^"]+)"/g)];
        assert.deepEqual(toggles.map(match => match[1]), ["false", "true"]);
        assert.notEqual(toggles[0][2], toggles[1][2]);
        assert.ok(html.includes('id="' + toggles[0][2] + '" class="post-content" hidden=""'));
        assert.ok(html.includes('id="' + toggles[1][2] + '" class="post-content">'));
        assert.match(html, /Лечение/);
        assert.match(html, /&lt;b&gt;Привет&lt;\/b&gt;/);
        assert.ok(html.indexOf("Правила лабиринта") < html.indexOf("Объявление"));
        assert.equal(html.match(/Закреплено/g)?.length, 1);
        for (const { title } of [rules, message]) {
            for (const label of ["Редактировать", "Удалить"]) {
                assert.equal(html.includes(label + " «" + title + "»"), role === "ADMIN");
            }
        }
        assert.equal(html.includes("Новый пост"), role === "ADMIN");
        assert.equal(html.includes('href="/game"'), role === "STUDENT");
        assert.doesNotMatch(html, /href="\/(play|groups)/);
        client.clear();
    }
    const client = new QueryClient();
    const body = "Важные изменения <b>здесь</b>\n\n  Произвольный абзац\n\n\nКонец.";
    client.setQueryData(["posts", 9, 1], { count: 1, results: [{ ...rules, title: "Обновление", body }] });
    const html = renderToStaticMarkup(h(QueryClientProvider, { client },
        h(MemoryRouter, null, h(Posts, { user: { id: 9, role: "STUDENT" } }))));
    assert.match(html, /Обновление/);
    assert.match(html, /Закреплено/);
    assert.match(html, /Важные изменения &lt;b&gt;здесь&lt;\/b&gt;\n\n  Произвольный абзац\n\n\nКонец\./);
    assert.match(html, /href="\/game"/);
    client.clear();
});
