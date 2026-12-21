import type { QueryClient } from "@tanstack/react-query";
import { adminRequest } from "../../../api/admin.ts";
import { mazes as text, monsters } from "../../../i18n/index.ts";
import { readMonster, type Monster } from "../monsters/model.ts";
import { monsterForCell, readSummary, type Encounter, type MazeSummary } from "./model.ts";

export async function inspectMonster(client: QueryClient, userId: number, cell: Encounter, signal?: AbortSignal) {
    if (!cell.monster_id) return null;
    // Сохранённая карта может ссылаться на архивный шаблон, которого уже нет в списке редактора.
    const monster = readMonster(await adminRequest<Monster>(client, userId, "monsters/" + cell.monster_id, { signal }));
    if (!monsterForCell(cell, [monster])) throw new Error(monsters.invalidResponse);
    return monster;
}

export type MazeChange = { action: "copy" | "remove"; row: MazeSummary };

export async function changeMaze(client: QueryClient, userId: number, { action, row }: MazeChange) {
    if (!row.can_edit) throw new Error(text.viewOnly);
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
