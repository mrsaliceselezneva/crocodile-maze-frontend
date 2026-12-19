import { memo, type Ref } from "react";
import { isAvatar, type Avatar } from "@/api/avatar";
import { Accessories } from "./Accessories";
import { Frame } from "./Frame";
import { frameStyle } from "./frameStyle";
import { faces } from "./geometry";
import { palettes } from "./palettes";
import "./DiceAvatar.css";

type Props = { avatar?: Avatar | null; label?: string; motionRef?: Ref<SVGSVGElement> };

function Die({ avatar, motionRef }: { avatar: Avatar; motionRef?: Ref<SVGSVGElement> }) {
    const { dice_type, color, accessory } = avatar;
    const palette = palettes[color];
    const raised = accessory === "crown" || accessory === "wizard_hat" || accessory === "flower";
    return (
        <svg ref={motionRef} className="dice-avatar__die" viewBox="0 0 64 64" aria-hidden="true">
            <g strokeLinecap="round" strokeLinejoin="round">
                <g transform={raised ? "translate(6.4 12.4) scale(.8)" : undefined}>
                    {faces[dice_type].map(([tone, points]) => tone === "light"
                        ? <polyline key={points} points={points} fill="none" stroke="#F9EBC0" opacity=".38" strokeWidth=".7" />
                        : <polygon key={points} points={points} fill={palette[tone]} stroke={palette[10]} strokeWidth=".98" />)}
                </g>
                <Accessories type={dice_type} accessory={accessory} raised={raised} />
            </g>
        </svg>
    );
}

export const DiceAvatar = memo(function DiceAvatar({ avatar, label, motionRef }: Props) {
    const data = isAvatar(avatar) ? avatar : null;
    const frame = data && frameStyle(data.frame);
    return (
        <span className="dice-avatar" data-frame={frame ?? "neutral"}
            aria-hidden={!label} role={label ? "img" : undefined} aria-label={label}>
            {data && frame ? (
                <>
                    <Frame frame={frame} />
                    <Die key={data.accessory} avatar={data} motionRef={motionRef} />
                </>
            ) : (
                <svg className="dice-avatar__die" viewBox="0 0 64 64" aria-hidden="true">
                    <path d="M32 8L53 20V44L32 56 11 44V20Z" fill="#58615D" />
                    <path d="M11 20L32 32 53 20M32 32V56" stroke="#2B3332" strokeWidth="2" fill="none" />
                </svg>
            )}
        </span>
    );
});
