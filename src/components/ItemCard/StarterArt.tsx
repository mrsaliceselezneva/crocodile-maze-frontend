import { useId } from "react";

function Crystal() {
    return (
        <g>
            <path fill="#659684" d="M-19 0-7-11H6L20 0 6 11H-7Z" />
            <path fill="#a3cbb0" stroke="none" d="M-17 0-7-10H6L17 0 5-4H-7Z" />
            <path fill="#385e58" stroke="none" d="M-17 0-7 10H6L17 0 5 4H-7Z" />
            <path fill="#d3ecd1" stroke="none" d="M-7-10H6L2-4H-6ZM-6-4 2-4-3 4H-7Z" />
            <path fill="none" stroke="#f1f3cf" strokeWidth="1.3" d="M-14-2-7-9H4" />
        </g>
    );
}

function Blade({ dagger = false }: { dagger?: boolean }) {
    return (
        <g transform={dagger ? "rotate(50 48 48)" : "rotate(35 48 48)"}>
            {dagger ? (
                <>
                    <path fill="#82908b" d="M41 57Q31 27 56 1q-6 21 3 39l-5 16Z" />
                    <path fill="#d1d6c1" stroke="none" d="M42 54Q33 28 54 5 43 26 49 48Z" />
                    <path fill="#52625e" stroke="none" d="M50 47q-4-19 2-31-1 13 5 24l-4 13Z" />
                    <path fill="none" stroke="#fff4cc" d="M40 43q-2-15 7-28" />
                </>
            ) : (
                <>
                    <path fill="#899790" d="M41 62 40 20 48-3l8 23-1 42Z" />
                    <path fill="#ced4be" stroke="none" d="M42 60 41 20 48 1v50Z" />
                    <path fill="#5b6b65" stroke="none" d="m49 5 4 17-1 37-3-7Z" />
                    <path fill="none" stroke="#f5edce" d="M42 44V21l5-16m1 19v27" />
                </>
            )}
            <g transform={dagger ? "translate(0 -5)" : undefined}>
                <path fill="#865435" d="M43 64h10v28H43z" />
                <path fill="none" stroke="#c49c71" strokeWidth="3" d="m44 73 8-4m-8 10 8-4m-8 10 8-4" />
                <path fill="#b5894e" d="m40 89 8-3 8 3-2 7-6 4-6-4ZM25 54l21 5 2-3 2 3 21-5-2 7-16 5-5 4-5-4-16-5Z" />
                <path fill="none" stroke="#f3d996" strokeWidth="2.6" d="m28 56 16 5m9 0 14-4M43 91l5-2 4 1" />
                <path fill="#7fa38c" d="m48 55 6 7-6 5-6-5Z" />
            </g>
        </g>
    );
}

function Axe() {
    return (
        <g transform="rotate(26 48 48)">
            <path fill="#93623e" d="M37 3h12l-1 27c-1 21-10 38-5 62l-14 3c-3-33 10-45 8-92Z" />
            <path fill="none" stroke="#d6af78" strokeWidth="3" d="M40 9c2 41-9 49-9 80" />
            <path fill="#62432f" d="m29 64 14-2-2 23-12 3Z" />
            <path fill="none" stroke="#b48b60" strokeWidth="3" d="m30 71 11-4m-11 11 10-4m-10 11 10-4" />
            <path fill="#aa8854" d="M28 10h16l6 3-1 16-12 4-9-3Zm0 77 14-3 1 7-15 3Z" />
            <path fill="#768883" d="m31 12 16 1Q64 18 73 3q18 23-3 51-5-24-25-24l-14-2Z" />
            <path fill="#aebba9" stroke="none" d="m33 14 15 1q12 4 22-4l-3 10-20 1-14 4Z" />
            <path fill="#d2d6c4" d="M73 3q18 23-3 51l-5-13q12-14 3-32Z" />
            <path fill="none" stroke="#fff1cd" d="M74 8q9 16-1 36M34 14l9 1" />
            <path fill="#c19d5e" d="m46 10 6 1-2 22-6-1Z" />
        </g>
    );
}

function Staff() {
    return (
        <g>
            <path fill="#987348" d="m8 76 35-5 30-23 27-4 21-14 9-15 23-8-14 13-7 15 16 2 13-6-8 12-29-1-21 10-27 4-30 22-37 6Z" />
            <path stroke="#e1c28a" strokeWidth="3" fill="none" d="m10 78 34-5 30-23 27-4 21-14 10-16 13-5" />
            <g transform="translate(152 21) rotate(-23)">
                <Crystal />
            </g>
            <path fill="#b18c57" d="m122 30 12-9 14-1-12 9 12 8 13-6-9 10-25-2Z" />
            <path stroke="#ebcf92" fill="none" d="m124 32 11-10 8-1m-5 13 10 5 7-2" />
            <path fill="#ceaa68" d="m111 33 11-7 9 16-12 6ZM6 75l9-1 1 10-9 2-4-4Z" />
            <path stroke="#eed9a4" strokeWidth="3" d="m111 34 8 14m-3-17 8 14m-3-17 8 14" />
            <path stroke="#745036" strokeWidth="4" d="m51 68 5 7m1-12 5 7m1-11 5 7m1-12 5 7" />
        </g>
    );
}

function Potion({ mana = false }: { mana?: boolean }) {
    const id = useId();
    return (
        <g transform="rotate(12 48 48)">
            <defs>
                <radialGradient id={id} cx=".38" cy=".28" r=".75">
                    <stop stopColor={mana ? "#7ce6ff" : "#f58056"} />
                    <stop offset=".62" stopColor={mana ? "#3685dc" : "#c04936"} />
                    <stop offset="1" stopColor={mana ? "#244693" : "#732c29"} />
                </radialGradient>
            </defs>
            <path fill="#aa7950" d="M36 5h24l-3 17H39Z" />
            <path stroke="#dcb883" d="M39 7h17" />
            <path fill="#97b1a3" fillOpacity=".28" stroke="#ccc8a6"
                d="M38 18h20v14a30 30 0 1 1-20 0Z" />
            <path fill={`url(#${id})`} stroke={mana ? "#7ddaff" : "#e7a573"} d="M22 56q12-6 26-2t26-3a27 27 0 1 1-52 5Z" />
            {mana && <path fill="#d0f7ff" stroke="none" d="M48 54q1 10 11 12-10 2-11 13-2-11-11-13 9-2 11-12Z" />}
            <path fill="none" stroke="#f9edce" strokeWidth="4" d="M27 48q3-7 12-10m-13 22q0 3 2 7" />
            <path fill="none" stroke="#ead7af" d="M63 40q9 8 11 18M34 81q13 8 25 2" />
            <path fill="#ab8956" d="M32 13h32v10H32z" />
            <path stroke="#f1d8a2" strokeWidth="3" d="M35 16h22" />
            <path fill="none" stroke="#cead73" strokeWidth="3" d="m37 28 21-2 12 12M37 25l23 5 6 13" />
            <path fill="#c9a767" d="m69 34 7 7-6 9-7-8Z" />
            <circle fill="#ffd599" stroke="none" cx="39" cy="61" r="2.8" />
        </g>
    );
}

function Armor() {
    return (
        <g>
            <path fill="#774831" d="M32 9q16 12 32 0l17 15-10 39 7 18-30 9-30-9 7-18-10-39Z" />
            <path fill="#a67048" d="M19 24q29 18 58 0l-4 22-25 12-25-12Z" />
            <path fill="#754933" stroke="none" d="M48 36q15 0 27-8l-3 17-24 11Z" />
            <path fill="#553827" d="M33 8q15 8 30 0l3 9-18 15-18-15Z" />
            <path stroke="#dfb979" strokeWidth="3" fill="none" d="m31 16 17 14 17-14M24 50l24 12 24-12" />
            {[false, true].map(mirror => (
                <g key={String(mirror)} transform={mirror ? "translate(96) scale(-1 1)" : undefined}>
                    <path fill="#96603c" d="M33 10 14 17 5 38l19 6 11-22Z" />
                    <path fill="#bc8755" d="M33 10 14 17 9 29l19 5 7-12Z" />
                    <path fill="none" stroke="#ecc78e" d="m13 26 4-7 12-5m-6 63 18 6" />
                    <circle cx="23" cy="25" r="3" fill="#e1b467" />
                </g>
            ))}
            <path fill="#50392b" d="M24 60q24 8 48 0l1 11q-25 8-50 0Z" />
            <path fill="#c69e61" d="M39 62h18v15H39Z" />
            <path fill="#6a4e39" d="M44 67h8v5h-8Z" />
            <path stroke="#edd09b" d="M41 65h13M43 40l10 5m-10 0 10-5" />
        </g>
    );
}

function Bow() {
    return (
        <g transform="rotate(-9 90 48)">
            <path stroke="#e9daae" fill="none" d="M10 58 90 89 170 58" />
            {[false, true].map(mirror => (
                <g key={String(mirror)} transform={mirror ? "translate(180) scale(-1 1)" : undefined}>
                    <path fill="#95643e" d="M90 35C39 10 34 68 6 50c15 32 40-24 84-3Z" />
                    <path fill="none" stroke="#f0c482" strokeWidth="3" d="M10 54c20 13 40-37 74-18" />
                    <path fill="#bd9252" d="m6 48 11 6-4 7-7-5-3-7ZM64 28l7 1-3 15-8-3Z" />
                    <path fill="#a2c39a" d="m50 37 10-6-4 9-9 4Z" />
                    <path fill="#c69d60" d="m72 29 6 2-3 15-6-2Z" />
                    <path stroke="#f4dd97" d="m74 31-2 10M8 52l5 3" />
                </g>
            ))}
            <path fill="#69402c" d="M78 32q12 4 24 0l3 14q-15-3-30 0Z" />
            <path fill="none" stroke="#c99f70" strokeWidth="3" d="m81 35-2 8m8-7-2 6m8-6-2 6m8-7-2 7" />
            <path fill="#aa5a3d" d="M90 69 81 83v9l9-6 9 6v-9Z" />
            <path stroke="#e99c65" d="m84 85 5-6m7 6-5-6" />
            <path fill="#e1c082" d="M88 18h4v70h-4Z" />
            <path fill="#99afa1" d="M90 3 80 24l10-4 10 4Z" />
            <path fill="#f3f1cc" stroke="none" d="m90 8-7 14 7-3Z" />
        </g>
    );
}

const illustrations = {
    sword: <Blade />, dagger: <Blade dagger />, axe: <Axe />, staff: <Staff />,
    potion: <Potion />, mana_potion: <Potion mana />, armor: <Armor />, bow: <Bow />,
};

export default function StarterArt({ name, viewBox }: { name: string; viewBox: string }) {
    if (!Object.prototype.hasOwnProperty.call(illustrations, name)) return null;
    return (
        <svg className="item-art" viewBox={name === "staff" || name === "bow" ? "0 0 180 96" : viewBox}
            stroke="#2b271f" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {illustrations[name as keyof typeof illustrations]}
        </svg>
    );
}
