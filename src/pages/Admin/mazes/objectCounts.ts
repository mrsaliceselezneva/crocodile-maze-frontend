export type MonsterCount = { monster_id: number; count: number };

export type ObjectCounts = {
    camps: number;
    merchants: number;
    monsters: MonsterCount[];
    mimics: MonsterCount[];
};

export const emptyCounts: ObjectCounts = { camps: 0, merchants: 0, monsters: [], mimics: [] };

export function objectTotal({ camps, merchants, monsters, mimics }: ObjectCounts) {
    return camps + merchants + [...monsters, ...mimics].reduce((sum, row) => sum + row.count, 0);
}
