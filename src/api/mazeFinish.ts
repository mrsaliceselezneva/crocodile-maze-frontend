export type MazeFinish = {
    winner: string | null;
    winners?: string[];
    won_at: string | null;
    closes_at: string | null;
    closed: boolean;
};

// До появления отрядов сервер передавал только одного победителя.
export function winnerHandles(maze: MazeFinish): string[] {
    return maze.winners ?? (maze.winner ? [maze.winner] : []);
}

export function sameWinners(previous: MazeFinish, current: MazeFinish) {
    // Аккаунт победителя могут удалить до первого обновления очереди после финиша.
    if (previous.won_at !== current.won_at) return false;
    const before = winnerHandles(previous);
    const after = winnerHandles(current);
    return before.length === after.length && before.every((name, index) => name === after[index]);
}
