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
};

export class FieldErrors extends Error {
    readonly fields: Partial<Record<keyof RegistrationFields, string[]>>;

    constructor(fields: FieldErrors["fields"]) {
        super("Проверь данные формы.");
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
        throw new Error("Сервер не отвечает. Проверь подключение и попробуй ещё раз.");
    }
    if (response.status === 404) {
        throw new Error("Сервер не нашёл API авторизации (404). Проверь, запущена ли актуальная версия Django.");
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
        if (!response.ok) throw new Error("Не удалось подключиться к серверу.");
        token = csrfCookie();
    }
    if (!token) throw new Error("Разреши cookie для этого сайта и повтори попытку.");

    const response = await request(path, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRFToken": token },
        body: JSON.stringify(fields),
    });
    if (response.status === 403) {
        throw new Error("Не удалось подтвердить запрос. Обнови страницу.");
    }
    if (response.status === 400 && fields) {
        const data = await response.json().catch(() => null);
        const errors: FieldErrors["fields"] = {};
        for (const field of Object.keys(fields) as (keyof RegistrationFields)[]) {
            if (Array.isArray(data?.[field])) {
                errors[field] = data[field].map(translateError);
            }
        }
        if (Object.keys(errors).length) throw new FieldErrors(errors);
    }
    return response;
}

function translateError(message: string) {
    if (message.includes("too similar")) return "Пароль слишком похож на личные данные.";
    if (message.includes("too common")) return "Этот пароль слишком распространён.";
    if (message.includes("too short")) return "Введи не меньше 8 символов.";
    if (message.includes("entirely numeric")) return "Пароль не может состоять только из цифр.";
    return message;
}

async function readAccess(response: Response): Promise<string> {
    if (!response.ok) throw new Error("Не удалось подтвердить вход. Попробуй ещё раз.");
    const data = await response.json().catch(() => null);
    if (typeof data?.access !== "string" || !data.access) {
        throw new Error("Сервер не подтвердил вход.");
    }
    return data.access;
}

// Refresh одноразовый. Вкладки одного сайта должны обменивать cookie по очереди.
async function withSessionLock<T>(task: () => Promise<T>): Promise<T> {
    return navigator.locks ? navigator.locks.request("maze-session", task) : task();
}

export async function register(fields: RegistrationFields) {
    const response = await post("register", fields);
    if (response.status !== 201) throw new Error("Не удалось зарегистрироваться. Попробуй ещё раз.");
}

export function login(fields: LoginFields) {
    return withSessionLock(async () => {
        const response = await post("login", fields);
        if (response.status === 401) throw new Error("Неверный хендл или пароль.");
        return readAccess(response);
    });
}

export function logout() {
    return withSessionLock(async () => {
        const response = await post("logout");
        if (response.status !== 204) throw new Error("Не удалось выйти. Попробуй ещё раз.");
    });
}

function refresh() {
    return withSessionLock(async () => {
        const response = await post("refresh");
        if (response.status === 401) return null;
        return readAccess(response);
    });
}

async function getUser(access: string): Promise<User | null> {
    const response = await request("me", {
        headers: { Authorization: `Bearer ${access}` },
    });
    if (response.status === 401) return null;

    const user = response.ok && await response.json().catch(() => null);
    if (typeof user?.id !== "number" || typeof user.username !== "string" ||
        !["GUEST", "STUDENT", "ADMIN"].includes(user.role)) {
        throw new Error("Не удалось получить профиль.");
    }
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
