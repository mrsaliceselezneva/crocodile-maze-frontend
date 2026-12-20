import type { User } from "../../../api/auth.ts";
import { isAvatar } from "../../../api/avatar.ts";
import { adminUsers as text } from "../../../i18n/index.ts";

export type AdminUser = User & {
    first_name: string;
    last_name: string;
    is_active: boolean;
};
export type SortColumn = keyof typeof text.columns;
export type UserFilter = {
    search: string;
    role?: User["role"];
    status?: "ACTIVE" | "BLOCKED";
    order: SortColumn;
    descending: boolean;
    page: number;
    size: number;
};
export const initialFilter: UserFilter = { search: "", page: 1, size: 10, order: "id", descending: true };

export type UserDialogState = { action: "create"; row?: never } | {
    action: Exclude<keyof typeof text.action, "create">;
    row: AdminUser;
};

export function userParams({ search, role, status, order, descending, page, size }: UserFilter) {
    const column = order === "status" ? "is_active" : order;
    const params = new URLSearchParams({
        page: String(page),
        page_size: String(size),
        ordering: descending ? `-${column}` : column,
    });
    const term = search.trim().replace(/^@+/, "");
    if (term) params.set("search", term);
    if (role) params.set("role", role);
    if (status) params.set("is_active", String(status === "ACTIVE"));
    return params;
}

export function readAdminUser(row: AdminUser): AdminUser {
    if (!row || !Number.isSafeInteger(row.id) || row.id < 1 || typeof row.username !== "string"
        || !row.username.trim() || typeof row.first_name !== "string" || typeof row.last_name !== "string"
        || typeof row.is_active !== "boolean" || !Object.keys(text.roles).includes(row.role)
        || (row.registration_status != null && (row.role !== "GUEST"
            || !["PENDING", "REJECTED"].includes(row.registration_status)))) throw new Error(text.invalidResponse);
    const { id, username, first_name, last_name, role, registration_status, is_active, avatar } = row;
    return { id, username, first_name, last_name, role, registration_status, is_active, avatar: isAvatar(avatar) ? avatar : null };
}

export function userStatus(row: AdminUser) {
    return row.is_active ? row.registration_status ?? "ACTIVE" : "BLOCKED";
}

export function rowActions(row: AdminUser, adminId: number) {
    const actions: Exclude<UserDialogState["action"], "create" | "edit">[] = [];
    if (row.id !== adminId) {
        if (row.role === "STUDENT") actions.push("role");
        if (row.registration_status === "PENDING") actions.push("approve");
        if (row.registration_status === "REJECTED") actions.push("accept");
    }
    actions.push("password");
    if (row.id !== adminId) actions.push(row.is_active ? "block" : "unblock");
    return actions;
}
