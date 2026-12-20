import type { RegistrationFilter } from "../../api/auth.ts";
import { adminUsers, items } from "../../i18n/index.ts";
import { initialFilter, type UserFilter } from "./users/users.ts";
import { initialFilters, type Filters as ItemFilter } from "./items/model.ts";

function choice<T extends string>(labels: Record<T, string>, value: string | null): T | undefined {
    return value && Object.prototype.hasOwnProperty.call(labels, value) ? value as T : undefined;
}

function readPage(params: URLSearchParams, maxLength: number) {
    const page = Number(params.get("page"));
    return {
        search: (params.get("search") ?? "").slice(0, maxLength),
        page: Number.isSafeInteger(page) && page > 0 ? page : 1,
    };
}

export function readUserFilter(params: URLSearchParams): UserFilter {
    const sort = params.get("sort") ?? "";
    const order = choice(adminUsers.columns, sort.replace(/^-/, ""));
    const status = params.get("status");
    const size = Number(params.get("size"));
    return {
        ...readPage(params, 301),
        role: choice(adminUsers.roles, params.get("role")),
        status: status === "ACTIVE" || status === "BLOCKED" ? status : undefined,
        order: order ?? initialFilter.order,
        descending: order ? sort.startsWith("-") : initialFilter.descending,
        size: [10, 25, 50].includes(size) ? size : initialFilter.size,
    };
}

export function readItemFilter(params: URLSearchParams): ItemFilter {
    return {
        ...readPage(params, 300),
        size: initialFilters.size,
        category: choice(items.categories, params.get("category")),
        rarity: choice(items.rarities, params.get("rarity")),
        archived: params.get("archived") === "1",
    };
}

export function readStudentTab(params: URLSearchParams): RegistrationFilter["status"] {
    const tab = params.get("tab");
    return tab === "pending" ? "PENDING" : tab === "rejected" ? "REJECTED" : "APPROVED";
}

export function readRequests(params: URLSearchParams): RegistrationFilter {
    return { ...readPage(params, 301), status: readStudentTab(params) };
}

export function listUrl(filter: ItemFilter | UserFilter | RegistrationFilter) {
    const params = new URLSearchParams();
    if (!("size" in filter)) {
        if (filter.status !== "APPROVED") params.set("tab", filter.status.toLowerCase());
    } else if ("order" in filter) {
        if (filter.role) params.set("role", filter.role);
        if (filter.status) params.set("status", filter.status);
        if (filter.order !== initialFilter.order || filter.descending !== initialFilter.descending) {
            params.set("sort", (filter.descending ? "-" : "") + filter.order);
        }
        if (filter.size !== initialFilter.size) params.set("size", String(filter.size));
    } else {
        if (filter.category) params.set("category", filter.category);
        if (filter.rarity) params.set("rarity", filter.rarity);
        if (filter.archived) params.set("archived", "1");
    }
    if (filter.search) params.set("search", filter.search);
    if (filter.page > 1) params.set("page", String(filter.page));
    return params;
}
