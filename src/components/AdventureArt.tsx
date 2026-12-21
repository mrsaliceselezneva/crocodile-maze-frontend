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
    // Небольшой нахлёст между слоями оставляет крылья на земле во время вдоха.
    const chest = height * (facingRight ? .68 : .43);
    return <svg className={className} aria-hidden="true" viewBox={box} overflow="visible">
        <defs>
            <clipPath id={id + "base"}>
                <rect x={x} y={eye ? y + chest : y} width={width} height={eye ? height - chest : height} />
            </clipPath>
            {eye && <clipPath id={id + "top"}>
                <rect x={x} y={y} width={width} height={chest + height * .02} />
            </clipPath>}
            {eye && <clipPath id={id + "eye"}><ellipse rx="15" ry="7" /></clipPath>}
            <image id={id} href={href} width="1254" height="1254" />
        </defs>
        <use href={"#" + id} clipPath={`url(#${id}base)`} />
        {eye && nose && <g className="hoard__wing">
            <use href={"#" + id} clipPath={`url(#${id}top)`} />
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
                {[0, 1, 2].map(n => <path key={n} className="hoard__steam"
                    d="M0 0C-17 -16 -58 -5 -40 -39S-31 -77 -58 -82Q-22 -79 -35 -42C-45 -16 -1 -26 0 0Z" />)}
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
