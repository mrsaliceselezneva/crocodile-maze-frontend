import assert from "node:assert/strict";
import { test } from "node:test";
import {
    actionChances, behaviorFields, behaviorOf, chanceLabel, intelligenceLevels,
} from "../src/components/MonsterCard/monster.ts";
import { destination, pagesFor } from "../src/pages/AccountPage/routes.ts";
import { listUrl, readMonsterFilter } from "../src/pages/Admin/listFilters.ts";
import { categoryDefaults, initialDraft as newItem } from "../src/pages/Admin/items/model.ts";
import {
    changeBehavior, dropParams, initialDraft, listParams, newAction, normalizeDraft, readDrop, readMonster, validateDraft,
} from "../src/pages/Admin/monsters/model.ts";

const hit = { description: "Укус", effect: "DAMAGE", value: 4, speed: 2, allowed_stats: ["strength"] };
const block = { description: "", effect: "DEFENSE", value: 2, speed: 1, allowed_stats: [] };
const mimic = {
    id: 8, name: "Сундук", description: "Хранит ключ", image: null, is_active: true, is_archived: false,
    updated_at: "2026-12-20T12:00:00Z", kind: "MIMIC", intelligence: "STATIC", radius: 0, health: 9, defense: 0,
    coins: 7, attacks: [hit, block], drop_item_id: 14, drop_item_name: "Ключ", drop_item_available: true, drop_chance: 35,
};

test("новому монстру достаточно дать имя, у него есть здоровье, атака и монеты", () => {
    const values = initialDraft({ mode: "create" });
    assert.ok(validateDraft(normalizeDraft({ ...values, name: "   " })).name);
    const draft = normalizeDraft({ ...values, name: "  Страж  " });
    assert.deepEqual(validateDraft(draft), {});
    assert.equal(draft.name, "Страж");
    assert.equal(draft.kind, "MONSTER");
    assert.equal(draft.radius, 3);
    assert.equal("weight" in draft.attacks[0], false);
    assert.ok(draft.coins > 0 && draft.health > 0);
    assert.ok(draft.attacks.some(action => action.effect === "DAMAGE" && action.value > 0 && action.speed > 0));
    assert.equal(draft.drop_item_id, null);
    assert.ok(!("drop_chance" in draft));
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

test("у обычных монстров и мимиков сила, ловкость и интеллект принимают положительные целые", () => {
    const created = initialDraft({ mode: "create" });
    const previous = readMonster(mimic);
    for (const key of ["strength", "dexterity", "intellect"]) {
        assert.equal(created[key], 1);
        assert.equal(previous[key], 1);
        for (const value of [1, 6, 7, 100_000, 2_147_483_647]) {
            assert.deepEqual(validateDraft({ ...previous, [key]: value }), {});
            assert.equal(readMonster({ ...mimic, [key]: value })[key], value);
        }
        for (const value of [0, -1, 1.5, 2_147_483_648, "4", null, true, NaN]) {
            assert.ok(validateDraft({ ...previous, [key]: value })[key]);
            assert.throws(() => readMonster({ ...mimic, [key]: value }));
        }
    }
    const stats = { strength: 6, dexterity: 4, intellect: 2 };
    for (const behavior of ["STATIC", "MOBILE", "SMART", "MIMIC"]) {
        const draft = normalizeDraft({ ...previous, ...stats, ...behaviorFields(behavior) });
        assert.deepEqual(validateDraft(draft), {});
        assert.equal(behaviorOf(draft), behavior);
        assert.deepEqual([draft.strength, draft.dexterity, draft.intellect], [6, 4, 2]);
    }
});

test("старые приёмы получают характеристику по виду урона, защита и лечение обходятся без неё", () => {
    const defaults = {
        DAMAGE: ["strength"], DEFENSE: [], COLD_DAMAGE: ["intellect"], FIRE: ["intellect"],
        POISON: ["dexterity"], HEAL: [], DRAIN: ["intellect"],
    };
    const attacks = Object.keys(defaults).map(effect => ({ ...hit, effect, allowed_stats: undefined }));
    const legacy = readMonster({ ...mimic, attacks });
    for (const [index, action] of legacy.attacks.entries()) {
        assert.deepEqual(action.allowed_stats, defaults[action.effect]);
        assert.deepEqual(newAction(attacks.slice(0, index)).allowed_stats, defaults[action.effect]);
    }
    for (const effect of ["HEAL", "DEFENSE"]) {
        assert.deepEqual(normalizeDraft({ ...mimic, attacks: [{ ...hit, effect }] }).attacks[0].allowed_stats, []);
        assert.throws(() => readMonster({ ...mimic, attacks: [hit, { ...hit, effect }] }));
    }
});

test("каждый приём сохраняет свой выбор, при копировании массивы независимы", () => {
    const monster = readMonster({ ...mimic, intellect: 6, attacks: [
        block, { ...hit, allowed_stats: ["intellect", "strength"] }, { ...hit, allowed_stats: ["dexterity"] },
    ] });
    const copy = initialDraft({ mode: "copy", monster });
    assert.equal(copy.intellect, 6);
    assert.deepEqual(normalizeDraft(copy).attacks, monster.attacks);
    copy.attacks[1].allowed_stats.pop();
    assert.deepEqual(monster.attacks[1].allowed_stats, ["intellect", "strength"]);
    for (const allowed_stats of [[], ["strength", "strength"], ["intelligence"], ["DEXTERITY"], null, "strength"]) {
        const attacks = [block, { ...hit, allowed_stats }];
        assert.ok(validateDraft({ ...monster, attacks }).attacks_1_allowed_stats);
        assert.throws(() => readMonster({ ...monster, attacks }));
    }
});

test("у монстра четыре уровня поведения, мимик выбирается отдельно", () => {
    assert.deepEqual(intelligenceLevels, { STATIC: 0, MOBILE: 1, SMART: 2, BOSS: 3 });
    for (const intelligence of ["STATIC", "MOBILE", "SMART", "BOSS"]) {
        const fields = behaviorFields(intelligence);
        assert.deepEqual(fields, { kind: "MONSTER", intelligence, radius: intelligence === "STATIC" ? 0 : 3 });
        assert.equal(behaviorOf(fields), intelligence);
    }
    assert.deepEqual(behaviorFields("MIMIC"), { kind: "MIMIC", intelligence: "STATIC", radius: 0 });
    assert.equal(behaviorOf(mimic), "MIMIC");
    for (const intelligence of ["MOBILE", "SMART", "BOSS"]) {
        const stale = { ...mimic, intelligence };
        assert.equal(normalizeDraft(stale).intelligence, "STATIC");
        assert.ok(validateDraft(stale).intelligence);
        assert.throws(() => readMonster(stale));
    }
});

test("действие не требует названия, краткое описание необязательно и ограничено 150 символами", () => {
    assert.deepEqual(newAction([]), { effect: "DAMAGE", description: "", value: 1, speed: 1, allowed_stats: ["strength"] });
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

test("мимику выбирают активное оружие с рассчитанным сервером шансом", () => {
    const query = dropParams({ page: 2, size: 10, search: "  Лука  " }, false);
    assert.deepEqual(Object.fromEntries(query), {
        page: "2", page_size: "10", category: "WEAPON", is_active: "true", search: "Лука", ordering: "name",
    });
    const weapon = { ...newItem({ mode: "create" }), id: 8, name: "Лук", image: null,
        is_archived: false, is_active: true, mimic_chance: 37 };
    assert.equal(readDrop(weapon, false).chance, 37);
    for (const invalid of [{ category: "CONSUMABLE" }, { is_active: false }, { is_archived: true },
        { mimic_chance: undefined }, { mimic_chance: 0 }, { mimic_chance: 101 }, { mimic_chance: 47.3 }]) {
        assert.throws(() => readDrop({ ...weapon, ...invalid }, false));
    }
});

test("интеллект босса начинается с 10, при смене поведения более высокие значения сохраняются", () => {
    const start = initialDraft({ mode: "create" });
    for (const [intellect, expected] of [[NaN, 10], [1, 10], [9, 10], [10, 10], [12, 12], [2147483647, 2147483647]]) {
        assert.equal(changeBehavior({ ...start, intellect }, "BOSS").intellect, expected);
    }
    const boss = { ...mimic, ...behaviorFields("BOSS"), points: 5, drop_chance: 100 };
    for (const intellect of [0, 1, 9, 10.1, NaN, 2147483648]) {
        assert.match(validateDraft(normalizeDraft({ ...boss, intellect })).intellect, /Интеллект босса.*от 10/);
        assert.throws(() => readMonster({ ...boss, intellect }));
    }
    for (const intellect of [10, 11, 55, 2147483647]) {
        assert.equal(readMonster({ ...boss, intellect }).intellect, intellect);
    }
});

test("босс получает свой радиус, награду и баллы", () => {
    const start = { ...initialDraft({ mode: "create" }), name: "Король" };
    const values = { ...start, ...changeBehavior(start, "BOSS") };
    assert.equal(behaviorOf(values), "BOSS");
    assert.equal(values.intellect, 10);
    assert.equal(values.radius, 3);
    assert.equal(values.points, 1);
    assert.ok(validateDraft(normalizeDraft(values)).drop_item_id);
    const boss = readMonster({ ...mimic, ...behaviorFields("BOSS", 42), points: 15, intellect: 88, drop_chance: 100 });
    for (const mode of ["edit", "copy"]) {
        const draft = normalizeDraft(initialDraft({ mode, monster: boss }));
        assert.deepEqual(validateDraft(draft), {});
        assert.equal(draft.drop_item_id, 14);
        assert.equal(draft.kind, "MONSTER");
        assert.equal(draft.points, 15);
        assert.equal(draft.radius, 42);
        assert.equal(draft.intellect, 88);
        assert.ok(!("drop_chance" in draft));
        assert.ok(!("drop_item_name" in draft));
        assert.deepEqual(validateDraft({ ...draft, points: 2147483647, intellect: 10 }), {});
    }
    for (const patch of [{ radius: 0 }, { drop_item_id: null }, { drop_chance: 99 }, { drop_chance: 0 },
        { points: 0 }, { points: 1.5 }, { points: undefined }, { points: 2147483648 }, { points: -1 }]) {
        assert.throws(() => readMonster({ ...boss, ...patch }));
    }
    const unavailable = readMonster({ ...boss, drop_item_available: false, drop_chance: 0 });
    const draft = normalizeDraft(initialDraft({ mode: "edit", monster: unavailable }));
    assert.ok(validateDraft(draft).drop_item_id);
    assert.throws(() => readMonster({ ...mimic, points: 2 }));
    for (const behavior of ["MIMIC", "SMART", "MOBILE", "STATIC"]) {
        const previous = { ...boss, ...changeBehavior(boss, behavior) };
        assert.equal(previous.points, 0);
        assert.equal(previous.drop_item_id, null);
        assert.equal(previous.intellect, 88);
        assert.equal(normalizeDraft(previous).drop_item_id, null);
        assert.equal(previous.radius, ["SMART", "MOBILE"].includes(behavior) ? 42 : 0);
    }
    const promoted = { ...mimic, ...changeBehavior(readMonster(mimic), "BOSS") };
    assert.equal(promoted.drop_chance, 100);
    assert.equal(promoted.drop_item_id, 14);
    assert.equal(promoted.radius, 3);
});

test("награда босса гарантирована для любой активной игровой категории", () => {
    const query = dropParams({ page: 1, size: 10, search: " настой " }, true);
    assert.equal(query.get("is_active"), "true");
    assert.equal(query.get("boss_reward"), "true");
    assert.equal(query.get("search"), "настой");
    assert.notEqual(query.get("category"), "WEAPON");
    for (const category of ["WEAPON", "ARMOR", "SHIELD", "SPELL"]) {
        const item = { ...newItem({ mode: "create" }), category, ...categoryDefaults(category), id: 8, name: "Награда",
            image: null, is_archived: false, is_active: true, mimic_chance: category === "WEAPON" ? 11 : 0 };
        assert.equal(readDrop(item, true).chance, 100);
        for (const patch of [{ is_archived: true }, { is_active: false }, { category: "KEY" }, { category: "OTHER" }]) {
            assert.throws(() => readDrop({ ...item, ...patch }, true));
        }
        if (category !== "WEAPON") assert.throws(() => readDrop(item, false));
    }
});

test("шанс проверяется при чтении мимика и не передаётся при сохранении", () => {
    const draft = normalizeDraft(mimic);
    for (const drop_chance of [1, 35, 100]) assert.equal(readMonster({ ...mimic, drop_chance }).drop_chance, drop_chance);
    for (const drop_chance of [0, -1, 10.5, 101, NaN]) assert.throws(() => readMonster({ ...mimic, drop_chance }));
    assert.equal(readMonster({ ...mimic, drop_item_available: false, drop_chance: 0 }).drop_chance, 0);
    assert.ok(!("drop_chance" in draft));
    for (const drop_item_id of [null, 0, -1, 1.5]) assert.ok(validateDraft({ ...draft, drop_item_id }).drop_item_id);
    assert.equal(draft.drop_item_id, 14);
    for (const key of ["id", "image", "drop_item_name", "drop_item_available", "is_archived"]) assert.ok(!(key in draft));
});

test("при превращении мимика в обычного монстра сбрасывается только добыча", () => {
    const values = initialDraft({ mode: "edit", monster: readMonster(mimic) });
    const draft = normalizeDraft({ ...values, ...behaviorFields("STATIC") });
    assert.deepEqual(draft, { ...normalizeDraft(mimic), kind: "MONSTER", drop_item_id: null });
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
    for (const intelligence of ["STATIC", "MOBILE", "SMART", "BOSS"]) {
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

test("подвижному и умному нужен положительный радиус, мимик и статичный остаются на месте", () => {
    const monster = normalizeDraft({ ...initialDraft({ mode: "create" }), name: "Страж" });
    for (const behavior of ["MOBILE", "SMART"]) {
        for (const radius of [1, 8, 20, 21, 40_000, 2_147_483_647]) {
            const draft = { ...monster, ...behaviorFields(behavior, radius) };
            assert.equal(normalizeDraft(draft).radius, radius);
            assert.deepEqual(validateDraft(draft), {});
        }
        for (const radius of [0, -1, 2_147_483_648, 1.5, NaN, "1", true, null, undefined]) {
            assert.ok(validateDraft({ ...monster, ...behaviorFields(behavior), radius }).radius);
        }
    }
    for (const behavior of ["STATIC", "MIMIC"]) {
        assert.equal(behaviorFields(behavior, 11).radius, 0);
        const draft = { ...mimic, ...behaviorFields(behavior), radius: 11 };
        assert.equal(normalizeDraft(draft).radius, 0);
        assert.ok(validateDraft(draft).radius);
    }
    const original = readMonster({ ...mimic, ...monster, ...behaviorFields("SMART", 40_000),
        drop_item_name: null, drop_item_available: false, drop_chance: 0 });
    assert.equal(initialDraft({ mode: "copy", monster: original }).radius, 40_000);
});

test("действия изначально равновероятны", () => {
    assert.deepEqual(actionChances([]), []);
    assert.deepEqual(actionChances([hit]), [100]);
    assert.deepEqual(actionChances([hit, block]), [50, 50]);
    assert.deepEqual(actionChances([{ weight: 75 }, { weight: 25 }]), [50, 50]);
    assert.deepEqual(actionChances([hit, block, newAction([hit, block])]), [100 / 3, 100 / 3, 100 / 3]);
    assert.deepEqual(actionChances([block, block, block]).map(chanceLabel), ["33,33%", "33,33%", "33,33%"]);
    assert.equal(chanceLabel(0), "0%");
    assert.equal(chanceLabel(NaN), "—");
    assert.equal(chanceLabel(0.001), "<0,01%");
});

test("редактор не задаёт вес или вероятность вручную", () => {
    const attacks = [{ ...hit, chance: 80 }, { ...block, weight: 100 }];
    const draft = normalizeDraft({ ...mimic, attacks });
    assert.deepEqual(draft.attacks, [hit, block]);
    assert.deepEqual(validateDraft(draft), {});
});
