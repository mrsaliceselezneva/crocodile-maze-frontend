import { useMemo, useSyncExternalStore } from "react";
import type { AvatarMotion } from "@/components/DiceAvatar/motion";

const defaults: AvatarMotion = { followCursor: true, idleAnimation: true };

function loadSettings(key: string): AvatarMotion {
    try {
        const raw = window.localStorage.getItem(key);
        if (!raw) return defaults;
        const saved: Partial<AvatarMotion> | null = JSON.parse(raw);
        return {
            followCursor: typeof saved?.followCursor === "boolean" ? saved.followCursor : defaults.followCursor,
            idleAnimation: typeof saved?.idleAnimation === "boolean" ? saved.idleAnimation : defaults.idleAnimation,
        };
    } catch {
        return defaults;
    }
}

export function createAvatarSettingsStore(userId: number) {
    const key = `crocodile-maze:avatar-motion:${userId}`;
    const listeners = new Set<() => void>();
    let settings = loadSettings(key);

    return {
        getSnapshot: () => settings,
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        set(field: keyof AvatarMotion, enabled: boolean) {
            if (settings[field] === enabled) return;
            settings = { ...settings, [field]: enabled };
            try {
                window.localStorage.setItem(key, JSON.stringify(settings));
            } catch {
                // При запрете записи изменения всё равно действуют в текущем профиле.
            }
            listeners.forEach(listener => listener());
        },
    };
}

export function useAvatarSettings(userId: number) {
    const store = useMemo(() => createAvatarSettingsStore(userId), [userId]);
    const motion = useSyncExternalStore(store.subscribe, store.getSnapshot);
    return { motion, setMotion: store.set };
}
