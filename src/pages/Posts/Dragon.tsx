import { useQuery, useQueryClient } from "@tanstack/react-query";
import treasures from "@/assets/maze/treasures.png";
import AdventureArt from "@/components/AdventureArt";
import { common } from "@/i18n";
import posts from "@/i18n/ru/posts.json";
import { gameApi, rewardsKey, type Rewards } from "../Game/api";
import { dragonProgress, treasureLevel } from "./dragonProgress";
import "./Dragon.css";

const text = posts.dragon;
const forms = new Intl.PluralRules("ru");
function days(n: number) {
    const form = forms.select(n);
    return n + " " + text.days[form === "one" || form === "few" ? form : "many"];
}

function Treasure({ level }: { level: number }) {
    // Атлас 2 × 4. Оставляем по краям запас, чтобы не было полос от соседнего зала.
    const x = level % 2 ? 446 : 2;
    const y = Math.round(Math.floor(level / 2) * 443.5) + 2;
    return <svg className="hoard__treasure"
        aria-hidden="true" data-level={level}
        viewBox={`${x} ${y} 439 439`} preserveAspectRatio="xMidYMax slice" overflow="hidden">
        <image href={treasures} width="887" height="1774" />
    </svg>;
}

// Две короткие осыпи за цикл. Отражаем траекторию для левой горки.
function Avalanche() {
    return <svg className="hoard__fall" aria-hidden="true" viewBox="0 0 439 439" preserveAspectRatio="xMidYMax slice">
        {[false, true].map(left =>
            <g key={String(left)} transform={left ? "translate(439 0) scale(-1 1)" : undefined}>
                {Array.from({ length: left ? 7 : 12 }, (_, i) => {
                    const x = 394 - (i * 13) % 42;
                    const y = 328 + (i * 17) % 23;
                    const delay = (left ? 12 : 3) + i * .085 + (i % 3) * .1;
                    return <g key={i} transform={`translate(${x} ${y}) scale(${.7 + i % 4 * .12})`}>
                        <g className="hoard__coin" style={{ animationDelay: delay + "s" }}>
                            <ellipse rx="4" ry="2.6" fill="#fac454" stroke="#8e4a0f" />
                            <path d="M-3 -1Q0 -3 3 -1" stroke="#fff5c3" fill="none" />
                        </g>
                    </g>;
                })}
            </g>)}
    </svg>;
}

export function Hoard({ streak, record_days }: Pick<Rewards, "streak" | "record_days">) {
    const { stage, best } = dragonProgress(streak, record_days);
    const level = treasureLevel(streak);
    return <section className="hoard" aria-label={text.title}>
        <div className="hoard__art" role="img" aria-label={text.names[stage] + " · " + text.legend}>
            <Treasure level={level} />
            <div className="hoard__guardian" data-stage={stage}>
                <AdventureArt tile={stage} className="hoard__dragon" />
            </div>
            {level >= 5 && <Avalanche />}
        </div>
        <dl className="hoard__counts">
            <div><dt>{text.best}</dt><dd>{days(best)}</dd></div>
            <div><dt>{text.streak}</dt><dd>{days(streak)}</dd></div>
        </dl>
    </section>;
}

export default function Dragon({ userId }: { userId: number }) {
    const client = useQueryClient();
    // Шапка отвечает за загрузку и ночные обновления общего баланса.
    const { data, isError, refetch } = useQuery({
        queryKey: rewardsKey(userId), enabled: false,
        queryFn: ({ signal }) => gameApi(client, userId).rewards(signal),
    });
    if (data) return <Hoard streak={data.streak} record_days={data.record_days} />;
    if (isError) return <div role="alert" className="maze-error">
        {text.unavailable} <button type="button" className="maze-button" onClick={() => void refetch()}>{common.retry}</button>
    </div>;
    return <p role="status">{common.loading}</p>;
}
