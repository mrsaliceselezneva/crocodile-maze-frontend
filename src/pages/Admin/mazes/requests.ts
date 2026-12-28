import type { QueryClient } from "@tanstack/react-query";
import { adminRequest } from "../../../api/admin.ts";
import { validMazeName } from "../../../api/mazeName.ts";
import { mazes as text, monsters } from "../../../i18n/index.ts";
import { readMonster, type Monster } from "../monsters/model.ts";
import { monsterForCell, readMaze, readSummary, type Encounter, type MazeSummary, type SavedMaze } from "./model.ts";

export async function renameMaze(client: QueryClient, userId: number, row: MazeSummary, name: string) {
    if (!row.can_edit) throw new Error(text.viewOnly);
    if (!validMazeName(name)) throw new Error(text.nameLimit);
    const updated = readMaze(await adminRequest<SavedMaze>(client, userId, "mazes/" + row.id + "/rename", {
        method: "POST", body: { name: name.trim(), revision: row.revision },
    }));
    if (updated.id !== row.id || updated.code !== row.code) throw new Error(text.invalid);
    return updated;
}

export function refreshMaze(client: QueryClient, userId: number, maze: SavedMaze) {
    client.setQueryData(["admin-maze", userId, maze.id], maze);
    void client.invalidateQueries({ queryKey: ["admin-mazes", userId] });
    void client.invalidateQueries({ queryKey: ["admin-group", userId] });
    void client.invalidateQueries({ queryKey: ["game", userId] });
}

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
