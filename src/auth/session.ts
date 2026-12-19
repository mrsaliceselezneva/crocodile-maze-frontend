import type { QueryClient } from "@tanstack/react-query";
import { loadSession, SessionExpiredError } from "../api/auth.ts";
import { errors } from "../i18n/index.ts";

export const sessionQuery = {
    queryKey: ["session"],
    networkMode: "always",
    retry: false,
} as const;

export type Session = Awaited<ReturnType<typeof loadSession>>;

export async function withAdminAccess<T>(
    client: QueryClient,
    adminId: number,
    request: (access: string) => Promise<T>,
): Promise<T> {
    function currentAccess() {
        const session = client.getQueryData<Session>(sessionQuery.queryKey);
        if (session?.user.role !== "ADMIN" || session.user.id !== adminId) {
            throw new SessionExpiredError(errors.sessionExpired);
        }
        return session.access;
    }

    const access = currentAccess();
    try {
        return await request(access);
    } catch (error) {
        if (!(error instanceof SessionExpiredError)) throw error;
        // Параллельные запросы используют одно обновление сеанса. Повторяем только для того же админа.
        if (currentAccess() === access) {
            await client.fetchQuery({ ...sessionQuery, queryFn: () => loadSession() });
        }
        return request(currentAccess());
    }
}
