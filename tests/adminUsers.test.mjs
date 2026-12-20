import assert from "node:assert/strict";
import { test } from "node:test";
import { readUserFilter } from "../src/pages/Admin/listFilters.ts";
import { initialFilter, readAdminUser, rowActions, userParams } from "../src/pages/Admin/users/users.ts";

const admin = {
    id: 8, role: "ADMIN", registration_status: null,
    username: "test_admin", first_name: "Анна", last_name: "Лисова", avatar: null,
};

test("список пользователей передаёт фильтры, сортировку и страницу отдельными параметрами", () => {
    assert.deepEqual(Object.fromEntries(userParams(initialFilter)), {
        page: "1", page_size: "10", ordering: "-id",
    });
    const search = "Иван + fox&role=ADMIN";
    const params = userParams({
        page: 2, size: 25, order: "username", descending: false, search, role: "GUEST",
    });
    assert.deepEqual(Object.fromEntries(new URLSearchParams(params.toString())), {
        page: "2", page_size: "25", ordering: "username", search, role: "GUEST",
    });
});

test("список и фильтр пользователей принимают роль учителя без статуса заявки", () => {
    const teacher = { ...admin, id: 9, role: "TEACHER" };
    assert.deepEqual([admin, teacher].map(readAdminUser), [admin, teacher]);
    assert.throws(() => readAdminUser({ ...teacher, registration_status: "PENDING" }));
    const filter = readUserFilter(new URLSearchParams("role=TEACHER"));
    assert.equal(userParams(filter).get("role"), "TEACHER");
});

test("неизвестный аватар заменяется заглушкой, лишние поля не попадают в кэш", () => {
    const row = { ...admin, avatar: { frame: "unknown" }, is_active: false, extra: "omitted" };
    assert.deepEqual(readAdminUser(row), admin);
    for (const invalid of [{ registration_status: "PENDING" }, { role: "ROOT" }, { id: -1 }]) {
        assert.throws(() => readAdminUser({ ...admin, ...invalid }));
    }
});

test("действия учитывают свою роль и допустимые переходы между учеником и гостем", () => {
    assert.deepEqual(rowActions(admin, admin.id), ["password"]);
    assert.deepEqual(rowActions(admin, 10), ["password"]);
    assert.deepEqual(rowActions({ ...admin, role: "STUDENT" }, 10), ["role", "password"]);
    const guest = { ...admin, id: admin.id + 1, role: "GUEST" };
    assert.deepEqual(rowActions({ ...guest, registration_status: "PENDING" }, admin.id), ["approve", "password"]);
    assert.deepEqual(rowActions({ ...guest, registration_status: "REJECTED" }, admin.id), ["accept", "password"]);
});
