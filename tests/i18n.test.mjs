import assert from "node:assert/strict";
import { test } from "node:test";
import { auth, dictionaries } from "../src/i18n/index.ts";
import { passwordHint, passwordTooShort, textTooLong, validateAuthField, validatePassword, validateText } from "../src/auth/validation.ts";

function messageKeys(group, prefix = "") {
    return Object.entries(group).flatMap(([key, value]) => {
        const path = prefix + key;
        if (typeof value === "object" && value !== null) return messageKeys(value, path + ".");
        assert.equal(typeof value, "string", path);
        assert.ok(value.trim(), path);
        return [[path, (value.match(/\{\w+\}/g) ?? []).sort()]];
    });
}

test("все языки содержат одинаковые ключи и параметры без пустых строк", () => {
    const reference = Object.fromEntries(messageKeys(dictionaries.ru));
    for (const [language, dictionary] of Object.entries(dictionaries)) {
        assert.deepEqual(Object.fromEntries(messageKeys(dictionary)), reference, language);
    }
});

test("подсказки и ошибки используют лимиты из правил формы", () => {
    assert.equal(validatePassword("a".repeat(7)), passwordTooShort);
    assert.equal(validatePassword("a".repeat(8)), undefined);
    for (const [message, limit] of [
        [passwordHint, 8],
        [passwordTooShort, 8],
        [textTooLong, 150],
    ]) {
        assert.ok(message.includes(String(limit)));
        assert.doesNotMatch(message, /\{\w+\}/);
    }
});

test("формы авторизации и диалог пользователя сохраняют ограничения и переводы ошибок полей", () => {
    const { validation } = auth;
    assert.equal(validateText("  ", validation.firstNameRequired), validation.firstNameRequired);
    assert.equal(validateText(" " + "x".repeat(150), validation.firstNameRequired), undefined);
    assert.equal(validateText("x".repeat(151), validation.firstNameRequired), textTooLong);
    assert.equal(validatePassword(""), validation.passwordRequired);
    assert.equal(validatePassword("abc"), passwordTooShort);
    assert.equal(validatePassword("abc defg"), validation.passwordCharacters);
    assert.equal(validatePassword("12345678"), validation.passwordNumeric);
    assert.equal(validatePassword("a9!@#$%_-"), undefined);
});

test("правила нового пароля действуют только при регистрации", () => {
    const { validation } = auth;
    for (const form of ["register", "login"]) {
        assert.equal(validateAuthField("username", "   ", form), validation.usernameRequired);
        assert.equal(validateAuthField("password", "", form), validation.passwordRequired);
        assert.equal(validateAuthField("password", "old", form), form === "login" ? undefined : passwordTooShort);
    }
    assert.equal(validateAuthField("first_name", "  ", "register"), validation.firstNameRequired);
    assert.equal(validateAuthField("last_name", "  ", "register"), validation.lastNameRequired);
    assert.equal(validateAuthField("password", "12345678", "login"), undefined);
    assert.equal(validateAuthField("password", "12345678", "register"), validation.passwordNumeric);
});
