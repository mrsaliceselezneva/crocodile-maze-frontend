import assert from "node:assert/strict";
import { test } from "node:test";
import { items } from "../src/i18n/index.ts";
import {
    categoryDefaults, codePattern, imageRequest, initialDraft, listParams, normalizeDraft, readItem, templateRequest,
} from "../src/pages/Admin/items/model.ts";

const item = {
    ...initialDraft({ mode: "create" }),
    id: 8, name: "Страж", image: "/api/admin/items/8/image/", is_archived: false,
    effects: [{ code: "cold_damage", value: 2.5 }, { code: "speed", value: -1 }],
};

test("категория подсказывает значения, пользователь может снять экипировку и задать свой слот", () => {
    const draft = initialDraft({ mode: "edit", item });
    assert.equal(draft.equipment_slot, "main_hand");
    assert.equal(normalizeDraft({ ...draft, is_equippable: false }).equipment_slot, "");
    assert.equal(normalizeDraft({ ...draft, equipment_slot: "a-2" }).equipment_slot, "a-2");
    const potion = normalizeDraft({ ...draft, category: "CONSUMABLE", ...categoryDefaults("CONSUMABLE") });
    assert.equal(potion.is_usable, true);
    assert.equal(potion.is_equippable, false);
    assert.equal(potion.equipment_slot, "");
    assert.deepEqual(potion.effects, item.effects);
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
        page: 2, size: 12, search: " огонь & лёд ", category: "KEY", rarity: "UNCOMMON",
    });
    assert.deepEqual(Object.fromEntries(params), {
        search: "огонь & лёд", page: "2", page_size: "12",
        category: "KEY", rarity: "UNCOMMON", ordering: "-id",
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
