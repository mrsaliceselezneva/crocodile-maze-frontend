import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { cardKey, fanPlace, moveSelection, selectedIndex, swipeKey } from "../src/pages/Game/MobileFanModel.ts";

const cards = [
    { command: { action: "ATTACK", item_id: 3 }, title: "Лук", source: "Обе руки", effect: "2 урона", speed: 2 },
    { command: { action: "USE", item_id: 5 }, title: "Зелье", source: "Карман I", effect: "+2", speed: 1 },
    { command: { action: "SWAP", item_id: 7, hand_id: 3 }, title: "Сменить", source: "Карман II", effect: "Кинжал", speed: 1 },
    { command: { action: "DODGE" }, title: "Уклонение", source: "Манёвр", effect: "60%", speed: 1 },
    { command: { action: "FLEE" }, title: "Побег", source: "Манёвр", effect: "40%", speed: 2 },
];

test("веер из 3–13 карт ставит выбранную по центру, остальные распределяет по двум сторонам", () => {
    for (let count = 3; count <= 13; count++) {
        for (let current = 0; current < count; current++) {
            const places = Array.from({ length: count }, (_, i) => fanPlace(i, current, count));
            const positions = places.map(({ offset, sideCount }) => offset / sideCount);
            assert.equal(positions[current], 0);
            assert.equal(places[current].angle, 0);
            assert.equal(new Set(positions).size, count);
            assert.equal(Math.min(...positions), -1);
            assert.equal(Math.max(...positions), 1);
            assert.equal(places[(current + 1) % count].offset, 1);
            assert.equal(places[(current + count - 1) % count].offset, -1);
        }
    }
});

test("горизонтальный свайп и клавиатура листают по кругу, короткое касание и вертикальная прокрутка не листают", () => {
    assert.equal(moveSelection(swipeKey(-70, 8), 4, 5), 0);
    assert.equal(moveSelection(swipeKey(44, -15), 0, 5), 4);
    assert.equal(swipeKey(7, 0), undefined);
    assert.equal(swipeKey(-60, 55), undefined);
    assert.equal(swipeKey(43, -90), undefined);
    assert.equal(moveSelection("Home", 2, 5), 0);
    assert.equal(moveSelection("End", 2, 5), 4);
    assert.equal(moveSelection("Tab", 2, 5), undefined);
    assert.equal(moveSelection("Enter", 2, 5), undefined);
});

test("после обновления инвентаря выбор привязан к предмету, после расхода выбирается доступная карта", () => {
    const [bow, potion, swap] = cards;
    const blocked = { ...bow, reason: "Осталось одно действие." };
    assert.equal(selectedIndex([blocked, potion], ""), 1);
    assert.equal(selectedIndex([blocked, potion], cardKey(bow)), 0);
    assert.equal(selectedIndex([potion, bow, swap], cardKey(potion)), 0);
    assert.equal(selectedIndex([blocked, swap], cardKey(potion)), 1);
    assert.notEqual(cardKey(swap), cardKey({ command: { ...swap.command, hand_id: 4 } }));
});

test("выбор карты и применение разделены, при блокировке видна причина, при отправке все кнопки недоступны", async t => {
    const vite = await createServer({
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        cacheDir: "node_modules/.vite-mobile-fan-test", optimizeDeps: { noDiscovery: true, include: [] },
    });
    t.after(() => vite.close());
    const Fan = (await vite.ssrLoadModule("/src/pages/Game/MobileFan.tsx")).default;
    const render = (options, busy = false) => renderToStaticMarkup(h(Fan, {
        cards: options, busy, act: () => assert.fail("До явного нажатия нельзя выполнять действие"),
        renderCard: card => card.title,
    }));
    const markup = render(cards);
    assert.equal(markup.match(/role="radio"/g)?.length, cards.length);
    assert.equal(markup.match(/aria-checked="true"/g)?.length, 1);
    assert.equal(markup.match(/tabindex="0"/gi)?.length, 1);
    assert.equal(markup.match(/data-action=/g)?.length, 1);
    assert.match(markup, /data-action="ATTACK"[^>]*>Атаковать<\/button>/);
    assert.match(markup, /aria-label="Предыдущая карта"/);
    assert.match(markup, /aria-label="Следующая карта"/);
    const spell = { command: { action: "CAST", item_id: 5 }, title: "Буря", source: "Стр. 2", speed: 0,
        hint: "Гром · Мана −2", effect: "5 урона" };
    const caster = render([spell, ...cards]);
    assert.match(caster, /data-action="CAST"[^>]*>Прочитать<\/button>/);
    assert.match(caster, /Гром · Мана −2 · Без затрат действий/);
    assert.equal(caster.match(/data-action=/g).length, 1);
    assert.match(render([{ ...spell, reason: "Не хватает маны" }]), /disabled=""[^>]*>Не хватает маны/);
    const blocked = render(cards.map(card => ({ ...card, reason: "Осталось одно действие." })));
    assert.match(blocked, /data-action="ATTACK"[^>]*disabled[^>]*>Осталось одно действие\.<\/button>/);
    assert.doesNotMatch(render(cards, true), /<button\b(?![^>]*disabled)/);
});
