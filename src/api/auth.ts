import type { Avatar } from "./avatar";
import { auth, errors } from "../i18n/index.ts";
import { passwordTooShort } from "../auth/validation.ts";
import djangoMessages from "./djangoMessages.json" with { type: "json" };

export type LoginFields = {
    username: string;
    password: string;
};

export type RegistrationFields = LoginFields & {
    first_name: string;
    last_name: string;
};

export type User = {
    id: number;
    username: string;
    role: "GUEST" | "STUDENT" | "ADMIN";
    avatar?: Avatar | null;
};

export type RegistrationRequest = Pick<User, "id" | "username" | "avatar"> &
    Pick<RegistrationFields, "first_name" | "last_name">;

export class FieldErrors extends Error {
    readonly fields: Partial<Record<keyof RegistrationFields, string[]>>;

    constructor(fields: FieldErrors["fields"]) {
        super(errors.invalidFields);
        this.fields = fields;
    }
}

async function request(path: string, options: RequestInit = {}) {
    let response: Response;
    try {
        response = await fetch(`/api/auth/${path}/`, {
            cache: "no-store",
            signal: AbortSignal.timeout(15000),
            ...options,
        });
    } catch {
        throw new Error(errors.noResponse);
    }
    if (response.status === 404) {
        throw new Error(errors.authApiMissing);
    }
    return response;
}

function csrfCookie() {
    return document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/)?.[1];
}

async function post(path: "register" | "login" | "refresh" | "logout", fields?: LoginFields) {
    let token = csrfCookie();
    if (!token) {
        const response = await request("csrf");
        if (!response.ok) throw new Error(errors.connection);
        token = csrfCookie();
    }
    if (!token) throw new Error(errors.cookiesDisabled);

    const response = await request(path, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRFToken": token },
        body: JSON.stringify(fields),
    });
    if (response.status === 403) {
        throw new Error(errors.requestRejected);
    }
    if (response.status === 400 && fields) {
        const data = await response.json().catch(() => null);
        const fieldErrors: FieldErrors["fields"] = {};
        for (const field of Object.keys(fields) as (keyof RegistrationFields)[]) {
            if (Array.isArray(data?.[field])) {
                fieldErrors[field] = data[field].map(translateError);
            }
        }
        if (Object.keys(fieldErrors).length) throw new FieldErrors(fieldErrors);
    }
    return response;
}

// Django отдаёт текст вместо кодов ошибок. Незнакомые сообщения сохраняем.
function translateError(message: string) {
    const { validation } = auth;
    if (message === djangoMessages.usernameTaken) return validation.usernameTaken;
    if (message === djangoMessages.passwordCharacters) return validation.passwordCharacters;
    if (message.includes(djangoMessages.passwordSimilar)) return validation.passwordSimilar;
    if (message.includes(djangoMessages.passwordCommon)) return validation.passwordCommon;
    if (message.includes(djangoMessages.passwordTooShort)) return passwordTooShort;
    if (message.includes(djangoMessages.passwordNumeric)) return validation.passwordNumeric;
    return message;
}

async function readAccess(response: Response): Promise<string> {
    if (!response.ok) throw new Error(errors.loginFailed);
    const data = await response.json().catch(() => null);
    if (typeof data?.access !== "string" || !data.access) {
        throw new Error(errors.invalidLoginResponse);
    }
    return data.access;
}

// Refresh одноразовый. Вкладки одного сайта должны обменивать cookie по очереди.
async function withSessionLock<T>(task: () => Promise<T>): Promise<T> {
    return navigator.locks ? navigator.locks.request("maze-session", task) : task();
}

export async function register(fields: RegistrationFields): Promise<User | null> {
    const response = await post("register", fields);
    if (response.status !== 201) throw new Error(errors.registration);
    const user = await response.json().catch(() => null);
    return isUser(user) ? user : null;
}

export function login(fields: LoginFields) {
    return withSessionLock(async () => {
        const response = await post("login", fields);
        if (response.status === 401) throw new Error(errors.invalidCredentials);
        return readAccess(response);
    });
}

export function logout() {
    return withSessionLock(async () => {
        const response = await post("logout");
        if (response.status !== 204) throw new Error(errors.logout);
    });
}

function refresh() {
    return withSessionLock(async () => {
        const response = await post("refresh");
        if (response.status === 401) return null;
        return readAccess(response);
    });
}

function authorizedGet(path: "me" | "registration-requests", access: string) {
    return request(path, {
        headers: { Authorization: `Bearer ${access}` },
    });
}

export async function getRegistrationRequests(access: string): Promise<RegistrationRequest[]> {
    const response = await authorizedGet("registration-requests", access);
    const entries = response.ok && await response.json().catch(() => null);
    if (!Array.isArray(entries)) throw new Error(errors.registrationRequests);
    return entries;
}

function isUser(value: unknown): value is User {
    return !!value && typeof value === "object"
        && "id" in value && typeof value.id === "number"
        && "username" in value && typeof value.username === "string"
        && "role" in value && (value.role === "GUEST" || value.role === "STUDENT" || value.role === "ADMIN");
}

async function getUser(access: string): Promise<User | null> {
    const response = await authorizedGet("me", access);
    if (response.status === 401) return null;

    const user = response.ok && await response.json().catch(() => null);
    if (!isUser(user)) throw new Error(errors.profile);
    return user;
}

export async function loadSession(access?: string) {
    if (access) {
        const user = await getUser(access);
        if (user) return { user, access };
    }
    // После перезагрузки или 401 пробуем обменять refresh только один раз.
    const next = await refresh();
    if (!next) return null;
    const user = await getUser(next);
    return user ? { user, access: next } : null;
}
