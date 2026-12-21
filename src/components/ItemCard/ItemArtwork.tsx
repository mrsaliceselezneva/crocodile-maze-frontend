import { useState } from "react";
import type { GameItem } from "./item";
import StarterArt from "./StarterArt";
import "./ItemCard.css";

type Props = { item: Pick<GameItem, "category" | "image" | "size" | "illustration"> };

function Illustration({ category, size }: Props["item"]) {
    switch (category === "WEAPON" && size === "SMALL" ? "DAGGER" : category) {
        case "SHIELD":
            return (
                <g transform="rotate(10 48 48)">
                    <path fill="#87603b" d="M48 4Q28 15 10 14v29q0 29 38 49 38-20 38-49V14Q68 15 48 4Z"/>
                    <path fill="#e1b466" d="M48 4Q28 15 10 14v26q0 29 38 48 38-19 38-48V14Q68 15 48 4Z"/>
                    <path fill="#47776b" d="M48 13Q32 21 18 21v19q0 23 30 39 30-16 30-39V21Q64 21 48 13Z"/>
                    <path fill="#2b504d" stroke="none" d="M49 15q14 6 28 7v18q0 22-28 37Z"/>
                    <path fill="#ddae5c" d="m48 18 5 19 18 6-18 6-5 22-5-22-18-6 18-6Z"/>
                    <circle fill="#6a7c7c" cx="48" cy="43" r="13"/>
                    <circle fill="#c3d1c8" cx="48" cy="43" r="8"/>
                    <path fill="none" stroke="#fff1c1" d="m13 36 0-19q16 0 34-10m-3 35 4-3m-21 25q7 8 19 14"/>
                    <path fill="none" stroke="#6b4928" strokeWidth="4" d="M14 28h.1M82 28h.1M48 84h.1"/>
                </g>
            );
        case "ARMOR":
            return (
                <g>
                    <path fill="#526977" d="M34 10q14 10 28 0l17 11-8 47 7 14-30 6-30-6 7-14-8-47Z"/>
                    <path fill="#8a9da3" d="M25 25 48 35l23-10 2 24-25 16-25-16Z"/>
                    <path fill="#647680" d="m48 35 23-10 2 24-25 16Z"/>
                    <path fill="#afbec1" d="m35 11-9 5-14 3-7 19 24 7Zm26 0 9 5 14 3 7 19-24 7Z"/>
                    <path fill="#deb267" d="m8 31 22 6-1 8-24-7Zm80 0-22 6 1 8 24-7ZM32 9q16 12 32 0l3 10q-19 17-38 0Z"/>
                    <path fill="#815431" d="M24 62q24 5 48 0v9q-24 5-48 0Z"/>
                    <path fill="#d7a348" d="M40 63h16v13H40Z"/>
                    <path d="M47 69h4" fill="none"/>
                    <path fill="none" stroke="#d7e4dc" strokeWidth="3" d="m33 36 8 4m-9 3 6 3"/>
                </g>
            );
        case "DAGGER":
            return (
                <g transform="rotate(39 48 48)">
                    <path fill="#94acaf" d="M37 53V35l11-23 11 23v18Z"/>
                    <path fill="#e1eadc" stroke="none" d="M39 52V36l9-20v36Z"/>
                    <path fill="#526977" stroke="none" d="m48 19 6 18v12l-6 3Z"/>
                    <path stroke="#f8f2d5" d="M43 37v10"/>
                    <path fill="#734839" d="M42 56h12v22H42z"/>
                    <path stroke="#c49d72" fill="none" d="m44 65 8-4m-8 9 8-4m-8 9 8-4"/>
                    <path fill="#ddb467" d="m27 46 21 6 21-6-4 10-17 3-17-3Z"/>
                    <path fill="#71ab8e" d="m48 47 7 7-7 7-7-7Z"/>
                    <path fill="#ebb96b" d="M41 76h14v6l-7 4-7-4Z"/>
                </g>
            );
        case "WEAPON":
            return (
                <g transform="rotate(39 48 48)">
                    <path fill="#94acaf" d="M37 60V22L48 3l11 19v38Z"/>
                    <path fill="#dae4d5" stroke="none" d="M39 59V23l9-16v52Z"/>
                    <path fill="#556570" stroke="none" d="m48 9 5 15v23l-5 8Z"/>
                    <path fill="none" stroke="#fff4cc" strokeWidth="2" d="M42 25v25"/>
                    <path fill="#7e4c32" d="M42 61h12v24H42z"/>
                    <path stroke="#cca476" fill="none" d="m44 71 8-4m-8 9 8-4m-8 9 8-4"/>
                    <path fill="#dbac56" d="m22 53 20 4 6-5 6 5 20-4-3 10-17 1-6 5-6-5-17-1Z"/>
                    <path fill="#a5d082" d="m48 55 5 5-5 5-5-5Z"/>
                    <path fill="#ecc676" d="M40 82h16v6l-8 5-8-5Z"/>
                </g>
            );
        case "CONSUMABLE":
            return (
                <g transform="rotate(16 48 48)">
                    <path fill="#9d6c3e" d="M36 8h24l-3 19H39Z"/>
                    <path fill="#79958b" d="M37 22h22v15a28 28 0 1 1-22 0Z"/>
                    <path stroke="none" fill="#c74b3a" d="M24 59q9-8 24-2t24-2a25 25 0 1 1-48 4Z"/>
                    <path fill="none" stroke="#ff9669" d="M24 59q9-8 24-2t24-2"/>
                    <path fill="none" stroke="#fff0b7" strokeWidth="4" d="M32 65q1 7 8 10M32 51l4-4"/>
                    <path fill="#dfb96d" d="M33 18h30v10H33z"/>
                    <path fill="none" stroke="#775239" d="M42 18v10m8-10v10"/>
                    <circle stroke="none" fill="#ffb584" cx="56" cy="68" r="3"/>
                </g>
            );
        default:
            return (
                <g transform="rotate(-16 48 48)">
                    <path fill="#dab478" d="M28 13c-11 0-13 18 0 18h45V13Z"/>
                    <path fill="#ecd09a" d="M29 78V22q0-9-6-9h49q8 0 8 9v54q0 9-9 9H34Z"/>
                    <path stroke="#986e45" fill="none" d="M40 29h27M40 37h22m-22 8h12"/>
                    <path fill="#b98c54" d="M69 85H22c-11 0-11-17 0-17h49c-12 0-12 17-2 17Z"/>
                    <path fill="#b34930" d="m48 56-3 24 9-6 9 6-3-24Z"/>
                    <circle fill="#ca5639" cx="54" cy="55" r="11"/>
                    <path stroke="#f4b670" fill="none" d="m54 49 5 6-5 6-5-6Z"/>
                </g>
            );
    }
}

export default function ItemArtwork({ item }: Props) {
    const [failed, setFailed] = useState<string | null>(null);
    const viewBox = item.category === "CONSUMABLE" && item.size === "SMALL" ? "-12 -12 120 120" : "0 0 96 96";
    if (item.illustration && !item.image && item.category !== "SHIELD") {
        return <StarterArt name={item.illustration.toLowerCase()} viewBox={viewBox} />;
    }
    if (item.image && failed !== item.image) {
        return <img className="item-art" src={item.image} alt="" loading="lazy" onError={() => setFailed(item.image)} />;
    }
    return (
        <svg className="item-art" viewBox={viewBox} stroke="#201e19" strokeWidth="2.5"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <Illustration {...item} />
        </svg>
    );
}
