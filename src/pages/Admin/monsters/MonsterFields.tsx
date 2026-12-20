import { useState, type ReactNode } from "react";
import Icon from "@/components/Controls/Icon";
import Select from "@/components/Controls/Select";
import Intelligence from "@/components/MonsterCard/Intelligence";
import type { Attack, GameMonster } from "@/components/MonsterCard/monster";
import { items, monsters as text } from "@/i18n";
import { optionsFor } from "../options";
import DropPicker from "./DropPicker";

const { fields } = text;
const kinds = optionsFor(text.kinds);
const brains = optionsFor(text.intelligence).map(option => ({
    ...option, icon: <Intelligence value={option.value} />,
}));
const effects = optionsFor(text.effects).map(option => ({
    ...option, icon: <Icon name={option.value === "DAMAGE" ? "sword" : "shield"} />,
}));

type Props = {
    userId: number;
    values: GameMonster;
    errors: Record<string, string>;
    disabled: boolean;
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

type NumericProps = FieldProps & { value: number; onChange: (value: number) => void };

function NumberField({ name, label, error, value, onChange }: NumericProps) {
    return (
        <Field name={name} label={label} error={error}>
            <input {...input(name, error)} type="number" inputMode="numeric" min={name === "defense" ? 0 : 1}
                max={name === "drop_chance" ? 100 : 2147483647} step={1} required
                value={Number.isFinite(value) ? value : ""} onChange={event => onChange(event.target.valueAsNumber)} />
        </Field>
    );
}

function Actions({ values: { attacks }, errors, disabled, onChange }: Omit<Props, "userId">) {
    function update(index: number, patch: Partial<Attack>) {
        onChange({ attacks: attacks.map((action, i) => index === i ? { ...action, ...patch } : action) });
    }

    return (
        <section className="monster-actions" id="monster_attacks" tabIndex={-1}>
            <h2>{fields.attacks}</h2>
            {errors.attacks && <p className="maze-error" role="alert">{errors.attacks}</p>}
            {attacks.map((action, i) => {
                const key = `attacks_${i}_`;
                return (
                    <div className="monster-action" key={i} role="group" aria-label={`${fields.attacks} · ${i + 1}`}>
                        <Field name={key + "name"} label={items.fields.name} error={errors[key + "name"]}>
                            <input {...input(key + "name", errors[key + "name"])} value={action.name} maxLength={150}
                                onChange={event => update(i, { name: event.target.value })} />
                        </Field>
                        <Field name={key + "effect"} label={fields.effect} error={errors[key + "effect"]}>
                            <Select id={`monster_${key}effect`} label={fields.effect} value={action.effect}
                                disabled={disabled} options={effects} onChange={effect => update(i, { effect })} />
                        </Field>
                        <NumberField name={key + "value"} label={fields.value} value={action.value}
                            error={errors[key + "value"]} onChange={value => update(i, { value })} />
                        <NumberField name={key + "speed"} label={fields.speed} value={action.speed}
                            error={errors[key + "speed"]} onChange={speed => update(i, { speed })} />
                        <button className="maze-button maze-button--quiet maze-button--icon" type="button"
                            title={text.removeAction} aria-label={`${text.removeAction} ${i + 1}`}
                            onClick={() => onChange({ attacks: attacks.filter((_, n) => n !== i) })}>
                            <Icon name="trash" />
                        </button>
                    </div>
                );
            })}
            <button type="button" className="maze-button maze-button--quiet monster-add"
                onClick={() => onChange({ attacks: [...attacks, { name: "", effect: "DAMAGE", value: 1, speed: 1 }] })}>
                <Icon name="plus" />{text.addAction}
            </button>
            <p className="monster-hint">{text.speedHint}</p>
        </section>
    );
}

export default function MonsterFields(props: Props) {
    const { userId, values, errors, disabled, onChange } = props;
    const [selecting, setSelecting] = useState(false);

    function number(name: "health" | "coins" | "defense" | "drop_chance") {
        return <NumberField name={name} label={fields[name]} value={values[name]} error={errors[name]}
            onChange={value => onChange({ [name]: value })} />;
    }

    return (
        <>
            <div className="monster-fields">
                <Field name="name" label={items.fields.name} error={errors.name}>
                    <input {...input("name", errors.name)} value={values.name} maxLength={150}
                        onChange={event => onChange({ name: event.target.value })} />
                </Field>
                <Field name="intelligence" label={fields.intelligence} error={errors.intelligence}>
                    <Select id="monster_intelligence" label={fields.intelligence} value={values.intelligence} options={brains}
                        disabled={disabled} onChange={intelligence => onChange({ intelligence })} />
                </Field>
                {number("health")}
                {number("coins")}
                {number("defense")}
                <Field name="kind" label={fields.kind} error={errors.kind}>
                    <Select id="monster_kind" label={fields.kind} value={values.kind} options={kinds}
                        disabled={disabled} onChange={kind => onChange({ kind })} />
                </Field>
            </div>
            {values.kind === "MIMIC" && (
                <div className="monster-drop">
                    <Field name="drop_item_id" label={fields.drop_item_id} error={errors.drop_item_id}>
                        <button type="button" className="maze-button" id="monster_drop_item_id"
                            title={values.drop_item_id ? text.replaceItem : text.dropItem}
                            onClick={() => setSelecting(true)}>
                            <Icon name="chest" />
                            <span>{values.drop_item_name || text.dropItem}</span>
                            <Icon name={values.drop_item_id ? "edit" : "plus"} />
                        </button>
                    </Field>
                    {number("drop_chance")}
                    <p className="monster-hint">{values.drop_item_id && !values.drop_item_available
                        ? text.unavailable : text.mimicHint}</p>
                    {selecting && (
                        <DropPicker userId={userId} selected={values.drop_item_id} onClose={() => setSelecting(false)}
                            onSelect={item => {
                                onChange({ drop_item_id: item.id, drop_item_name: item.name, drop_item_available: true });
                                setSelecting(false);
                            }} />
                    )}
                </div>
            )}
            <Field name="description" label={items.fields.description} error={errors.description}>
                <textarea {...input("description", errors.description)} rows={1} value={values.description}
                    onChange={event => onChange({ description: event.target.value })} />
            </Field>
            <Actions {...props} />
        </>
    );
}
