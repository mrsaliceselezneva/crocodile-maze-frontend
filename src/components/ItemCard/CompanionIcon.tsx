import type { CompanionKind } from "./companion";

function Skeleton() {
    return <>
        <path fill="#efd6a4" stroke="#5d4739" strokeWidth="1.5" strokeLinejoin="round"
            d="M3 13Q3 3 14 3T25 13L23 19L20 20L19 25H9L8 20L5 19Z" />
        <g fill="#223635">
            <path d="M6 11L13 13Q12 18 8 17Q5 16 6 11ZM22 11L15 13Q16 18 20 17Q23 16 22 11ZM14 16L12 20H16Z" />
            <path d="M11 22H12V25H11ZM16 22H17V25H16Z" />
        </g>
        <path stroke="#88ffb6" strokeWidth="2" d="M8 14H11M17 14H20" />
    </>;
}

function Ent() {
    return <>
        <path fill="#a56d3c" stroke="#482f24" strokeWidth="1.5" strokeLinejoin="round"
            d="M5 11 2 7V3L7 8 10 7 11 3 15 6 20 8 25 3 26 7 23 11 24 17 20 16 19 24 17 21 14 27 9 22 7 18 4 19Z" />
        <path fill="#7bb864" stroke="#29462a" strokeWidth="1.2"
            d="M2 8Q2 2 8 4Q12-1 17 3Q23 2 24 8L18 7 20 10 12 7 8 11 7 8Z" />
        <path fill="#57331b" d="M6 11 12 13 11 16 7 15ZM22 11 16 13 17 16 21 15ZM11 20 14 18 17 20 14 19Z" />
        <path stroke="#ffdc88" strokeWidth="2" d="M8 13L11 14M20 13L17 14" />
        <path stroke="#e8a864" strokeWidth="1.5" fill="none" d="M14 12V17M8 16 11 21M19 17 17 20M14 20V24" />
    </>;
}

function Wolf() {
    return <>
        <path fill="#8197ad" stroke="#324252" strokeWidth="1.5" strokeLinejoin="round"
            d="M3 3 10 7Q14 5 18 7L25 3 24 12 27 18 23 17 24 21 18 23 14 26 10 23 4 21 5 17 1 18 4 12Z" />
        <path fill="#f6ead6" d="M5 18 9 15 12 18 14 11 16 18 19 15 23 18 18 22 14 25 10 22Z" />
        <path fill="#202d39" d="M5 6 9 8 6 11ZM23 6 19 8 22 11ZM6 12 12 14 11 16 8 15ZM22 12 16 14 17 16 20 15ZM11 19H17L14 23Z" />
        <path stroke="#ffde84" strokeWidth="1.5" d="M8 13 11 14M20 13 17 14" />
    </>;
}

function Golem() {
    return <>
        <path fill="#7f8e83" stroke="#263e36" strokeWidth="1.4" d="M2 10 8 3 20 2 25 8 26 18 20 25 8 24 2 17Z" />
        <path fill="#b5b9a5" d="M3 10 9 4 20 3 24 9 15 7 9 10ZM6 17 9 20 7 22 4 17Z" />
        <path fill="#3a4d48" d="M3 10 13 13 16 10 25 9 22 16 16 15 14 18 12 15 6 16ZM10 20 18 19 21 22 14 21 10 22Z" />
        <path fill="#9bffed" d="M6 12 11 13 10 15 7 14ZM22 11 17 12 17 14 21 13Z" />
        <path stroke="#38554c" strokeWidth="1.2" fill="none" d="M13 3 11 7 14 8 12 12M23 15 19 17 20 19" />
    </>;
}

function Forged() {
    return <>
        <path fill="#8d613d" stroke="#402b24" strokeWidth="1.5"
            d="M3 11 6 5 14 1 22 5 25 11 23 21 14 27 5 21Z" />
        <path fill="#c68a4c" d="M4 11 7 6 13 3 10 10ZM24 11 21 6 15 3 18 10ZM6 17 11 19 13 25 6 21Z" />
        <path fill="#412924" d="M4 11 14 13 24 11 21 17 16 17 14 23 12 17 7 17Z" />
        <path fill="#ffca5a" d="M6 13 12 14 11 16 8 15ZM22 13 16 14 17 16 20 15Z" />
        <path fill="#efbb83" d="M12 6 14 2 16 6 14 11ZM3 10 1 4 9 11 8 12ZM25 10 27 4 19 11 20 12Z" />
    </>;
}

function Banshee() {
    return <>
        <path fill="#8865ab" stroke="#463559" strokeLinejoin="round" strokeWidth="1.3"
            d="M3 25Q6 21 5 15L1 19 5 8Q8 1 14 1Q21 2 23 8L27 19 23 15Q23 22 26 25L20 22 20 27 14 23 8 27 8 22Z" />
        <path fill="#c0a4d5" d="M3 15 6 8 13 3 8 12 7 20 6 12ZM25 15 22 8 15 3 20 12 21 20 22 12Z" />
        <path fill="#c6f6ef" d="M8 11 14 6 20 11 18 19 14 24 10 19Z" />
        <path fill="#402d58" d="M9 11 13 13 12 15 10 14ZM19 11 15 13 16 15 18 14ZM12 21Q11 11 16 17L16 21Z" />
    </>;
}

const portraits = { SKELETON: Skeleton, ENT: Ent, WOLF: Wolf, GOLEM: Golem, FORGED: Forged, BANSHEE: Banshee };

export default function CompanionIcon({ kind }: { kind: CompanionKind }) {
    const Portrait = portraits[kind];
    return <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
        <Portrait />
    </svg>;
}
