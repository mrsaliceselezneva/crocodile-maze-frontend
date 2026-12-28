import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminApiError } from "@/api/admin";
import { mazeNameLimit } from "@/api/mazeName";
import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import { useToast } from "@/components/Controls/useToast";
import { account, mazes as text } from "@/i18n";
import type { MazeSummary, SavedMaze } from "./model";
import { refreshMaze, renameMaze } from "./requests";
import "./MazeName.css";

export function MazeNameField({ value, onChange }: { value: string; onChange: (name: string) => void }) {
    return <label className="maze-field maze-name-field">
        {text.name}
        <input className="maze-input" value={value} maxLength={mazeNameLimit} placeholder={text.nameHint}
            onChange={event => onChange(event.target.value)} />
    </label>;
}

type FormProps = {
    name?: string; code?: string; onClose: () => void; onApply: (name: string) => void;
    immediate?: boolean; busy?: boolean; error?: Error | null;
};

function NameDialog({ name = "", code, onClose, onApply, immediate, busy, error }: FormProps) {
    const [value, setValue] = useState(name);
    const form = useId();
    const disabled = busy || name === value.trim();
    const fields = error instanceof AdminApiError ? Object.values(error.fields).flat().join(" ") : "";
    return <Dialog className="maze-name-dialog" title={code ? text.renameTitle + " · " + code : text.renameTitle}
        onClose={onClose} busy={busy} closeOnBackdrop={false} footer={<>
            <button className="maze-button" type="button" disabled={busy} onClick={onClose}>{account.requests.cancel}</button>
            <button className="maze-button maze-button--accent" type="submit" form={form} disabled={disabled}>
                {immediate ? text.saveName : text.applyName}
            </button>
        </>}>
        <form id={form} onSubmit={event => {
            event.preventDefault();
            if (!disabled) onApply(value.trim());
        }}>
            <fieldset disabled={busy}><MazeNameField value={value} onChange={setValue} /></fieldset>
            {!immediate && <p>{text.applyNameHint}</p>}
            {error && <p className="maze-error" role="alert">{fields || error.message}</p>}
        </form>
    </Dialog>;
}

type RenameProps = { userId: number; maze: MazeSummary; onClose: () => void; onSaved?: (maze: SavedMaze) => void };

export function RenameMaze({ userId, maze, onClose, onSaved }: RenameProps) {
    const client = useQueryClient();
    const notify = useToast();
    const rename = useMutation({
        retry: false, networkMode: "always",
        mutationFn: (value: string) => renameMaze(client, userId, maze, value),
        onSuccess: updated => {
            refreshMaze(client, userId, updated);
            onSaved?.(updated);
            onClose();
            notify(text.renamed);
        },
        onError: () => client.invalidateQueries({ queryKey: ["admin-mazes", userId] }),
    });
    return <NameDialog name={maze.name} code={maze.code} onClose={onClose} immediate
        busy={rename.isPending} error={rename.error} onApply={rename.mutate} />;
}

export function MazeHeading({ userId, maze, name, onChange, onSaved, disabled }: {
    userId: number; maze?: SavedMaze; name?: string; onChange?: (name: string) => void;
    onSaved?: (maze: SavedMaze) => void; disabled?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const close = () => setOpen(false);
    return <div className="maze-name-heading">
        <h1 className="maze-code">{maze?.code ?? text.new}{name && <small title={name}>{name}</small>}</h1>
        {(!maze || maze.can_edit) && <button type="button" disabled={disabled} className="maze-button maze-button--icon"
            title={text.rename} aria-label={text.rename} aria-haspopup="dialog" onClick={() => setOpen(true)}>
            <Icon name="edit" />
        </button>}
        {open && (onChange
            ? <NameDialog name={name} code={maze?.code} onClose={close} onApply={value => { onChange(value); close(); }} />
            : maze && <RenameMaze userId={userId} maze={maze} onClose={close} onSaved={onSaved} />)}
    </div>;
}
