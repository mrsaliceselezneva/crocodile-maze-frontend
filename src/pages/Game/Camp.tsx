import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import text from "@/i18n/ru/game.json";
import { PassageArt } from "./Passage";
import { restCost, type Run } from "./model";
import type { Controls } from "./useRun";
import "./Camp.css";

type Props = Controls & { run: Run; error: Error | null };

export default function Camp({ run, act, busy, error }: Props) {
    const { checkpoint, position } = run;
    const camp = text.camp;
    const cost = restCost(run.hero?.companion);
    const hint = checkpoint === null ? camp.first : checkpoint === position ? camp.same : camp.previous;
    return <Dialog title={camp.question} className="game-camp" busy={busy} footer={<>
        <button type="button" className="maze-button" disabled={busy}
            onClick={() => act({ action: "SKIP_CAMP" })}>{camp.no}</button>
        <button type="button" className="maze-button maze-button--accent" disabled={busy}
            onClick={() => act({ action: "SAVE_CAMP" })}>{camp.yes}</button>
    </>}>
        <div className="maze-deck"><PassageArt run={run} /></div>
        <p><Icon name="camp" /> {camp.recovery}</p>
        {cost && <p>{cost}</p>}
        <p>{hint}</p>
        {error && <p className="maze-error" role="alert">{error.message}</p>}
    </Dialog>;
}
