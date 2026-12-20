import { useMemo } from "react";
import Icon from "@/components/Controls/Icon";
import { mazes, monsters } from "@/i18n";
import text from "@/i18n/ru/game.json";
import { coordinates, corridors, point, type Encounter, type Run } from "./model";

function Meeting({ enemy }: { enemy: Encounter }) {
    return <section className="game-panel game-encounter">
        <h3><Icon name="beast" /> {enemy.name}</h3>
        <div className="game-stats">
            <span title={monsters.fields.health}><Icon name="heart" /> {enemy.health}</span>
            <span title={monsters.fields.defense}><Icon name="shield" /> {enemy.defense}</span>
            <span title={monsters.fields.coins}><Icon name="coin" /> {enemy.coins}</span>
        </div>
        {enemy.attacks.map((action, i) => <p key={i}>
            <strong>{monsters.effects[action.effect]} · {action.value}</strong>
            <span className="game-note"> · {monsters.fields.speed} {action.speed}</span>
            {action.description && <span className="game-action">{action.description}</span>}
        </p>)}
        {enemy.drop_item_name && <p><Icon name="treasure" /> {enemy.drop_item_available
            ? `${enemy.drop_item_name} · ${enemy.drop_chance}%` : mazes.dropUnavailable}</p>}
    </section>;
}

export default function TravelLog({ run }: { run: Run }) {
    const { width, height, position, checkpoint, visited } = run;
    const { x, y } = point(position, width);
    const start = point(visited[0], width);
    const camp = checkpoint === null ? null : point(checkpoint, width);
    const path = useMemo(() => corridors(run), [run]);
    // На большой карте показываем окрестности игрока, чтобы проходы оставались различимы.
    const span = Math.min(15, Math.max(5, width, height));
    const left = Math.max(0, Math.min(x - Math.floor(span / 2), width - span));
    const bottom = Math.max(0, Math.min(y - Math.floor(span / 2), height - span));
    return <>
        {run.encounter && <Meeting enemy={run.encounter} />}
        <section className="game-panel travel-log">
            <div className="game-stats">
                <span>{text.moves} <strong>{run.moves}</strong></span>
                <span title={text.position}><Icon name="square" /> {coordinates(position, width)}</span>
            </div>
            <svg className="travel-map" role="img" aria-label={text.map}
                viewBox={`${left - .5} ${-bottom - Math.min(height, span) + .5} ${Math.min(width, span)} ${Math.min(height, span)}`}>
                <path d={path} fill="none" stroke="#90af7d" strokeWidth=".38" strokeLinecap="round" />
                <circle cx={start.x} cy={-start.y} r=".29" fill="#ec665c" />
                {camp && <circle cx={camp.x} cy={-camp.y} r=".27" fill="#56c481" />}
                <circle cx={x} cy={-y} r=".29" fill={run.finished_at ? "#ef5245" : "#ffd68c"} stroke="#fff9e2" strokeWidth=".08" />
            </svg>
            <p className="game-note">{text.explored} · {visited.length} / {width * height}</p>
            {checkpoint !== null && <span className="game-camp"><Icon name="camp" /> {text.camp} · {coordinates(checkpoint, width)}</span>}
        </section>
    </>;
}
