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

function Treasure({ level, foreground = false }: { level: number; foreground?: boolean }) {
    // Атлас 2 × 4. Оставляем по краям запас, чтобы не было полос от соседнего зала.
    const x = level % 2 ? 446 : 2;
    const y = Math.round(Math.floor(level / 2) * 443.5) + 2;
    return <svg className={foreground ? "hoard__treasure hoard__front" : "hoard__treasure"}
        aria-hidden="true" data-level={level}
        viewBox={`${x} ${y} 439 439`} preserveAspectRatio="xMidYMax slice" overflow="hidden">
        <image href={treasures} width="887" height="1774" />
    </svg>;
}

// Монеты катятся с правой насыпи к центру. Разные старты дают небольшие волны.
function Avalanche() {
    return <svg className="hoard__fall" aria-hidden="true" viewBox="0 0 439 439" preserveAspectRatio="xMidYMax slice">
        {Array.from({ length: 14 }, (_, i) =>
            <g key={i} transform={`translate(${417 - i * 17 % 36} ${322 + i * 13 % 25})`}>
                <g className="hoard__coin" style={{ animationDelay: (i * 0.079 + (i % 3) * 0.107) + "s" }}>
                    <ellipse rx="4" ry="2.6" fill="#fac454" stroke="#8e4a0f" />
                    <path d="M-3 -1Q0 -3 3 -1" stroke="#fff5c3" fill="none" />
                </g>
            </g>)}
    </svg>;
}

export function Hoard({ streak, record_days }: Pick<Rewards, "streak" | "record_days">) {
    const { stage, best, goal, remaining, bonus } = dragonProgress(streak, record_days);
    const level = treasureLevel(streak);
    return <section className="hoard" aria-label={text.title}>
        <div className="hoard__art" role="img" aria-label={text.names[stage] + " · " + text.legend}>
            <Treasure level={level} />
            <div className="hoard__guardian" data-stage={stage}>
                <AdventureArt tile={stage} className="hoard__dragon" />
            </div>
            {level >= 5 && <>
                <Treasure level={level} foreground />
                <Avalanche />
            </>}
        </div>
        <div className="hoard__body">
            <div className="hoard__header">
                <h2>{text.names[stage]}</h2>
                {stage > 0 && <span className="hoard__bonus">{text.permanent} +{bonus}</span>}
            </div>
            <div className="hoard__counts">
                <span>{text.best} <b>{days(best)}</b></span>
                <span>{text.streak} <b>{days(streak)}</b></span>
                <span>{text.treasure} <b>{level}/7</b></span>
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
