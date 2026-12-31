import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { sameWinners } from "@/api/mazeFinish";
import { BusyCellError, cancelPendingMove, gameApi, gameScope, refreshStudentStats, rewardsKey, type Rewards } from "./api";
import { canPlay, queueAfterRun, runInterval, type Action, type Command, type Queue, type Run } from "./model";

export type Controls = { busy: boolean; act: (action: Action) => void };

export default function useRun(userId: number, id: number, entering: boolean, personal: boolean) {
    const client = useQueryClient();
    const api = gameApi(client, userId);
    const gameKey = gameScope(userId, personal);
    const key = [...gameKey, id];
    const queueKey = [...gameKey, "list"];
    const balanceKey = rewardsKey(userId);
    const inventoryKey = ["inventory", userId];
    const sending = useRef(false);
    const away = useRef(false);

    useEffect(() => {
        if (personal) return;
        function resume() { away.current = false; }
        function cancelVote() {
            if (away.current) return;
            away.current = true;
            const current = client.getQueryData<Run>(["game", userId, id]);
            if (current) void cancelPendingMove(client, userId, current);
        }
        resume();
        // StrictMode сразу проверяет очистку эффекта при первом подключении.
        let mounted = false;
        queueMicrotask(() => { mounted = true; });
        window.addEventListener("pagehide", cancelVote);
        window.addEventListener("pageshow", resume);
        return () => {
            window.removeEventListener("pagehide", cancelVote);
            window.removeEventListener("pageshow", resume);
            if (mounted) cancelVote();
        };
    }, [client, id, userId, personal]);

    function updateSummary(run: Run) {
        const balance = client.setQueryData<Rewards>(balanceKey, data => data && {
            ...data, steps: run.steps, coins: run.hero.coins,
        });
        if (!balance) void client.invalidateQueries({ queryKey: balanceKey });
        client.setQueryData<Queue>(queueKey, data => data && queueAfterRun(data, run));
    }

    function syncHero(before: Run | undefined, run: Run) {
        // У напарника фоновый ответ после победы приходит без события VICTORY.
        if (run.event === "VICTORY" || (before?.battle && !run.battle)) {
            void client.invalidateQueries({ queryKey: balanceKey });
        }
        if (run.event === "VICTORY" || !!before?.battle !== !!run.battle
            || before?.hero.mana !== run.hero.mana || before?.hero.health !== run.hero.health
            || before?.hero.max_mana !== run.hero.max_mana || before?.hero.max_health !== run.hero.max_health) {
            void refreshStudentStats(client, userId);
        }
    }

    const query = useQuery<Run>({
        queryKey: key, retry: false, gcTime: 0,
        refetchInterval: ({ state }) => runInterval(state.data),
        refetchOnWindowFocus: ({ state }) => state.data?.guidance || state.data?.movement_locked_until || state.data?.squad ? "always" : true,
        queryFn: async ({ signal }) => {
            const before = client.getQueryData<Run>(key);
            const starting = entering && !before?.started;
            const run = await (starting ? api.start(id, signal) : api.game(id, signal));
            signal.throwIfAborted();
            // Общее действие может завершиться на устройстве напарника. При финише отряда уже может не быть.
            const winnersChanged = before ? !sameWinners(before, run) : !!run.won_at;
            if (!starting && !before?.squad && !run.squad && !winnersChanged) return run;
            if (starting || winnersChanged || !before || before.steps !== run.steps || before.moves !== run.moves
                || before.hero.coins !== run.hero.coins || before.hero.loot?.id !== run.hero.loot?.id
                || before.camp_pending !== run.camp_pending || before.finished_at !== run.finished_at
                || before.closed !== run.closed || before.closes_at !== run.closes_at) {
                // Старый ответ шапки или очереди не должен затереть новый баланс.
                await Promise.all([queueKey, balanceKey].map(queryKey => client.cancelQueries({ queryKey })));
                signal.throwIfAborted();
                updateSummary(run);
                if (before && (before.closed !== run.closed || before.finished_at !== run.finished_at)) {
                    void client.invalidateQueries({ queryKey: queueKey });
                }
            }
            if (before) {
                syncHero(before, run);
                if (!!before.battle !== !!run.battle || before.hero.loot?.id !== run.hero.loot?.id
                    || (before.squad?.gift && before.squad.gift.item_id !== run.squad?.gift?.item_id)) {
                    void client.invalidateQueries({ queryKey: inventoryKey });
                }
            }
            return run;
        },
    });
    const mutation = useMutation({
        mutationFn: ({ command, revision }: { command: Command; revision: number }) =>
            "direction" in command ? api.move(id, command.direction, revision)
                : "squad" in command ? api.squad(id, command, revision) : api.action(id, command, revision),
        retry: false, networkMode: "always",
        onMutate: () => client.cancelQueries({ queryKey: gameKey }),
        onSuccess: async (run, { command }) => {
            // Игрок мог вернуться к списку раньше, чем сервер подтвердил голос.
            if (away.current && run.squad?.proposal && ("direction" in command
                || ("squad" in command && command.squad === "CONFIRM"))) {
                return cancelPendingMove(client, userId, run);
            }
            await Promise.all([gameKey, balanceKey].map(queryKey => client.cancelQueries({ queryKey })));
            const before = client.getQueryData<Run>(key);
            updateSummary(run);
            client.setQueryData(key, run);
            if ("action" in command || run.battle || before?.battle || run.hero.loot
                || ("squad" in command && command.squad === "RECEIVE")) {
                void client.invalidateQueries({ queryKey: inventoryKey });
            }
            syncHero(before, run);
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
        if (personal && "squad" in command) return;
        if (sending.current || !run || !canPlay(run, command, userId)) return;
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
        query, play, event, rolls: turn?.rolls, defenseResult: turn?.defense_result, warning, dismiss: mutation.reset,
        busy: mutation.isPending || !!warning, error: warning ? null : mutation.error,
    };
}
