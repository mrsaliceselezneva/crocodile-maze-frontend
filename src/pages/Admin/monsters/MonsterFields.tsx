import { useState, type ReactNode } from "react";
import { statKeys } from "@/components/combatStats";
import Icon from "@/components/Controls/Icon";
import Select from "@/components/Controls/Select";
import { Hourglass } from "@/components/ItemCard/ItemMarks";
import Intelligence from "@/components/MonsterCard/Intelligence";
import {
    actionChances, behaviorOf, canRoam, chanceLabel, defaultAttackStats,
    intelligenceLevels, type Attack, type GameMonster,
} from "@/components/MonsterCard/monster";
import { items, monsters as text } from "@/i18n";
import AllowedStats from "../catalog/AllowedStats";
import { optionsFor } from "../options";
import DropPicker from "./DropPicker";
import { bossIntellectMin, changeBehavior, newAction } from "./model";

const { fields } = text;
const behaviors = [
    ...optionsFor(text.intelligence).map(({ value, label }) => ({
        value, label: `${intelligenceLevels[value]} · ${label}`, icon: <Intelligence value={value} />,
    })),
    { value: "MIMIC" as const, label: text.kinds.MIMIC, icon: <Intelligence value="MIMIC" /> },
];
const effects = optionsFor(text.effects);
const speeds = ([1, 2] as const).map(value => ({
    value, label: String(value),
    icon: <span className="monster-time" title={items.actionHints[value === 1 ? "QUICK" : "FULL"]}>
        <Hourglass />{value === 2 && <Hourglass />}
    </span>,
}));

type Props = {
    userId: number;
    values: GameMonster;
    errors: Record<string, string>;
    disabled: boolean;
    imageField: ReactNode;
    onChange: (patch: Partial<GameMonster>) => void;
};

type FieldProps = { name: string; label: string; error?: string };

function Field({ name, label, error, children }: FieldProps & { children: ReactNode }) {
    return (
        <div className="maze-field">
            <label htmlFor={`monster_${name}`}>{label}</label>
            {children}
            {error && <span id={`monster_${name}_error`} className="maze-error" role="alert">{error}</span>}
        </div>
    );
}

function input(name: string, error?: string) {
    return {
        id: `monster_${name}`, className: "maze-input", "aria-invalid": !!error,
        "aria-describedby": error ? `monster_${name}_error` : undefined,
    };
}

type NumericProps = FieldProps & { value: number; min?: number; onChange: (value: number) => void };

function NumberField({ name, label, error, value, min = name === "defense" ? 0 : 1, onChange }: NumericProps) {
    return (
        <Field name={name} label={label} error={error}>
            <input {...input(name, error)} type="number" inputMode="numeric" min={min}
                step={1} required
                value={Number.isFinite(value) ? value : ""} onChange={event => onChange(event.target.valueAsNumber)} />
        </Field>
    );
}

function Actions({ values: { attacks }, errors, disabled, onChange }: Pick<Props, "values" | "errors" | "disabled" | "onChange">) {
    const chances = actionChances(attacks);
    function update(index: number, patch: Partial<Attack>) {
        onChange({ attacks: attacks.map((action, i) => index === i ? { ...action, ...patch } : action) });
    }

    return (
        <section className="item-effects monster-actions" id="monster_attacks" tabIndex={-1}>
            <div className="item-effects__header">
                <strong>{fields.attacks}</strong>
                <button type="button" className="maze-button maze-button--quiet"
                    onClick={() => onChange({ attacks: [...attacks, newAction(attacks)] })}>
                    <Icon name="plus" />{items.create}
                </button>
            </div>
            <p className="monster-hint">{text.chanceDescription}</p>
            {errors.attacks && <p className="maze-error" role="alert">{errors.attacks}</p>}
            {attacks.map((action, i) => {
                const key = `attacks_${i}_`;
                return (
                    <div className="monster-action" key={i} role="group" aria-label={`${fields.effect} ${i + 1}`}>
                        <Field name={key + "effect"} label={fields.effect} error={errors[key + "effect"]}>
                            <Select id={`monster_${key}effect`} label={fields.effect} value={action.effect}
                                disabled={disabled} options={effects} onChange={effect => {
                                    if (effect !== action.effect) update(i, { effect, allowed_stats: defaultAttackStats(effect) });
                                }} />
                        </Field>
                        <NumberField name={key + "value"} label={fields.value} value={action.value}
                            error={errors[key + "value"]} onChange={value => update(i, { value })} />
                        <Field name={key + "speed"} label={fields.speed} error={errors[key + "speed"]}>
                            <Select id={`monster_${key}speed`} label={fields.speed} options={speeds} value={action.speed}
                                disabled={disabled} onChange={speed => update(i, { speed })} />
                        </Field>
                        <output className="monster-chance" title={text.initialChance}>
                            {fields.chance} <b>{chanceLabel(chances[i])}</b>
                        </output>
                        <Field name={key + "description"} label={fields.actionDescription} error={errors[key + "description"]}>
                            <input {...input(key + "description", errors[key + "description"])} value={action.description}
                                placeholder={fields.actionDescription} maxLength={150}
                                onChange={event => update(i, { description: event.target.value })} />
                        </Field>
                        {defaultAttackStats(action.effect).length > 0 && <AllowedStats
                            id={`monster_${key}allowed_stats`} value={action.allowed_stats} error={errors[key + "allowed_stats"]}
                            onChange={allowed_stats => update(i, { allowed_stats })} />}
                        <button className="maze-button maze-button--quiet maze-button--icon" type="button"
                            title={text.removeAction} aria-label={`${text.removeAction} ${i + 1}`}
                            onClick={() => onChange({ attacks: attacks.filter((_, n) => n !== i) })}>
                            <Icon name="trash" />
                        </button>
                    </div>
                );
            })}
            <p className="monster-hint">{text.speedHint}</p>
        </section>
    );
}

export default function MonsterFields(props: Props) {
    const { userId, values, errors, disabled, imageField, onChange } = props;
    const [selecting, setSelecting] = useState(false);
    const behavior = behaviorOf(values);
    const roaming = canRoam(behavior);
    const boss = behavior === "BOSS";
    const choose = boss ? text.chooseReward : text.dropItem;
    const replace = boss ? text.replaceReward : text.replaceItem;

    function number(name: "health" | "coins" | "defense" | "radius" | "points") {
        return <NumberField name={name} label={fields[name]} value={values[name]} error={errors[name]}
            onChange={value => onChange({ [name]: value })} />;
    }

    return (
        <div className="monster-fields">
            <div className="monster-identity">
                <Field name="name" label={items.fields.name} error={errors.name}>
                    <input {...input("name", errors.name)} value={values.name} maxLength={150}
                        onChange={event => onChange({ name: event.target.value })} />
                </Field>
                <Field name="intelligence" label={fields.intelligence} error={errors.intelligence || errors.kind}>
                    <Select id="monster_intelligence" label={fields.intelligence} value={behavior}
                        options={behaviors} disabled={disabled}
                        onChange={value => onChange(changeBehavior(values, value))} />
                </Field>
            </div>
            <div className="monster-stats">
                {number("health")}
                {number("defense")}
                {number("coins")}
                {roaming && number("radius")}
            </div>
            {roaming && <p className="monster-hint">{text.radiusDescription} {text.behavior[behavior]}</p>}
            <div className="monster-attributes">
                {statKeys.map(stat => <NumberField key={stat} name={stat}
                    label={boss && stat === "intellect" ? text.bossIntellect.replace("{min}", String(bossIntellectMin))
                        : items.stats[stat]}
                    min={boss && stat === "intellect" ? bossIntellectMin : 1}
                    value={values[stat]} error={errors[stat]} onChange={value => onChange({ [stat]: value })} />)}
            </div>
            <p className="monster-hint">{text.statsHint}</p>
            {(boss || values.kind === "MIMIC") && (
                <div className="monster-drop" data-boss={boss || undefined}>
                    <Field name="drop_item_id" label={boss ? text.bossReward : fields.drop_item_id} error={errors.drop_item_id}>
                        <button type="button" className="maze-button" id="monster_drop_item_id"
                            title={values.drop_item_id ? replace : choose} aria-haspopup="dialog"
                            onClick={() => setSelecting(true)}>
                            <Icon name="chest" />
                            <span>{values.drop_item_name || text.choose}</span>
                            <Icon name={values.drop_item_id ? "edit" : "plus"} />
                        </button>
                    </Field>
                    {boss && number("points")}
                    <Field name="drop_chance" label={boss ? fields.drop_chance : text.mimicChance}>
                        <output id="monster_drop_chance">
                            {values.drop_item_available ? `${values.drop_chance}%` : "—"}
                        </output>
                    </Field>
                    <p className="monster-hint">{values.drop_item_id && !values.drop_item_available
                        ? (boss ? text.unavailableReward : text.unavailable) : (boss ? text.bossHint : text.mimicHint)}</p>
                    {selecting && (
                        <DropPicker userId={userId} boss={boss} selected={values.drop_item_id} onClose={() => setSelecting(false)}
                            onSelect={item => {
                                onChange({ drop_item_id: item.id, drop_item_name: item.name,
                                    drop_item_available: true, drop_chance: item.chance });
                                setSelecting(false);
                            }} />
                    )}
                </div>
            )}
            <Field name="description" label={items.fields.description} error={errors.description}>
                <textarea {...input("description", errors.description)} rows={1} value={values.description}
                    onChange={event => onChange({ description: event.target.value })} />
            </Field>
            {imageField}
            <Actions {...props} />
        </div>
    );
}
