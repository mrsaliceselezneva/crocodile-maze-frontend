import assert from "node:assert/strict";
import { test } from "node:test";
import { account } from "../src/i18n/index.ts";
import { destination, gameParams, gamePath, pagesFor, routeId } from "../src/pages/AccountPage/routes.ts";

test("управление остаётся внутри игровых разделов и доступно только администратору", () => {
    const pages = pagesFor("ADMIN");
    assert.deepEqual(pages.filter(page => page.icon).map(page => page.path),
        ["/", "/game", "/users", "/groups", "/items", "/monsters", "/backpack"]);
    assert.equal(pages.find(page => page.path === "/users").title, "Пользователи");
    for (const path of ["/users?role=TEACHER&page=2", "/users?tab=pending", "/items?rarity=RARE"]) {
        assert.equal(destination(path), path);
        assert.equal(destination(path, pages), path);
        assert.equal(destination(path, pagesFor("STUDENT")), "/");
        assert.equal(destination(path, pagesFor("GUEST")), "/profile");
    }
    assert.ok(pages.every(page => !page.path.startsWith("/admin")));
});

test("старые ссылки на список открывают пользователей с теми же фильтрами после входа администратора", () => {
    for (const [old, url] of [
        ["/students", "/users"],
        ["/students/?role=GUEST&page=2", "/users?role=GUEST&page=2"],
        ["/students?tab=pending&search=fox#row", "/users?tab=pending&search=fox#row"],
    ]) {
        const from = destination(old);
        assert.equal(from, url);
        assert.equal(destination(from, pagesFor("ADMIN")), url);
        assert.equal(destination(old, pagesFor("ADMIN")), url);
        assert.equal(destination(old, pagesFor("TEACHER")), "/");
        assert.equal(destination(old, pagesFor("STUDENT")), "/");
        assert.equal(destination(old, pagesFor("GUEST")), "/profile");
    }
    for (const path of ["/teachers", "/teachers?role=TEACHER", "/students-old", "/students/extra"]) {
        assert.equal(destination(path, pagesFor("ADMIN")), "/");
    }
});

test("ссылка на сокровищницу сохраняется после входа для всех, кроме гостя, без отдельного пункта меню", () => {
    assert.equal(destination("/dragon"), "/dragon");
    for (const role of ["STUDENT", "TEACHER", "ADMIN"]) {
        const pages = pagesFor(role);
        assert.equal(destination("/dragon", pages), "/dragon");
        assert.deepEqual(pages.find(page => page.path === "/dragon"), { path: "/dragon", title: account.sections.dragon });
    }
    assert.equal(destination("/dragon", pagesFor("GUEST")), "/profile");
});

test("гостю доступны только профиль и статус заявки", () => {
    const pages = pagesFor("GUEST");
    assert.deepEqual(pages.map(page => page.path), ["/profile"]);
    assert.equal(destination("/game?level=3", pages), "/profile");
    assert.equal(destination("/profile#status", pages), "/profile#status");
});

test("личная игра учителя и администратора открывается из группы, редактор остаётся в лабиринтах", () => {
    const personal = "/groups?group=3&run=4";
    assert.equal(destination(personal), personal);
    for (const role of ["ADMIN", "TEACHER"]) {
        const pages = pagesFor(role);
        assert.equal(gamePath(role), "/groups");
        assert.equal(destination(personal, pages), personal);
        assert.equal(destination("/backpack", pages), "/backpack");
        assert.equal(destination("/play?run=4", pages), "/");
        assert.equal(destination("/groups?run=4", pages), "/groups?run=4");
        assert.equal(pages.find(page => page.path === "/game").title, account.sections.mazes);
    }
    assert.equal(gamePath("STUDENT"), "/game");
    assert.equal(destination(personal, pagesFor("STUDENT")), "/");
    assert.equal(gamePath("GUEST"), undefined);
    assert.equal(destination(personal, pagesFor("GUEST")), "/profile");
});

test("ссылка на назначение сохраняет группу только при её наличии", () => {
    assert.equal(String(gameParams(4, 3)), "group=3&run=4");
    assert.equal(String(gameParams(undefined, 3)), "group=3");
    assert.equal(String(gameParams(4)), "run=4");
    assert.equal(String(gameParams()), "");
    assert.equal(routeId("4"), 4);
    assert.equal(routeId(4), 4);
    for (const invalid of [null, "", "xyz", 0, -1, 1.5, "1e3", "0x9", "9007199254740992"]) {
        assert.equal(routeId(invalid), undefined);
    }
});

test("доступ к личной игре не даёт учителю прав администратора", () => {
    const pages = pagesFor("TEACHER");
    assert.deepEqual(pages.map(page => page.path), ["/", "/game", "/groups", "/backpack", "/dragon"]);
    for (const path of ["/game?maze=4&edit=1", "/game?maze=new", "/groups?group=3"]) {
        assert.equal(destination(path, pages), path);
    }
    for (const path of ["/users", "/items", "/monsters"]) {
        assert.equal(destination(path, pages), "/");
    }
});

test("после одобрения заявки страница ожидания всегда ведёт на главную", () => {
    for (const role of ["TEACHER", "STUDENT", "ADMIN"]) {
        for (const path of ["/profile", "/profile/", "/profile?check=1#status"]) {
            assert.equal(destination(path, pagesFor(role)), "/");
        }
    }
});

test("ученик и администратор возвращаются на запрошенную страницу", () => {
    for (const role of ["STUDENT", "ADMIN"]) {
        const pages = pagesFor(role);
        for (const path of ["/", "/game?level=2#room", "/game/?level=2"]) {
            assert.equal(destination(path, pages), path);
        }
    }
});

test("внешние адреса, страницы авторизации и неизвестные пути ведут на главную", () => {
    for (const path of [null, {}, "https://example.org", "//example.org", "//", "/login", "/register", "/unknown"]) {
        assert.equal(destination(path), "/");
    }
});

test("у администратора и ученика свои разделы и общий профиль", () => {
    const admin = pagesFor("ADMIN");
    const student = pagesFor("STUDENT");
    const menu = pages => pages.filter(page => page.icon).map(page => page.title);
    const titles = account.sections;
    assert.deepEqual(menu(admin), [titles.home, titles.mazes, titles.users, titles.groups, titles.items,
        titles.monsters, titles.backpack]);
    assert.deepEqual(menu(student), [titles.home, titles.maze, titles.backpack]);
    assert.equal(destination("/backpack", student), "/backpack");
    assert.equal(destination("/backpack", admin), "/backpack");
    for (const path of ["/users", "/groups", "/items", "/monsters"]) {
        assert.equal(destination(path), path);
        assert.equal(destination(path, admin), path);
        assert.equal(destination(path, student), "/");
    }
});

test("главная идёт первой в меню и сохраняет параметры адреса", () => {
    for (const role of ["ADMIN", "STUDENT"]) {
        const pages = pagesFor(role);
        assert.deepEqual(pages[0], { path: "/", title: account.sections.home, icon: "home" });
        assert.equal(destination("/?news=1#start", pages), "/?news=1#start");
        assert.equal(destination("//", pages), "/");
    }
    assert.equal(destination("/", pagesFor("GUEST")), "/profile");
});
