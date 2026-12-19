import { useEffect, useRef } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { loadSession, login, logout, type LoginFields } from "@/api/auth";
import { errors } from "@/i18n";

const sessionQuery = {
    queryKey: ["session"],
    networkMode: "always",
    retry: false,
} as const;

type Session = Awaited<ReturnType<typeof loadSession>>;

async function clearSession(client: QueryClient) {
    await client.cancelQueries(sessionQuery);
    client.setQueryData(sessionQuery.queryKey, null);
}

export function useSession() {
    const client = useQueryClient();
    const channel = useRef<BroadcastChannel | null>(null);

    const session = useQuery({
        ...sessionQuery,
        queryFn: () => loadSession(client.getQueryData<Session>(sessionQuery.queryKey)?.access),
        staleTime: 5000,
        refetchOnWindowFocus: query => !!query.state.data,
        refetchInterval: query => query.state.data ? 15 * 60 * 1000 : false,
    });

    useEffect(() => {
        if (!window.BroadcastChannel) return;
        const bus = new BroadcastChannel("maze-session");
        channel.current = bus;
        bus.onmessage = ({ data }) => {
            if (data === "logout") void clearSession(client);
            if (data === "login") void client.resetQueries(sessionQuery);
        };
        return () => bus.close();
    }, [client]);

    async function signIn(fields: LoginFields) {
        const access = await login(fields);
        await client.cancelQueries(sessionQuery);
        // Публикуем вход только после проверки профиля. Токены между вкладками не передаём.
        const current = await client.fetchQuery({
            ...sessionQuery,
            queryFn: () => loadSession(access),
        });
        if (!current) throw new Error(errors.sessionExpired);
        channel.current?.postMessage("login");
    }

    async function signOut() {
        await logout();
        await clearSession(client);
        channel.current?.postMessage("logout");
    }

    return { session, signIn, signOut };
}
