import { mazes as text } from "@/i18n";

export default function NoMimics() {
    return (
        <p>{text.noMimics}{" "}
            <a className="maze-monster-link" href="/monsters" target="_blank" rel="noopener noreferrer">
                {text.openMonsters}
            </a>
        </p>
    );
}
