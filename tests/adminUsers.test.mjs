import assert from "node:assert/strict";
import { test } from "node:test";
import { initialFilter, readAdminUser, rowActions, userParams, userStatus } from "../src/pages/Admin/users/users.ts";

const admin = {
    id: 8, role: "ADMIN", registration_status: null, is_active: true,
    username: "test_admin", first_name: "Анна", last_name: "Лисова", avatar: null,
};

test("список пользователей передаёт фильтры, сортировку и страницу отдельными параметрами", () => {
    assert.deepEqual(Object.fromEntries(userParams(initialFilter)), {
        page: "1", page_size: "10", ordering: "-id",
    });
    const search = "Иван + fox&is_active=false";
    const params = userParams({
        page: 2, size: 25, order: "username", descending: false, search, role: "GUEST", status: "ACTIVE",
    });
    assert.deepEqual(Object.fromEntries(new URLSearchParams(params.toString())), {
        page: "2", page_size: "25", ordering: "username", search, role: "GUEST", is_active: "true",
    });
    assert.deepEqual(Object.fromEntries(userParams({ ...initialFilter, status: "BLOCKED", order: "status" })), {
        page: "1", page_size: "10", ordering: "-is_active", is_active: "false",
    });
});

test("неизвестный аватар заменяется заглушкой, лишние поля не попадают в кэш", () => {
    const row = { ...admin, avatar: { frame: "unknown" }, extra: "omitted" };
    assert.deepEqual(readAdminUser(row), admin);
    for (const invalid of [{ registration_status: "PENDING" }, { role: "ROOT" }, { id: -1 }, { is_active: "no" }]) {
        assert.throws(() => readAdminUser({ ...admin, ...invalid }));
    }
});

test("статус блокировки имеет приоритет над статусом заявки", () => {
    const guest = { ...admin, role: "GUEST", registration_status: "REJECTED" };
    assert.equal(userStatus(admin), "ACTIVE");
    assert.equal(userStatus(guest), "REJECTED");
    assert.equal(userStatus({ ...guest, is_active: false }), "BLOCKED");
    assert.equal(userStatus({ ...guest, registration_status: "PENDING" }), "PENDING");
});

test("действия учитывают свою роль и допустимые переходы между учеником и гостем", () => {
    assert.deepEqual(rowActions(admin, admin.id), ["password"]);
    assert.deepEqual(rowActions(admin, 10), ["password", "block"]);
    assert.deepEqual(rowActions({ ...admin, role: "STUDENT" }, 10), ["role", "password", "block"]);
    const guest = { ...admin, id: admin.id + 1, role: "GUEST" };
    assert.deepEqual(rowActions({ ...guest, registration_status: "PENDING" }, admin.id), ["approve", "password", "block"]);
    assert.deepEqual(rowActions({ ...guest, registration_status: "REJECTED" }, admin.id), ["accept", "password", "block"]);
    const blocked = { ...guest, registration_status: "REJECTED", is_active: false };
    assert.deepEqual(rowActions(blocked, admin.id), ["accept", "password", "unblock"]);
});
