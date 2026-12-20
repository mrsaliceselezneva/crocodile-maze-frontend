import { auth } from "../i18n/index.ts";

const minPasswordLength = 8;
const maxTextLength = 150;
const { validation } = auth;

export const passwordHint = auth.passwordHint.replace("{min}", String(minPasswordLength));
export const passwordTooShort = validation.passwordTooShort.replace("{min}", String(minPasswordLength));
export const textTooLong = validation.textTooLong.replace("{max}", String(maxTextLength));

export const textRules = (message: string) => [
    { required: true, whitespace: true, message },
    { max: maxTextLength, message: textTooLong, transform: (value: string) => value?.trim() },
];

export const passwordRules = [
    { min: minPasswordLength, message: passwordTooShort },
    { pattern: /^[A-Za-z0-9!@#$%_-]+$/, message: validation.passwordCharacters },
    { pattern: /[^0-9]/, message: validation.passwordNumeric },
];

export function validateText(value: string, requiredMessage: string) {
    const trimmed = value.trim();
    if (!trimmed) return requiredMessage;
    if (trimmed.length > maxTextLength) return textTooLong;
}

export function validatePassword(value: string) {
    if (!value) return validation.passwordRequired;
    return passwordRules.find(rule => rule.pattern ? !rule.pattern.test(value) : value.length < rule.min)?.message;
}
