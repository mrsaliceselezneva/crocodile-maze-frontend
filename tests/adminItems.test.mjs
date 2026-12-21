import assert from "node:assert/strict";
import { test } from "node:test";
import { codePattern } from "../src/components/ItemCard/item.ts";
import { items } from "../src/i18n/index.ts";
import {
    categoryDefaults, imageRequest, initialDraft, listParams, normalizeDraft, readItem, templateRequest, validateDraft,
} from "../src/pages/Admin/items/model.ts";

const item = {
    ...initialDraft({ mode: "create" }),
    id: 8, name: "Страж", image: "/api/admin/items/8/image/", is_archived: false,
    effects: [{ code: "cold_damage", value: 2.5 }, { code: "speed", value: -1 }],
};

test("цену у торговца получаем с сервера и не отправляем при редактировании или копировании", () => {
    for (const merchant_price of [null, 8, 24]) {
        const row = readItem({ ...item, merchant_price });
        assert.equal(row.merchant_price, merchant_price);
        for (const mode of ["edit", "copy"]) {
            const editor = { mode, item: row };
            assert.ok(!("merchant_price" in initialDraft(editor)));
            assert.ok(!("merchant_price" in templateRequest(editor, normalizeDraft(initialDraft(editor))).body));
        }
    }
    for (const merchant_price of ["12", -1, 2.5]) assert.throws(() => readItem({ ...item, merchant_price }));
});

test("редактор и копия предмета сохраняют большие значения урона, защиты и эффектов", () => {
    for (const category of ["WEAPON", "ARMOR", "SHIELD"]) {
        const key = category === "WEAPON" ? "damage" : "defense";
        const effects = [{ code: "health", value: 3_000_000.75 }];
        const row = readItem({ ...item, category, ...categoryDefaults(category), [key]: 2_147_483_647, effects });
        const draft = normalizeDraft(initialDraft({ mode: "copy", item: row }));
        assert.deepEqual(validateDraft(draft), {});
        assert.equal(draft[key], 2_147_483_647);
        assert.deepEqual(draft.effects, effects);
        assert.ok(validateDraft({ ...draft, [key]: 2_147_483_648 })[key]);
    }
});

test("новой броне задаём часть экипировки, старую универсальную можно сохранить", () => {
    const armor = { ...item, category: "ARMOR", ...categoryDefaults("ARMOR"), defense: 2 };
    assert.equal(armor.armor_part, "BODY");
    for (const armor_part of ["HELMET", "BOOTS"]) {
        const row = readItem({ ...armor, armor_part, size: "SMALL" });
        const draft = normalizeDraft(initialDraft({ mode: "edit", item: row }));
        assert.deepEqual(validateDraft(draft), {});
        assert.equal(draft.armor_part, armor_part);
        assert.ok(validateDraft({ ...draft, size: "LARGE" }).armor_part);
        assert.throws(() => readItem({ ...row, size: "LARGE" }));
    }
    assert.throws(() => readItem({ ...item, armor_part: "BODY" }));
    const old = readItem({ ...armor, armor_part: "" });
    assert.equal(normalizeDraft(initialDraft({ mode: "edit", item: old })).armor_part, "");
    assert.equal(initialDraft({ mode: "copy", item: old }).armor_part, "BODY");
});

test("оружие сохраняет несколько разрешённых характеристик в заданном порядке", () => {
    assert.deepEqual(item.allowed_stats, ["strength"]);
    const weapon = readItem({ ...item, allowed_stats: ["intellect", "strength"] });
    for (const mode of ["copy", "edit"]) {
        const editor = { mode, item: weapon };
        const values = initialDraft(editor);
        assert.deepEqual(values.allowed_stats, ["intellect", "strength"]);
        values.allowed_stats.push("dexterity");
        const draft = normalizeDraft(values);
        assert.deepEqual(validateDraft(draft), {});
        const { method, body } = templateRequest(editor, draft);
        assert.equal(method, mode === "copy" ? "POST" : "PATCH");
        assert.deepEqual(body.allowed_stats, ["intellect", "strength", "dexterity"]);
        assert.deepEqual(weapon.allowed_stats, ["intellect", "strength"]);
    }
    for (const allowed_stats of [[], ["intellect", "intellect"], ["speed"], ["Strength"], null, "dexterity"]) {
        assert.ok(validateDraft({ ...item, allowed_stats }).allowed_stats);
        assert.throws(() => readItem({ ...item, allowed_stats }));
    }
    for (const category of ["ARMOR", "SHIELD", "CONSUMABLE"]) {
        assert.deepEqual(categoryDefaults(category).allowed_stats, []);
        const other = normalizeDraft({ ...weapon, category, defense: 1 });
        assert.deepEqual(other.allowed_stats, []);
        assert.deepEqual(validateDraft(other), {});
        assert.throws(() => readItem({ ...item, ...other, allowed_stats: ["dexterity"] }));
    }
});

test("оружие без характеристик использует прежние правила для начальных предметов", () => {
    for (const [name, illustration, expected] of [
        ["Обычный меч", null, ["strength"]],
        ["ЛУК охотника", null, ["dexterity"]],
        ["Посох", "dagger", ["strength", "dexterity"]],
        ["Резной посох", null, ["intellect"]],
        ["Луковица", null, ["strength"]],
        ["Silver bow", null, ["dexterity"]],
    ]) {
        const previous = { ...item, name, illustration, allowed_stats: undefined };
        assert.deepEqual(readItem(previous).allowed_stats, expected);
        assert.deepEqual(initialDraft({ mode: "copy", item: previous }).allowed_stats, expected);
        assert.deepEqual(readItem({ ...previous, allowed_stats: ["strength"] }).allowed_stats, ["strength"]);
    }
});

test("зелье всегда быстрое, у остальных категорий можно выбрать тип действия", () => {
    const draft = initialDraft({ mode: "edit", item });
    assert.deepEqual(Object.keys(items.categories), ["WEAPON", "SHIELD", "ARMOR", "CONSUMABLE"]);
    const accessory = { ...item, category: "ACCESSORY", damage: null };
    assert.throws(() => readItem(accessory));
    assert.equal(validateDraft(accessory).category, items.chooseCategory);
    for (const category of Object.keys(items.categories)) {
        const updated = normalizeDraft({ ...draft, category, damage: 22, defense: 5, size: "SMALL", action_type: "FULL" });
        assert.equal(updated.damage, category === "WEAPON" ? 22 : null);
        assert.equal(updated.defense, ["ARMOR", "SHIELD"].includes(category) ? 5 : null);
        assert.equal(updated.size, "SMALL");
        assert.equal(updated.action_type, category === "CONSUMABLE" ? "QUICK" : "FULL");
        assert.deepEqual(updated.effects, item.effects);
        for (const field of ["equipment_slot", "is_equippable", "is_usable", "max_stack", "action_cost"]) {
            assert.ok(!(field in updated));
        }
    }
});

test("старые зелья нормализуются в каталоге, редакторе и при копировании", () => {
    assert.equal(categoryDefaults("CONSUMABLE").action_type, "QUICK");
    for (const size of ["SMALL", "LARGE"]) {
        const old = { ...item, category: "CONSUMABLE", damage: null, action_type: "FULL", size, allowed_stats: undefined };
        assert.equal(readItem(old).action_type, "QUICK");
        for (const mode of ["edit", "copy"]) {
            const editor = { mode, item: old };
            const draft = initialDraft(editor);
            assert.equal(draft.action_type, "QUICK");
            const { body } = templateRequest(editor, normalizeDraft(draft));
            assert.equal(body.action_type, "QUICK");
            assert.equal(body.size, size);
        }
        assert.equal(old.action_type, "FULL");
    }
});

test("размер и тип действия оружия выбираются независимо из двух значений", () => {
    for (const size of ["SMALL", "LARGE"]) {
        for (const action_type of ["QUICK", "FULL"]) {
            const row = readItem({ ...item, size, action_type, equipment_slot: "hands" });
            const copy = initialDraft({ mode: "copy", item: row });
            assert.deepEqual(validateDraft(copy), {});
            assert.equal(copy.size, size);
            assert.equal(copy.action_type, action_type);
        }
    }
    for (const [field, values] of [["action_type", [0, 1, 2, "SLOW"]], ["size", ["MEDIUM", "off_hand", null]]]) {
        for (const value of values) {
            assert.ok(validateDraft({ ...item, [field]: value })[field]);
            assert.throws(() => readItem({ ...item, [field]: value }));
        }
    }
});

test("щит по умолчанию маленький, защита обязательна, слот и число рук определяет сервер", () => {
    const shield = { ...item, category: "SHIELD", ...categoryDefaults("SHIELD") };
    assert.deepEqual([shield.size, shield.damage, shield.defense], ["SMALL", null, 1]);
    for (const size of ["SMALL", "LARGE"]) {
        for (const action_type of ["QUICK", "FULL"]) {
            const row = readItem({ ...shield, action_type, size, equipment_slot: "hands", hands_required: size === "SMALL" ? 1 : 2 });
            const draft = normalizeDraft(initialDraft({ mode: "copy", item: row }));
            assert.deepEqual(validateDraft(draft), {});
            assert.equal(draft.size, size);
            assert.equal(draft.action_type, action_type);
            assert.equal(draft.defense, 1);
            assert.ok(!("hands_required" in draft || "equipment_slot" in draft));
        }
    }
    for (const defense of [null, 0, 0.1, -3]) {
        assert.ok(validateDraft({ ...shield, defense }).defense);
        assert.throws(() => readItem({ ...shield, defense }));
    }
    assert.throws(() => readItem({ ...shield, damage: 2 }));
});

test("урон и защита положительны", () => {
    const draft = initialDraft({ mode: "edit", item });
    assert.ok(validateDraft({ ...draft, damage: 0 }).damage);
    const armor = { ...draft, category: "ARMOR", ...categoryDefaults("ARMOR") };
    assert.deepEqual(validateDraft(armor), {});
    assert.ok(validateDraft({ ...armor, defense: null }).defense);
    assert.ok(validateDraft({ ...armor, defense: 1.5 }).defense);
});

test("эффекты хранятся по одному разу, локализованы и сохраняются при копировании", () => {
    const effects = [{ code: "fire", value: 4 }, { code: "poison", value: 3 }, { code: "old_effect", value: -1 }];
    const copy = initialDraft({ mode: "copy", item: { ...item, effects, damage: 10, action_type: "FULL" } });
    assert.equal(items.effects.fire, "Огонь");
    assert.equal(items.effects.poison, "Отравление");
    assert.equal(copy.damage, 10);
    assert.equal(copy.action_type, "FULL");
    assert.deepEqual(normalizeDraft(copy).effects, effects);
    assert.deepEqual(validateDraft(copy), {});
    assert.ok(validateDraft({ ...copy, effects: [...effects, effects[0]] }).effects_3_code);
    assert.ok(validateDraft({ ...copy, effects: [{ code: "", value: 1 }] }).effects_0_code);
});

test("предметы из старых категорий видны, для сохранения нужно выбрать новую категорию", () => {
    for (const category of ["KEY", "OTHER"]) {
        const old = readItem({ ...item, category, damage: null, equipment_slot: "", allowed_stats: undefined });
        assert.equal(old.category, "");
        assert.ok(validateDraft(initialDraft({ mode: "edit", item: old })).category);
    }
});

test("дублирование не меняет оригинал и переносит защищённое изображение отдельным запросом", async () => {
    const editor = { mode: "copy", item };
    const draft = initialDraft(editor);
    draft.effects[0].value = 8;
    const { method, path, body } = templateRequest(editor, draft);
    assert.equal(method, "POST");
    assert.equal(path, "items/");
    assert.equal(item.effects[0].value, 2.5);
    assert.notEqual(body.name, item.name);
    assert.ok(!("id" in body || "image" in body || "is_archived" in body || "is_active" in body));
    assert.equal(imageRequest(editor, null), null);
    assert.throws(() => imageRequest(editor, undefined));
    const blob = new Blob(["art"], { type: "image/png" });
    const copy = imageRequest(editor, undefined, blob);
    assert.equal(copy.method, "PUT");
    assert.equal(await copy.body.get("image").text(), "art");
});

test("повторная попытка после отказа файла не создаёт ещё один шаблон", () => {
    for (const editor of [{ mode: "create" }, { mode: "copy", item }]) {
        const draft = { ...initialDraft(editor), name: "Копия" };
        const saved = { id: 9, draft };
        assert.equal(templateRequest(editor, { ...draft }, saved), null);
        const changed = templateRequest(editor, { ...draft, name: "Осколок" }, saved);
        assert.equal(changed.method, "PATCH");
        assert.equal(changed.path, "items/9/");
    }
});

test("при редактировании различаются замена, сохранение и удаление картинки", () => {
    const editor = { mode: "edit", item };
    assert.equal(imageRequest(editor), null);
    assert.deepEqual(imageRequest(editor, null), { method: "DELETE" });
    const upload = new File(["art"], "guard.webp", { type: "image/webp" });
    const request = imageRequest(editor, upload);
    assert.equal(request.method, "PUT");
    assert.equal(request.body.get("image").name, "guard.webp");
    assert.deepEqual([...request.body.keys()], ["image"]);
});

test("архив открывается отдельно, фильтра активности нет", () => {
    const params = listParams({
        page: 2, size: 12, search: " огонь & лёд ", category: "WEAPON", rarity: "UNCOMMON",
    });
    assert.deepEqual(Object.fromEntries(params), {
        search: "огонь & лёд", page: "2", page_size: "12",
        category: "WEAPON", rarity: "UNCOMMON", ordering: "-id",
    });
    const archive = listParams({ page: 1, size: 12, search: "", archived: true });
    assert.equal(archive.has("is_active"), false);
    assert.equal(archive.get("is_archived"), "true");
});

test("доступны три редкости, правка имени старого предмета не меняет его свойства на сервере", () => {
    assert.deepEqual(Object.keys(items.rarities), ["COMMON", "UNCOMMON", "RARE"]);
    for (const rarity of ["EPIC", "LEGENDARY"]) {
        const editor = { mode: "edit", item: readItem({ ...item, rarity, is_active: false }) };
        const draft = { ...initialDraft(editor), name: "Страж башни" };
        assert.equal(draft.rarity, "RARE");
        const { body } = templateRequest(editor, draft);
        assert.equal(body.name, draft.name);
        assert.ok(!("rarity" in body || "is_active" in body));
        const changed = templateRequest(editor, { ...draft, rarity: "COMMON" });
        assert.equal(changed.body.rarity, "COMMON");
    }
});

test("проверка ответов каталога и произвольных кодов по правилам API", () => {
    for (const code of ["main_hand", "damage-2", "x".repeat(64)]) assert.ok(codePattern.test(code));
    for (const code of ["", "код", "a b", "x".repeat(65)]) assert.ok(!codePattern.test(code));
    for (const rarity of ["COMMON", "UNCOMMON", "RARE"]) {
        assert.equal(readItem({ ...item, rarity }).rarity, rarity);
    }
    assert.throws(() => readItem({ ...item, effects: [{}] }));
    assert.throws(() => readItem({ ...item, is_archived: 1 }));
    assert.throws(() => readItem({ ...item, rarity: "UNKNOWN" }));
});
