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
const backpack: AccountPageInfo = { path: "/backpack", title: titles.backpack, icon: "bag" };
const mazes: AccountPageInfo = { path: "/game", title: titles.mazes, icon: "maze" };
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
    ],
    STUDENT: [
        home,
        { path: "/game", title: titles.maze, icon: "maze" },
        { path: "/dragon", title: titles.dragon },
        backpack,
    ],
    TEACHER: [home, mazes, groups],
    GUEST: [profile],
};

export function pagesFor(role: User["role"]) {
    return sections[role];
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
