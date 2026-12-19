import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { saveAvatarSettings, type User } from "../api/auth.ts";
import type { AvatarSettings } from "../api/avatar.ts";
import { sessionQuery, withUserAccess, type Session } from "../auth/session.ts";
import type { AvatarMotion } from "@/components/DiceAvatar/motion";

const defaults: AvatarMotion = { followCursor: true, idleAnimation: true };

type SavedMotion = AvatarMotion & { synced?: boolean };

function loadSettings(key: string): SavedMotion {
    try {
        const raw = window.localStorage.getItem(key);
        if (!raw) return defaults;
        const saved: Partial<SavedMotion> | null = JSON.parse(raw);
        return {
            followCursor: typeof saved?.followCursor === "boolean" ? saved.followCursor : defaults.followCursor,
            idleAnimation: typeof saved?.idleAnimation === "boolean" ? saved.idleAnimation : defaults.idleAnimation,
            ...(saved?.synced === true && { synced: true }),
        };
    } catch {
        return defaults;
    }
}

export function createAvatarSettingsStore(userId: number) {
    const key = `crocodile-maze:avatar-motion:${userId}`;
    const listeners = new Set<() => void>();
    let settings = loadSettings(key);

    function save(next: SavedMotion) {
        settings = next;
        try {
            window.localStorage.setItem(key, JSON.stringify(settings));
        } catch {
            // При запрете записи изменения всё равно действуют в текущем профиле.
        }
        listeners.forEach(listener => listener());
    }

    return {
        getSnapshot: () => settings,
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        set(field: keyof AvatarMotion, enabled: boolean) {
            if (settings[field] === enabled) return;
            save({ ...settings, [field]: enabled });
        },
        synced(server: AvatarSettings) {
            if (settings.synced && settings.followCursor === server.follow_cursor
                && settings.idleAnimation === server.idle_animation) return;
            save({ followCursor: server.follow_cursor, idleAnimation: server.idle_animation, synced: true });
        },
    };
}

export function avatarPreferences(local: SavedMotion, server?: AvatarSettings): AvatarMotion {
    // У старых профилей настройки были только в браузере. Сохраняем их, пока
    // на сервере оба флажка по умолчанию и пользователь ещё не изменял их через API.
    if (!server || (!local.synced && server.follow_cursor && server.idle_animation)) return local;
    return { followCursor: server.follow_cursor, idleAnimation: server.idle_animation };
}

export function motionChanges(server: AvatarSettings, next: AvatarMotion): Partial<AvatarSettings> {
    // Не затираем второй флажок, если его только что изменили на другом устройстве.
    const changes: Partial<AvatarSettings> = {};
    if (server.follow_cursor !== next.followCursor) changes.follow_cursor = next.followCursor;
    if (server.idle_animation !== next.idleAnimation) changes.idle_animation = next.idleAnimation;
    return changes;
}

export function useAvatarSettings({ id: userId, avatar_settings: server }: Pick<User, "id" | "avatar_settings">) {
    const client = useQueryClient();
    const store = useMemo(() => createAvatarSettingsStore(userId), [userId]);
    const local = useSyncExternalStore(store.subscribe, store.getSnapshot);
    const motion = avatarPreferences(local, server);
    useEffect(() => {
        // Запоминаем и изменения с другого устройства, включая возврат к двум включённым флажкам.
        if (server && (local.synced || !server.follow_cursor || !server.idle_animation)) store.synced(server);
    }, [store, server, local.synced]);

    const save = useMutation({
        retry: false,
        networkMode: "always",
        mutationFn: ({ changes }: { changes: Partial<AvatarSettings>; next: AvatarMotion }) =>
            withUserAccess(client, userId, access => saveAvatarSettings(access, changes)),
        async onSuccess(settings) {
            // Уже начатый GET /me может вернуть старые флажки. Не прерываем ротацию токена.
            const query = client.getQueryCache().find(sessionQuery);
            if (query?.state.fetchStatus === "fetching") await query.promise?.catch(() => undefined);
            store.synced(settings);
            if (query?.state.status !== "success") return;
            client.setQueryData<Session>(sessionQuery.queryKey, session => {
                if (session?.user.id !== userId) return undefined;
                return { ...session, user: { ...session.user, avatar_settings: settings } };
            });
        },
    });

    function setMotion(field: keyof AvatarMotion, enabled: boolean) {
        if (!server) return store.set(field, enabled);
        if (save.isPending) return;
        const next = { ...motion, [field]: enabled };
        const changes = motionChanges(server, next);
        if (Object.keys(changes).length) save.mutate({ changes, next });
        else store.synced(server);
    }

    return {
        motion: save.isPending ? save.variables.next : motion,
        setMotion,
        saving: save.isPending,
        error: save.error,
    };
}
