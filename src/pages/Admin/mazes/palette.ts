import type { CellType } from "./model";

const endpoint = "#ff706b";

export const cellColors = {
    EMPTY: "#c4c9bf",
    START: endpoint,
    FINISH: endpoint,
    CAMP: "#9bd779",
    MONSTER: "#d5b3ff",
    CHEST: "#df9762",
    MERCHANT: "#ffda65",
} as const satisfies Record<CellType, string>;
