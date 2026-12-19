import { isAvatar, type Avatar } from "./avatar.ts";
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

type RegistrationStatus = "PENDING" | "REJECTED";

export type User = {
    id: number;
    username: string;
    role: "GUEST" | "STUDENT" | "ADMIN";
    avatar?: Avatar | null;
    registration_status?: RegistrationStatus | null;
};

export type RegistrationRequest = Pick<User, "id" | "username" | "avatar" | "registration_status"> &
    Pick<RegistrationFields, "first_name" | "last_name">;

export class FieldErrors extends Error {
    readonly fields: Partial<Record<keyof RegistrationFields, string[]>>;

    constructor(fields: FieldErrors["fields"]) {
        super(errors.invalidFields);
        this.fields = fields;
    }
}

type RequestOptions = RequestInit & { allowMissing?: boolean; query?: URLSearchParams };

async function request(path: string, { allowMissing, signal, query, ...options }: RequestOptions = {}) {
    const timeout = AbortSignal.timeout(15000);
    let response: Response;
    try {
        response = await fetch(`/api/auth/${path}/${query ? `?${query}` : ""}`, {
            cache: "no-store",
            signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
            ...options,
        });
    } catch {
        signal?.throwIfAborted();
        throw new Error(errors.noResponse);
    }
    if (response.status === 404 && !allowMissing) {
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

export class SessionExpiredError extends Error {}

function accessHeaders(access: string) {
    return { Authorization: `Bearer ${access}` };
}

async function adminRequest(path: string, access: string, options: RequestOptions) {
    const response = await request(path, { ...options, headers: accessHeaders(access) });
    if (response.status === 401) throw new SessionExpiredError(errors.sessionExpired);
    if (response.status === 403) throw new Error(errors.requestRejected);
    return response;
}

function isRegistrationStatus(value: unknown): value is RegistrationStatus {
    return value === "PENDING" || value === "REJECTED";
}

function readRegistrationRequest(value: unknown, status?: RegistrationFilter["status"]): RegistrationRequest {
    if (!value || typeof value !== "object") throw new Error(errors.registrationRequests);
    const { id, username, first_name, last_name, avatar, registration_status } = value as Partial<RegistrationRequest>;
    if (typeof id !== "number" || !Number.isSafeInteger(id) || id < 1
        || typeof username !== "string" || !username.trim()
        || typeof first_name !== "string" || typeof last_name !== "string") {
        throw new Error(errors.registrationRequests);
    }
    const row: RegistrationRequest = { id, username, first_name, last_name, avatar: isAvatar(avatar) ? avatar : null };
    // Старый API возвращает гостей без статуса. В новой выдаче статус обязан совпадать с вкладкой.
    const expected = status === "APPROVED" ? null : status;
    if (status && registration_status !== expected) throw new Error(errors.registrationRequests);
    if (!status && registration_status !== undefined && !isRegistrationStatus(registration_status)) {
        throw new Error(errors.registrationRequests);
    }
    if (registration_status !== undefined) row.registration_status = registration_status;
    return row;
}

export const registrationPageSize = 10;
export type RegistrationFilter = { status: RegistrationStatus | "APPROVED"; search: string; page: number };
export type RegistrationPage = { pendingCount: number; rows: RegistrationRequest[] } & (
    | { paged: false }
    | { paged: true; count: number }
);

export async function getRegistrationPage(
    access: string, { status, search, page }: RegistrationFilter, signal?: AbortSignal,
): Promise<RegistrationPage> {
    const query = new URLSearchParams({ status, page: String(page), page_size: String(registrationPageSize) });
    if (search) query.set("search", search);
    const response = await adminRequest("registration-requests", access, { query, signal });
    const data = response.ok && await response.json().catch(() => null);
    signal?.throwIfAborted();

    if (Array.isArray(data)) {
        const rows = data.map(entry => readRegistrationRequest(entry));
        const pendingCount = rows.filter(row => row.registration_status !== "REJECTED").length;
        return { paged: false, pendingCount, rows };
    }
    const { count, pending_count: pendingCount, results } = data || {};
    if (!Array.isArray(results) || results.length > registrationPageSize
        || !Number.isSafeInteger(count) || count < results.length
        || !Number.isSafeInteger(pendingCount) || pendingCount < 0) {
        throw new Error(errors.registrationRequests);
    }
    return { paged: true, count, pendingCount, rows: results.map(entry => readRegistrationRequest(entry, status)) };
}

const outcomes = { approve: "approved", reject: "rejected", accept: "accepted" } as const;

async function decideRegistration(access: string, userId: number, action: keyof typeof outcomes) {
    const failure = errors[`${action}Registration`];
    if (!Number.isSafeInteger(userId) || userId < 1) throw new Error(failure);
    const response = await adminRequest(`registration-requests/${userId}/${action}`, access, {
        method: "POST",
        allowMissing: true,
    });
    if (response.status === 204) return outcomes[action];
    if (action !== "approve" && (response.status === 404 || response.status === 405)) {
        throw new Error(action === "reject" ? errors.rejectionUnavailable : errors.acceptanceUnavailable);
    }
    if (response.status === 404 || response.status === 409) return "missing";
    throw new Error(failure);
}

export function approveRegistrationRequest(access: string, userId: number) {
    return decideRegistration(access, userId, "approve");
}

export function acceptRejectedRegistration(access: string, userId: number) {
    return decideRegistration(access, userId, "accept");
}

export function rejectRegistrationRequest(access: string, userId: number) {
    return decideRegistration(access, userId, "reject");
}

function isUser(value: unknown): value is User {
    return !!value && typeof value === "object"
        && "id" in value && typeof value.id === "number"
        && "username" in value && typeof value.username === "string"
        && "role" in value && (value.role === "GUEST" || value.role === "STUDENT" || value.role === "ADMIN")
        && (!("registration_status" in value) || value.registration_status === null || isRegistrationStatus(value.registration_status));
}

async function getUser(access: string): Promise<User | null> {
    const response = await request("me", { headers: accessHeaders(access) });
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
