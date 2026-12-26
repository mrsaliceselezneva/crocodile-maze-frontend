import remains from "@/assets/maze/fallen-adventurer.webp";
import footprint from "@/assets/maze/monster-track.webp";
import labels from "@/i18n/ru/traces.json";
import game from "@/i18n/ru/game.json";
import { relativeDirection, type Direction, type Run } from "./model";
import "./Traces.css";

export function Remains() {
    return <img className="game-remains" src={remains} alt={labels.bones} draggable={false} />;
}

// Координаты на полу карточки. У дальнего края шаги короче, а отпечатки меньше.
type Step = [x: number, y: number, width: number, angle: number];
const forward: Step[] = [[-10, 20, 46, -8], [22, 55, 57, 7], [-22, 97, 70, -7]];
const sideways: Step[] = [[-42, 96, 68, 76], [29, 66, 60, 57], [90, 71, 55, 74], [145, 36, 45, 54]];
const besideBones: Step[] = [[-63, 95, 62, 75], [0, 60, 53, 56], [59, 57, 46, 75]];
const crossing: Record<Direction, Step[]> = {
    UP: [[-13, 17, 39, -7], [17, 43, 42, 6]],
    RIGHT: [[61, 75, 43, 77], [105, 47, 42, 60]],
    DOWN: [[-16, 79, 45, 187], [16, 108, 46, 173]],
    LEFT: [[-61, 75, 43, -77], [-105, 47, 42, -60]],
};

function Trail({ direction, age, multiple, fallen }: {
    direction: Direction; age: number; multiple: boolean; fallen: boolean;
}) {
    const side = direction === "RIGHT" || direction === "LEFT";
    const horizontal = fallen ? besideBones : sideways;
    const steps = multiple ? crossing[direction] : side ? horizontal : forward;
    const across = fallen && multiple ? .76 : 1;
    const scale = !multiple && direction === "LEFT" ? -1 : across;
    const turn = !multiple && direction === "DOWN" ? 180 : 0;
    return <g data-trail={direction} opacity={Math.max(.67, 1 - (age - 1) * .11)}
        transform={`translate(${fallen ? 260 : 180} 0) scale(${scale} 1)`}>
        {steps.map(([x, y, width, angle]) => <image key={x} href={footprint}
            x={-width / 2} y={-width / 2} width={width} height={width}
            transform={`translate(${x} ${y}) scale(1 .79) rotate(${angle + turn})`} />)}
    </g>;
}

export default function Traces({ run }: { run: Run }) {
    const tracks = run.tracks?.map(({ direction, age }) => ({
        direction: relativeDirection(direction, run.facing), age,
    }));
    return <>
        {run.fallen && <Remains />}
        {!!tracks?.length && <svg className="game-tracks" viewBox="0 0 360 128" role="img"
            aria-label={tracks.map(({ direction, age }) =>
                [age === 1 ? labels.fresh : labels.old, game.directions[direction]].join(" · ")
            ).join(", ")}>
            {tracks.map(track => <Trail key={track.direction} {...track}
                multiple={tracks.length > 1} fallen={!!run.fallen} />)}
        </svg>}
    </>;
}
