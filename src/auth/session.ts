import type { QueryClient } from "@tanstack/react-query";
import { AccessDeniedError, checkSession, loadSession, SessionExpiredError } from "../api/auth.ts";
import { errors } from "../i18n/index.ts";

export const sessionQuery = {
    queryKey: ["session"],
    networkMode: "always",
    retry: false,
} as const;

export type Session = Awaited<ReturnType<typeof loadSession>>;

// Время из JWT задаёт только момент обновления. Права и профиль всегда проверяет сервер.
export function refreshAt(access: string): number {
    try {
        const parts = access.split(".");
        if (parts.length !== 3) return Infinity;
        const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
        const { exp, iat } = JSON.parse(atob(payload));
        if (!Number.isSafeInteger(exp) || !Number.isSafeInteger(iat) || exp <= iat) return Infinity;
        const lifetimeMs = (exp - iat) * 1000;
        const leadMs = Math.min(30_000, lifetimeMs / 10);
        return exp * 1000 - leadMs;
    } catch {
        return Infinity;
    }
}

export function nextSessionCheck(session: Session | undefined, now = Date.now()) {
    if (!session) return false;
    const interval = session.user.role === "GUEST" ? 10_000 : 15 * 60 * 1000;
    const remaining = refreshAt(session.access) - now;
    // При расхождении часов избегаем серии запросов без паузы.
    return remaining > 0 ? Math.min(remaining, interval) : interval;
}

export function withAdminAccess<T>(
    client: QueryClient,
    adminId: number,
    request: (access: string) => Promise<T>,
): Promise<T> {
    return withUserAccess(client, adminId, request, true);
}

export function withUserAccess<T>(
    client: QueryClient,
    userId: number,
    request: (access: string) => Promise<T>,
    requireAdmin = false,
): Promise<T> {
    function currentAccess() {
        const session = client.getQueryData<Session>(sessionQuery.queryKey);
        if (session?.user.id !== userId || (requireAdmin && session.user.role !== "ADMIN")) {
            throw new SessionExpiredError(errors.sessionExpired);
        }
        return session.access;
    }

    async function send(canRefresh: boolean): Promise<T> {
        const access = currentAccess();
        try {
            return await request(access);
        } catch (error) {
            if (canRefresh && error instanceof SessionExpiredError) {
                // Одновременные запросы используют один обмен refresh. Перед повтором проверим аккаунт.
                if (currentAccess() === access) {
                    await client.fetchQuery({ ...sessionQuery, queryFn: () => loadSession() });
                }
                return send(false);
            }
            // При смене роли или отказе с новым токеном сверяем права без повторной отправки действия.
            if ((error instanceof AccessDeniedError || error instanceof SessionExpiredError)
                && currentAccess() === access) {
                await client.fetchQuery({ ...sessionQuery, queryFn: () => checkSession(access) });
            }
            throw error;
        }
    }

    return send(true);
}
