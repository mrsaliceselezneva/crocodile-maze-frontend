import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { gameApi } from "./api";
import { canPlay, type Action, type Command, type Queue } from "./model";

export type Controls = { busy: boolean; act: (action: Action) => void };

export default function useRun(userId: number, id: number) {
    const client = useQueryClient();
    const api = gameApi(client, userId);
    const gameKey = ["game", userId];
    const key = [...gameKey, id];
    const queueKey = [...gameKey, "list"];
    const inventoryKey = ["inventory", userId];
    const sending = useRef(false);
    const query = useQuery({
        queryKey: key, retry: false, gcTime: 0, refetchInterval: 30000,
        queryFn: ({ signal }) => api.game(id, signal),
    });
    const mutation = useMutation({
        mutationFn: ({ command, revision }: { command: Command; revision: number }) =>
            "direction" in command ? api.move(id, command.direction, revision) : api.action(id, command, revision),
        retry: false, networkMode: "always",
        onMutate: () => client.cancelQueries({ queryKey: gameKey }),
        onSuccess: async (run, { command }) => {
            await client.cancelQueries({ queryKey: gameKey });
            client.setQueryData(key, run);
            client.setQueryData<Queue>(queueKey, data => data && {
                steps: run.steps, results: data.results.map(row => row.id === id
                    ? { ...row, moves: run.moves, finished_at: run.finished_at, winner: run.winner,
                        closed: run.closed, won_at: run.won_at, closes_at: run.closes_at } : row),
            });
            if ("action" in command) void client.invalidateQueries({ queryKey: inventoryKey });
            if (run.finished_at) await client.invalidateQueries({ queryKey: queueKey });
        },
        onError: async () => {
            // При 409 и при потере ответа сервер мог уже принять ход. Перечитываем, не повторяем.
            await Promise.all([gameKey, inventoryKey].map(queryKey => client.invalidateQueries({ queryKey })));
        },
        onSettled: () => { sending.current = false; },
    });

    const run = query.data;
    function play(command: Command) {
        if (sending.current || !run || !canPlay(run, command)) return;
        // Клавиатура, свайпы и кнопки делят одну блокировку ещё до следующей отрисовки.
        sending.current = true;
        mutation.mutate({ command, revision: run.revision });
    }

    // Фоновый GET сохраняет журнал, но не повторяет тип события.
    const event = run?.event ?? (mutation.data && mutation.data.revision === run?.revision ? mutation.data.event : null);
    return { query, play, event, busy: mutation.isPending, error: mutation.error };
}
