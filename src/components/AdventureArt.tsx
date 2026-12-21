import { useId } from "react";
import dragon from "@/assets/maze/dragon.png";
import hatching from "@/assets/maze/dragon-hatching.png";
import tent from "@/assets/maze/tent-atlas.png";

type Tile = 0 | 1 | 2 | 3 | 4 | "tent";

// Координаты в двух атласах 1254 × 1254. У глаза указаны центр и масштаб.
const poses = [
    { href: hatching, box: [165, 34, 300, 380] },
    { href: hatching, box: [770, 64, 358, 346], eye: [890, 173, 1], nose: [827, 189] },
    { href: dragon, box: [10, 61, 578, 433], eye: [346, 169, .55], nose: [367, 193] },
    { href: dragon, box: [606, 0, 640, 501], eye: [959, 135, .65], nose: [990, 170] },
    { href: dragon, box: [112, 499, 978, 724], eye: [644, 687, .85], nose: [682, 730] },
];

function Guardian({ stage, className }: { stage: Exclude<Tile, "tent">; className?: string }) {
    const id = useId();
    const { href, box: rect, eye, nose } = poses[stage];
    const [x, y, width, height] = rect;
    const box = rect.join(" ");
    const facingRight = stage >= 2;
    // Плавный переход к неподвижным концам крыльев и скорлупе скрывает стык при вдохе.
    const chest = height * (facingRight ? .68 : .43);
    return <svg className={className} aria-hidden="true" viewBox={box} overflow="visible">
        <defs>
            <clipPath id={id + "base"}>
                <rect x={x} y={eye ? y + chest : y} width={width} height={eye ? height - chest : height} />
            </clipPath>
            {eye && <>
                <linearGradient id={id + "join"} gradientUnits="userSpaceOnUse"
                    x1="0" x2="0" y1={y + chest + height * .02} y2={y + chest + height * .13}>
                    <stop stopColor="white" />
                    <stop offset="1" stopColor="white" stopOpacity="0" />
                </linearGradient>
                <mask id={id + "top"} maskUnits="userSpaceOnUse" x={x} y={y} width={width} height={height}>
                    <rect x={x} y={y} width={width} height={height} fill={`url(#${id}join)`} />
                </mask>
            </>}
            {eye && <clipPath id={id + "eye"}><ellipse rx="15" ry="7" /></clipPath>}
            {stage === 4 && <radialGradient id={id + "heat"}>
                <stop stopColor="#ffdc60" />
                <stop offset=".38" stopColor="#ff6500" stopOpacity=".95" />
                <stop offset=".7" stopColor="#ed3100" stopOpacity=".58" />
                <stop offset="1" stopColor="#ff3900" stopOpacity="0" />
            </radialGradient>}
            <image id={id} href={href} width="1254" height="1254" />
        </defs>
        <use className={stage === 0 ? "hoard__egg" : undefined} href={"#" + id} clipPath={`url(#${id}base)`} />
        {eye && nose && <g className="hoard__wing">
            <use href={"#" + id} mask={`url(#${id}top)`} />
            {stage === 4 && <g className="hoard__fire">
                {/* Жар поднимается от груди к горлу по швам золотых пластин. */}
                <ellipse cx="624" cy="904" rx="83" ry="139" opacity=".65" fill={`url(#${id}heat)`} />
                <g className="hoard__embers" fill="none" stroke="#fff2a1" strokeWidth="3" strokeLinecap="round">
                    <path d="M600 958Q615 979 633 989L639 983M607 927Q625 937 643 949Q653 938 665 925M643 949L645 935" />
                    <path d="M591 865Q601 883 625 895L644 909L657 885M644 908L641 884M601 851L640 872L647 855" />
                    <path d="M576 815L604 826L628 839L632 824M612 812L585 800L572 790" />
                </g>
            </g>}
            <g transform={`translate(${eye[0]} ${eye[1]}) rotate(${facingRight ? 39 : -21}) scale(${eye[2]})`}>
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
            <g transform={`translate(${nose.join(" ")}) scale(${facingRight ? -eye[2] : eye[2]} ${eye[2]})`}>
                <path className="hoard__steam" d="M0 0C-26 13 -81 -9 -52 -47S-42 -82 -65 -95C-8 -90 -27 -59 -38 -39S-8 -25 0 0Z" />
                <path className="hoard__steam" d="M0 0C-26 -21 -58 -4 -68 -39S-94 -96 -113 -74C-89 -119 -53 -82 -48 -53S-4 -32 0 0Z" />
                <path className="hoard__steam" d="M0 0C-17 -16 -58 -5 -40 -39S-31 -77 -58 -82Q-22 -79 -35 -42C-45 -16 -1 -26 0 0Z" />
            </g>
        </g>}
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
