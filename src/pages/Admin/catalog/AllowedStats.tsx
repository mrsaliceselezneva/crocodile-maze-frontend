import { statKeys, type Stat } from "@/components/combatStats";
import { items } from "@/i18n";

type Props = {
    id: string;
    value: Stat[];
    error?: string;
    hint?: string;
    onChange: (selection: Stat[]) => void;
};

export default function AllowedStats({ id, value, error, hint, onChange }: Props) {
    return <fieldset className="allowed-stats" id={id} tabIndex={-1}
        aria-invalid={!!error} aria-describedby={error ? id + "_error" : hint ? id + "_hint" : undefined}>
        <legend>{items.fields.allowed_stats}</legend>
        <div>
            {statKeys.map(stat => <label key={stat}>
                <input type="checkbox" checked={value.includes(stat)} value={stat}
                    onChange={event => onChange(event.target.checked ? [...value, stat] : value.filter(key => key !== stat))} />
                {items.stats[stat]}
            </label>)}
        </div>
        {hint && <small id={id + "_hint"}>{hint}</small>}
        {error && <span id={id + "_error"} className="maze-error" role="alert">{error}</span>}
    </fieldset>;
}
