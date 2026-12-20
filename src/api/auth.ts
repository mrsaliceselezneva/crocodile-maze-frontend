import { isAvatar, isAvatarSettings, type Avatar, type AvatarSettings } from "./avatar.ts";
import { defaultPageSize } from "../pagination.ts";
import { auth, errors } from "../i18n/index.ts";
import { passwordTooShort, textTooLong } from "../auth/validation.ts";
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

export const admissionRoles = ["STUDENT", "TEACHER"] as const;
export type AdmissionRole = typeof admissionRoles[number];

export type User = {
    id: number;
    username: string;
    role: "GUEST" | AdmissionRole | "ADMIN";
    avatar?: Avatar | null;
    avatar_settings?: AvatarSettings;
    registration_status?: RegistrationStatus | null;
};

export type RegistrationRequest = Pick<User, "id" | "username" | "avatar" | "registration_status"> &
    Pick<RegistrationFields, "first_name" | "last_name">;

export class FieldErrors extends Error {
    readonly fields: Partial<Record<keyof RegistrationFields, string[]>>;
    readonly general: string[];

    constructor(fields: FieldErrors["fields"], general: string[] = []) {
        super(errors.invalidFields);
        this.fields = fields;
        this.general = general;
    }
}

type RequestOptions = RequestInit & {
    allowMissing?: boolean;
    query?: URLSearchParams;
    scope?: "auth" | "admin" | "inventory" | "game" | "posts";
};

async function request(path: string, { allowMissing, signal, query, scope = "auth", ...options }: RequestOptions = {}) {
    const timeout = AbortSignal.timeout(15000);
    let response: Response;
    try {
        response = await fetch(`/api/${scope}/${path ? path + "/" : ""}${query ? `?${query}` : ""}`, {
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
    if (fields && (response.status === 400 || response.status === 422)) {
        const data = await response.json().catch(() => null);
        const fieldErrors: FieldErrors["fields"] = {};
        for (const field of Object.keys(fields) as (keyof RegistrationFields)[]) {
            const messages = validationMessages(data?.[field]);
            if (messages.length) fieldErrors[field] = messages;
        }
        const general = [...validationMessages(data?.non_field_errors), ...validationMessages(data?.detail)];
        if (Object.keys(fieldErrors).length || general.length) throw new FieldErrors(fieldErrors, [...new Set(general)]);
    }
    return response;
}

export function validationMessages(raw: unknown) {
    const list: unknown[] = Array.isArray(raw) ? raw : [raw];
    return list.filter((value): value is string => typeof value === "string" && !!value.trim())
        .map(value => translateError(value.trim()));
}

function translateError(message: string) {
    const { validation } = auth;
    if (djangoMessages.required.includes(message)) return validation.required;
    if (message === djangoMessages.textTooLong) return textTooLong;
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

async function withSessionLock<T>(task: () => Promise<T>): Promise<T> {
    return navigator.locks ? navigator.locks.request("maze-session", task) : task();
}

export async function register(fields: RegistrationFields): Promise<User | null> {
    const response = await post("register", fields);
    if (response.status !== 201) throw new Error(errors.registration);
    const user = await response.json().catch(() => null);
    return readUser(user);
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
export class AccessDeniedError extends Error {}

function accessHeaders(access: string) {
    return { Authorization: `Bearer ${access}` };
}

export async function authorizedRequest(path: string, access: string, options: RequestOptions) {
    const response = await request(path, {
        ...options,
        headers: { ...options.headers, ...accessHeaders(access) },
    });
    if (response.status === 401) throw new SessionExpiredError(errors.sessionExpired);
    if (response.status === 403) {
        const data = options.scope === "admin" || options.scope === "posts" ? await response.json().catch(() => null) : null;
        throw new AccessDeniedError(validationMessages(data?.detail)[0] || errors.requestRejected);
    }
    return response;
}

export async function saveAvatarSettings(access: string, changes: Partial<AvatarSettings>): Promise<AvatarSettings> {
    const response = await authorizedRequest("me/avatar-settings", access, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
    });
    const settings = response.ok && await response.json().catch(() => null);
    if (!isAvatarSettings(settings)) throw new Error(errors.avatarSettings);
    return settings;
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
    const expected = status === "APPROVED" ? null : status;
    if (status && registration_status !== expected) throw new Error(errors.registrationRequests);
    if (!status && registration_status !== undefined && !isRegistrationStatus(registration_status)) {
        throw new Error(errors.registrationRequests);
    }
    if (registration_status !== undefined) row.registration_status = registration_status;
    return row;
}

export type RegistrationFilter = { status: RegistrationStatus | "APPROVED"; search: string; page: number; size: number };
export type RegistrationPage = { pendingCount: number; rows: RegistrationRequest[] } & (
    | { paged: false }
    | { paged: true; count: number }
);

export async function getRegistrationPage(
    access: string, { status, search, page, size = defaultPageSize }: RegistrationFilter, signal?: AbortSignal,
): Promise<RegistrationPage> {
    const query = new URLSearchParams({ status, page: String(page), page_size: String(size) });
    if (search) query.set("search", search);
    const response = await authorizedRequest("registration-requests", access, { query, signal });
    const data = response.ok && await response.json().catch(() => null);
    signal?.throwIfAborted();

    if (Array.isArray(data)) {
        const rows = data.map(entry => readRegistrationRequest(entry));
        const pendingCount = rows.filter(row => row.registration_status !== "REJECTED").length;
        return { paged: false, pendingCount, rows };
    }
    const { count, pending_count: pendingCount, results } = data || {};
    if (!Array.isArray(results) || results.length > size
        || !Number.isSafeInteger(count) || count < results.length
        || !Number.isSafeInteger(pendingCount) || pendingCount < 0) {
        throw new Error(errors.registrationRequests);
    }
    return { paged: true, count, pendingCount, rows: results.map(entry => readRegistrationRequest(entry, status)) };
}

const outcomes = { approve: "approved", reject: "rejected", accept: "accepted" } as const;

async function decideRegistration(access: string, userId: number, action: keyof typeof outcomes, role?: AdmissionRole) {
    const failure = errors[`${action}Registration`];
    if (!Number.isSafeInteger(userId) || userId < 1) throw new Error(failure);
    const response = await authorizedRequest(`registration-requests/${userId}/${action}`, access, {
        method: "POST",
        ...(role && { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role }) }),
        allowMissing: true,
    });
    if (response.status === 204) return outcomes[action];
    if (action !== "approve" && (response.status === 404 || response.status === 405)) {
        throw new Error(action === "reject" ? errors.rejectionUnavailable : errors.acceptanceUnavailable);
    }
    if (response.status === 404 || response.status === 409) return "missing";
    throw new Error(failure);
}

export function approveRegistrationRequest(access: string, userId: number, role?: AdmissionRole) {
    return decideRegistration(access, userId, "approve", role);
}

export function acceptRejectedRegistration(access: string, userId: number, role?: AdmissionRole) {
    return decideRegistration(access, userId, "accept", role);
}

export function rejectRegistrationRequest(access: string, userId: number) {
    return decideRegistration(access, userId, "reject");
}

function readUser(value: unknown): User | null {
    if (!value || typeof value !== "object") return null;
    const { id, username, role, registration_status, avatar, avatar_settings } = value as Partial<User>;
    if (typeof id !== "number" || !Number.isSafeInteger(id) || id < 1
        || typeof username !== "string" || !username.trim()
        || (role !== "GUEST" && role !== "STUDENT" && role !== "TEACHER" && role !== "ADMIN")
        || (registration_status != null && (role !== "GUEST" || !isRegistrationStatus(registration_status)))) return null;
    const user: User = { id, username, role };
    if (registration_status !== undefined) user.registration_status = registration_status;
    if (avatar !== undefined) user.avatar = isAvatar(avatar) ? avatar : null;
    if (isAvatarSettings(avatar_settings)) user.avatar_settings = avatar_settings;
    return user;
}

export async function checkSession(access: string) {
    const response = await request("me", { headers: accessHeaders(access) });
    if (response.status === 401) return null;

    const user = response.ok && readUser(await response.json().catch(() => null));
    if (!user) throw new Error(errors.profile);
    return { user, access };
}

export async function loadSession(access?: string) {
    if (access) {
        const session = await checkSession(access);
        if (session) return session;
    }
    const next = await refresh();
    return next ? checkSession(next) : null;
}
