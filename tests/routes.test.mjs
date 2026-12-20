import assert from "node:assert/strict";
import { test } from "node:test";
import { account } from "../src/i18n/index.ts";
import { destination, pagesFor } from "../src/pages/AccountPage/routes.ts";

test("управление остаётся внутри игровых разделов и доступно только администратору", () => {
    const pages = pagesFor("ADMIN");
    assert.deepEqual(pages.filter(page => page.icon).map(page => page.path),
        ["/", "/game", "/students", "/teachers", "/groups", "/items", "/monsters"]);
    for (const path of ["/students?role=GUEST&page=2", "/students?tab=pending", "/items?rarity=RARE"]) {
        assert.equal(destination(path), path);
        assert.equal(destination(path, pages), path);
        assert.equal(destination(path, pagesFor("STUDENT")), "/");
        assert.equal(destination(path, pagesFor("GUEST")), "/profile");
    }
    assert.ok(pages.every(page => !page.path.startsWith("/admin")));
});

test("гостю доступны только профиль и статус заявки", () => {
    const pages = pagesFor("GUEST");
    assert.deepEqual(pages.map(page => page.path), ["/profile"]);
    assert.equal(destination("/game?level=3", pages), "/profile");
    assert.equal(destination("/profile#status", pages), "/profile#status");
});

test("учителю доступны только главная и профиль", () => {
    const pages = pagesFor("TEACHER");
    assert.deepEqual(pages.map(page => page.path), ["/", "/profile"]);
    assert.equal(destination("/profile", pages), "/profile");
    for (const path of ["/students", "/teachers", "/items", "/game", "/backpack"]) {
        assert.equal(destination(path, pages), "/");
    }
});

test("ученик и администратор возвращаются на запрошенную страницу", () => {
    for (const role of ["STUDENT", "ADMIN"]) {
        const pages = pagesFor(role);
        for (const path of ["/", "/game?level=2#room", "/game/?level=2", "/profile"]) {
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
    assert.deepEqual(menu(admin), [titles.home, titles.mazes, titles.students, titles.teachers, titles.groups, titles.items, titles.monsters]);
    assert.deepEqual(menu(student), [titles.home, titles.maze, titles.backpack]);
    assert.equal(destination("/backpack", student), "/backpack");
    assert.equal(destination("/backpack", admin), "/");
    for (const path of ["/students", "/teachers", "/groups", "/items", "/monsters"]) {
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
