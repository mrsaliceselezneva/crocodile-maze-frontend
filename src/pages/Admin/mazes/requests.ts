import type { QueryClient } from "@tanstack/react-query";
import { adminRequest } from "../../../api/admin.ts";
import { mazes as text } from "../../../i18n/index.ts";
import { readSummary, type MazeSummary } from "./model.ts";

export type MazeChange = { action: "copy" | "remove"; row: MazeSummary };

export async function changeMaze(client: QueryClient, userId: number, { action, row }: MazeChange) {
    const path = "mazes/" + row.id;
    // Версия берётся из строки, для которой пользователь открыл меню или подтвердил удаление.
    if (action === "remove") {
        if (row.status === "IN_USE") throw new Error(text.readOnly);
        const query = new URLSearchParams({ revision: String(row.revision) });
        await adminRequest<void>(client, userId, path, { method: "DELETE", query });
        return;
    }
    const copy = readSummary(await adminRequest<MazeSummary>(client, userId, path + "/copy", {
        method: "POST", body: { revision: row.revision },
    }));
    if (copy.id === row.id || copy.status !== "DRAFT") throw new Error(text.invalid);
    return copy;
}
