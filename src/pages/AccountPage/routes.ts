import type { User } from "@/api/auth";

export type AccountPageInfo = {
    path: string;
    title: string;
    icon?: "home" | "maze" | "student" | "teacher" | "team" | "bag" | "monster";
};

const home: AccountPageInfo = { path: "/", title: "Главная", icon: "home" };
const profile: AccountPageInfo = { path: "/profile", title: "Мой профиль" };
const sections: Record<User["role"], AccountPageInfo[]> = {
    ADMIN: [
        home,
        { path: "/game", title: "Лабиринты", icon: "maze" },
        { path: "/students", title: "Ученики", icon: "student" },
        { path: "/teachers", title: "Учителя", icon: "teacher" },
        { path: "/groups", title: "Группы", icon: "team" },
        { path: "/items", title: "Предметы", icon: "bag" },
        { path: "/monsters", title: "Монстры", icon: "monster" },
        profile,
    ],
    STUDENT: [
        home,
        { path: "/game", title: "Лабиринт", icon: "maze" },
        { path: "/backpack", title: "Рюкзак", icon: "bag" },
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
