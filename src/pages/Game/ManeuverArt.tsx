const ink = "#12251d";
const sage = "#afbf89";
const olive = "#6b8150";
const gold = "#efbb50";

function Dodge() {
    return (
        <g>
            <path fill="none" stroke={sage} strokeWidth="2.5" d="M17 25h23M6 32h20m5 0h5M4 62h16" />
            <path fill="none" stroke={gold} d="M28 18h17M9 56h18" />
            <path fill={olive} d="M59 34Q29 43 12 38l12 8L4 49q19 10 46 3Z" />
            <path fill={sage} stroke="none" d="M21 42q13 2 28-2l-15 6h-6Z" />
            <path fill="#344e36" d="M57 35Q43 38 32 56 22 70 7 76l20-1-8 10q25-1 38-15l11 12q-1-16 9-27L65 40Z" />
            <path fill={olive} stroke="none" d="M56 42Q37 43 21 72q13-9 24-10L29 81q25-10 27-39Z" />
            <path fill={ink} d="M60 51 45 76l13-8 9 10 3-17Z" />
            <path fill={olive} d="M42 39Q50 12 66 11q12-1 24 22l-9-1-7 14-14 5Z" />
            <path fill={sage} stroke="none" d="M48 33q7-19 19-19 7 0 13 9l-12-5-11 7Z" />
            <path fill={ink} d="M57 43q3-15 15-20l15 9-6 1-4 12-10 6Z" />
            <path fill="none" stroke={sage} d="M55 39q6-15 17-17l10 6" />
            <path fill={gold} stroke="none" d="m67 33 10 4-6 1Z" />
            <path fill={olive} d="M39 39q20 2 36 9l-3 10-17-7Z" />
            <path fill="none" stroke={sage} strokeWidth="2" d="m51 43 17 6M30 66l8-10m-3 11 7-9" />
            <path fill={gold} d="m55 49 6-5 5 6-6 6Z" />
        </g>
    );
}

function Defend() {
    return <g>
        <path fill={olive} d="M48 5Q64 16 84 17L81 47Q78 73 48 90 18 73 15 47L12 17Q32 16 48 5Z" />
        <path fill={sage} stroke="none" d="M15 19Q35 16 48 8V86Q22 71 18 46Z" />
        <path fill="#294831" d="M48 17Q60 24 74 25L71 48Q68 65 48 78 28 65 25 48L22 25Q36 24 48 17Z" />
        <path fill={olive} stroke="none" d="M48 19Q37 25 24 26L27 48Q30 64 48 76Z" />
        <path fill={gold} stroke="#3b2b14" d="M28 43 48 27 68 43 63 50 48 39 33 50Zm5 13 15-11 15 11-5 7-10-7-10 7Z" />
        <path stroke="#fff1a7" fill="none" d="M32 43 48 31 63 42M37 56 48 49 58 56" />
        <path stroke={sage} fill="none" d="M77 36 78 23M74 51l1-4" />
    </g>;
}

function Flee() {
    return (
        <g>
            <path fill={olive} d="M9 82V37a28 28 0 0 1 56 0v45H51V37a14 14 0 0 0-28 0v45Z" />
            <path fill={sage} stroke="none" d="M11 77V37a26 26 0 0 1 52 0h-5a22 22 0 0 0-43 0v40Z" />
            <path fill="none" d="m15 19 11 10m33-10L48 29M9 54h14M9 67h14m28 0h14" />
            <path fill={sage} d="M29 8h16l-3 16H32ZM6 33h20v7H6Zm42 0h20v7H48ZM6 77h20v8H6Zm42 0h20v8H48Z" />
            <path fill="none" stroke="#e0dba0" strokeWidth="2" d="M33 12h8M10 36h11M10 80h11" />
            <path fill={gold} stroke="#3b2b14" strokeWidth="3"
                d="M31 45h32V30l29 22-29 22V59H31l5-7Z" />
            <path fill="#fff1a7" stroke="none" d="M35 47h30V35l21 16-17-9v9H38Z" />
            <path fill="#ba7228" stroke="none" d="M35 57h30v12l21-16-17 8v-6H37Z" />
        </g>
    );
}

export default function ManeuverArt({ action }: { action: "DODGE" | "DEFEND" | "FLEE" }) {
    return <svg className="item-art" viewBox="0 0 96 96" aria-hidden="true"
        stroke={ink} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        {action === "DODGE" ? <Dodge /> : action === "DEFEND" ? <Defend /> : <Flee />}
    </svg>;
}
