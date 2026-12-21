import { useQuery, useQueryClient } from "@tanstack/react-query";
import treasures from "@/assets/maze/treasures.png";
import AdventureArt from "@/components/AdventureArt";
import posts from "@/i18n/ru/posts.json";
import { gameApi, rewardsKey, type Rewards } from "../Game/api";
import { dragonProgress, thresholds, treasureLevel } from "./dragonProgress";
import "./Dragon.css";

const text = posts.dragon;
const forms = new Intl.PluralRules("ru");
function days(n: number) {
    const form = forms.select(n);
    return n + " " + text.days[form === "one" || form === "few" ? form : "many"];
}

function Treasure({ streak }: { streak: number }) {
    const level = treasureLevel(streak);
    if (!level) return null;
    const index = level - 1;
    const size = 443.5;
    const x = index % 4 * size;
    const y = index < 4 ? 0 : size;
    return <svg className="hoard__treasure" aria-hidden="true" data-level={level}
        viewBox={`${x} ${y} ${size} ${size}`} overflow="hidden">
        <image href={treasures} width="1774" height="887" />
    </svg>;
}

export function Hoard({ streak, record_days }: Pick<Rewards, "streak" | "record_days">) {
    const { stage, best, goal, remaining, bonus } = dragonProgress(streak, record_days);
    return <section className="hoard" aria-label={text.title}>
        <div className="hoard__art" role="img" aria-label={text.names[stage] + " · " + text.legend}>
            <AdventureArt tile={stage} className="hoard__dragon" />
            <Treasure streak={streak} />
        </div>
        <div className="hoard__body">
            <div className="hoard__header">
                <h2>{text.names[stage]}</h2>
                {stage > 0 && <span className="hoard__bonus">{text.permanent} +{bonus}</span>}
            </div>
            <div className="hoard__counts">
                <span>{text.best} <b>{days(best)}</b></span>
                <span>{text.streak} <b>{days(streak)}</b></span>
            </div>
            <ol className="hoard__levels" aria-label={text.goals}>
                {thresholds.map((target, i) => <li key={target} data-done={best >= target}
                    aria-current={target === goal ? "step" : undefined}>
                    <span className="hoard__track"><span style={{
                        width: (best >= target ? 100 : target === goal ? 100 * streak / target : 0) + "%",
                    }} /></span>
                    <span>{best >= target ? "✓ " : ""}{target}</span> <b>+0,{i + 1}</b>
                </li>)}
            </ol>
            <p>{goal ? text.next.replace("{days}", days(remaining)) : text.complete}</p>
        </div>
    </section>;
}

export default function Dragon({ userId }: { userId: number }) {
    const client = useQueryClient();
    // Шапка отвечает за загрузку и ночные обновления общего баланса.
    const { data } = useQuery({
        queryKey: rewardsKey(userId), enabled: false,
        queryFn: ({ signal }) => gameApi(client, userId).rewards(signal),
    });
    return data && <Hoard streak={data.streak} record_days={data.record_days} />;
}
