import { items as text } from "../../i18n/index.ts";

export type Category = keyof typeof text.categories;
export type Rarity = keyof typeof text.rarities;
export type ItemEffect = { code: string; value: number };

export type GameItem = {
    name: string;
    description: string;
    category: Category;
    rarity: Rarity;
    image: string | null;
    is_usable: boolean;
    is_equippable: boolean;
    equipment_slot: string;
    max_stack: number;
    effects: ItemEffect[];
};
