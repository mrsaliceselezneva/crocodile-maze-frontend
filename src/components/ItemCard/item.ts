import { items as text } from "../../i18n/index.ts";

export type Category = keyof typeof text.categories;
export type Rarity = keyof typeof text.rarities;
export type ItemEffect = { code: string; value: number };

export type GameItem = {
    name: string;
    description: string;
    category: Category | "";
    rarity: Rarity;
    image: string | null;
    equipment_slot: string;
    action_cost: number;
    damage: number | null;
    defense: number | null;
    effects: ItemEffect[];
};
