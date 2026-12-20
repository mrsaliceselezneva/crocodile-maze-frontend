import { test } from "node:test";
import assert from "node:assert/strict";
import { applyDecision, filterGuests } from "../src/pages/AccountPage/studentList.ts";

const guests = Array.from({ length: 11 }, (_, i) => ({
    id: i + 1, username: "user" + (i + 1), first_name: i === 10 ? "Саша" : "Женя", last_name: "Иванов",
}));
const filter = { status: "PENDING", search: "", page: 1 };
const last = guests.at(-1);

test("фильтр применяется ко всему списку гостей перед разбивкой на страницы", () => {
    const rows = [{ ...last, id: 12, registration_status: "REJECTED" }, ...guests];
    assert.deepEqual(filterGuests(rows, filter), { count: 11, rows: guests.slice(0, 10) });
    assert.deepEqual(filterGuests(rows, { ...filter, page: 2 }), { count: 11, rows: [last] });
    assert.deepEqual(filterGuests(rows, { ...filter, size: 25 }), { count: 11, rows: guests });
    for (const search of ["САША ив", "User11"]) {
        assert.deepEqual(filterGuests(rows, { ...filter, search }), { count: 1, rows: [last] });
    }
    assert.deepEqual(filterGuests(rows, { ...filter, status: "APPROVED" }), { count: 0, rows: [] });
});

test("в полном списке отказ переносит заявку в историю и сохраняет общий счётчик остальных", () => {
    const pending = { ...last, registration_status: "PENDING" };
    const data = { paged: false, pendingCount: 2, rows: [guests[0], pending] };
    const updated = applyDecision(data, last.id, "rejected");
    assert.equal(updated.pendingCount, 1);
    assert.deepEqual(filterGuests(updated.rows, { ...filter, status: "REJECTED" }).rows,
        [{ ...last, registration_status: "REJECTED" }]);
    assert.deepEqual(applyDecision(updated, 1, "approved").rows, updated.rows.slice(1));
    assert.equal(data.rows[1].registration_status, "PENDING");
});

test("ответ на запоздавшее решение не удаляет уже обработанную запись и не меняет счётчик повторно", () => {
    for (const registration_status of [null, "REJECTED"]) {
        const data = { paged: true, count: 1, pendingCount: 3, rows: [{ ...last, registration_status }] };
        assert.equal(applyDecision(data, last.id, "approved"), data);
    }
    const data = { paged: true, count: 11, pendingCount: 13, rows: [{ ...last, registration_status: "PENDING" }] };
    assert.deepEqual(applyDecision(data, last.id, "approved"), { paged: true, count: 10, pendingCount: 12, rows: [] });
});

test("отмена отказа убирает ученика из отказов и сохраняет число ожидающих заявок", () => {
    const rejected = { ...last, registration_status: "REJECTED" };
    const page = { paged: true, count: 11, pendingCount: 3, rows: [rejected] };
    const updated = applyDecision(page, last.id, "accepted");
    assert.deepEqual(updated, { paged: true, count: 10, pendingCount: 3, rows: [] });
    assert.equal(applyDecision(updated, last.id, "accepted"), updated);
    const all = { paged: false, pendingCount: 1, rows: [guests[0], rejected] };
    assert.deepEqual(applyDecision(all, last.id, "accepted"), { ...all, rows: [guests[0]] });
    assert.equal(all.rows.length, 2);
});

test("принятие после отказа не затрагивает вкладки заявок и зарегистрированных", () => {
    for (const registration_status of [undefined, "PENDING", null]) {
        const page = { paged: true, count: 1, pendingCount: 3, rows: [{ ...last, registration_status }] };
        assert.equal(applyDecision(page, last.id, "accepted"), page);
    }
});
