import Icon from "@/components/Controls/Icon";
import Select from "@/components/Controls/Select";
import { common, newMaze as text } from "@/i18n";
import MazeMonsterCard from "./MazeMonsterCard";
import NoMimics from "./NoMimics";
import { useMazeMonsters } from "./useMazeMonsters";
import type { MonsterCount, ObjectCounts } from "./objectCounts";
import "./NewMaze.css";

type NumberProps = { label: string; value: number; min: number; max: number; onChange: (value: number) => void };

const objects = [{ key: "camps", icon: "camp" }, { key: "merchants", icon: "merchant" }] as const;

export function NumberInput({ label, value, min, max, onChange }: NumberProps) {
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

type Props = { userId: number; max: number; counts: ObjectCounts; onChange: (counts: ObjectCounts) => void };

export default function MazeCounts({ userId, max, counts, onChange }: Props) {
    return (
        <div className="new-maze__details">
            <MonsterCounts userId={userId} kind="MONSTER" max={max} rows={counts.monsters}
                onChange={monsters => onChange({ ...counts, monsters })} />
            <MonsterCounts userId={userId} kind="MIMIC" max={max} rows={counts.mimics}
                onChange={mimics => onChange({ ...counts, mimics })} />
            <section className="admin-panel new-maze__objects">
                <h2>{text.objects}</h2>
                {objects.map(({ key, icon }) => (
                    <div key={key} className="new-maze__object">
                        <span><Icon name={icon} />{text[key]}</span>
                        <Counter label={text[key]} min={0} max={max} value={counts[key]}
                            onChange={value => onChange({ ...counts, [key]: value })} />
                    </div>
                ))}
            </section>
        </div>
    );
}
