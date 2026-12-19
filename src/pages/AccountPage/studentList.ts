import { registrationPageSize, type RegistrationFilter, type RegistrationPage, type RegistrationRequest } from "../../api/auth.ts";

// До обновления Django один запрос возвращает всех гостей сразу.
export function filterGuests(rows: RegistrationRequest[], { status, search, page }: RegistrationFilter) {
    const term = search.toLowerCase();
    const matches = rows.filter(row =>
        (row.registration_status ?? "PENDING") === status &&
        `${row.first_name} ${row.last_name} ${row.username}`.toLowerCase().includes(term),
    );
    const start = (page - 1) * registrationPageSize;
    return { count: matches.length, rows: matches.slice(start, start + registrationPageSize) };
}

export function applyDecision(data: RegistrationPage, id: number, decision: "approved" | "rejected" | "accepted"): RegistrationPage {
    const target = data.rows.find(row => row.id === id);
    const expected = decision === "accepted" ? "REJECTED" : "PENDING";
    if (!target || target.registration_status === null || (target.registration_status ?? "PENDING") !== expected) return data;

    const pendingCount = decision === "accepted" ? data.pendingCount : Math.max(0, data.pendingCount - 1);
    if (!data.paged && decision === "rejected") {
        const rows = data.rows.map(row => row.id === id ? { ...row, registration_status: "REJECTED" as const } : row);
        return { ...data, rows, pendingCount };
    }

    const rows = data.rows.filter(row => row.id !== id);
    if (data.paged) return { ...data, rows, pendingCount, count: data.count - 1 };
    return { ...data, rows, pendingCount };
}
