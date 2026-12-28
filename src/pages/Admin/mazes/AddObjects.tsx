import { useId, useMemo, useState, type SubmitEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminApiError, adminRequest } from "@/api/admin";
import Dialog from "@/components/Controls/Dialog";
import Icon from "@/components/Controls/Icon";
import { useToast } from "@/components/Controls/useToast";
import { account, mazes as text } from "@/i18n";
import MazeCounts from "./MazeCounts";
import { emptyCounts, objectTotal } from "./objectCounts";
import { addObjects, placementSpace, type MazeGrid, type MazeObject } from "./model";

type Props = {
    userId: number;
    grid: MazeGrid;
    change: (grid: MazeGrid) => void;
    onClose: () => void;
};

export default function AddObjects({ userId, grid, change, onClose }: Props) {
    const client = useQueryClient();
    const notify = useToast();
    const form = useId();
    const [counts, setCounts] = useState(emptyCounts);
    const space = useMemo(() => placementSpace(grid), [grid]);
    const total = objectTotal(counts);
    const overflow = total > (space.count ?? 0);
    const place = useMutation({
        retry: false,
        networkMode: "always",
        gcTime: 0,
        mutationFn: async () => {
            if (!space.cells) throw new Error(space.error);
            const { width, height, walls, objects } = grid;
            const data = await adminRequest<{ objects: MazeObject[] }>(client, userId, "mazes/populate", {
                method: "POST", body: { width, height, walls, objects, keys: space.keys, ...counts },
            });
            return addObjects(grid, space.cells, data.objects, total);
        },
    });
    const disabled = !space.cells || !Number.isSafeInteger(total) || total < 1 || overflow || place.isPending;
    const reason = place.error;
    const details = reason instanceof AdminApiError ? Object.values(reason.fields).flat().join(" ") : "";
    const error = space.error || (overflow ? text.tooMany : details || reason?.message);

    function submit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        if (disabled) return;
        place.mutate(undefined, { onSuccess: next => {
            change(next);
            onClose();
            notify(text.added.replace("{count}", String(total)));
        } });
    }

    return (
        <Dialog title={text.addObjects} className="maze-placement" onClose={onClose} busy={place.isPending}
            footer={<>
                {error && <p className="maze-error" role="alert">{error}</p>}
                {space.cells && <span aria-live="polite">{text.placementCount
                    .replace("{count}", Number.isFinite(total) ? String(total) : "—")
                    .replace("{max}", String(space.count))}</span>}
                <button className="maze-button" type="button" disabled={place.isPending} onClick={onClose}>
                    {account.requests.cancel}
                </button>
                {space.cells && <button className="maze-button maze-button--primary" type="submit" form={form} disabled={disabled}>
                    <Icon name="wand" />{place.isPending ? text.placing : text.place}
                </button>}
            </>}>
            {space.cells && <form id={form} className="new-maze" onSubmit={submit}>
                <p>{text.placementHint}</p>
                <fieldset disabled={place.isPending}>
                    <MazeCounts userId={userId} max={space.count} counts={counts} onChange={next => {
                        if (place.isError) place.reset();
                        setCounts(next);
                    }} />
                </fieldset>
            </form>}
        </Dialog>
    );
}
