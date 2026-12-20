import type { User } from "@/api/auth";
import { account, admin } from "../../i18n/index.ts";

export type AccountPageInfo = {
    path: string;
    title: string;
    adminSection?: "users" | "requests" | "items";
    icon?: "home" | "maze" | "student" | "teacher" | "team" | "bag" | "monster";
};

const titles = account.sections;
const home: AccountPageInfo = { path: "/", title: titles.home, icon: "home" };
const profile: AccountPageInfo = { path: "/profile", title: titles.profile };
const sections: Record<User["role"], AccountPageInfo[]> = {
    ADMIN: [
        home,
        { path: "/game", title: titles.mazes, icon: "maze" },
        { path: "/students", title: titles.students, icon: "student" },
        { path: "/teachers", title: titles.teachers, icon: "teacher" },
        { path: "/groups", title: titles.groups, icon: "team" },
        { path: "/items", title: titles.items, icon: "bag" },
        { path: "/monsters", title: titles.monsters, icon: "monster" },
        profile,
    ],
    STUDENT: [
        home,
        { path: "/game", title: titles.maze, icon: "maze" },
        { path: "/backpack", title: titles.backpack, icon: "bag" },
        profile,
    ],
    GUEST: [profile],
};

export function pagesFor(role: User["role"]) {
    return sections[role];
}

export const adminRoutes = {
    users: { path: "/admin/users", title: admin.users, icon: "student", adminSection: "users" },
    requests: { path: "/admin/requests", title: admin.requests, icon: "student", adminSection: "requests" },
    items: { path: "/admin/items", title: titles.items, icon: "bag", adminSection: "items" },
} as const;

const adminPages = [...sections.ADMIN, ...Object.values(adminRoutes)];
const adminRoot = { path: "/admin", title: admin.title };

export function allowedPages(role: User["role"]): AccountPageInfo[] {
    return role === "ADMIN" ? [...adminPages, adminRoot] : sections[role];
}

const allPages = [...Object.values(sections).flat(), ...Object.values(adminRoutes), adminRoot];

export function destination(value: unknown, allowed = allPages) {
    if (typeof value === "string") {
        const path = value.split(/[?#]/, 1)[0];
        if (allowed.some(page => page.path === path || (page.path !== "/" && page.path + "/" === path))) {
            return value;
        }
    }
    return allowed[0].path;
}
