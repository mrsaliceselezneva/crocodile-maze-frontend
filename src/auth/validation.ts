import type { RegistrationFields } from "../api/auth.ts";
import { auth } from "../i18n/index.ts";

const minPasswordLength = 8;
const maxTextLength = 150;
const { validation } = auth;

export const passwordHint = auth.passwordHint.replace("{min}", String(minPasswordLength));
export const passwordTooShort = validation.passwordTooShort.replace("{min}", String(minPasswordLength));
export const textTooLong = validation.textTooLong.replace("{max}", String(maxTextLength));

export function validateText(value: string, requiredMessage: string) {
    const trimmed = value.trim();
    if (!trimmed) return requiredMessage;
    if (trimmed.length > maxTextLength) return textTooLong;
}

export function validatePassword(value: string) {
    if (!value) return validation.passwordRequired;
    if (value.length < minPasswordLength) return passwordTooShort;
    if (!/^[A-Za-z0-9!@#$%_-]+$/.test(value)) return validation.passwordCharacters;
    if (/^\d+$/.test(value)) return validation.passwordNumeric;
}

const required = {
    first_name: validation.firstNameRequired,
    last_name: validation.lastNameRequired,
    username: validation.usernameRequired,
};

export function validateAuthField(name: keyof RegistrationFields, value: string, form: "login" | "register") {
    if (name !== "password") return validateText(value, required[name]);
    if (form === "register") return validatePassword(value);
    return value ? undefined : validation.passwordRequired;
}
