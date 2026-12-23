// Одинаковые знаки на схеме учителя, на створках и на головках ключей.
export const doorSymbols = {
    SUN: {
        color: "#ffcd67",
        path: "M12 0 15 5 21 3 19 9 24 12 19 15 21 21 15 19 12 24 9 19 3 21 5 15 0 12 5 9 3 3 9 5Z",
    },
    MOON: {
        color: "#99d9ff",
        path: "M16.5 1A11.5 11.5 0 1 0 23 16 10 10 0 0 1 16.5 1Z",
    },
    LEAF: {
        color: "#b7e67f",
        path: "M22 1C13 6 1 1 4 17L15 9 2 22 4 23 8 19Q25 23 22 1Z",
    },
};

export type DoorSymbol = keyof typeof doorSymbols;
