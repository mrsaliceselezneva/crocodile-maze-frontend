import footprint from "@/assets/maze/monster-track.webp";
import labels from "@/i18n/ru/traces.json";
import game from "@/i18n/ru/game.json";
import { relativeDirection, type Direction, type Run } from "./model";
import "./Traces.css";

export function Remains() {
    return <svg className="game-remains" viewBox="0 0 142 84" role="img" aria-label={labels.bones}>
        <title>{labels.bones}</title>
        <ellipse cx="70" cy="61" rx="66" ry="17" fill="#100b07" opacity=".75" />
        <g stroke="#281e17" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
            <path fill="#858883" d="M37 70 111 53 130 55 113 61 39 75Z" />
            <path fill="none" stroke="#ded4a9" d="m51 69 67-13" />
            <path fill="#a07439" d="m8 76 25-6-4-10 5-2 10 20-6 2-3-7-25 7Z" />
            <path fill="#9d8662" d="m46 32 19 13 25 4-5 8-26-8-16-9Z" />
            <path fill="#d4b87d" d="M22 42 17 58 50 62 54 57 25 54 32 43ZM48 29 66 16 81 24 83 21 66 10 43 23Z" />
            <path fill="#e1c592" d="M77 46Q69 33 82 32L89 40 95 39 97 55 88 60 81 56Z" />
            <path fill="#362b20" d="m78 40 7 4-5 3Zm9 14 2-7 4 5Z" />
            <path fill="#e5ce9c" d="M90 41 110 17 132 32 129 36 111 24 96 47ZM95 51 115 42 133 61 128 65 113 50 97 57Z" />
            <path fill="#e6cc98" d="m126 34 8-6 6 3-10 9Zm0 29 6-5 8 7-5 2Z" />
            <g transform="rotate(17 58 42)" fill="none">
                {[44, 51, 58, 65, 72].map((x,i) => <g key={x}>
                    <path d={`M${x} 44q-8 -15 3 ${-21+i*2} M${x} 44q-5 13 3 ${18-i*2}`} strokeWidth="6" />
                    <path d={`M${x} 44q-8 -15 3 ${-21+i*2} M${x} 44q-5 13 3 ${18-i*2}`} stroke="#e2c998" strokeWidth="3" />
                </g>)}
                <path d="M41 43h32" stroke="#9e845c" strokeWidth="4" />
            </g>
            <g transform="rotate(-22 28 31)">
                <path fill="#e7d19f" d="M7 25Q5 7 25 6 44 5 45 24L43 36 37 39 35 48 19 48 17 39 10 36Z" />
                <path fill="#291f1a" d="M12 24Q17 22 24 26 25 34 17 34 12 33 12 24ZM41 24Q35 22 29 26 28 34 36 34 41 33 41 24ZM26 32l-3 6h7Z" />
                <path fill="none" d="M19 41h16m-12-1v6m5-6v7m4-7v6M20 7l4 6-4 3 4 4" />
                <path fill="#fff3ca" stroke="none" d="M10 22Q11 11 19 11L16 20Z" />
            </g>
        </g>
    </svg>;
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
