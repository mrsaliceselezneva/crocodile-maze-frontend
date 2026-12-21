import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BusyCellError, gameApi, refreshStudentStats, rewardsKey, type Rewards } from "./api";
import { canPlay, refreshInterval, type Action, type Command, type Queue, type Run } from "./model";

export type Controls = { busy: boolean; act: (action: Action) => void };

export default function useRun(userId: number, id: number, entering: boolean) {
    const client = useQueryClient();
    const api = gameApi(client, userId);
    const gameKey = ["game", userId];
    const key = [...gameKey, id];
    const queueKey = [...gameKey, "list"];
    const balanceKey = rewardsKey(userId);
    const inventoryKey = ["inventory", userId];
    const sending = useRef(false);

    function updateSummary(run: Run) {
        const balance = client.setQueryData<Rewards>(balanceKey, data => data && {
            ...data, steps: run.steps, coins: run.hero.coins,
        });
        if (!balance) void client.invalidateQueries({ queryKey: balanceKey });
        client.setQueryData<Queue>(queueKey, data => data && {
            ...data,
            loot_assignment_id: run.hero.loot ? id : undefined,
            camp_assignment_id: run.camp_pending ? id : undefined,
            steps: run.steps, results: data.results.map(row => row.id === id
                ? { ...row, started: run.started, moves: run.moves, finished_at: run.finished_at, winner: run.winner,
                    closed: run.closed, won_at: run.won_at, closes_at: run.closes_at } : row),
        });
    }

    const query = useQuery<Run>({
        queryKey: key, retry: false, gcTime: 0,
        refetchInterval: ({ state }) => refreshInterval(state.data?.shop, Date.now(), state.data?.movement_locked_until),
        refetchOnWindowFocus: ({ state }) => state.data?.movement_locked_until ? "always" : true,
        queryFn: async ({ signal }) => {
            if (!entering || client.getQueryData<Run>(key)?.started) return api.game(id, signal);
            const run = await api.start(id, signal);
            // Ответ старого запроса шапки или очереди не должен затереть стартовые шаги.
            await Promise.all([queueKey, balanceKey].map(queryKey => client.cancelQueries({ queryKey })));
            signal.throwIfAborted();
            updateSummary(run);
            return run;
        },
    });
    const mutation = useMutation({
        mutationFn: ({ command, revision }: { command: Command; revision: number }) =>
            "direction" in command ? api.move(id, command.direction, revision) : api.action(id, command, revision),
        retry: false, networkMode: "always",
        onMutate: () => client.cancelQueries({ queryKey: gameKey }),
        onSuccess: async (run, { command }) => {
            await Promise.all([gameKey, balanceKey].map(queryKey => client.cancelQueries({ queryKey })));
            const before = client.getQueryData<Run>(key);
            updateSummary(run);
            client.setQueryData(key, run);
            if ("action" in command || run.battle) void client.invalidateQueries({ queryKey: inventoryKey });
            if (run.event === "VICTORY" || !!before?.battle !== !!run.battle
                || before?.hero.mana !== run.hero.mana || before?.hero.health !== run.hero.health
                || before?.hero.max_mana !== run.hero.max_mana || before?.hero.max_health !== run.hero.max_health) {
                void refreshStudentStats(client, userId);
            }
            if (run.finished_at) await client.invalidateQueries({ queryKey: queueKey });
        },
        onError: async error => {
            if (error instanceof BusyCellError) return;
            // При 409 и при потере ответа сервер мог уже принять ход. Перечитываем, не повторяем.
            void refreshStudentStats(client, userId);
            await Promise.all([gameKey, inventoryKey, balanceKey].map(queryKey => client.invalidateQueries({ queryKey })));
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
    const turn = mutation.data && mutation.data.revision === run?.revision ? mutation.data : run;
    const event = turn?.event ?? null;
    const attempt = mutation.variables;
    const warning = mutation.error instanceof BusyCellError && attempt?.revision === run?.revision
        ? mutation.error.message : null;
    return {
        query, play, event, rolls: turn?.rolls, warning, dismiss: mutation.reset,
        busy: mutation.isPending || !!warning, error: warning ? null : mutation.error,
    };
}
