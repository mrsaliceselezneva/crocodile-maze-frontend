import type { RegistrationFields, User } from "../../../api/auth.ts";
import { isAvatar } from "../../../api/avatar.ts";
import { adminUsers as text } from "../../../i18n/index.ts";

export type AdminUser = User & {
    first_name: string;
    last_name: string;
};
export type SortColumn = keyof typeof text.columns;
export type UserFilter = {
    search: string;
    role?: User["role"];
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
export type RowAction = Exclude<UserDialogState["action"], "create" | "edit">;

export const creationRoles = ["STUDENT", "TEACHER"] as const satisfies readonly User["role"][];
export type CreationRole = typeof creationRoles[number];

export function profileBody(values: RegistrationFields, createAs?: CreationRole) {
    const profile = {
        first_name: values.first_name.trim(),
        last_name: values.last_name.trim(),
        username: values.username.trim(),
    };
    return createAs ? { ...profile, role: createAs, password: values.password } : profile;
}

export const roleChanges = {
    approve: { endpoint: "approve", target: "STUDENT" },
    makeTeacher: { endpoint: "make-teacher", target: "TEACHER" },
    makeStudent: { endpoint: "make-student", target: "STUDENT" },
    returnToGuest: { endpoint: "return-to-guest", target: "GUEST" },
} as const satisfies Record<Exclude<RowAction, "password" | "accept">, {
    endpoint: string;
    target: Exclude<User["role"], "ADMIN">;
}>;

export function userParams({ search, role, order, descending, page, size }: UserFilter) {
    const params = new URLSearchParams({
        page: String(page),
        page_size: String(size),
        ordering: descending ? `-${order}` : order,
    });
    const term = search.trim().replace(/^@+/, "");
    if (term) params.set("search", term);
    if (role) params.set("role", role);
    return params;
}

export function readAdminUser(row: AdminUser): AdminUser {
    if (!row || !Number.isSafeInteger(row.id) || row.id < 1 || typeof row.username !== "string"
        || !row.username.trim() || typeof row.first_name !== "string" || typeof row.last_name !== "string"
        || !Object.keys(text.roles).includes(row.role)
        || (row.registration_status != null && (row.role !== "GUEST"
            || !["PENDING", "REJECTED"].includes(row.registration_status)))) throw new Error(text.invalidResponse);
    const { id, username, first_name, last_name, role, registration_status, avatar } = row;
    return { id, username, first_name, last_name, role, registration_status, avatar: isAvatar(avatar) ? avatar : null };
}

export function rowActions(row: AdminUser, adminId: number): RowAction[] {
    if (row.id === adminId || row.role === "ADMIN") return ["password"];

    const actions: RowAction[] = [];
    if (row.role === "GUEST") {
        if (row.registration_status === "PENDING") actions.push("approve");
        if (row.registration_status === "REJECTED") actions.push("accept");
    }
    if (row.role === "GUEST" || row.role === "STUDENT") actions.push("makeTeacher");
    if (row.role === "TEACHER") actions.push("makeStudent");
    if (row.role === "STUDENT" || row.role === "TEACHER") actions.push("returnToGuest");
    actions.push("password");
    return actions;
}

export function actionConsequence({ action, row }: UserDialogState, adminId: number, role: CreationRole = creationRoles[0]) {
    if (action === "create") return text.consequence.create[role];
    if (action === "edit") return "";
    if (action === "password" && row.id === adminId) return text.consequence.ownPassword;
    if (action === "makeTeacher" && row.role === "GUEST") {
        if (row.registration_status === "REJECTED") return text.consequence.teacherAfterRejection;
        if (row.registration_status === "PENDING") return text.consequence.teacherFromRequest;
    }
    return text.consequence[action];
}
