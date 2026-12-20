import assert from "node:assert/strict";
import { test } from "node:test";
import { listUrl, readItemFilter, readRequests, readUserFilter } from "../src/pages/Admin/listFilters.ts";
import { pageCount, pageSizes } from "../src/pagination.ts";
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

test("ссылка указывает поле и направление, сервер получает ordering во всех десяти вариантах", () => {
    for (const sort of ["id", "first_name", "last_name", "username", "role"]) {
        for (const order of ["asc", "desc"]) {
            const filter = readUserFilter(new URLSearchParams({ sort, order }));
            assert.equal(filter.order, sort);
            assert.equal(filter.descending, order === "desc");
            assert.equal(listUrl(filter).toString(), `sort=${sort}&order=${order}`);
            assert.equal(userParams(filter).get("ordering"), (order === "desc" ? "-" : "") + sort);
        }
    }
});

test("старые ссылки с минусом сохраняют направление, явный order имеет приоритет", () => {
    for (const [url, order] of [
        ["sort=-username", "desc"], ["sort=username", "asc"], ["sort=-username&order=asc", "asc"],
    ]) {
        assert.equal(listUrl(readUserFilter(new URLSearchParams(url))).toString(), "sort=username&order=" + order);
    }
});

test("старые ссылки со статусом сохраняют роль и не фильтруют по активности", () => {
    for (const status of ["ACTIVE", "BLOCKED"]) {
        const filter = readUserFilter(new URLSearchParams({ status, sort: "-status", role: "GUEST" }));
        assert.equal(listUrl(filter).toString(), "role=GUEST&sort=id&order=desc");
        assert.deepEqual(Object.fromEntries(userParams(filter)), {
            page: "1", page_size: "10", role: "GUEST", ordering: "-id",
        });
    }
});

test("у каждой вкладки учеников есть ссылка с собственным поиском", () => {
    for (const status of ["APPROVED", "PENDING", "REJECTED"]) {
        const filter = { status, page: 3, size: 50, search: "@ёжик" };
        const params = listUrl(filter);
        assert.deepEqual(readRequests(params), filter);
        assert.equal(params.has("role"), false);
        assert.equal(params.has("tab"), status !== "APPROVED");
    }
});

test("ссылка каталога восстанавливает редкость, категорию, поиск и архив", () => {
    const filter = {
        archived: true, category: "ARMOR", rarity: "UNCOMMON", search: "Лёд + камень", page: 4, size: 12,
    };
    const restored = readItemFilter(new URLSearchParams(listUrl(filter).toString()));
    assert.deepEqual(restored, filter);
    const params = listParams(restored);
    assert.equal(params.get("is_archived"), "true");
    assert.equal(params.has("is_active"), false);
});

test("некорректные значения не попадают в API, для пользователей по умолчанию сначала идут новые ID", () => {
    const invalid = new URLSearchParams("tab=admin&page=-2&role=ROOT&status=REJECTED&size=1000&sort=__proto__&category=constructor&rarity=EPIC&archived=false");
    for (const read of [readItemFilter, readRequests, readUserFilter]) {
        assert.equal(listUrl(read(invalid)).toString(), read === readUserFilter ? "sort=id&order=desc" : "");
        for (const page of ["0", "1.5", "NaN", "1e150"]) {
            invalid.set("page", page);
            assert.equal(read(invalid).page, 1);
        }
    }
});

test("старые категории не применяются при переходе из закладок", () => {
    for (const category of ["KEY", "OTHER"]) {
        const filter = readItemFilter(new URLSearchParams({ category, search: "щит" }));
        assert.equal(listUrl(filter).toString(), new URLSearchParams({ search: "щит" }).toString());
        assert.equal(listParams(filter).has("category"), false);
    }
});

test("одни и те же размеры страницы доступны в каталоге, архиве и на всех вкладках пользователей", () => {
    for (const size of pageSizes) {
        const params = new URLSearchParams({ size: String(size), page: "3" });
        for (const read of [readItemFilter, readRequests, readUserFilter]) {
            const filter = read(params);
            assert.equal(filter.size, size);
            assert.deepEqual(read(listUrl(filter)), filter);
        }
        assert.equal(listParams(readItemFilter(params)).get("page_size"), String(size));
        assert.equal(userParams(readUserFilter(params)).get("page_size"), String(size));
        assert.equal(pageCount(0, size), 1);
        assert.equal(pageCount(2 * size, size), 2);
        assert.equal(pageCount(2 * size + 1, size), 3);
    }
});

test("старые ссылки и недопустимые размеры используют прежние размеры страниц", () => {
    for (const size of ["", "0", "10.5", "-1", "101", "null"]) {
        const params = new URLSearchParams({ size });
        assert.equal(readItemFilter(params).size, 12);
        assert.equal(readRequests(params).size, 10);
        assert.equal(readUserFilter(params).size, 10);
    }
});
