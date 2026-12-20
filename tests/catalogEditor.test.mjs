import assert from "node:assert/strict";
import { test } from "node:test";
import { catalogRequest, imageRequest } from "../src/pages/Admin/catalog/requests.ts";

const item = { id: 8, image: "/api/admin/monsters/8/image/" };
const draft = { name: "Мимик", coins: 7 };

test("при повторной загрузке изображения монстра меняется сохранённый шаблон, включая копию", () => {
    for (const editor of [{ mode: "create" }, { mode: "copy", item }, { mode: "edit", item }]) {
        const editing = editor.mode === "edit";
        const request = catalogRequest("monsters", editor, draft);
        assert.equal(request.method, editing ? "PATCH" : "POST");
        assert.equal(request.path, editing ? "monsters/8/" : "monsters/");
        const saved = { id: editing ? 8 : 9, draft };
        assert.equal(catalogRequest("monsters", editor, { ...draft }, saved), null);
        const changed = { ...draft, coins: 10 };
        assert.deepEqual(catalogRequest("monsters", editor, changed, saved), {
            method: "PATCH", path: `monsters/${saved.id}/`, body: changed,
        });
        assert.equal(saved.draft.coins, 7);
    }
});

test("при копировании можно заменить или убрать картинку, не затронув исходного монстра", async () => {
    const editor = { mode: "copy", item };
    const source = new Blob(["source"], { type: "image/png" });
    const file = new File(["new"], "mimic.webp", { type: "image/webp" });
    const copy = imageRequest(editor, undefined, source);
    assert.equal(copy.method, "PUT");
    assert.equal(await copy.body.get("image").text(), "source");
    assert.equal(await imageRequest(editor, file, source).body.get("image").text(), "new");
    assert.equal(imageRequest(editor, null, source), null);
    assert.equal(imageRequest({ mode: "edit", item }, null).method, "DELETE");
});

test("редактирование без оригинала не превращается в создание нового монстра", () => {
    assert.throws(() => catalogRequest("monsters", { mode: "edit" }, draft));
});
