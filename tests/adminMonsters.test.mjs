import assert from "node:assert/strict";
import { test } from "node:test";
import { behaviorFields, behaviorOf, intelligenceLevels } from "../src/components/MonsterCard/monster.ts";
import { destination, pagesFor } from "../src/pages/AccountPage/routes.ts";
import { listUrl, readMonsterFilter } from "../src/pages/Admin/listFilters.ts";
import {
    initialDraft, listParams, newAction, normalizeDraft, readMonster, validateDraft,
} from "../src/pages/Admin/monsters/model.ts";

const hit = { description: "Укус", effect: "DAMAGE", value: 4, speed: 2 };
const block = { description: "", effect: "DEFENSE", value: 2, speed: 1 };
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

test("интеллект имеет три уровня, мимик выбирается отдельно от статичного монстра", () => {
    assert.deepEqual(intelligenceLevels, { STATIC: 0, MOBILE: 1, SMART: 2 });
    for (const intelligence of ["STATIC", "MOBILE", "SMART"]) {
        const fields = behaviorFields(intelligence);
        assert.deepEqual(fields, { kind: "MONSTER", intelligence });
        assert.equal(behaviorOf(fields), intelligence);
    }
    assert.deepEqual(behaviorFields("MIMIC"), { kind: "MIMIC", intelligence: "STATIC" });
    assert.equal(behaviorOf(mimic), "MIMIC");
    for (const intelligence of ["MOBILE", "SMART"]) {
        const stale = { ...mimic, intelligence };
        assert.equal(normalizeDraft(stale).intelligence, "STATIC");
        assert.ok(validateDraft(stale).intelligence);
        assert.throws(() => readMonster(stale));
    }
});

test("действие не требует названия, краткое описание необязательно и ограничено 150 символами", () => {
    assert.deepEqual(newAction([]), { effect: "DAMAGE", description: "", value: 1, speed: 1 });
    const description = "Я".repeat(150);
    const draft = normalizeDraft({ ...mimic, attacks: [
        { ...hit, description: "   " }, { ...block, description: "  " + description + "  " },
    ] });
    assert.deepEqual(draft.attacks, [{ ...hit, description: "" }, { ...block, description }]);
    assert.deepEqual(validateDraft(draft), {});
    assert.ok(validateDraft({ ...draft, attacks: [hit, { ...block, description: description + "!" }] })
        .attacks_1_description);
});

test("урон, холод, огонь и яд подходят для атаки, лечение и защита только дополняют её", () => {
    const draft = normalizeDraft(mimic);
    const heal = { ...block, effect: "HEAL" };
    for (const attacks of [[], [block], [heal], [block, heal]]) assert.ok(validateDraft({ ...draft, attacks }).attacks);
    for (const effect of ["DAMAGE", "COLD_DAMAGE", "POISON", "FIRE"]) {
        const attack = { ...hit, effect };
        assert.deepEqual(validateDraft({ ...draft, attacks: [attack] }), {});
        assert.deepEqual(validateDraft({ ...draft, attacks: [block, heal, attack] }), {});
    }
});

test("скорость действия принимает только числа 1 и 2, ошибки отмечаются у конкретного действия", () => {
    const draft = normalizeDraft(mimic);
    for (const speed of [1, 2]) {
        assert.deepEqual(validateDraft({ ...draft, attacks: [{ ...hit, speed }] }), {});
    }
    for (const speed of [0, -1, 1.5, 3, NaN, "1", "2", true, null, undefined]) {
        const attacks = [block, { ...hit, speed }];
        assert.ok(validateDraft({ ...draft, attacks }).attacks_1_speed);
        assert.throws(() => readMonster({ ...mimic, attacks }));
    }
    for (const value of [0, -1, 1.5, NaN, 2_147_483_648]) {
        assert.ok(validateDraft({ ...draft, attacks: [block, { ...hit, value }] }).attacks_1_value);
    }
    assert.ok(validateDraft({ ...draft, attacks: [hit, { ...block, effect: "UNKNOWN" }] }).attacks_1_effect);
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
    const draft = normalizeDraft({ ...values, ...behaviorFields("STATIC") });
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
        { attacks: [null] }, { attacks: [{ ...hit, description: null }] }, { coins: 0 }, { is_archived: 1 },
    ]) assert.throws(() => readMonster({ ...mimic, ...patch }));
});

test("ссылка на архив мимиков игнорирует старый интеллект и сохраняет поиск, страницу и сортировку", () => {
    const filter = {
        archived: true, kind: "MIMIC", intelligence: undefined, search: "  Сундук & лёд  ",
        page: 3, size: 25, sort: "health", descending: true,
    };
    const url = listUrl(filter);
    url.set("intelligence", "SMART");
    const restored = readMonsterFilter(url);
    assert.deepEqual(restored, filter);
    assert.equal(listUrl(restored).has("intelligence"), false);
    assert.equal(listParams({ ...filter, intelligence: "STATIC" }).has("intelligence"), false);
    assert.deepEqual(Object.fromEntries(listParams(restored)), {
        is_archived: "true", kind: "MIMIC", search: "Сундук & лёд",
        page: "3", page_size: "25", ordering: "-health",
    });
});

test("фильтр интеллекта запрашивает обычных монстров и исключает мимиков даже для STATIC", () => {
    for (const intelligence of ["STATIC", "MOBILE", "SMART"]) {
        const filter = readMonsterFilter(new URLSearchParams({ intelligence }));
        assert.deepEqual(readMonsterFilter(listUrl(filter)), filter);
        assert.equal(listParams(filter).get("intelligence"), intelligence);
        assert.equal(listParams(filter).get("kind"), "MONSTER");
    }
});

test("сортировка монстров работает в обе стороны, неизвестные фильтры не попадают в API", () => {
    for (const sort of ["name", "-name", "health", "-health", "intelligence", "-intelligence"]) {
        const filter = readMonsterFilter(new URLSearchParams({ sort }));
        assert.equal(listUrl(filter).get("sort"), sort);
        assert.equal(listParams(filter).get("ordering"), sort);
    }
    const invalid = new URLSearchParams("kind=constructor&intelligence=OTHER&sort=__proto__&archived=false&page=0&size=500");
    assert.deepEqual(Object.fromEntries(listParams(readMonsterFilter(invalid))), {
        page: "1", page_size: "12", ordering: "-id",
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
