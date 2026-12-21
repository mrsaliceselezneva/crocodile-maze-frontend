import { useQueryClient } from "@tanstack/react-query";
import { sessionQuery, type Session } from "@/auth/session";
import { mazes as text } from "@/i18n";

export default function NoMimics() {
    const session = useQueryClient().getQueryData<Session>(sessionQuery.queryKey);
    if (session?.user.role !== "ADMIN") return <p>{text.noMimicsTeacher}</p>;
    return (
        <p>{text.noMimics}{" "}
            <a className="maze-monster-link" href="/monsters" target="_blank" rel="noopener noreferrer">
                {text.openMonsters}
            </a>
        </p>
    );
}
