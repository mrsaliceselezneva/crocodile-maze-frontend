import type { RegistrationRequest } from "../../api/auth.ts";
import { admin } from "../../i18n/index.ts";

export type Person = Pick<RegistrationRequest, "id" | "username" | "first_name" | "last_name">;

export function isPerson(value: Person) {
    return value && Number.isSafeInteger(value.id) && value.id > 0
        && typeof value.username === "string" && !!value.username.trim()
        && typeof value.first_name === "string" && typeof value.last_name === "string";
}

export function creatorHandle(creator?: Person | null) {
    return creator ? "@" + creator.username.replace(/^@+/, "") : admin.unknownCreator;
}

export function creatorName(creator?: Person | null) {
    const name = creator && [creator.first_name, creator.last_name].join(" ").trim();
    return [name, creatorHandle(creator)].filter(Boolean).join(" ");
}
