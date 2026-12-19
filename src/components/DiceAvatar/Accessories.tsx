import type { Avatar } from "@/api/avatar";
import { Glasses } from "./Glasses";

function WizardHat() {
    return (
        <g stroke="#29283D" strokeWidth="1.1">
            <path d="M20 20Q27 11 28 7Q29 3 35 3L45 5L37 9L43 21Z" fill="#534B70" />
            <path d="M22 18Q27 12 29 7Q30 4 34 4L42 5L33 7L30 18Z" fill="#80749B" stroke="none" />
            <path d="M22 15Q31 18 40 14L42 19L20 20Z" fill="#C7A261" />
            <path d="M12 19Q28 21 51 17C48 24 20 26 12 19Z" fill="#655885" />
            <path d="M16 20Q30 21 46 18.6" fill="none" stroke="#B6A1C7" strokeWidth=".7" />
            <path d="M32 9L33 11L35 11L33 12L32 14L31 12L29 11L31 11Z" fill="#F2D299" stroke="none" />
        </g>
    );
}

function Crown() {
    return (
        <g stroke="#59401F" strokeWidth="1.1">
            <path d="M19 19L15 7L25 13L32 3L39 13L49 7L45 19Z" fill="#DEB468" />
            <path d="M19 11L25 15L32 5.5V18H21Z" fill="#F2D28C" stroke="none" />
            <path d="M18 17Q32 20 46 17L45 22Q32 24 19 22Z" fill="#C48E48" />
            <path d="M32 15L35 19L32 22L29 19Z" fill="#9E4738" />
        </g>
    );
}

function Flower() {
    return (
        <g transform="translate(32 19)" strokeLinejoin="round">
            <path d="M0 0Q1-5-2-10" fill="none" stroke="#30472A" strokeWidth="2.7" />
            <path d="M0 0Q1-5-2-10" fill="none" stroke="#9CB86D" strokeWidth="1.25" />
            <path d="M0-2Q1-10 10-9Q8-2 0-2Z" fill="#93B761" stroke="#344A2B" />
            <g transform="translate(-2 -11)" stroke="#643C32" strokeWidth=".95">
                <path d="M-2.6-3C-3-9 4-9 2.6-3C8-5 9 2 4 2C7 6 1 9 0 4C-2 9-7 6-4 2C-9 1-8-5-2.6-3Z" fill="#DC8169" />
                <circle r="2.25" fill="#F4CF76" />
            </g>
        </g>
    );
}

function WizardBeard({ eyeY }: { eyeY: number }) {
    const top = eyeY + 7;
    return (
        <g transform={`translate(32 ${top}) scale(1 ${(63 - top) / 26})`} strokeLinejoin="round">
            <path
                d="M0 1C-3-1-6 4-9 3Q-9 6-7 7Q-8 12-5 16L-6 15Q-5 20-2 22L-2 20Q0 23-1 26
                   Q3 24 4 18L5 20Q7 17 6 13L7 14Q8 10 7 7Q9 6 9 3C6 4 3-1 0 1Z"
                fill="#D6D9CE" stroke="#424D50" strokeWidth="1" />
            <path d="M6 8Q6 13 3 15L4 13Q3 18 0 23Q3 21 3.6 16L4.6 18Q6 16 5 11L6.6 12Z" fill="#A2ACAB" />
            <path d="M-1.6 2.4Q-7 4-4.5 11M1.6 2.4Q6 4 5 9M-2 10Q-3 13 0 18"
                fill="none" stroke="#F5F4E9" strokeWidth="1.25" />
        </g>
    );
}

function Patch() {
    return (
        <g stroke="#191F20" strokeWidth="1.2">
            <path d="M-20-7L-5-3 13-12" strokeWidth="2.6" fill="none" />
            <path d="M-16-3Q-10-6-3-4V0C-3 9-16 9-16 0Z" fill="#352E2B" />
            <path d="M-14-2L-6-3" stroke="#806451" />
        </g>
    );
}

// Центр лица и масштаб деталей в проекции каждой формы.
const placements: Record<Avatar["dice_type"], [y: number, scale: number]> = {
    D4: [35, .84],
    D6: [37, 1.04],
    D8: [32, .94],
    D10: [30, .92],
    D12: [31, .95],
    D20: [29, .78],
};

type Props = { type: Avatar["dice_type"]; accessory: Avatar["accessory"]; raised: boolean };

export function Accessories({ type, accessory, raised }: Props) {
    const [y, scale] = placements[type];
    const eyeX = raised && (type === "D10" || type === "D20") ? 7 : 9;
    if (accessory === "round_glasses") {
        if (type === "D20") return <g transform="translate(32 32) rotate(-2) translate(-31.325 -31.6)"><Glasses /></g>;
        return <g transform={`translate(32 ${y}) scale(${scale}) translate(-31 -32)`}><Glasses /></g>;
    }
    return (
        <>
            <g transform={`translate(32 ${raised ? 38 + (y - 32) * .8 : y}) scale(${scale})`} fill="#202820">
                {accessory === "eye_patch" && <Patch />}
                <g className="dice-avatar__eyes">
                    {accessory !== "eye_patch" && <ellipse cx={-eyeX} rx="2.2" ry="3.05" />}
                    <ellipse cx={eyeX} rx="2.2" ry="3.05" />
                </g>
            </g>
            {(accessory === "wizard_beard" || accessory === "curled_mustache") && <WizardBeard eyeY={y} />}
            {accessory === "wizard_hat" && <WizardHat />}
            {accessory === "crown" && <Crown />}
            {accessory === "flower" && <Flower />}
        </>
    );
}
