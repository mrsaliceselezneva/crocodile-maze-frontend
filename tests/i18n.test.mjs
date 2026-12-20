import assert from "node:assert/strict";
import { test } from "node:test";
import { auth, dictionaries } from "../src/i18n/index.ts";
import { passwordHint, passwordRules, textRules, validatePassword, validateText, passwordTooShort, textTooLong } from "../src/auth/validation.ts";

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
    const minRule = passwordRules.find(rule => rule.min);
    const maxRule = textRules(auth.validation.usernameRequired).find(rule => rule.max);
    for (const [message, limit] of [
        [passwordHint, minRule.min],
        [minRule.message, minRule.min],
        [maxRule.message, maxRule.max],
    ]) {
        assert.ok(message.includes(String(limit)));
        assert.doesNotMatch(message, /\{\w+\}/);
    }
});

test("диалог пользователя сохраняет ограничения и переводы ошибок полей", () => {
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
