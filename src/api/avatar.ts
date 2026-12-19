export const avatarOptions = {
    dice_type: ["D4", "D6", "D8", "D10", "D12", "D20"],
    color: ["moss", "blue", "purple", "red", "gold", "silver"],
    accessory: ["round_glasses", "eye_patch", "wizard_beard", "wizard_hat", "crown", "flower"],
    frame: ["gold", "ice", "fire", "vine", "stone", "stars", "moss"],
} as const;

// Пока обновляются серверы, принимаем и прежние коды тех же рисунков.
const supported = {
    ...avatarOptions,
    accessory: [...avatarOptions.accessory, "curled_mustache"],
    frame: [...avatarOptions.frame, "bronze", "amber"],
} as const;

export type Avatar = {
    [K in keyof typeof supported]: (typeof supported)[K][number];
};

export type AvatarSettings = { follow_cursor: boolean; idle_animation: boolean };

export function isAvatarSettings(value: unknown): value is AvatarSettings {
    return !!value && typeof value === "object"
        && "follow_cursor" in value && typeof value.follow_cursor === "boolean"
        && "idle_animation" in value && typeof value.idle_animation === "boolean";
}

const fields = Object.keys(avatarOptions) as (keyof Avatar)[];

export function isAvatar(value: unknown): value is Avatar {
    if (!value || typeof value !== "object") return false;
    return fields.every(key => {
        const code = (value as Record<string, unknown>)[key];
        return typeof code === "string" && (supported[key] as readonly string[]).includes(code);
    });
}
