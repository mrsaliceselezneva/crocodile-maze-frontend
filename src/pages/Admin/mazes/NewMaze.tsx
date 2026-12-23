import { useState, type KeyboardEvent, type SubmitEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminApiError, adminRequest } from "@/api/admin";
import Icon from "@/components/Controls/Icon";
import Select from "@/components/Controls/Select";
import { common, newMaze as text } from "@/i18n";
import MazeMonsterCard from "./MazeMonsterCard";
import NoMimics from "./NoMimics";
import { DoorOption } from "./DoorOption";
import { emptyMaze, readGrid, type MazeGrid } from "./model";
import { useMazeMonsters } from "./useMazeMonsters";
import "./NewMaze.css";

type Props = { userId: number; onCreate: (maze: MazeGrid) => void };
type MonsterCount = { monster_id: number; count: number };
type NumberProps = { label: string; value: number; min: number; max: number; onChange: (value: number) => void };

const methods = [{ key: "manual", icon: "edit" }, { key: "generation", icon: "wand" }] as const;
const objects = [{ key: "camps", icon: "camp" }, { key: "merchants", icon: "merchant" }] as const;

function NumberInput({ label, value, min, max, onChange }: NumberProps) {
    return (
        <input aria-label={label} type="number" inputMode="numeric" className="maze-input"
            min={min} max={max} step={1} required value={Number.isFinite(value) ? value : ""}
            onChange={event => onChange(event.target.valueAsNumber)} />
    );
}

function Counter(props: NumberProps) {
    const { label, value, min, max, onChange } = props;
    return (
        <div className="new-maze__counter" role="group" aria-label={label}>
            <button type="button" className="maze-button maze-button--icon maze-button--quiet"
                aria-label={`${text.minus} · ${label}`} disabled={value <= min}
                onClick={() => onChange(Number.isFinite(value) ? value - 1 : min)}>
                <Icon name="minus" />
            </button>
            <NumberInput {...props} />
            <button type="button" className="maze-button maze-button--icon maze-button--quiet"
                aria-label={`${text.plus} · ${label}`} disabled={value >= max}
                onClick={() => onChange(Number.isFinite(value) ? value + 1 : min + 1)}>
                <Icon name="plus" />
            </button>
        </div>
    );
}

type MonsterProps = {
    userId: number;
    kind: "MONSTER" | "MIMIC";
    max: number;
    rows: MonsterCount[];
    onChange: (rows: MonsterCount[]) => void;
};

function MonsterCounts({ userId, kind, max, rows, onChange }: MonsterProps) {
    const query = useMazeMonsters(userId);
    const mimic = kind === "MIMIC";
    const label = mimic ? text.mimicType : text.monsterType;
    const selected = new Set(rows.map(row => row.monster_id));
    const catalog = (query.data ?? []).filter(monster => monster.kind === kind);
    const options = catalog.map(({ id, name, intelligence }) => ({
        value: id, label: name, ...(intelligence === "BOSS" && { icon: <Icon name="crown" /> }),
    }));
    const next = options.find(option => !selected.has(option.value));

    function update(index: number, patch: Partial<MonsterCount>) {
        onChange(rows.map((row, i) => i === index ? { ...row, ...patch } : row));
    }

    return (
        <section className="admin-panel new-maze__monsters">
            <h2><Icon name={mimic ? "treasure" : "beast"} />{mimic ? text.chests : text.monsters}</h2>
            {query.isPending ? <p role="status">{common.loading}</p>
                : query.error ? <p className="maze-error" role="alert">{query.error.message}{" "}
                    <button className="maze-button" type="button" disabled={query.isFetching}
                        onClick={() => void query.refetch()}>{common.retry}</button>
                </p> : !options.length && (mimic ? <NoMimics /> : <p>{text.emptyCatalog}</p>)}
            {rows.map(({ monster_id, count }, index) => {
                const available = options.filter(option => option.value === monster_id || !selected.has(option.value));
                const monster = catalog.find(m => m.id === monster_id);
                const name = monster?.name;
                if (!name) available.unshift({ value: monster_id, label: text.missingType });
                return (
                    <div className="new-maze__monster" key={index}>
                        <Select label={`${label} ${index + 1}`} options={available}
                            value={monster_id} onChange={id => update(index, { monster_id: id })} />
                        <Counter label={name || text.missingType} min={1} max={max} value={count}
                            onChange={value => update(index, { count: value })} />
                        <button className="maze-button maze-button--quiet maze-button--icon" type="button"
                            aria-label={`${text.removeType} · ${name || text.missingType}`} title={text.removeType}
                            onClick={() => onChange(rows.filter((_, i) => index !== i))}>
                            <Icon name="trash" />
                        </button>
                        {monster && <MazeMonsterCard key={monster.id} userId={userId} monster={monster} />}
                    </div>
                );
            })}
            <button type="button" className="maze-button maze-button--quiet new-maze__add" disabled={!next}
                onClick={() => next && onChange([...rows, { monster_id: next.value, count: 1 }])}>
                <Icon name="plus" />{mimic ? text.addMimic : text.addType}
            </button>
        </section>
    );
}

export default function NewMaze({ userId, onCreate }: Props) {
    const client = useQueryClient();
    const [method, setMethod] = useState<"manual" | "generation">("manual");
    const [full, setFull] = useState(false);
    const [doors, setDoors] = useState(false);
    const [width, setWidth] = useState(120);
    const [height, setHeight] = useState(80);
    const [path, setPath] = useState<number>();
    const [counts, setCounts] = useState({ camps: 0, merchants: 0 });
    const [monsters, setMonsters] = useState<MonsterCount[]>([]);
    const [mimics, setMimics] = useState<MonsterCount[]>([]);
    const generating = method === "generation";
    const cells = Math.max(4, width * height || 0);
    // Подстраиваем только исходное значение. Введённую вручную длину сохраняем при смене размеров.
    const minPath = path ?? Math.min(160, cells - 1);
    const generate = useMutation({
        retry: false,
        networkMode: "always",
        gcTime: 0,
        mutationFn: async () => {
            // Сундук занимает одну клетку и всегда связан с выбранным мимиком.
            const total = counts.camps + counts.merchants
                + [...monsters, ...mimics].reduce((sum, row) => sum + row.count, 0);
            if (full && total > cells - 2) throw new Error(text.capacity.replace("{count}", String(cells - 2)));
            const data = await adminRequest<MazeGrid>(client, userId, "mazes/generate", {
                method: "POST",
                body: { width, height, min_path: minPath, ...(full && { ...counts, monsters, mimics }) },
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
        if (generating) generate.mutate(undefined, { onSuccess: onCreate });
        else onCreate({ ...emptyMaze(width, height), doors_enabled: doors });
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
                        <div className="new-maze__details">
                            <MonsterCounts userId={userId} kind="MONSTER" max={cells - 2} rows={monsters}
                                onChange={rows => { resetError(); setMonsters(rows); }} />
                            <MonsterCounts userId={userId} kind="MIMIC" max={cells - 2} rows={mimics}
                                onChange={rows => { resetError(); setMimics(rows); }} />
                            <section className="admin-panel new-maze__objects">
                                <h2>{text.objects}</h2>
                                {objects.map(({ key, icon }) => (
                                    <div key={key} className="new-maze__object">
                                        <span><Icon name={icon} />{text[key]}</span>
                                        <Counter label={text[key]} min={0} max={cells - 2} value={counts[key]}
                                            onChange={value => { resetError(); setCounts({ ...counts, [key]: value }); }} />
                                    </div>
                                ))}
                            </section>
                        </div>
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
