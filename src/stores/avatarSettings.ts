import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { saveAvatarSettings, type User } from "../api/auth.ts";
import type { AvatarSettings } from "../api/avatar.ts";
import { sessionQuery, withUserAccess, type Session } from "../auth/session.ts";
import type { AvatarMotion } from "@/components/DiceAvatar/motion";

const defaults: AvatarMotion = { followCursor: true, idleAnimation: true };

type SavedSettings = AvatarMotion & { synced?: boolean; newYear?: boolean };

function loadSettings(key: string): SavedSettings {
    try {
        const raw = window.localStorage.getItem(key);
        if (!raw) return defaults;
        const saved: Partial<SavedSettings> | null = JSON.parse(raw);
        return {
            followCursor: typeof saved?.followCursor === "boolean" ? saved.followCursor : defaults.followCursor,
            idleAnimation: typeof saved?.idleAnimation === "boolean" ? saved.idleAnimation : defaults.idleAnimation,
            ...(saved?.synced === true && { synced: true }),
            ...(typeof saved?.newYear === "boolean" && { newYear: saved.newYear }),
        };
    } catch {
        return defaults;
    }
}

export function createAvatarSettingsStore(userId: number) {
    const key = `crocodile-maze:avatar-motion:${userId}`;
    const listeners = new Set<() => void>();
    let settings = loadSettings(key);

    function save(next: SavedSettings) {
        settings = next;
        try {
            window.localStorage.setItem(key, JSON.stringify(settings));
        } catch {
            // localStorage может быть запрещён, подписчиков всё равно нужно уведомить.
        }
        listeners.forEach(listener => listener());
    }

    return {
        getSnapshot: () => settings,
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        set(field: keyof AvatarMotion | "newYear", enabled: boolean) {
            if (settings[field] === enabled) return;
            save({ ...settings, [field]: enabled });
        },
        synced(server: AvatarSettings) {
            if (settings.synced && settings.followCursor === server.follow_cursor
                && settings.idleAnimation === server.idle_animation) return;
            save({ ...settings, followCursor: server.follow_cursor, idleAnimation: server.idle_animation, synced: true });
        },
    };
}

export function avatarPreferences(local: SavedSettings, server?: AvatarSettings): AvatarMotion {
    if (!server || (!local.synced && server.follow_cursor && server.idle_animation)) {
        return { followCursor: local.followCursor, idleAnimation: local.idleAnimation };
    }
    return { followCursor: server.follow_cursor, idleAnimation: server.idle_animation };
}

export function motionChanges(server: AvatarSettings, next: AvatarMotion): Partial<AvatarSettings> {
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
        if (server && (local.synced || !server.follow_cursor || !server.idle_animation)) store.synced(server);
    }, [store, server, local.synced]);

    const save = useMutation({
        retry: false,
        networkMode: "always",
        mutationFn: ({ changes }: { changes: Partial<AvatarSettings>; next: AvatarMotion }) =>
            withUserAccess(client, userId, access => saveAvatarSettings(access, changes)),
        async onSuccess(settings) {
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
        newYear: local.newYear ?? false,
        toggleNewYear: () => store.set("newYear", !store.getSnapshot().newYear),
        saving: save.isPending,
        error: save.error,
    };
}
