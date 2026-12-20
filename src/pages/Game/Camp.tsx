import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import text from "@/i18n/ru/game.json";
import type { Run } from "./model";
import type { Controls } from "./useRun";
import "./Camp.css";

type Props = Controls & Pick<Run, "checkpoint" | "position"> & { error: Error | null };

export default function Camp({ checkpoint, position, act, busy, error }: Props) {
    const camp = text.camp;
    const hint = checkpoint === null ? camp.first : checkpoint === position ? camp.same : camp.previous;
    return <Dialog title={camp.question} className="game-camp" busy={busy} footer={<>
        <button type="button" className="maze-button" disabled={busy}
            onClick={() => act({ action: "SKIP_CAMP" })}>{camp.no}</button>
        <button type="button" className="maze-button maze-button--accent" disabled={busy}
            onClick={() => act({ action: "SAVE_CAMP" })}>{camp.yes}</button>
    </>}>
        <p><Icon name="camp" /> {camp.healed}</p>
        <p>{hint}</p>
        {error && <p className="maze-error" role="alert">{error.message}</p>}
    </Dialog>;
}
