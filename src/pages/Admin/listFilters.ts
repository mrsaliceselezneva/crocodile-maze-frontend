import type { RegistrationFilter } from "../../api/auth.ts";
import { adminUsers, items, monsters } from "../../i18n/index.ts";
import { defaultPageSize, readPageSize } from "../../pagination.ts";
import { initialFilter, type UserFilter } from "./users/users.ts";
import type { Filters as MonsterFilter } from "./monsters/model.ts";
import { initialFilters, type Filters as ItemFilter } from "./items/model.ts";

function choice<T extends string>(labels: Record<T, string>, value: string | null): T | undefined {
    return value && Object.prototype.hasOwnProperty.call(labels, value) ? value as T : undefined;
}

function readPage(params: URLSearchParams, maxLength: number, defaultSize = defaultPageSize) {
    const page = Number(params.get("page"));
    return {
        search: (params.get("search") ?? "").slice(0, maxLength),
        size: readPageSize(params, defaultSize),
        page: Number.isSafeInteger(page) && page > 0 ? page : 1,
    };
}

export function readUserFilter(params: URLSearchParams): UserFilter {
    const sort = params.get("sort") ?? "";
    const order = choice(adminUsers.columns, sort.replace(/^-/, ""));
    const direction = params.get("order");
    return {
        ...readPage(params, 301),
        role: choice(adminUsers.roles, params.get("role")),
        order: order ?? initialFilter.order,
        descending: !order ? initialFilter.descending
            : direction === "asc" || direction === "desc" ? direction === "desc" : sort.startsWith("-"),
    };
}

export function readItemFilter(params: URLSearchParams): ItemFilter {
    return {
        ...readPage(params, 300, initialFilters.size),
        category: choice(items.categories, params.get("category")),
        rarity: choice(items.rarities, params.get("rarity")),
        archived: params.get("archived") === "1",
    };
}

export function readMonsterFilter(params: URLSearchParams): MonsterFilter {
    const sort = params.get("sort") ?? "";
    return {
        ...readPage(params, 300, initialFilters.size),
        kind: params.get("kind") === "MIMIC" ? "MIMIC" : undefined,
        intelligence: params.get("kind") === "MIMIC" ? undefined : choice(monsters.intelligence, params.get("intelligence")),
        archived: params.get("archived") === "1",
        sort: choice(monsters.columns, sort.replace(/^-/, "")),
        descending: sort.startsWith("-"),
    };
}

export function readStudentTab(params: URLSearchParams): RegistrationFilter["status"] {
    const tab = params.get("tab");
    return tab === "pending" ? "PENDING" : tab === "rejected" ? "REJECTED" : "APPROVED";
}

export function readRequests(params: URLSearchParams): RegistrationFilter {
    return { ...readPage(params, 301), status: readStudentTab(params) };
}

export function listUrl(filter: ItemFilter | MonsterFilter | UserFilter | RegistrationFilter) {
    const params = new URLSearchParams();
    let defaultSize = defaultPageSize;
    if ("status" in filter) {
        if (filter.status !== "APPROVED") params.set("tab", filter.status.toLowerCase());
    } else if ("order" in filter) {
        if (filter.role) params.set("role", filter.role);
        params.set("sort", filter.order);
        params.set("order", filter.descending ? "desc" : "asc");
    } else if ("sort" in filter) {
        defaultSize = initialFilters.size;
        if (filter.kind) params.set("kind", filter.kind);
        if (filter.intelligence) params.set("intelligence", filter.intelligence);
        if (filter.archived) params.set("archived", "1");
        if (filter.sort) params.set("sort", (filter.descending ? "-" : "") + filter.sort);
    } else {
        defaultSize = initialFilters.size;
        if (filter.category) params.set("category", filter.category);
        if (filter.rarity) params.set("rarity", filter.rarity);
        if (filter.archived) params.set("archived", "1");
    }
    if (filter.size !== defaultSize) params.set("size", String(filter.size));
    if (filter.search) params.set("search", filter.search);
    if (filter.page > 1) params.set("page", String(filter.page));
    return params;
}
