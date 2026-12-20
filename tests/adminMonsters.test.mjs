import assert from "node:assert/strict";
import { test } from "node:test";
import { destination, pagesFor } from "../src/pages/AccountPage/routes.ts";
import { listUrl, readMonsterFilter } from "../src/pages/Admin/listFilters.ts";
import {
    initialDraft, listParams, normalizeDraft, readMonster, validateDraft,
} from "../src/pages/Admin/monsters/model.ts";

const hit = { name: "Укус", effect: "DAMAGE", value: 4, speed: 2 };
const block = { name: "Блок", effect: "DEFENSE", value: 2, speed: 5 };
const mimic = {
    id: 8, name: "Сундук", description: "Хранит ключ", image: null, is_active: true, is_archived: false,
    updated_at: "2026-12-20T12:00:00Z", kind: "MIMIC", intelligence: "STATIC", health: 9, defense: 0,
    coins: 7, attacks: [hit, block], drop_item_id: 14, drop_item_name: "Ключ", drop_item_available: true, drop_chance: 35,
};

test("новому монстру достаточно дать имя, у него есть здоровье, атака и монеты", () => {
    const values = initialDraft({ mode: "create" });
    assert.ok(validateDraft(normalizeDraft({ ...values, name: "   " })).name);
    const draft = normalizeDraft({ ...values, name: "  Страж  " });
    assert.deepEqual(validateDraft(draft), {});
    assert.equal(draft.name, "Страж");
    assert.equal(draft.kind, "MONSTER");
    assert.ok(draft.coins > 0 && draft.health > 0);
    assert.ok(draft.attacks.some(action => action.effect === "DAMAGE" && action.value > 0 && action.speed > 0));
    assert.equal(draft.drop_item_id, null);
    assert.equal(draft.drop_chance, 0);
});

test("здоровье и монеты положительные, базовая защита может быть нулевой", () => {
    const draft = normalizeDraft(mimic);
    assert.deepEqual(validateDraft({ ...draft, health: 1, coins: 1, defense: 0 }), {});
    for (const field of ["health", "coins", "defense"]) {
        for (const value of [-1, 0.5, NaN, 2_147_483_648]) {
            assert.ok(validateDraft({ ...draft, [field]: value })[field]);
        }
    }
    const errors = validateDraft({ ...draft, health: 0, coins: 0 });
    assert.ok(errors.health && errors.coins);
});

test("нужна хотя бы одна атака с уроном, ошибки отмечаются у конкретного действия", () => {
    const draft = normalizeDraft(mimic);
    for (const attacks of [[], [block]]) assert.ok(validateDraft({ ...draft, attacks }).attacks);
    for (const field of ["value", "speed"]) {
        for (const value of [0, -1, 1.5, NaN, 2_147_483_648]) {
            const attacks = [block, { ...hit, [field]: value }];
            assert.ok(validateDraft({ ...draft, attacks })["attacks_1_" + field]);
        }
    }
    const attacks = [hit, { ...block, name: "   ", effect: "UNKNOWN" }];
    const errors = validateDraft(normalizeDraft({ ...mimic, attacks }));
    assert.ok(errors.attacks_1_name && errors.attacks_1_effect);
});

test("мимику нужен предмет и целый шанс от 1 до 100 процентов", () => {
    const draft = normalizeDraft(mimic);
    for (const drop_chance of [1, 35, 100]) assert.deepEqual(validateDraft({ ...draft, drop_chance }), {});
    for (const drop_chance of [0, -1, 10.5, 101, NaN]) assert.ok(validateDraft({ ...draft, drop_chance }).drop_chance);
    for (const drop_item_id of [null, 0, -1, 1.5]) assert.ok(validateDraft({ ...draft, drop_item_id }).drop_item_id);
    assert.equal(draft.drop_item_id, 14);
    for (const key of ["id", "image", "drop_item_name", "drop_item_available", "is_archived"]) assert.ok(!(key in draft));
});

test("при превращении мимика в обычного монстра сбрасывается только добыча", () => {
    const values = initialDraft({ mode: "edit", monster: readMonster(mimic) });
    const draft = normalizeDraft({ ...values, kind: "MONSTER" });
    assert.deepEqual(draft, { ...normalizeDraft(mimic), kind: "MONSTER", drop_item_id: null, drop_chance: 0 });
    assert.deepEqual(validateDraft(draft), {});
});

test("копия сохраняет доступный предмет и отдельный набор действий", () => {
    const copy = initialDraft({ mode: "copy", monster: mimic });
    assert.notEqual(copy.name, mimic.name);
    assert.deepEqual(normalizeDraft(copy), { ...normalizeDraft(mimic), name: copy.name });
    copy.attacks[0].value = 100;
    assert.equal(mimic.attacks[0].value, 4);
});

test("недоступный предмет остаётся в старой связи, при копировании нужно выбрать новый", () => {
    const monster = readMonster({ ...mimic, drop_item_available: false });
    const edit = initialDraft({ mode: "edit", monster });
    assert.equal(edit.drop_item_id, 14);
    assert.equal(edit.drop_item_name, "Ключ");
    assert.deepEqual(validateDraft(normalizeDraft(edit)), {});
    const copy = initialDraft({ mode: "copy", monster });
    assert.equal(copy.drop_item_id, null);
    assert.equal(copy.drop_item_name, null);
    assert.ok(validateDraft(normalizeDraft(copy)).drop_item_id);
});

test("каталог отклоняет неполные ответы и предмет у обычного монстра", () => {
    for (const patch of [
        { id: 0 }, { kind: "MONSTER" }, { intelligence: "UNKNOWN" }, { drop_item_name: null },
        { attacks: [null] }, { attacks: [{ ...hit, speed: 0 }] }, { coins: 0 }, { is_archived: 1 },
    ]) assert.throws(() => readMonster({ ...mimic, ...patch }));
});

test("ссылка на архив монстров сохраняет тип, интеллект, поиск, страницу и сортировку", () => {
    const filter = {
        archived: true, kind: "MIMIC", intelligence: "SMART", search: "  Сундук & лёд  ",
        page: 3, size: 25, sort: "health", descending: true,
    };
    const restored = readMonsterFilter(new URLSearchParams(listUrl(filter).toString()));
    assert.deepEqual(restored, filter);
    assert.deepEqual(Object.fromEntries(listParams(restored)), {
        is_archived: "true", kind: "MIMIC", intelligence: "SMART", search: "Сундук & лёд",
        page: "3", page_size: "25", ordering: "-health",
    });
});

test("сортировка монстров работает в обе стороны, неизвестные фильтры не попадают в API", () => {
    for (const sort of ["name", "-name", "health", "-health", "intelligence", "-intelligence"]) {
        const filter = readMonsterFilter(new URLSearchParams({ sort }));
        assert.equal(listUrl(filter).get("sort"), sort);
        assert.equal(listParams(filter).get("ordering"), sort);
    }
    const invalid = new URLSearchParams("kind=constructor&intelligence=OTHER&sort=__proto__&archived=false&page=0&size=500");
    assert.deepEqual(Object.fromEntries(listParams(readMonsterFilter(invalid))), {
        page: "1", page_size: "10", ordering: "-id",
    });
});

test("раздел монстров в меню и прямая ссылка на архив доступны только администратору", () => {
    const path = "/monsters?archived=1&kind=MIMIC";
    for (const role of ["ADMIN", "GUEST", "STUDENT", "TEACHER"]) {
        const pages = pagesFor(role);
        assert.equal(pages.some(page => page.path === "/monsters"), role === "ADMIN");
        assert.equal(destination(path, pages), role === "ADMIN" ? path : pages[0].path);
    }
});
