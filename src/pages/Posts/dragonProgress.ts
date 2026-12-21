// Это те же четыре постоянные награды, что в expeditions.formula.
export const thresholds = [30, 90, 180, 365] as const;

export function dragonProgress(streak: number, record: number) {
    const best = Math.max(streak, record);
    const stage = thresholds.filter(days => best >= days).length as 0 | 1 | 2 | 3 | 4;
    return { stage, best };
}

// Вид сокровищницы меняется каждый день первой недели. Сама серия продолжается.
export function treasureLevel(streak: number) {
    return Math.max(0, Math.min(7, streak));
}
