export const mazeNameLimit = 100;

export function validMazeName(name: unknown) {
    return name === undefined || (typeof name === "string" && Array.from(name.trim()).length <= mazeNameLimit);
}

export function mazeLabel({ code, name }: { code: string; name?: string }) {
    return name?.trim() ? code + " · " + name.trim() : code;
}
