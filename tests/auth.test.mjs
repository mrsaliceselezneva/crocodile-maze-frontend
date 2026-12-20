import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { QueryClient } from "@tanstack/react-query";
import { nextSessionCheck, refreshAt, sessionQuery, withAdminAccess, withUserAccess } from "../src/auth/session.ts";
import {
    acceptRejectedRegistration, approveRegistrationRequest, FieldErrors, getRegistrationPage, loadSession,
    login, logout, register, rejectRegistrationRequest, saveAvatarSettings, SessionExpiredError,
} from "../src/api/auth.ts";
import { auth, errors } from "../src/i18n/index.ts";
import { passwordTooShort, textTooLong } from "../src/auth/validation.ts";

const firstPage = { status: "PENDING", search: "", page: 1 };
const loadRequests = access => getRegistrationPage(access, firstPage);
const user = { id: 12, username: "runner", role: "GUEST" };
const credentials = { username: user.username, password: "example_42" };
const fields = { ...credentials, first_name: "Иван", last_name: "Иванов" };
const request = { id: user.id, username: user.username, first_name: fields.first_name, last_name: fields.last_name };

function mockApi(t, ...responses) {
    globalThis.document = { cookie: "csrftoken=test-token" };
    const calls = [];
    t.mock.method(globalThis, "fetch", async (url, options) => {
        calls.push({ url, ...options });
        const response = responses.shift();
        return typeof response === "function" ? response() : response;
    });
    return calls;
}

afterEach(() => {
    delete globalThis.document;
});

test("вход запрашивает CSRF и передаёт хендл и пароль", async t => {
    const calls = mockApi(t, () => {
        document.cookie = "csrftoken=fresh";
        return new Response(null, { status: 204 });
    }, Response.json({ access: "access" }));
    document.cookie = "";
    assert.equal(await login(credentials), "access");
    assert.deepEqual(calls.map(c => c.url), ["/api/auth/csrf/", "/api/auth/login/"]);
    assert.equal(calls[1].headers["X-CSRFToken"], "fresh");
    assert.deepEqual(JSON.parse(calls[1].body), credentials);
});

test("неверный пароль не приводит к попытке обновить токен", async t => {
    const calls = mockApi(t, new Response(null, { status: 401 }));
    await assert.rejects(login(credentials), { message: errors.invalidCredentials });
    assert.equal(calls.length, 1);
});

test("ошибка регистрации привязана к полю хендла", async t => {
    mockApi(t, Response.json({ username: ["Этот хендл уже занят."] }, { status: 400 }));
    await assert.rejects(register(fields), new FieldErrors({ username: [auth.validation.usernameTaken] }));
});

test("общие ошибки Django видны вместе с полевыми, пустые сообщения пропускаются", async t => {
    mockApi(t, Response.json({
        username: ["Этот хендл уже занят.", null], non_field_errors: ["Проверь данные.", ""],
    }, { status: 400 }), Response.json({ detail: "Ошибка входа." }, { status: 400 }));
    await assert.rejects(register(fields), new FieldErrors({ username: [auth.validation.usernameTaken] }, ["Проверь данные."]));
    await assert.rejects(login(credentials), new FieldErrors({}, ["Ошибка входа."]));
});

test("422 с ограничениями длины и обязательными полями переводится без повторов", async t => {
    mockApi(t, Response.json({
        first_name: "This field may not be blank.",
        last_name: ["Ensure this field has no more than 150 characters."],
        username: [null, {}, " ", "Этот хендл уже занят."],
        non_field_errors: ["Проверь данные.", "Проверь данные."],
        detail: "Регистрация не завершена.",
    }, { status: 422 }));
    await assert.rejects(register(fields), new FieldErrors({
        first_name: [auth.validation.required],
        last_name: [textTooLong],
        username: [auth.validation.usernameTaken],
    }, ["Проверь данные.", "Регистрация не завершена."]));
});

test("повреждённые данные аватара не прерывают сеанс, некорректный профиль не открывает доступ", async t => {
    mockApi(t, Response.json({ ...user, avatar: { frame: "unknown" }, avatar_settings: { idle_animation: true } }),
        Response.json({ ...user, id: -1 }), Response.json({ ...user, username: " " }),
        Response.json({ ...user, role: "ADMIN", registration_status: "REJECTED" }));
    assert.deepEqual((await loadSession("valid")).user, { ...user, avatar: null });
    for (let i = 0; i < 3; i++) await assert.rejects(loadSession("valid"), { message: errors.profile });
});

test("проверка профиля не отодвигает обновление access, гостю статус приходит чаще", () => {
    const now = 1_800_000_000;
    const access = "header." + Buffer.from(JSON.stringify({ iat: now, exp: now + 900 })).toString("base64url") + ".signature";
    const session = { user: { ...user, role: "STUDENT" }, access };
    assert.equal(refreshAt(access), (now + 870) * 1000);
    assert.equal(nextSessionCheck(session, now * 1000), 870_000);
    assert.equal(nextSessionCheck(session, (now + 860) * 1000), 10_000);
    assert.equal(nextSessionCheck({ user, access }, now * 1000), 10_000);
    assert.equal(nextSessionCheck({ user, access }, (now + 868) * 1000), 2_000);
    assert.equal(nextSessionCheck(null), false);
    assert.equal(nextSessionCheck({ ...session, access: "legacy" }), 900_000);
    assert.equal(refreshAt("a.not-a-payload.b"), Infinity);
});

test("после перезагрузки получаем роль через профиль, без повторного входа", async t => {
    const calls = mockApi(t, Response.json({ access: "new" }), Response.json(user));
    assert.deepEqual(await loadSession(), { access: "new", user });
    assert.deepEqual(calls.map(c => c.url), ["/api/auth/refresh/", "/api/auth/me/"]);
    assert.equal(calls[1].headers.Authorization, "Bearer new");
});

test("учитель входит и восстанавливает сеанс без доступа к управлению заявками", async t => {
    const teacher = { ...user, role: "TEACHER", registration_status: null };
    const calls = mockApi(t, Response.json({ access: "first" }), Response.json(teacher),
        Response.json({ access: "next" }), Response.json(teacher));
    assert.deepEqual(await loadSession(await login(credentials)), { access: "first", user: teacher });
    assert.deepEqual(await loadSession(), { access: "next", user: teacher });
    await assert.rejects(withAdminAccess(signedIn(teacher), teacher.id, loadRequests), SessionExpiredError);
    assert.equal(calls.length, 4);
});

test("после одобрения роль обновляется без обмена refresh", async t => {
    const student = { ...user, role: "STUDENT" };
    const calls = mockApi(t, Response.json(student));
    assert.deepEqual(await loadSession("valid"), { access: "valid", user: student });
    assert.equal(calls.length, 1);
});

test("истёкший access обновляется один раз, даже если новый токен отклонён", async t => {
    const calls = mockApi(t, new Response(null, { status: 401 }),
        Response.json({ access: "next" }), new Response(null, { status: 401 }));
    assert.equal(await loadSession("expired"), null);
    assert.deepEqual(calls.map(c => c.url), ["/api/auth/me/", "/api/auth/refresh/", "/api/auth/me/"]);
    assert.equal(calls[2].headers.Authorization, "Bearer next");
});

test("просроченный refresh означает конец сеанса", async t => {
    const calls = mockApi(t, new Response(null, { status: 401 }));
    assert.equal(await loadSession(), null);
    assert.equal(calls.length, 1);
});

test("при сбое сервера или неизвестной роли доступ остаётся закрытым", async t => {
    mockApi(t, new Response(null, { status: 503 }), Response.json({ ...user, role: "UNKNOWN" }));
    await assert.rejects(loadSession("valid"), { message: errors.profile });
    await assert.rejects(loadSession("valid"), { message: errors.profile });
});

test("выход требует подтверждения от сервера", async t => {
    const calls = mockApi(t, new Response(null, { status: 403 }), new Response(null, { status: 204 }));
    await assert.rejects(logout(), { message: errors.requestRejected });
    await logout();
    assert.equal(calls[1].method, "POST");
    assert.equal(calls[1].url, "/api/auth/logout/");
    assert.equal(calls[1].headers["X-CSRFToken"], "test-token");
});

test("устаревший сервер без API авторизации даёт понятную ошибку 404", async t => {
    const calls = mockApi(t, new Response("Not Found", { status: 404 }));
    document.cookie = "";
    await assert.rejects(loadSession(), { message: errors.authApiMissing });
    assert.deepEqual(calls.map(c => c.url), ["/api/auth/csrf/"]);
});

test("запрос регистрации сохраняет имена и исходный пароль", async t => {
    const calls = mockApi(t, Response.json(user, { status: 201 }));
    await register(fields);
    assert.equal(calls[0].url, "/api/auth/register/");
    assert.deepEqual(JSON.parse(calls[0].body), fields);
});

test("ошибки пароля используют словарь формы с сохранением неизвестных сообщений", async t => {
    const password = [
        "This password is too similar to the username.",
        "This password is too common.",
        "This password is too short.",
        "This password is entirely numeric.",
        "Допустимы латинские буквы, цифры и символы !@#$%_-. Пробелы запрещены.",
        "Additional server rule",
    ];
    mockApi(t, Response.json({ password }, { status: 400 }));
    const { validation } = auth;
    await assert.rejects(register(fields), new FieldErrors({ password: [
        validation.passwordSimilar,
        validation.passwordCommon,
        passwordTooShort,
        validation.passwordNumeric,
        validation.passwordCharacters,
        "Additional server rule",
    ] }));
});

test("регистрация, профиль и заявка возвращают один и тот же публичный аватар", async t => {
    const avatar = { dice_type: "D4", color: "purple", accessory: "wizard_hat", frame: "stars" };
    const profile = { ...user, avatar, avatar_settings: { follow_cursor: true, idle_animation: false } };
    const entry = { ...request, avatar };
    const calls = mockApi(t, Response.json(profile, { status: 201 }), Response.json(profile), Response.json([entry]));
    assert.deepEqual(await register(fields), profile);
    assert.deepEqual((await loadSession("valid")).user, profile);
    assert.deepEqual((await loadRequests("admin")).rows, [entry]);
    assert.deepEqual(calls.map(c => c.url), [
        "/api/auth/register/", "/api/auth/me/", "/api/auth/registration-requests/?status=PENDING&page=1&page_size=10",
    ]);
    assert.deepEqual(JSON.parse(calls[0].body), fields);
    assert.equal(calls[2].headers.Authorization, "Bearer admin");
});

test("пустой список, пустые имена и незнакомый аватар допустимы", async t => {
    const legacy = { ...request, first_name: "", last_name: "", avatar: { dice_type: "unknown" } };
    mockApi(t, Response.json([]), Response.json([legacy]));
    assert.deepEqual((await loadRequests("admin")).rows, []);
    assert.deepEqual((await loadRequests("admin")).rows, [{ ...legacy, avatar: null }]);
});

test("статус заявки совпадает у гостя и в списке администратора", async t => {
    const statuses = ["PENDING", "REJECTED"];
    mockApi(t, ...statuses.flatMap(registration_status => [
        Response.json({ ...user, registration_status }),
        Response.json([{ ...request, registration_status }]),
    ]));
    for (const status of statuses) {
        const { user: guest } = await loadSession("valid");
        assert.equal(guest.role, "GUEST");
        assert.equal(guest.registration_status, status);
        assert.equal((await loadRequests("admin")).rows[0].registration_status, status);
    }
});

test("неизвестный статус заявки вызывает ошибку загрузки списка", async t => {
    mockApi(t, Response.json([{ ...request, registration_status: "UNKNOWN" }]));
    await assert.rejects(loadRequests("admin"), { message: errors.registrationRequests });
});

test("повреждённые заявки и ошибки сервера не маскируются под пустой список", async t => {
    const invalid = [
        { results: [] }, [null], [request, { ...request, id: -1 }], [{ ...request, id: "12" }],
        [{ ...request, username: " " }], [{ ...request, first_name: {} }], [{ ...request, last_name: null }],
    ];
    const responses = [...invalid.map(value => Response.json(value)), new Response("html"), Response.json([], { status: 500 })];
    mockApi(t, ...responses);
    for (const _ of responses) {
        await assert.rejects(loadRequests("admin"), { message: errors.registrationRequests });
    }
});

test("подтверждение отправляет POST без тела и требует 204 от сервера", async t => {
    const unexpected = [200, 400, 503];
    const calls = mockApi(t, new Response(null, { status: 204 }), ...unexpected.map(status => new Response(null, { status })));
    assert.equal(await approveRegistrationRequest("admin", user.id), "approved");
    assert.equal(calls[0].url, "/api/auth/registration-requests/12/approve/");
    assert.equal(calls[0].method, "POST");
    assert.equal(calls[0].headers.Authorization, "Bearer admin");
    assert.equal(calls[0].body, undefined);
    for (const status of unexpected) {
        await assert.rejects(approveRegistrationRequest("admin", user.id), { message: errors.approveRegistration }, String(status));
    }
});

test("подтверждение заявки и принятие после отказа передают роль одним запросом", async t => {
    const calls = mockApi(t, ...Array.from({ length: 4 }, () => new Response(null, { status: 204 })));
    for (const [decide, path, result] of [
        [approveRegistrationRequest, "approve", "approved"],
        [acceptRejectedRegistration, "accept", "accepted"],
    ]) {
        for (const role of ["STUDENT", "TEACHER"]) {
            assert.equal(await decide("admin", user.id, role), result);
            const request = calls.at(-1);
            assert.equal(request.url, `/api/auth/registration-requests/12/${path}/`);
            assert.equal(request.method, "POST");
            assert.equal(request.headers.Authorization, "Bearer admin");
            assert.equal(request.headers["Content-Type"], "application/json");
            assert.deepEqual(JSON.parse(request.body), { role });
        }
    }
    assert.equal(calls.length, 4);
});

test("принятие после отказа отправляет отдельный POST и учитывает конфликт решений", async t => {
    const calls = mockApi(t, ...[204, 409].map(status => new Response(null, { status })));
    assert.equal(await acceptRejectedRegistration("admin", user.id), "accepted");
    assert.equal(calls[0].url, "/api/auth/registration-requests/12/accept/");
    assert.equal(calls[0].method, "POST");
    assert.equal(calls[0].headers.Authorization, "Bearer admin");
    assert.equal(calls[0].body, undefined);
    assert.equal(await acceptRejectedRegistration("admin", user.id), "missing");
    assert.equal(calls.length, 2);
});

test("недоступность accept не приводит к повторной отправке через approve", async t => {
    const failures = [
        [404, { message: errors.acceptanceUnavailable }], [405, { message: errors.acceptanceUnavailable }],
        [400, { message: errors.acceptRegistration }], [500, { message: errors.acceptRegistration }],
        [401, SessionExpiredError], [403, { message: errors.requestRejected }],
    ];
    const calls = mockApi(t, ...failures.map(([status]) => new Response(null, { status })));
    for (const [status, error] of failures) {
        await assert.rejects(acceptRejectedRegistration("admin", user.id), error, String(status));
    }
    assert.equal(calls.length, failures.length);
    assert.ok(calls.every(call => call.url.endsWith("/accept/")));
});

test("отказ отправляет POST без тела и различает принятый отказ и конфликт решений", async t => {
    const calls = mockApi(t, new Response(null, { status: 204 }), new Response(null, { status: 409 }));
    assert.equal(await rejectRegistrationRequest("admin", user.id), "rejected");
    assert.equal(calls[0].url, "/api/auth/registration-requests/12/reject/");
    assert.equal(calls[0].method, "POST");
    assert.equal(calls[0].headers.Authorization, "Bearer admin");
    assert.equal(calls[0].body, undefined);
    assert.equal(await rejectRegistrationRequest("admin", user.id), "missing");
    assert.equal(calls.length, 2);
});

test("недоступность API отказа и ошибки сервера не закрывают заявку", async t => {
    const failures = [
        [404, { message: errors.rejectionUnavailable }], [405, { message: errors.rejectionUnavailable }],
        [400, { message: errors.rejectRegistration }], [500, { message: errors.rejectRegistration }],
        [401, SessionExpiredError], [403, { message: errors.requestRejected }],
    ];
    const calls = mockApi(t, ...failures.map(([status]) => new Response(null, { status })));
    for (const [status, error] of failures) {
        await assert.rejects(rejectRegistrationRequest("admin", user.id), error, String(status));
    }
    assert.equal(calls.length, failures.length);
});

test("некорректный ID заявки не попадает в URL", async t => {
    const calls = mockApi(t);
    for (const id of [0, -1, 1.5, NaN, "12"]) {
        await assert.rejects(approveRegistrationRequest("admin", id), { message: errors.approveRegistration });
    }
    assert.equal(calls.length, 0);
});

test("404 означает отсутствие заявки только при подтверждении", async t => {
    mockApi(t, Response.json({ detail: "Открытая заявка не найдена." }, { status: 404 }),
        new Response(null, { status: 404 }));
    assert.equal(await approveRegistrationRequest("admin", user.id), "missing");
    await assert.rejects(loadRequests("admin"), { message: errors.authApiMissing });
});

test("для обеих операций с заявками 401 требует обновить сеанс, а 403 сообщает об отказе", async t => {
    const calls = mockApi(t, ...[401, 403, 401, 403].map(status => new Response(null, { status })));
    for (const action of [() => loadRequests("admin"), () => approveRegistrationRequest("admin", user.id)]) {
        await assert.rejects(action(), SessionExpiredError);
        await assert.rejects(action(), { message: errors.requestRejected });
    }
    assert.equal(calls.length, 4);
});

const admin = { id: 1, username: "admin", role: "ADMIN" };

function signedIn(profile = admin) {
    const client = new QueryClient();
    client.setQueryData(sessionQuery.queryKey, { user: profile, access: "old" });
    return client;
}

test("обновление сессии общее для списка и подтверждения, обе операции повторяются один раз", async t => {
    const client = signedIn();
    const calls = mockApi(t,
        new Response(null, { status: 401 }), new Response(null, { status: 401 }),
        Response.json({ access: "new" }), Response.json(admin),
        Response.json([]), new Response(null, { status: 204 }),
    );
    const result = await Promise.all([
        withAdminAccess(client, admin.id, loadRequests),
        withAdminAccess(client, admin.id, access => approveRegistrationRequest(access, user.id)),
    ]);
    assert.deepEqual(result, [{ paged: false, pendingCount: 0, rows: [] }, "approved"]);
    assert.equal(calls.filter(call => call.url === "/api/auth/refresh/").length, 1);
    assert.deepEqual(calls.slice(-2).map(call => call.headers.Authorization), ["Bearer new", "Bearer new"]);
});

test("после смены аккаунта подтверждение не повторяется от имени другого администратора", async t => {
    const client = signedIn();
    const calls = mockApi(t,
        new Response(null, { status: 401 }),
        Response.json({ access: "new" }), Response.json({ ...admin, id: admin.id + 1 }),
    );
    await assert.rejects(withAdminAccess(client, admin.id, access => approveRegistrationRequest(access, user.id)),
        SessionExpiredError);
    assert.equal(calls.filter(call => call.url.endsWith("/approve/")).length, 1);
});

test("после выхода или без прав администратора запрос заявок не отправляется", async t => {
    const client = signedIn(user);
    const calls = mockApi(t);
    await assert.rejects(withAdminAccess(client, user.id, loadRequests), SessionExpiredError);
    client.setQueryData(sessionQuery.queryKey, null);
    await assert.rejects(withAdminAccess(client, admin.id, loadRequests), SessionExpiredError);
    assert.equal(calls.length, 0);
});

test("после повторного 401 цикл обновлений не начинается", async t => {
    const client = signedIn();
    const calls = mockApi(t, new Response(null, { status: 401 }),
        Response.json({ access: "new" }), Response.json(admin), new Response(null, { status: 401 }),
        new Response(null, { status: 401 }));
    await assert.rejects(withAdminAccess(client, admin.id, loadRequests), SessionExpiredError);
    assert.equal(calls.filter(call => call.url.endsWith("/refresh/")).length, 1);
    assert.equal(calls.at(-1).url, "/api/auth/me/");
    assert.equal(client.getQueryData(sessionQuery.queryKey), null);
});

test("запоздавший 401 старого запроса не завершает новый сеанс", async t => {
    const client = signedIn();
    const newer = { user: { ...admin, id: admin.id + 1 }, access: "other" };
    mockApi(t, new Response(null, { status: 401 }), Response.json({ access: "new" }),
        Response.json(admin), () => {
            client.setQueryData(sessionQuery.queryKey, newer);
            return new Response(null, { status: 401 });
        });
    await assert.rejects(withAdminAccess(client, admin.id, loadRequests), SessionExpiredError);
    assert.deepEqual(client.getQueryData(sessionQuery.queryKey), newer);
});

test("после 403 проверяем актуальную роль без повтора действия и без обновления токенов", async t => {
    const client = signedIn();
    const student = { ...admin, role: "STUDENT" };
    const calls = mockApi(t, new Response(null, { status: 403 }), Response.json(student));
    await assert.rejects(withAdminAccess(client, admin.id, loadRequests), { message: errors.requestRejected });
    assert.equal(calls.length, 2);
    assert.equal(calls[1].url, "/api/auth/me/");
    assert.equal(calls[1].headers.Authorization, "Bearer old");
    assert.deepEqual(client.getQueryData(sessionQuery.queryKey).user, student);
    await assert.rejects(withAdminAccess(client, admin.id, loadRequests), SessionExpiredError);
    assert.equal(calls.length, 2);
});

test("настройки движения используют обновлённый access текущего гостя", async t => {
    const client = signedIn(user);
    const settings = { follow_cursor: false, idle_animation: true };
    const calls = mockApi(t, new Response(null, { status: 401 }),
        Response.json({ access: "new" }), Response.json(user), Response.json(settings));
    const save = access => saveAvatarSettings(access, { follow_cursor: false });
    assert.deepEqual(await withUserAccess(client, user.id, save), settings);
    assert.equal(calls[3].url, "/api/auth/me/avatar-settings/");
    assert.equal(calls[3].method, "PATCH");
    assert.equal(calls[3].headers.Authorization, "Bearer new");
    assert.deepEqual(JSON.parse(calls[3].body), { follow_cursor: false });
});

test("после смены аккаунта изменение движения не отправляется повторно", async t => {
    const client = signedIn(user);
    const calls = mockApi(t, new Response(null, { status: 401 }),
        Response.json({ access: "new" }), Response.json(admin));
    await assert.rejects(withUserAccess(client, user.id, access =>
        saveAvatarSettings(access, { idle_animation: false })), SessionExpiredError);
    assert.equal(calls.filter(call => call.method === "PATCH").length, 1);
});

test("поиск учеников передаёт строку отдельным параметром и сохраняет общий счётчик заявок", async t => {
    const search = "Иван + fox&status=REJECTED?#";
    const rows = [{ ...request, avatar: null, registration_status: null }];
    const calls = mockApi(t, Response.json({ count: 11, pending_count: 7, results: rows }));
    const result = await getRegistrationPage("admin", { status: "APPROVED", search, page: 2 });
    assert.deepEqual(result, { paged: true, count: 11, pendingCount: 7, rows });
    const url = new URL(calls[0].url, "https://example.org");
    assert.equal(url.pathname, "/api/auth/registration-requests/");
    assert.deepEqual(Object.fromEntries(url.searchParams), { status: "APPROVED", search, page: "2", page_size: "10" });
    assert.equal(calls[0].method ?? "GET", "GET");
    assert.equal(calls[0].headers.Authorization, "Bearer admin");
});

test("списки заявок и отказов используют свой статус и опускают пустой поиск", async t => {
    const statuses = ["PENDING", "REJECTED"];
    const calls = mockApi(t, ...statuses.map(registration_status =>
        Response.json({ count: 1, pending_count: 1, results: [{ ...request, registration_status }] })));
    for (const [index, status] of statuses.entries()) {
        const page = await getRegistrationPage("admin", { status, search: "", page: 1 });
        const params = new URL(calls[index].url, "https://example.org").searchParams;
        assert.deepEqual(Object.fromEntries(params), { status, page: "1", page_size: "10" });
        assert.equal(page.rows[0].registration_status, status);
    }
});

test("заявки принимают выбранный размер страницы и отклоняют слишком длинный ответ", async t => {
    const results = Array.from({ length: 25 }, (_, id) => ({ ...request, id: id + 1, registration_status: "REJECTED" }));
    const response = { results, count: 50, pending_count: 7 };
    const calls = mockApi(t, Response.json(response), Response.json(response));
    const filter = { status: "REJECTED", search: "", page: 2, size: 25 };
    const page = await getRegistrationPage("admin", filter);
    assert.equal(page.rows.length, 25);
    assert.equal(page.pendingCount, 7);
    const params = new URL(calls[0].url, "https://example.org").searchParams;
    assert.deepEqual(Object.fromEntries(params), { status: "REJECTED", page: "2", page_size: "25" });
    await assert.rejects(getRegistrationPage("admin", { ...filter, size: 10 }), { message: errors.registrationRequests });
});

test("пустая страница сохраняет число ожидающих заявок независимо от поиска", async t => {
    mockApi(t, Response.json({ count: 0, pending_count: 5, results: [] }));
    const result = await getRegistrationPage("admin", { status: "PENDING", search: "nobody", page: 1 });
    assert.deepEqual(result, { paged: true, count: 0, pendingCount: 5, rows: [] });
});

test("несовместимые со вкладкой статусы и некорректные счётчики отклоняются", async t => {
    const invalid = [
        ["APPROVED", { results: [request] }],
        ["APPROVED", { results: [{ ...request, registration_status: "APPROVED" }] }],
        ["REJECTED", { results: [{ ...request, registration_status: "PENDING" }] }],
        ["PENDING", { results: [{ ...request, registration_status: null }] }],
        ["PENDING", { results: [request] }],
        ["PENDING", { results: {} }],
        ...["count", "pending_count"].flatMap(key => [-1, 1.5, "1", undefined, Number.MAX_SAFE_INTEGER + 1]
            .map(value => ["PENDING", { [key]: value }])),
    ];
    mockApi(t, ...invalid.map(([, fields]) => Response.json({
        count: 1, pending_count: 1, results: [{ ...request, registration_status: "PENDING" }], ...fields,
    })));
    for (const [status, fields] of invalid) {
        await assert.rejects(getRegistrationPage("admin", { status, search: "", page: 1 }),
            { message: errors.registrationRequests }, JSON.stringify([status, fields]));
    }
});

test("старый API сохраняет весь массив для локальной фильтрации и считает только ожидающих", async t => {
    const rows = [
        { ...request, avatar: null },
        { ...request, avatar: null, id: 13, registration_status: "REJECTED" },
        { ...request, avatar: null, id: 14, registration_status: "PENDING" },
    ];
    mockApi(t, Response.json(rows));
    const result = await getRegistrationPage("admin", { status: "REJECTED", search: "other", page: 2 });
    assert.deepEqual(result, { paged: false, pendingCount: 2, rows });
});

test("отмена запроса страницы передаётся в fetch и не маскируется ошибкой сети", async t => {
    const controller = new AbortController();
    const calls = mockApi(t, () => {
        controller.abort();
        throw controller.signal.reason;
    });
    const filter = { status: "PENDING", search: "runner", page: 1 };
    await assert.rejects(getRegistrationPage("admin", filter, controller.signal), { name: "AbortError" });
    assert.equal(calls[0].signal.aborted, true);
});
