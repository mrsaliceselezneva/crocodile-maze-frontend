import type { Attack } from "@/components/MonsterCard/monster";

const ink = "#452819";
const light = "#ffe4a8";
const shade = "#ab6937";

const art = {
    DRAIN: (
        <g>
            <path fill="#67274d" d="M32 6C30 18 12 27 12 41a20 20 0 0 0 40 0C52 28 36 18 32 6Z" />
            <path fill="#d74861" stroke="none" d="M32 16Q12 38 18 47Q28 62 44 49Q32 47 32 16Z" />
            <path fill="none" stroke="#ffd0b6" strokeWidth="3" d="M21 43Q19 37 26 31" />
            <path fill="#98efbc" d="m43 2 3 12 11 4-11 3-3 12-4-12-10-3 10-4Z" />
        </g>
    ),
    DAMAGE: (
        <g transform="rotate(-15 32 32)">
            <path d="M13 20 53 21 51 35 43 48H23L12 37 9 28Z" />
            <path fill={shade} stroke="none" d="M20 24h32l-2 11-7 12H30l8-5-7-8-12-2Z" />
            <path d="M43 17q1-8 9-4l3 5-1 10-4 3-6-2Z" />
            <path d="M34 12q2-7 9-4l3 5-1 14-4 4-6-1-2-4Z" />
            <path d="M24 12q2-9 9-6l3 5-1 15-6 4-6-4Z" />
            <path d="M14 23V13q2-7 9-4l3 4-1 13-6 4Z" />
            <path fill="none" stroke={light} strokeWidth="3" d="m18 16 1-4h2m7 1 1-4h3m7 6 1-4h2m7 9 1-4" />
            <path fill="none" strokeWidth="1.5" d="m29 19 3 1m-4 2 3 1m8-3 4 1m-5 2 4 1m7-1 3 1m-4 2 3 1" />
            <path d="M23 47 12 38 8 26l3-7 6-2 14 5q2 8-7 8l-5-1q10 3 11 11" />
            <path fill={light} strokeWidth="1.4" d="m24 22 6 2-1 4-6-1Z" />
            <path fill="none" stroke={light} strokeWidth="3" d="m13 29-1-4 3-4 5 1" />
            <path fill="none" strokeWidth="1.5" d="m15 34 8 8m-3-7 6 7m7-10 5 5m0-4 4 4m1-4 2 2" />
            <path d="m19 45 27-1-1 12-25 2Z" />
            <path fill={shade} d="m21 49 24-1v5l-24 2Z" />
            <path fill={light} d="m30 51 4-4 4 4-4 4Z" />
        </g>
    ),
    DEFENSE: (
        <g>
            <path d="M32 3q9 7 24 8v14q0 23-24 36Q8 48 8 25V11q15-1 24-8Z" />
            <path fill={shade} d="M32 10q8 5 18 6v10q0 16-18 28Q14 42 14 26V16q10-1 18-6Z" />
            <path fill={light} stroke="none" d="M31 12v40Q15 40 15 26v-9q10-1 16-5Z" />
            <path fill="none" strokeWidth="1.5" d="M32 12v40m14-25-9 9m8-3-8 8m-14-4 5 5m-8-13 8 8" />
            <path d="m32 18 10 11-10 13-10-13Z" />
            <path fill={light} stroke="none" d="m32 21-7 8h7Z" />
            <path fill={shade} stroke="none" d="m32 39 7-10h-7Z" />
            <path fill="none" stroke={light} d="M11 25V14l10-2m22 0 10 2v8M17 43l7 8" />
        </g>
    ),
    COLD_DAMAGE: (
        <g>
            {[0, 60, 120, 180, 240, 300].map(angle => (
                <g key={angle} transform={`rotate(${angle} 32 32)`}>
                    <path d="m32 2 3 5-1 6 7-5-1 6-5 5v10h-6V19l-5-5-1-6 7 5-1-6Z" />
                    <path fill={light} stroke="none" d="M32 5v20l-2-7-5-6 6 4Z" />
                </g>
            ))}
            <path fill={shade} d="m32 20 10 6v12l-10 6-10-6V26Z" />
            <path fill={light} d="m32 25 6 7-6 7-6-7Z" />
        </g>
    ),
    POISON: (
        <g>
            <path d="M11 27C5-2 59-2 53 27l-3 7 2 7-10 4-2 9-8 2-9-2-1-9-10-4 2-7Z" />
            <path fill={shade} stroke="none" d="M37 8q18 5 14 20l-3 6 2 6-10 3-2 9-6 2 2-9 9-7 2-16Z" />
            <path fill="none" stroke={light} strokeWidth="3" d="M15 23q1-11 15-13m-13 27 4 2" />
            <path fill={ink} d="M17 25q8 2 12 7-4 8-10 3Zm30 0q-8 2-12 7 4 8 10 3ZM32 36l3 6-3-1-3 1Z" />
            <path fill="none" strokeWidth="1.7" d="m34 6-4 8 5 1-4 6M27 48v6m5-7v8m5-7v6m6-36 4 4m-5-1 2 2" />
            <path d="M14 45q-9 12 0 13 8-1 0-13Zm37-1q-7 10 0 11 7-1 0-11Z" />
        </g>
    ),
    FIRE: (
        <g>
            <path fill={shade} d="M31 3q20 13 13 27 7-3 8-11C68 57 32 70 15 52Q4 40 16 23q-1 9 5 10C18 20 37 18 31 3Z" />
            <path d="M32 57Q12 54 16 36l7 5q-1-12 13-24 4 14-2 22 8 0 15-9 5 21-17 27Z" />
            <path fill={light} strokeWidth="1.5" d="M30 57q-9-8 0-21 0 11 10 8 2 9-10 13Z" />
            <path fill={light} d="M18 18q-6-5 5-12-3 4-1 7ZM48 15l-3-8 6 4Z" />
        </g>
    ),
    HEAL: (
        <g>
            <path d="M32 58C25 51 5 39 5 24 5 9 22 4 32 17 42 4 59 9 59 24 59 39 39 51 32 58Z" />
            <path fill={shade} stroke="none" d="M51 14q15 10-5 30L32 56 21 46q26 0 30-32Z" />
            <path fill="none" stroke={light} strokeWidth="3" d="M10 26q0-12 12-11m17 3 4-3" />
            <path fill="none" strokeWidth="1.5" d="m39 46 12-12M34 46l3-3m-17-2 4 3" />
            <path fill={light} d="M28 20h8v8h8v8h-8v8h-8v-8h-8v-8h8Z" />
        </g>
    ),
};

export default function AttackArt({ effect }: { effect: Attack["effect"] }) {
    return <svg className="attack-art" width="52" height="52" viewBox="0 0 64 64" aria-hidden="true"
        fill="#e2b56e" stroke={ink} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
        {art[effect]}
    </svg>;
}
