import { useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import GameTime from "@/components/Controls/GameTime";
import { account, common } from "@/i18n";
import { rewardsKey, type Rewards } from "../Game/api";

const text = account.profile.solutions;
const plural = new Intl.PluralRules("ru");

function handle(value: string) {
    return value.trim().replace(/^@+/, "").toLowerCase();
}

function Earned({ amount }: { amount: number }) {
    const form = plural.select(amount);
    const key = form === "one" || form === "few" ? form : "many";
    const value = "+" + amount.toLocaleString("ru-RU");
    return <p className="codeforces-earned">
        <span>{value} {text.steps[key]}</span> · <span>{value} {text.points[key]}</span>
    </p>;
}

export default function CodeforcesStatus({ userId, username }: { userId: number; username: string }) {
    const client = useQueryClient();
    // Запросом и интервалом управляет баланс. Открытие профиля только подписывает на его результат.
    const read = () => client.getQueryState<Rewards>(rewardsKey(userId));
    const state = useSyncExternalStore(client.getQueryCache().subscribe, read, read);
    const data = state?.data;
    const current = handle(username);
    const info = data?.active && current && handle(data.handle) === current ? data : undefined;
    const day = info?.settled_day;
    const error = state?.error ? text.unavailable : info?.error && !info.pending ? text.failed : undefined;
    const status = error || (!data ? common.loading : !data.active ? text.inactive :
        info?.pending ? text.pending : !day ? text.waiting : null);

    return <div className="codeforces-status" role="status" aria-atomic="true">
        {info?.last_sync && <p>{text.checked} <GameTime at={info.last_sync} /></p>}
        {info && day && <>
            <p><time dateTime={day}>{day.slice(8, 10)}.{day.slice(5, 7)}</time> · {info.yesterday
                ? text.credited.replace("{count}", info.yesterday.toLocaleString("ru-RU")) : text.none}</p>
            {info.earned != null && info.earned > 0 && <Earned amount={info.earned} />}
        </>}
        {status && <p className={error ? "codeforces-error" : undefined}>{status}</p>}
    </div>;
}
