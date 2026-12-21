import { useState } from "react";
import type { GameMonster } from "./monster";
import "./MonsterArt.css";

type Props = Pick<GameMonster, "kind" | "intelligence"> & { image: string | null };

function Mimic() {
    return (
        <g>
            <path fill="#823344" d="M12 32q2 15-2 30h76q-7-21-5-36Z"/>
            <path fill="#341d2b" stroke="none" d="M16 36q5 11 0 24h64q-6-12-4-31Z"/>
            <path fill="#fff1cd" d="M11 57 16 46l5 11 6-11 6 11 6-8 6 10h13l5-10 5 8 4-11 5 9 2-14 6 16Z"/>
            <path fill="#9c5230" d="M10 58h76l-3 23H13Z"/>
            <path fill="#693925" stroke="none" d="M12 61h72l-1 8H13Z"/>
            <path fill="none" stroke="#df9250" strokeWidth="2" d="M27 72h13m-9 4h6m29-3h4"/>
            <path fill="#d09948" d="M9 57h78v7h-3l-1 13h2v6H11v-6h2l-1-13H9Zm14 7 1 13h48l1-13Z" fillRule="evenodd"/>
            <path stroke="#ffe59a" d="M13 60h22m-19 6 1 7m-2 7h15"/>
            <path fill="#ecc06b" d="m34 60 4-4h12l4 4v13l-10 7-10-7Z"/>
            <path fill="#302025" stroke="none" d="M42 67a4 4 0 1 1 4 0l1 5h-6Z"/>
            <path fill="#df5062" d="M37 55c5-12 21-13 27 1 5 11 2 22 12 22 6 0 10-3 14-9 5 14-4 23-19 22-18-1-18-19-23-30-2-5-6-6-11-6Z"/>
            <path fill="none" stroke="#952b49" d="M49 51c9 3 8 23 16 29"/>
            <path fill="none" stroke="#ff9890" strokeWidth="3" d="M53 51q6 4 8 12m14 21q7 1 11-4"/>
            <g className="monster-art__lid">
                <g transform="rotate(-6 48 32)">
                    <path fill="#fff1cd" d="M12 31h72l-7 15-5-11-8 17-5-15-6 7-5-9-6 10-5-8-7 16-6-18-5 10Z"/>
                    <path fill="#b46a38" d="M10 34v-6Q10 10 25 9h46q15 1 15 19v6Z"/>
                    <path stroke="#75412b" fill="none" d="M17 19h62M20 27h56"/>
                    <path stroke="#eb9c4c" strokeWidth="2" d="M30 14h26m5 0h6M41 23h10"/>
                    <path fill="#d69c47" d="M9 31h78v6H9ZM11 31Q9 8 25 8h7q-11 4-10 23Zm74 0Q87 8 71 8h-7q11 4 10 23Z"/>
                    <path fill="none" stroke="#ffe09b" d="M15 22q1-8 8-10m54 2 3 5M13 34h10m54 0h6"/>
                    <path fill="#ffb331" strokeWidth="3" d="M23 18q-4 23 21 12ZM73 18q4 23-21 12Z"/>
                    <path fill="#25181b" stroke="none" d="m30 23 7 3-3 8-3-1Zm36 0-7 3 3 8 3-1Z"/>
                    <path stroke="#fff1a7" d="M27 25v2m42-2v2"/>
                    <path fill="#fac762" d="m42 31 6-5 6 5-1 6H43Z"/>
                    <path stroke="#654125" strokeWidth="3" d="M16 27h.1m32 5h.1M80 27h.1"/>
                </g>
            </g>
        </g>
    );
}

function Golem() {
    return (
        <g>
            <path fill="#566268" d="M22 72 33 60h30l11 12 3 12-6 4H52l-4-14-4 14H24l-5-4Z"/>
            <path fill="#8a9791" d="m22 75 13-2 4 5-1 10H22l-5-6Zm51-1-12-1-5 7 3 8h15l5-6Z"/>
            <path fill="#667476" d="m20 43 12-11 34 1 11 12-15 24-14 6-17-6Z"/>
            <path fill="#a2aaa0" d="m20 47 7-14h43l6 15-15 10-13 6-16-6Z"/>
            <path fill="#748789" stroke="none" d="m27 48 17 2 4 11-15-5Zm42-6-17 8-4 11 11-5Z"/>
            <path fill="#62c7a6" d="m48 48 8 8-8 12-8-12Z"/>
            <path fill="#ceffc3" stroke="none" d="m48 50 1 8-1 6-6-8Z"/>
            <path fill="#8b9992" d="m28 22 7-10 23-1 11 12-4 18-11 6H40l-9-6Z"/>
            <path fill="#5a696d" d="m30 25 18 2 19-4-2 12-13 3H40l-9-3Z"/>
            <path fill="#ffcc57" strokeWidth="2" d="m34 27 11 3-2 5-8-2Zm28 0-11 3 2 5 8-2Z"/>
            <path fill="#bcc5b8" d="m26 24 6-10 28-2 10 10-23 7Z"/>
            <path fill="#81958c" stroke="none" d="m58 14 9 8-19 5-4-5Z"/>
            <path fill="none" strokeWidth="2" d="m54 14-6 6 4 2-1 4M43 42h10"/>
            <g className="monster-art__shoulders">
                {["", "translate(96 0) scale(-1 1)"].map(transform => (
                    <g key={transform} transform={transform}>
                        <path fill="#586366" d="m11 37 10-6 9 14-5 20-16-2Z"/>
                        <path fill="#8c9a96" d="m4 49 3-14 12-8 10 3 5 15-6 9-18 2Z"/>
                        <path fill="#bdc7ba" stroke="none" d="m9 36 11-7 7 3-5 8-15 6Z"/>
                        <path fill="#596b6a" stroke="none" d="m23 41 5-8 4 12-6 7-15 2Z"/>
                        <path fill="#889591" d="m4 63 8-8 14 1 7 8-4 10-9 5-13-3Z"/>
                        <path fill="#b9c3b9" stroke="none" d="m7 63 6-6 12 1-4 5-12 5Z"/>
                        <path fill="none" strokeWidth="2" d="m13 78-2-8m8 9-2-9m14-4-7-2-3 6 7 4"/>
                    </g>
                ))}
                <path d="m88 46-5 2-3-4-4 3m-54 32 6-2m39 2 3 2" fill="none" stroke="#525e60" strokeWidth="2"/>
                <path fill="#719c4b" d="M5 38q-1-8 7-8 2-8 11-5 10 0 9 8l-5 1q0 12-6 4l-2-5-5 3Z"/>
                <path fill="#b0cc71" d="M68 35q4-7 10-6l9 5-2 6-6-4-5 4Z"/>
                <path fill="none" stroke="#c1df82" strokeWidth="2.5" d="m11 32 5-2"/>
            </g>
            <path fill="#68914f" d="M28 20q0-9 10-9 5-8 15-3 9-4 12 6l-9 1q-6 5-12 0l-6 2-2 7-5-5Z"/>
            <path fill="none" stroke="#c1df82" strokeWidth="2.5" d="m40 12 5-2m4 1 3 1"/>
        </g>
    );
}

function Bat() {
    return (
        <g transform="translate(48 48) rotate(-5) scale(.96) translate(-48 -48)">
            {["", "translate(96 0) scale(-1 1)"].map(transform => (
                <g key={transform} transform={transform}>
                    <g className="monster-art__wing">
                        <path fill="#9e5576" d="M37 50Q28 22 3 15q14 18 2 50 13-9 19 6 8-7 18 8Z"/>
                        <path fill="#683d63" stroke="none" d="M14 34 8 61q8-11 13-12l3 19 7-13 9 21-4-23Z"/>
                        <path fill="none" stroke="#382739" strokeWidth="2" d="M10 24q14 12 14 46m6-29 1 25"/>
                        <path fill="#5b547e" d="M39 59Q27 32 7 22l-4-7q13 2 22 10l-1-8 9 18 8 16Z"/>
                        <path stroke="#b899c4" fill="none" strokeWidth="2" d="M10 19q8 3 12 8"/>
                    </g>
                </g>
            ))}
            <path fill="#d69665" d="M38 73 32 84l7-1 2 6 6-14Zm20 0 6 11-7-1-2 6-6-14Z"/>
            <path fill="#4a4264" d="M32 50q-1 27 16 31 16-5 16-31Z"/>
            <path fill="#9483ad" stroke="none" d="M37 56q2 15 11 19 8-6 10-19Z"/>
            <path fill="#635c8b" d="m27 48 3-9q-8-10 1-30 9 6 11 20l5-5v5l8-5-1 6q4-16 13-21 7 19-1 31l4 9-4-1 3 8-6-1q-14 16-30 0l-7 2 4-9Z"/>
            <path fill="#d48295" stroke="none" d="M32 17q-4 12 1 19l5-5Zm33 0q4 12-1 19l-5-5Z"/>
            <path fill="#433954" stroke="none" d="m30 42 17 4-3 6-10-1Zm36 0-17 4 3 6 10-1Z"/>
            <path fill="#ffca59" d="M34 38q-3 17 11 6Zm28 0q3 17-11 6Z"/>
            <path stroke="#fff1ac" strokeWidth="2" d="M36 42v1m23-1v1"/>
            <path fill="#392436" d="M38 52q10 3 20 0-10 17-20 0Z"/>
            <path fill="#fff1d2" strokeWidth="1.5" d="m38 51 3 10 5-8Zm20 0-3 10-5-8Z"/>
            <path fill="#ec8597" strokeWidth="1.8" d="M43 48q5-3 10 0l-5 5Z"/>
            <path fill="none" stroke="#baabd7" strokeWidth="2" d="m41 35 5-2m2 3 4-2"/>
        </g>
    );
}

function Sorcerer() {
    return (
        <g>
            <path fill="#423c67" d="M37 43q-14 3-21 17l-9 5 4 20 18-3q14 11 40 4L58 48Z"/>
            <path fill="#8176ab" d="M27 42q-10 3-13 13L4 69q3 10 16 11l14-25Zm19 10q5 14 24 20l5-16-18-15Z"/>
            <path fill="#e1ae55" d="m8 63 17 10-5 7Q5 79 4 69Zm61-11 7 3-5 18-7-3Z"/>
            <path fill="#655c91" d="M29 46h24q2 21 15 37-21 12-52 2 10-16 13-39Z"/>
            <path fill="#383550" stroke="none" d="M40 56 28 86l-9-2 12-27Zm0 0 11 31 14-4-13-24Z"/>
            <path fill="#dbb262" d="m39 55-6 33 8-7 8 7-5-33Z"/>
            <path fill="#7666a4" d="M15 38q3-24 21-32 21 1 32 20l-11-3 7 15-3 11-21 11-23-8Z"/>
            <path fill="#a497ca" stroke="none" d="M17 37Q21 15 36 8l13 3-14 3-9 8Z"/>
            <path fill="#51426d" stroke="none" d="m43 16 11 4 9 18-7 8-5-14Z"/>
            <path fill="#dfb768" d="M18 45q7-22 23-26 15 6 19 24L42 56Z"/>
            <path fill="#232235" d="M23 45q6-17 18-21 11 6 15 20L42 54Z"/>
            <path fill="#f3ce61" stroke="none" d="M32 36q6-2 6 5-1 6-5 2Zm18 0q-6-2-6 5 1 6 5 2Z"/>
            <path fill="#9082ba" d="M16 40q22 11 43 7l-4 12Q24 62 12 50Z"/>
            <path fill="#716094" d="M62 37q-8 12-31 16l7 10q20-4 28-14Z"/>
            <path fill="#dbaf5c" d="m40 47 8 7-8 10-8-10Z"/>
            <path fill="#71dac7" strokeWidth="1.5" d="m40 51 4 3-4 5-4-5Z"/>
            <path fill="#98623f" d="M74 89V43Q61 31 69 21l4 9 6 3q7-3 10-12 8 11-8 22l-1 46Z"/>
            <path fill="#e2b363" d="M71 39h13v9H71Zm1 44h10v7H72Z"/>
            <path fill="#7bd9c3" d="M78 6 87 18l-8 14-9-14Z"/>
            <path fill="#e3ffcc" stroke="none" d="m78 9 1 10-7-1Z"/>
            <path fill="#318680" stroke="none" d="m85 18-6 10-1-8Z"/>
            <path fill="#69456b" d="M69 56q12-6 14 1v5q0 7-14 3Z"/>
            <path fill="none" strokeWidth="1.8" d="M76 58h6m-6 4h6"/>
            <path fill="#ffdc80" stroke="none" d="m11 18 2 6 5 2-5 2-2 6-2-6-6-2 6-2Zm50-13 1 4 4 2-4 1-1 5-2-5-4-1 4-2Zm28 30 1 5 4 1-4 2-1 5-2-5-4-2 4-1Z"/>
        </g>
    );
}

function Boss() {
    return <g>
        <path fill="#863e40" d="M24 50 9 64 4 89h88l-5-25-15-14Z"/>
        <path fill="#453e4d" d="m22 68 26-15 26 15 5 21H17Z"/>
        {[false, true].map(mirror => (
            <g key={String(mirror)} transform={mirror ? "translate(96) scale(-1 1)" : undefined}>
                <path fill="#705438" d="m4 66 8-11-3-16 20 14 8 12-10 15Z"/>
                <path fill="#e1ae55" d="m4 66 11-9 12-2 10 10-10 10Z"/>
                <path fill="#ffe59b" stroke="none" d="m10 65 7-6 10-1 4 4-10-1Z"/>
                <path fill="none" stroke="#ba8b4e" d="m29 77 19 9"/>
            </g>
        ))}
        <path fill="#475461" d="M22 30q26-21 52 0l-4 30-22 15-22-15Z"/>
        <path fill="#232128" d="m26 37 22 6 22-6-4 13-13 6v14H43V56l-13-6Z"/>
        <path fill="#ffb05e" stroke="none" d="m31 42 13 4-3 3-8-2Zm34 0-13 4 3 3 8-2Z"/>
        <path fill="#cd9143" d="m45 33 3-4 3 4v24l-3 5-3-5Z"/>
        <path fill="#bd7a38" d="m19 11 15 10L48 4l14 17 15-10-6 23-23 5-23-5Z"/>
        <path fill="#efc566" d="m23 26 25 4 25-4-2 8-23 5-23-5Z"/>
        <path fill="#c74c44" d="m48 16 7 11-7 8-7-8ZM48 74l6 7-6 8-6-8Z"/>
        <path fill="none" stroke="#ffe8a5" strokeWidth="2" d="m46 26 2-4m-19 8 8 1m21 0 8-1"/>
    </g>;
}

const monsters = { STATIC: Golem, MOBILE: Bat, SMART: Sorcerer, BOSS: Boss };

export default function MonsterArt({ image, kind, intelligence }: Props) {
    const [failed, setFailed] = useState<string | null>(null);
    if (image && image !== failed) {
        return <img className="item-art monster-motion" src={image} alt="" loading="lazy" onError={() => setFailed(image)} />;
    }
    const Illustration = kind === "MIMIC" ? Mimic : monsters[intelligence];
    return (
        <svg className="item-art monster-motion" viewBox="0 0 96 96" stroke="#201e19" strokeWidth="2.5"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <Illustration />
        </svg>
    );
}
