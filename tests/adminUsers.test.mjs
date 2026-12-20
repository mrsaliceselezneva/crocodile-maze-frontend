import assert from "node:assert/strict";
import { test } from "node:test";
import { admissionRoles } from "../src/api/auth.ts";
import { readUserFilter } from "../src/pages/Admin/listFilters.ts";
import {
    actionConsequence, initialFilter, profileBody, readAdminUser, roleChanges, rowActions, userParams,
} from "../src/pages/Admin/users/users.ts";
import { adminUsers } from "../src/i18n/index.ts";

const admin = {
    id: 8, role: "ADMIN", registration_status: null,
    username: "test_admin", first_name: "Анна", last_name: "Лисова", avatar: null,
};

test("создание предлагает только ученика и учителя и отправляет выбранную роль сразу", () => {
    assert.deepEqual(admissionRoles, ["STUDENT", "TEACHER"]);
    const form = {
        first_name: " Мария ", last_name: " Лисова ", username: " fox ",
        password: "Spruce71!", repeat: "Spruce71!",
    };
    const profile = { first_name: "Мария", last_name: "Лисова", username: "fox" };
    for (const role of admissionRoles) {
        assert.deepEqual(profileBody(form, role), { ...profile, role, password: form.password });
        assert.equal(actionConsequence({ action: "create" }, admin.id, role), adminUsers.consequence.create[role]);
        assert.ok(adminUsers.success.create[role].startsWith(adminUsers.roles[role]));
    }
    assert.equal(actionConsequence({ action: "create" }, admin.id), adminUsers.consequence.create.STUDENT);
    assert.deepEqual(profileBody(form), profile);
});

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

test("нельзя менять роль администратора или свою собственную", () => {
    assert.deepEqual(rowActions(admin, admin.id), ["password"]);
    assert.deepEqual(rowActions(admin, 10), ["password"]);
    assert.deepEqual(rowActions({ ...admin, role: "TEACHER" }, admin.id), ["password"]);
});

test("гостя можно сделать учителем независимо от статуса заявки", () => {
    const guest = { ...admin, id: admin.id + 1, role: "GUEST" };
    assert.deepEqual(rowActions({ ...guest, registration_status: "PENDING" }, admin.id), ["approve", "makeTeacher", "password"]);
    assert.deepEqual(rowActions({ ...guest, registration_status: "REJECTED" }, admin.id), ["accept", "makeTeacher", "password"]);
    assert.deepEqual(rowActions(guest, admin.id), ["makeTeacher", "password"]);
});

test("ученик и учитель могут поменять роль или вернуться в гости", () => {
    assert.deepEqual(rowActions({ ...admin, role: "STUDENT" }, 10), ["makeTeacher", "returnToGuest", "password"]);
    assert.deepEqual(rowActions({ ...admin, role: "TEACHER" }, 10), ["makeStudent", "returnToGuest", "password"]);
});

test("подтверждение назначения учителем учитывает состояние заявки", () => {
    const guest = { ...admin, id: 12, role: "GUEST" };
    const explain = row => actionConsequence({ action: "makeTeacher", row }, admin.id);
    assert.equal(explain({ ...guest, registration_status: "PENDING" }), adminUsers.consequence.approve.TEACHER);
    assert.equal(explain({ ...guest, registration_status: "REJECTED" }), adminUsers.consequence.accept.TEACHER);
    assert.equal(explain({ ...guest, role: "STUDENT" }), adminUsers.consequence.makeTeacher);
});

test("приём из заявки и из отказов по умолчанию предлагает ученика и поясняет выбранную роль", () => {
    for (const [action, registration_status] of [["approve", "PENDING"], ["accept", "REJECTED"]]) {
        const dialog = { action, row: { ...admin, role: "GUEST", id: 12, registration_status } };
        assert.equal(actionConsequence(dialog, admin.id), adminUsers.consequence[action].STUDENT);
        for (const role of admissionRoles) {
            const hint = actionConsequence(dialog, admin.id, role);
            assert.match(hint, role === "TEACHER" ? /учител/i : /ученик/i);
        }
    }
});

test("каждая кнопка смены роли соответствует переходу API и имеет тексты для подтверждения и результата", () => {
    for (const [action, endpoint, target] of [
        ["makeTeacher", "make-teacher", "TEACHER"],
        ["makeStudent", "make-student", "STUDENT"],
        ["returnToGuest", "return-to-guest", "GUEST"],
    ]) {
        assert.deepEqual(roleChanges[action], { endpoint, target });
        for (const group of ["action", "consequence", "success"]) assert.ok(adminUsers[group][action]);
    }
});
