import type { User } from "@/api/auth";
import { account } from "../../i18n/index.ts";

export type AccountPageInfo = {
    path: string;
    title: string;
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

const allPages = Object.values(sections).flat();

// До входа сохраняем ссылку, после входа проверяем права на неё.
export function destination(value: unknown, allowed = allPages) {
    if (typeof value === "string") {
        const path = value.split(/[?#]/, 1)[0];
        if (allowed.some(page => page.path === path || (page.path !== "/" && page.path + "/" === path))) {
            return value;
        }
    }
    return allowed[0].path;
}
