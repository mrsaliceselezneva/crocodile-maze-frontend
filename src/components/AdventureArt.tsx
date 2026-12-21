import { useId } from "react";
import dragon from "@/assets/maze/dragon.png";
import tent from "@/assets/maze/tent-atlas.png";

type Tile = 0 | 1 | 2 | 3 | 4 | "tent";

// Координаты в атласе. Голова неподвижна, на вдохе поднимается только крыло за ней.
const poses = [
    { box: [165, 34, 300, 380] },
    { box: [770, 64, 358, 346], eye: [890, 173, 1], nose: [827, 189],
        wing: "M975 210L1000 94H1120V270L1058 215L992 248Z" },
    { box: [34, 480, 567, 282], eye: [137, 690, 1.1], nose: [72, 725],
        wing: "M244 545V490H597V702L470 680L334 624L246 631L280 590Z" },
    { box: [625, 428, 620, 352], eye: [761, 690, 1.1], nose: [687, 728],
        wing: "M753 599V438H1238V699L1091 644L1000 568L861 564L782 612Z" },
    { box: [5, 796, 755, 432], eye: [205, 1107, 1.55], nose: [85, 1164],
        wing: "M190 957L134 995V810H760V1146L608 1080L474 959L309 930Z" },
];

function Guardian({ stage, className }: { stage: Exclude<Tile, "tent">; className?: string }) {
    const id = useId();
    const { box: rect, eye, nose, wing } = poses[stage];
    const [x, y, width, height] = rect;
    const box = rect.join(" ");
    return <svg className={className} aria-hidden="true" viewBox={box} overflow="visible">
        <defs>
            {wing && <clipPath id={id + "wing"}><path d={wing} /></clipPath>}
            {eye && <clipPath id={id + "eye"}><ellipse rx="15" ry="7" /></clipPath>}
            <image id={id} href={dragon} width="1254" height="1254" />
        </defs>
        <svg x={x} y={y} width={width} height={height} viewBox={box} overflow="hidden">
            <use href={"#" + id} />
            {wing && <g className="hoard__wing">
                <use href={"#" + id} clipPath={`url(#${id}wing)`} />
            </g>}
        </svg>
        {eye && nose && <>
            <g transform={`translate(${eye[0]} ${eye[1]}) rotate(-21) scale(${eye[2]})`}>
                <g clipPath={`url(#${id}eye)`}>
                    <ellipse rx="12" ry="5" fill="#ffb521" />
                    <path d="M0 -6Q4 0 0 6Q-4 0 0 -6" fill="#29150a" />
                    <circle cx="-3" cy="-2" r="1.8" fill="#fffada" />
                    <g className="hoard__lid">
                        <path d="M-17 -12H17V-1Q6 16 -17 1Z" fill="#293521" stroke="#1b130a" strokeWidth="3" />
                        <path d="M-13 0Q5 8 15 -3" fill="none" stroke="#8a923c" strokeWidth="2" />
                    </g>
                </g>
            </g>
            <g transform={`translate(${nose.join(" ")}) scale(${eye[2]})`}>
                {[0, 1, 2].map(n => <path key={n} className="hoard__steam"
                    d="M0 0C-17 -16 -58 -5 -40 -39S-31 -77 -58 -82Q-22 -79 -35 -42C-45 -16 -1 -26 0 0Z" />)}
            </g>
        </>}
    </svg>;
}

export default function AdventureArt({ tile, className }: { tile: Tile; className?: string }) {
    if (tile !== "tent") return <Guardian stage={tile} className={className} />;
    return <svg className={className} aria-hidden="true" viewBox="0 0 504 504">
        <svg width="504" height="504" overflow="hidden" viewBox="1032 520 504 504">
            <image href={tent} width="1536" height="1024" />
        </svg>
    </svg>;
}
