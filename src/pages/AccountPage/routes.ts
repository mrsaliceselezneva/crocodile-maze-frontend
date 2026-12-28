import type { User } from "@/api/auth";
import { account } from "../../i18n/index.ts";

export type AccountPageInfo = {
    path: string;
    title: string;
    icon?: "home" | "maze" | "users" | "team" | "bag" | "catalog" | "monster";
};

const titles = account.sections;
const home: AccountPageInfo = { path: "/", title: titles.home, icon: "home" };
const profile: AccountPageInfo = { path: "/profile", title: titles.profile };
const dragon: AccountPageInfo = { path: "/dragon", title: titles.dragon };
const backpack: AccountPageInfo = { path: "/backpack", title: titles.backpack, icon: "bag" };
const mazes: AccountPageInfo = { path: "/game", title: titles.mazes, icon: "maze" };
const studentGame: AccountPageInfo = { path: "/game", title: titles.maze, icon: "maze" };
const groups: AccountPageInfo = { path: "/groups", title: titles.groups, icon: "team" };
const sections: Record<User["role"], AccountPageInfo[]> = {
    ADMIN: [
        home,
        mazes,
        { path: "/users", title: titles.users, icon: "users" },
        groups,
        { path: "/items", title: titles.items, icon: "catalog" },
        { path: "/monsters", title: titles.monsters, icon: "monster" },
        backpack,
        dragon,
    ],
    STUDENT: [
        home,
        studentGame,
        dragon,
        backpack,
    ],
    TEACHER: [home, mazes, groups, backpack, dragon],
    GUEST: [profile],
};

export function pagesFor(role: User["role"]) {
    return sections[role];
}

export function gamePath(role: User["role"]) {
    return role === "STUDENT" ? studentGame.path : role === "GUEST" ? undefined : groups.path;
}

export function routeId(value: unknown) {
    const id = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value;
    return typeof id === "number" && Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

export function gameParams(assignment?: number, groupId?: number) {
    const params = new URLSearchParams();
    if (groupId) params.set("group", String(groupId));
    if (assignment) params.set("run", String(assignment));
    return params;
}

const allPages = Object.values(sections).flat();

export function destination(value: unknown, allowed = allPages) {
    if (typeof value === "string") {
        const url = value.replace(/^\/students\/?(?=[?#]|$)/, "/users");
        const path = url.split(/[?#]/, 1)[0];
        if (allowed.some(page => page.path === path || (page.path !== "/" && page.path + "/" === path))) {
            return url;
        }
    }
    return allowed[0].path;
}
