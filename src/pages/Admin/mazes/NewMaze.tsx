import { useState, type KeyboardEvent, type SubmitEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminApiError, adminRequest } from "@/api/admin";
import Icon from "@/components/Controls/Icon";
import { newMaze as text } from "@/i18n";
import MazeCounts, { NumberInput } from "./MazeCounts";
import { emptyCounts, objectTotal } from "./objectCounts";
import { DoorOption } from "./DoorOption";
import { MazeNameField } from "./MazeName";
import { emptyMaze, readGrid, type MazeGrid } from "./model";
import "./NewMaze.css";

type Props = { userId: number; onCreate: (maze: MazeGrid) => void };

const methods = [{ key: "manual", icon: "edit" }, { key: "generation", icon: "wand" }] as const;

export default function NewMaze({ userId, onCreate }: Props) {
    const client = useQueryClient();
    const [method, setMethod] = useState<"manual" | "generation">("manual");
    const [full, setFull] = useState(false);
    const [doors, setDoors] = useState(false);
    const [name, setName] = useState("");
    const [width, setWidth] = useState(120);
    const [height, setHeight] = useState(80);
    const [path, setPath] = useState<number>();
    const [counts, setCounts] = useState(emptyCounts);
    const generating = method === "generation";
    const cells = Math.max(4, width * height || 0);
    // Подстраиваем только исходное значение. Введённую вручную длину сохраняем при смене размеров.
    const minPath = path ?? Math.min(160, cells - 1);
    const generate = useMutation({
        retry: false,
        networkMode: "always",
        gcTime: 0,
        mutationFn: async () => {
            if (full && objectTotal(counts) > cells - 2) throw new Error(text.capacity.replace("{count}", String(cells - 2)));
            const data = await adminRequest<MazeGrid>(client, userId, "mazes/generate", {
                method: "POST",
                body: { width, height, min_path: minPath, ...(full && counts) },
            });
            return readGrid({ ...data, doors_enabled: doors, generation: full ? "FULL" : "QUICK", min_path: minPath });
        },
    });

    function moveTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
        const keys: Record<string, number> = { ArrowLeft: 1 - index, ArrowRight: 1 - index, Home: 0, End: 1 };
        const target = keys[event.key];
        if (target === undefined) return;
        event.preventDefault();
        const button = event.currentTarget.parentElement?.children[target] as HTMLButtonElement;
        button.focus();
        button.click();
    }

    function submit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        if (generate.isPending) return;
        function create(grid: MazeGrid) {
            onCreate({ ...grid, name: name.trim() });
        }
        if (generating) generate.mutate(undefined, { onSuccess: create });
        else create({ ...emptyMaze(width, height), doors_enabled: doors });
    }

    const error = generate.error;
    const details = error instanceof AdminApiError ? Object.values(error.fields).flat().join(" ") : "";
    const resetError = () => { if (generate.isError) generate.reset(); };
    return (
        <form className="new-maze" onSubmit={submit} onChange={resetError}>
            <fieldset disabled={generate.isPending}>
                <div className="new-maze__methods" role="tablist" aria-label={text.method}>
                    {methods.map(({ key, icon }, index) => (
                        <button key={key} type="button" role="tab" id={`maze-${key}`} aria-controls="new-maze-panel"
                            aria-selected={method === key} tabIndex={method === key ? 0 : -1}
                            onKeyDown={event => moveTab(event, index)} onClick={() => { resetError(); setMethod(key); }}>
                            <Icon name={icon} />{text[key]}
                        </button>
                    ))}
                </div>
                <div className="new-maze__panel" role="tabpanel" id="new-maze-panel" aria-labelledby={`maze-${method}`}>
                    {generating && (
                        <div className="new-maze__mode">
                            <div role="group" aria-label={text.generation}>
                                <button type="button" aria-pressed={!full}
                                    onClick={() => { resetError(); setFull(false); }}>{text.quick}</button>
                                <button type="button" aria-pressed={full}
                                    onClick={() => { resetError(); setFull(true); }}>{text.full}</button>
                            </div>
                            <span>{full ? text.fullDescription : text.quickDescription}</span>
                        </div>
                    )}
                    <section className="admin-panel new-maze__size">
                        <MazeNameField value={name} onChange={setName} />
                        <h2>{text.size}</h2>
                        <label className="maze-field">{text.width}
                            <NumberInput label={text.width} min={2} max={200} value={width} onChange={setWidth} />
                        </label>
                        <label className="maze-field">{text.height}
                            <NumberInput label={text.height} min={2} max={200} value={height} onChange={setHeight} />
                        </label>
                        {generating && <label className="maze-field">{text.path}
                            <NumberInput label={text.path} min={1} max={cells - 1} value={minPath} onChange={setPath} />
                        </label>}
                        <DoorOption enabled={doors} change={setDoors} />
                    </section>
                    {generating && full && (
                        <MazeCounts userId={userId} max={cells - 2} counts={counts}
                            onChange={next => { resetError(); setCounts(next); }} />
                    )}
                    {error && <p className="maze-error" role="alert">{details || error.message}</p>}
                    <button className="maze-button maze-button--primary new-maze__submit" type="submit">
                        {generate.isPending ? <><span className="auth-spinner" />{text.generating}</>
                            : generating ? <><Icon name="wand" />{text.generate}</>
                                : <><Icon name="plus" />{text.create}</>}
                    </button>
                </div>
            </fieldset>
        </form>
    );
}
