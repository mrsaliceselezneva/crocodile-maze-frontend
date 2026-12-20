import ru from "./ru/index.ts";

export const dictionaries = { ru } satisfies Record<string, typeof ru>;

export type Language = keyof typeof dictionaries;
export const language: Language = "ru";
export const { common, account, auth, errors, admin, adminUsers, items, monsters, inventory, mazes, newMaze } = dictionaries[language];
