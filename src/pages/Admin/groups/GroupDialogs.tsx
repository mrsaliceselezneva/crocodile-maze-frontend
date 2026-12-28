import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { mazeLabel, mazeNameLimit } from "@/api/mazeName";
import Confirm from "@/components/Controls/Confirm";
import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import Pagination from "@/components/Controls/Pagination";
import Search from "@/components/Controls/Search";
import { DiceAvatar } from "@/components/DiceAvatar/DiceAvatar";
import { account, common } from "@/i18n";
import text from "@/i18n/ru/groups.json";
import { defaultPageSize } from "@/pagination";
import { creatorName, type Person } from "../person";
import { useSearchDelay } from "../useSearchDelay";
import { batchLimit, fullName, toggleChoice, type Assignment, type Candidate, type Group, type GroupRow, type Invitation,
    type PickKind, type Resource, type Student } from "./model";
import { candidates, type Change } from "./requests";
import GrantHistory from "./GrantHistory";

export type GroupDialog =
    | { action: "create" }
    | { action: "rename"; row: GroupRow; chooseTeacher?: boolean }
    | { action: "deleteGroup"; row: GroupRow }
    | { action: "invite"; groupId: number }
    | { action: "addPlayer"; groupId: number }
    | { action: "removePlayer"; groupId: number; player: Person }
    | { action: "history"; groupId: number; student: Student; resource?: Resource }
    | { action: "revoke"; groupId: number; invitation: Invitation }
    | { action: PickKind; group: Group }
    | { action: "removeStudent"; groupId: number; student: Student }
    | { action: "removeMaze"; groupId: number; maze: Assignment };

type Props = {
    userId: number;
    teacher: boolean;
    dialog: GroupDialog;
    busy: boolean;
    error: string;
    onClose: () => void;
    onSave: (change: Change) => void;
};

function TeacherSelect({ userId, selected, onSelect, busy }: {
    userId: number; selected: number | null; onSelect: (candidate: Candidate | null) => void; busy: boolean;
}) {
    const client = useQueryClient();
    const [filter, setFilter] = useState({ search: "", page: 1, size: defaultPageSize });
    const waiting = useSearchDelay(filter.search.trim());
    const query = useQuery({
        queryKey: ["admin-users", userId, "group-teachers", filter],
        queryFn: ({ signal }) => candidates(client, userId, "teachers", filter, signal),
        enabled: !waiting, retry: false, gcTime: 0, networkMode: "always",
    });
    const count = query.data?.count;
    return <div className="group-teachers">
        <Search label={account.requests.search} maxLength={150} value={filter.search}
            onChange={search => setFilter({ ...filter, search, page: 1 })} />
        {waiting || query.isPending ? <p role="status">{common.loading}</p>
            : query.error ? <p role="alert" className="maze-error">{query.error.message}{" "}
                <button className="maze-button" type="button" onClick={() => void query.refetch()}>{common.retry}</button>
            </p> : !count ? <p role="status">{filter.search ? text.noMatches : text.noTeachers}</p>
            : query.data.results.map(row => (
                <button type="button" key={row.id} className="group-choice" disabled={busy}
                    aria-pressed={selected === row.id} onClick={() => onSelect(row)}>
                    <DiceAvatar avatar={row.avatar} />
                    <strong>{row.title}</strong><span>@{row.subtitle.replace(/^@+/, "")}</span>
                </button>
            ))}
        {count !== undefined && count > defaultPageSize &&
            <Pagination page={filter.page} size={filter.size} total={count}
                onChange={(page, size) => setFilter({ ...filter, page, size })} />}
        {selected !== null && <button type="button" className="maze-button" disabled={busy}
            onClick={() => onSelect(null)}>{text.noTeacher}</button>}
    </div>;
}

function NameDialog({ dialog, userId, teacher, busy, error, onClose, onSave }: Props) {
    const row = dialog.action === "rename" ? dialog.row : undefined;
    const [name, setName] = useState(row?.name ?? "");
    const [allowSquads, setAllowSquads] = useState(row?.allow_squads ?? false);
    const [choosing, setChoosing] = useState(dialog.action === "rename" && !!dialog.chooseTeacher);
    const [selected, setSelected] = useState<Candidate | null>(row?.teacher
        ? { id: row.teacher.id, title: fullName(row.teacher), subtitle: row.teacher.username } : null);
    const teacherId = selected?.id ?? null;
    const teacherChanged = !teacher && teacherId !== (row?.teacher?.id ?? null);
    const squadsChanged = allowSquads !== (row?.allow_squads ?? false);
    const nameChanged = name.trim() !== row?.name;
    const disabled = busy || !name.trim() || !(nameChanged || teacherChanged || squadsChanged);
    return (
        <Dialog className="group-form" title={row ? text.rename : text.create} busy={busy} onClose={onClose} footer={<>
            <button type="button" className="maze-button" disabled={busy} onClick={onClose}>{account.requests.cancel}</button>
            <button type="submit" className="maze-button maze-button--accent" form="group-name" disabled={disabled}>
                {row ? text.save : text.create}
            </button>
        </>}>
            <form id="group-name" onSubmit={event => {
                event.preventDefault();
                if (disabled) return;
                const fields = {
                    teacherId: teacherChanged ? teacherId : undefined,
                    allowSquads: squadsChanged ? allowSquads : undefined,
                };
                onSave(row ? { action: "rename", groupId: row.id, name: nameChanged ? name : undefined, ...fields }
                    : { action: "create", name, ...fields });
            }}>
                <label className="maze-field">{text.name}
                    <input className="maze-input" maxLength={150} required value={name} disabled={busy}
                        autoComplete="off" onChange={event => setName(event.target.value)} />
                </label>
                <label className="group-squads">
                    <input type="checkbox" checked={allowSquads} disabled={busy} aria-describedby="group-squads-hint"
                        onChange={event => setAllowSquads(event.target.checked)} />
                    {text.allowSquads}
                </label>
                <p className="group-hint" id="group-squads-hint" aria-live="polite">
                    {row?.allow_squads && !allowSquads ? text.disableSquadsHint : text.squadsHint}
                </p>
            </form>
            {!teacher && <>
                <div className="group-teacher">
                    <span>{text.teacher}</span>
                    <button className="maze-button" type="button" disabled={busy} aria-expanded={choosing}
                        onClick={() => setChoosing(!choosing)}>
                        <Icon name={selected ? "edit" : "addUser"} />
                        {selected ? selected.title + " · @" + selected.subtitle.replace(/^@+/, "") : text.assignTeacher}
                    </button>
                </div>
                {choosing && <TeacherSelect userId={userId} selected={teacherId} busy={busy}
                    onSelect={row => { setSelected(row); setChoosing(false); }} />}
                {row?.teacher && teacherChanged && <p className="group-hint">{text.teacherHint}</p>}
            </>}
            {error && <p className="maze-error" role="alert">{error}</p>}
        </Dialog>
    );
}

function HandleDialog({ command, busy, error, onClose, onSave }: Props & {
    command: Extract<GroupDialog, { action: "invite" | "addPlayer" }>;
}) {
    const [value, setValue] = useState("");
    const player = command.action === "addPlayer";
    const disabled = busy || !value.trim().replace(/^@+/, "").trim();
    return <Dialog title={player ? text.addPlayer : text.inviteStudent} busy={busy} onClose={onClose} footer={<>
        <button type="button" className="maze-button" disabled={busy} onClick={onClose}>{account.requests.cancel}</button>
        <button type="submit" className="maze-button maze-button--accent" form="group-invite" disabled={disabled}>
            {player ? text.add : text.invite}
        </button>
    </>}>
        <form id="group-invite" onSubmit={event => {
            event.preventDefault();
            if (!disabled) onSave({ ...command, username: value });
        }}>
            <label className="maze-field">{player ? text.playerHandle : text.inviteHandle}
                <input className="maze-input" maxLength={151} required value={value} disabled={busy}
                    autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={event => setValue(event.target.value)} />
            </label>
            <p className="group-hint">{player ? text.playerHint : text.inviteHint}</p>
            {error && <p className="maze-error" role="alert">{error}</p>}
        </form>
    </Dialog>;
}

function Picker({ userId, teacher, group, kind, busy, error, onClose, onSave }: Omit<Props, "dialog"> & {
    group: Group; kind: PickKind;
}) {
    const client = useQueryClient();
    const [selected, setSelected] = useState(new Map<number, Candidate>());
    const [filter, setFilter] = useState({ search: "", page: 1, size: defaultPageSize });
    const waiting = useSearchDelay(filter.search.trim());
    const maps = kind === "mazes";
    const existing = new Set(maps ? group.assignments.map(row => row.maze_id) : group.students.map(row => row.id));
    const query = useQuery({
        queryKey: [maps ? "admin-mazes" : "admin-users", userId, "group-picker", teacher, filter],
        queryFn: ({ signal }) => candidates(client, userId, kind, filter, signal, teacher),
        enabled: !waiting,
        retry: false,
        gcTime: 0,
        networkMode: "always",
    });
    const total = query.data?.count;
    const atLimit = selected.size >= batchLimit;

    function toggle(row: Candidate) {
        if (!busy && !existing.has(row.id)) setSelected(current => toggleChoice(current, row));
    }

    return (
        <Dialog className="group-picker" title={maps ? text.addMazes : text.addStudents} onClose={onClose}
            busy={busy} closeOnBackdrop={!selected.size} footer={<>
                {error && <p className="maze-error" role="alert">{error}</p>}
                <span aria-live="polite">{text.selected} · {selected.size}</span>
                <button className="maze-button" type="button" disabled={busy} onClick={onClose}>
                    {account.requests.cancel}
                </button>
                <button className="maze-button maze-button--accent" type="button" disabled={busy || !selected.size}
                    onClick={() => onSave({ action: kind, groupId: group.id, ids: [...selected.keys()] })}>
                    {maps ? text.assign : text.add}
                </button>
            </>}>
            {maps && <p className="group-hint">{text.order}</p>}
            <div className="group-tools">
                <Search label={maps ? text.searchMaze : account.requests.search} maxLength={maps ? mazeNameLimit : 301}
                    value={filter.search} onChange={search => setFilter({ ...filter, search, page: 1 })} />
                <Pagination page={filter.page} size={filter.size} total={total}
                    onChange={(page, size) => setFilter({ ...filter, page, size })} />
            </div>
            {selected.size > 0 && (
                <div className="group-picker__selected">
                    {[...selected.values()].map((item, index) => (
                        <button key={item.id} className="maze-button" type="button" disabled={busy}
                            aria-label={text.unselect + " · " + item.title} onClick={() => toggle(item)}>
                            {maps && <b>{existing.size + index + 1}.</b>}
                            <span>{item.title}</span><Icon name="close" />
                        </button>
                    ))}
                </div>
            )}
            {atLimit && <p role="status">{text.limit}</p>}
            {waiting || query.isPending ? <p role="status">{common.loading}</p>
                : query.error ? <p role="alert" className="maze-error">{query.error.message}{" "}
                    <button className="maze-button" type="button" onClick={() => void query.refetch()}>{common.retry}</button>
                </p> : !query.data.results.length ? <p role="status">
                    {filter.search.trim() ? text.noMatches : maps ? text.noMaps : text.noCandidates}
                </p> : query.data.results.map(row => {
                    const present = existing.has(row.id);
                    const checked = selected.has(row.id);
                    return (
                        <label className="group-choice" key={row.id}>
                            <input type="checkbox" checked={present || checked} onChange={() => toggle(row)}
                                disabled={busy || present || (atLimit && !checked)} />
                            {!maps && <DiceAvatar avatar={row.avatar} />}
                            <strong>{row.title}</strong>
                            <span>{row.subtitle}</span>
                            {present && <small>{maps ? text.assigned : text.present}</small>}
                        </label>
                    );
                })}
        </Dialog>
    );
}

export default function GroupDialogs(props: Props) {
    const { dialog, busy, error, onClose, onSave } = props;
    if (dialog.action === "history") return props.teacher ? null :
        <GrantHistory userId={props.userId} groupId={dialog.groupId} student={dialog.student}
            initialResource={dialog.resource} onClose={onClose} />;
    if (dialog.action === "create" || dialog.action === "rename") return <NameDialog {...props} />;
    if (dialog.action === "invite" || dialog.action === "addPlayer") return <HandleDialog {...props} command={dialog} />;
    if (dialog.action === "removePlayer") {
        return <Confirm className="group-remove" disabled={busy} onClose={onClose}
            title={text.removePlayerQuestion.replace("{name}", () => creatorName(dialog.player))}
            description={text.removePlayerHint} label={text.removePlayer}
            onConfirm={() => onSave({ action: "removePlayer", groupId: dialog.groupId, id: dialog.player.id })}>
            {error && <p className="maze-error" role="alert">{error}</p>}
        </Confirm>;
    }
    if (dialog.action === "deleteGroup" || dialog.action === "revoke") {
        const remove = dialog.action === "deleteGroup";
        const title = remove ? text.deleteQuestion.replace("{name}", () => dialog.row.name)
            : text.revokeQuestion.replace("{name}", () => fullName(dialog.invitation.student));
        return <Confirm className="group-remove" title={title} disabled={busy} onClose={onClose}
            description={remove ? text.deleteHint : undefined} label={text[dialog.action]}
            onConfirm={() => onSave(remove ? { action: "deleteGroup", groupId: dialog.row.id }
                : { action: "revoke", groupId: dialog.groupId, id: dialog.invitation.id })}>
            {error && <p className="maze-error" role="alert">{error}</p>}
        </Confirm>;
    }
    if ("group" in dialog) return <Picker {...props} kind={dialog.action} group={dialog.group} />;

    const student = dialog.action === "removeStudent";
    const question = student ? text.removeStudentQuestion.replace("{name}", () => fullName(dialog.student))
        : text.removeMazeQuestion.replace("{code}", () => mazeLabel(dialog.maze));
    return (
        <Confirm className="group-remove" title={question} disabled={busy} onClose={onClose}
            description={student ? text.removeStudentHint : text.removeMazeHint} label={text[dialog.action]}
            onConfirm={() => onSave({
                action: dialog.action, groupId: dialog.groupId, id: student ? dialog.student.id : dialog.maze.maze_id,
            })}>
            {error && <p className="maze-error" role="alert">{error}</p>}
        </Confirm>
    );
}
