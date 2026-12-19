import type { QueryClient } from "@tanstack/react-query";
import { AccessDeniedError, checkSession, loadSession, SessionExpiredError } from "../api/auth.ts";
import { errors } from "../i18n/index.ts";

export const sessionQuery = {
    queryKey: ["session"],
    networkMode: "always",
    retry: false,
} as const;

export type Session = Awaited<ReturnType<typeof loadSession>>;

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
