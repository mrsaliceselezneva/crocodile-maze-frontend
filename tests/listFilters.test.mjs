import assert from "node:assert/strict";
import { test } from "node:test";
import { listUrl, readItemFilter, readRequests, readUserFilter } from "../src/pages/Admin/listFilters.ts";
import { userParams } from "../src/pages/Admin/users/users.ts";
import { listParams } from "../src/pages/Admin/items/model.ts";

test("фильтры пользователей, сортировка, размер и номер страницы переживают переход по ссылке", () => {
    const filter = {
        role: "STUDENT", search: "Вася & +fox", page: 2, size: 25,
        order: "last_name", descending: true,
    };
    const restored = readUserFilter(new URLSearchParams(listUrl(filter).toString()));
    assert.deepEqual(restored, filter);
    assert.deepEqual(Object.fromEntries(userParams(restored)), {
        role: "STUDENT", search: filter.search, page: "2", page_size: "25", ordering: "-last_name",
    });
});

test("ссылки на сортировку по заголовкам меняют порядок на сервере", () => {
    for (const column of ["first_name", "last_name", "username", "role"]) {
        for (const direction of ["", "-"]) {
            const sort = direction + column;
            const filter = readUserFilter(new URLSearchParams({ sort }));
            assert.equal(listUrl(filter).get("sort"), sort);
            assert.equal(userParams(filter).get("ordering"), sort);
        }
    }
});

test("старые ссылки со статусом сохраняют роль и не фильтруют по активности", () => {
    for (const status of ["ACTIVE", "BLOCKED"]) {
        const filter = readUserFilter(new URLSearchParams({ status, sort: "-status", role: "GUEST" }));
        assert.equal(listUrl(filter).toString(), "role=GUEST");
        assert.deepEqual(Object.fromEntries(userParams(filter)), {
            page: "1", page_size: "10", role: "GUEST", ordering: "-id",
        });
    }
});

test("у каждой вкладки учеников есть ссылка с собственным поиском", () => {
    for (const status of ["APPROVED", "PENDING", "REJECTED"]) {
        const filter = { status, page: 3, search: "@ёжик" };
        const params = listUrl(filter);
        assert.deepEqual(readRequests(params), filter);
        assert.equal(params.has("role"), false);
        assert.equal(params.has("tab"), status !== "APPROVED");
    }
});

test("ссылка каталога восстанавливает редкость, категорию, поиск и архив", () => {
    const filter = {
        archived: true, category: "KEY", rarity: "UNCOMMON", search: "Лёд + камень", page: 4, size: 12,
    };
    const restored = readItemFilter(new URLSearchParams(listUrl(filter).toString()));
    assert.deepEqual(restored, filter);
    const params = listParams(restored);
    assert.equal(params.get("is_archived"), "true");
    assert.equal(params.has("is_active"), false);
});

test("некорректные значения не попадают в API, параметры по умолчанию не засоряют адрес", () => {
    const invalid = new URLSearchParams("tab=admin&page=-2&role=ROOT&status=REJECTED&size=1000&sort=__proto__&category=constructor&rarity=EPIC&archived=false");
    for (const read of [readItemFilter, readRequests, readUserFilter]) {
        assert.equal(listUrl(read(invalid)).toString(), "");
        for (const page of ["0", "1.5", "NaN", "1e150"]) {
            invalid.set("page", page);
            assert.equal(read(invalid).page, 1);
        }
    }
});
