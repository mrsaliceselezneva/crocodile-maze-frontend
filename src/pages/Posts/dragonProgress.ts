// Это те же четыре постоянные награды, что в expeditions.formula.
// Рекорд определяет вид дракона, текущая серия — расстояние до новой награды.
export const thresholds = [30, 90, 180, 365] as const;

export function dragonProgress(streak: number, record: number) {
    const best = Math.max(streak, record);
    const stage = thresholds.filter(days => best >= days).length as 0 | 1 | 2 | 3 | 4;
    const goal = stage === 4 ? undefined : thresholds[stage];
    return {
        stage, best, goal, remaining: goal ? goal - streak : 0,
        bonus: ((stage * (stage + 1)) / 20).toLocaleString("ru-RU", { minimumFractionDigits: 1 }),
    };
}

// Вид сокровищницы меняется каждый день первой недели. Сама серия продолжается.
export function treasureLevel(streak: number) {
    return Math.max(0, Math.min(7, streak));
}
