import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Icon from "@/components/Controls/Icon";
import { common } from "@/i18n";
import text from "@/i18n/ru/invitations.json";
import { answerInvitation, invitationsQuery, type Invitation } from "./invitationQuery";
import "./Invitations.css";

type Reply = { invite: Invitation; accept: boolean };

export default function Invitations({ userId }: { userId: number }) {
    const client = useQueryClient();
    // Счётчик в меню обновляет данные на всех страницах ученика. Здесь читаем тот же список.
    const list = useQuery({ ...invitationsQuery(client, userId), enabled: false });
    const sending = useRef(false);
    const reply = useMutation({
        mutationFn: ({ invite, accept }: Reply) => answerInvitation(client, userId, invite.id, accept),
        retry: false, networkMode: "always", gcTime: 0,
        onSettled: () => { sending.current = false; },
    });

    function answer(invite: Invitation, accept: boolean) {
        if (sending.current || reply.isPending) return;
        sending.current = true;
        reply.mutate({ invite, accept });
    }

    if (!list.data?.length && !list.error && reply.isIdle) return null;
    return <section className="game-invitations" aria-label={text.title}>
        {list.error && <div className="game-failure" role="alert">
            {list.error.message}
            <button type="button" className="maze-button" disabled={list.isFetching}
                onClick={() => void list.refetch()}>{common.retry}</button>
        </div>}
        {reply.error && <p role="alert">{reply.error.message}</p>}
        {reply.isSuccess && <p role="status">{(reply.variables.accept ? text.accepted : text.declined)
            .replace("{group}", () => reply.variables.invite.group_name)}</p>}
        {!!list.data?.length && <>
            <h2><Icon name="users" /> {text.title}</h2>
            <ul className="game-panel" aria-busy={reply.isPending}>
                {list.data.map(invite => {
                    const { teacher, group_name: name } = invite;
                    const fullName = [teacher.first_name, teacher.last_name].filter(Boolean).join(" ");
                    const handle = "@" + teacher.username.replace(/^@+/, "");
                    return <li key={invite.id}>
                        <div>
                            <h3>{name}</h3>
                            <p className="game-note">{text.teacher} · {fullName && fullName + " "}{handle}</p>
                        </div>
                        <div className="game-invitations__actions">
                            <button type="button" className="maze-button maze-button--accent" disabled={reply.isPending}
                                aria-label={text.accept + " · " + name} onClick={event => {
                                    if (event.detail <= 1) answer(invite, true);
                                }}><Icon name="check" />{text.accept}</button>
                            <button type="button" className="maze-button" disabled={reply.isPending}
                                aria-label={text.decline + " · " + name} onClick={event => {
                                    if (event.detail <= 1) answer(invite, false);
                                }}><Icon name="close" />{text.decline}</button>
                        </div>
                    </li>;
                })}
            </ul>
        </>}
    </section>;
}
