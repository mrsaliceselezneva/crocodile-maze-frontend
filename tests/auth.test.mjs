import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { FieldErrors, getRegistrationRequests, loadSession, login, logout, register } from "../src/api/auth.ts";
import { auth, errors } from "../src/i18n/index.ts";
import { passwordTooShort } from "../src/auth/validation.ts";

const user = { id: 12, username: "runner", role: "GUEST" };
const credentials = { username: user.username, password: "example_42" };
const fields = { ...credentials, first_name: "Иван", last_name: "Иванов" };

// Изолируем клиент от браузера и Django. Важны порядок и число запросов.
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

test("после перезагрузки получаем роль через профиль, без повторного входа", async t => {
    const calls = mockApi(t, Response.json({ access: "new" }), Response.json(user));
    assert.deepEqual(await loadSession(), { access: "new", user });
    assert.deepEqual(calls.map(c => c.url), ["/api/auth/refresh/", "/api/auth/me/"]);
    assert.equal(calls[1].headers.Authorization, "Bearer new");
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
    const entry = { id: user.id, username: user.username, first_name: fields.first_name, last_name: fields.last_name, avatar };
    const calls = mockApi(t, Response.json(profile, { status: 201 }), Response.json(profile), Response.json([entry]));
    assert.deepEqual(await register(fields), profile);
    assert.deepEqual((await loadSession("valid")).user, profile);
    assert.deepEqual(await getRegistrationRequests("admin"), [entry]);
    assert.deepEqual(calls.map(c => c.url), [
        "/api/auth/register/", "/api/auth/me/", "/api/auth/registration-requests/",
    ]);
    assert.deepEqual(JSON.parse(calls[0].body), fields);
    assert.equal(calls[2].headers.Authorization, "Bearer admin");
});
