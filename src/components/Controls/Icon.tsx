import { mazePaths } from "./mazePaths";

const paths = {
    ...mazePaths,
    stats: "M4 20v-7h3v7H4Zm6.5 0V4h3v16h-3Zm6.5 0V9h3v11h-3Z",
    bell: "M5 10a7 7 0 0 1 14 0c0 3 1 5 2 7H3c1-2 2-4 2-7ZM10 20a2.3 2.3 0 0 0 4 0M12 2v1",
    crown: "M3 6l5 4 4-7 4 7 5-4-2 11H5ZM6 20h12M12 12v1",
    heart: "M12 21 3.8 13A5.8 5.8 0 0 1 12 4.8 5.8 5.8 0 0 1 20.2 13Z",
    mana: "M12 2C10 6 4.5 10 4.5 14.5a7.5 7.5 0 1 0 15 0C19.5 10 14 6 12 2ZM8 14a4 4 0 0 0 4 4",
    coin: "M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 8l2.5 4-2.5 4-2.5-4Z",
    shield: "m12 2 8.5 3.5V11c0 5-4 9-8.5 11-4.5-2-8.5-6-8.5-11V5.5Z",
    sword: "M20.5 3.5 16 4 6 14l4 4L20 8l.5-4.5ZM4 12l8 8m-4-4-5 5m-1-2 3 3",
    bolt: "M14 2 4 14h7l-1 8 10-12h-7Z",
    brain: "M12 5a3 3 0 0 0-5.8-1A4 4 0 0 0 3 10a4 4 0 0 0 1.1 7A4 4 0 0 0 12 18ZM12 5a3 3 0 0 1 5.8-1A4 4 0 0 1 21 10a4 4 0 0 1-1.1 7A4 4 0 0 1 12 18M3 10q3 0 3 3m15-3q-3 0-3 3M7 16q0-2 2-2m8 2q0-2-2-2M6 4q0 3 2 3m10-3q0 3-2 3",
    chest: "M3 11V8a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v3ZM2 15h20l-1 5H3Zm3-4 2 3 2-3m6 0 2 3 2-3M8 7l1 1m7-1-1 1",
    minus: "M5 12h14",
    home: "M1.5 11 12 1.5 22.5 11M4 9v12h6v-7h4v7h6V9",
    plus: "M5 12h14M12 5v14",
    close: "m6 6 12 12M6 18 18 6",
    check: "m4 12 5 5L20 6",
    warning: "M12 7v6m0 4h.01M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0",
    search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6",
    refresh: "M20 5v6h-6m6-1a8 8 0 1 0-1.6 7",
    clear: "m4 14 10-10a2 2 0 0 1 3 0l4 4a2 2 0 0 1 0 3l-9 9H8l-4-4a1.5 1.5 0 0 1 0-2Zm5-5 7 7m-5 4h10",
    chevron: "m6 9 6 6 6-6",
    users: "M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM3 20v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1m0-15a4 4 0 0 1 0 7m2 2q3 1 3 5",
    addUser: "M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 20a7 7 0 0 1 12-5m1 2h7m-3.5-3.5v7",
    rejected: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM5 5l14 14",
    edit: "m4 16 12-12a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L8 20l-5 1 1-5Zm10-10 4 4m-5 11h8",
    more: "M5 12h.1M12 12h.1M19 12h.1",
    role: "M4 8h16l-4-4M20 16H4l4 4",
    teacher: "M11 4h11v12h-8M16 16l2 5M9 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM2 21v-4a3 3 0 0 1 3-3h5l5-5M9 21v-3",
    student: "M2 5c4-1 7 0 10 2 3-2 6-3 10-2v14c-4-1-7 0-10 2-3-2-6-3-10-2ZM12 7v14",
    password: "M21 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0Zm-9 4L3 21m2-2 2 2m1-5 2 2",
    trash: "M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15m-9 4v7m4-7v7",
    copy: "M9 9h12v12H9zM15 5V3H3v12h2",
    archive: "M3 4h18v5H3zM5 9v11h14V9m-9 4h4",
    restore: "M4 4v7h7m-7 0a8 8 0 1 1 2 7",
    upload: "M12 16V3m-5 5 5-5 5 5M3 15v5h18v-5",
};

export type IconName = keyof typeof paths;

export default function Icon({ name }: { name: IconName }) {
    return (
        <svg aria-hidden="true" width="1em" height="1em" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth={name === "more" ? 3.5 : 1.8}
            strokeLinecap="round" strokeLinejoin="round">
            <path d={paths[name]} />
        </svg>
    );
}
