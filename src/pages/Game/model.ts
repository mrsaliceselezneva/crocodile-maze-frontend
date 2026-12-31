import type { mazes } from "../../i18n/index.ts";
import type { Avatar } from "../../api/avatar.ts";
import type { DoorSymbol } from "../../components/doorSymbols.ts";
import type { MazeFinish } from "../../api/mazeFinish.ts";
import text from "../../i18n/ru/game.json" with { type: "json" };
import type { GameMonster } from "../../components/MonsterCard/monster.ts";
import { automaticSpell, usesBlood, type GameItem, type MagicEffect } from "../../components/ItemCard/item.ts";
import { isSummon, type CompanionKind } from "../../components/ItemCard/companion.ts";
import type { CombatStats, Stat } from "../../components/combatStats.ts";
import { damageLabel, type Cell, type Page, type Slot } from "../Inventory/slots.ts";

// По часовой стрелке. Каждый поворот сдвигает направление на четверть круга.
export const directions = ["UP", "RIGHT", "DOWN", "LEFT"] as const;
export type Direction = typeof directions[number];

export function mapDirection(relative: Direction, facing: Direction = "UP"): Direction {
    return directions[(directions.indexOf(relative) + directions.indexOf(facing)) % 4];
}

// Одну сторону клетки участники могут видеть под разными углами.
export function relativeDirection(absolute: Direction, facing: Direction = "UP"): Direction {
    return directions[(directions.indexOf(absolute) - directions.indexOf(facing) + 4) % 4];
}

export const keys: Record<string, Direction> = {
    ArrowLeft: "LEFT", ArrowUp: "UP", ArrowDown: "DOWN", ArrowRight: "RIGHT",
};
export type Assignment = MazeFinish & {
    id: number;
    group_id: number;
    group_name: string;
    can_manage?: boolean;
    code: string;
    name?: string;
    width: number;
    height: number;
    started: boolean;
    moves: number;
    finished_at: string | null;
    locked: boolean;
};

export type Encounter = Pick<GameMonster,
    "name" | "kind" | "intelligence" | "radius" | "health" | "defense" | "coins" | "points" | "attacks"
    | "drop_item_name" | "drop_item_available"
> & CombatStats & {
    drop_chance: number | null;
    has_image: boolean;
};

export type Option = {
    id: number; name: string; description: string; value: number; speed: 1 | 2;
    stat?: Stat; bonus?: number;
    mana_cost?: number; magic_effect?: MagicEffect | "";
};
export type Spell = Omit<Option, "speed" | "stat"> & {
    speed: 0; stat: "intellect"; slot: Page; mana_cost: number; magic_effect: MagicEffect | "";
};
export type Upgrade = Stat | "max_health" | "max_mana";
export type StudentStats = CombatStats & {
    costs: Record<Upgrade, number>;
    max_health: number;
    health: number | null;
    health_limit: number;
    max_mana: number;
    mana: number | null;
    mana_limit: number;
    points: number;
    in_battle: boolean;
    revision: number;
};
export type Roll = {
    side: "HERO" | "MONSTER" | "COMPANION"; face: number; stat: Stat; bonus: number; target: number; damage: number; dodged: boolean;
    reduced?: number;
    absorbed?: number;
};
// До появления slot все доступные зелья лежали в карманах.
export type Potion = Option & { slot?: Cell | "pocket_1" | "pocket_2"; resource?: "health" | "mana" };
export type PotionGroup = Potion & { count: number; source: "bag" | "pocket" };
export type HeroCompanion = { kind: CompanionKind; remaining: number; attack: number; defense: number; daily_cost: number };
export type Material = { id: number; name: string; value: number };
export type ForgeOptions = { swords: Material[]; shields: Material[] };
export type Hero = CombatStats & {
    companion?: HeroCompanion | null;
    forge?: ForgeOptions | null;
    health: number;
    max_health: number;
    mana: number;
    max_mana: number;
    defense: number;
    coins: number;
    weapons: Option[];
    shields: Option[];
    spells: Spell[];
    swaps: { item_id: number; hand_id: number; incoming: string; outgoing: string; to_bag: boolean }[];
    potions: Potion[];
    tent_id: number | null;
    loot: Loot | null;
};
export type Battle = {
    hero_effects: MagicEffect[];
    enemy_effects: MagicEffect[];
    dodge_chance: number;
    flee_chance: number;
    defend_chance?: number;
    defending?: boolean;
    defense_bonus?: number;
    defense_gain?: number;
    dodge_reduction?: number;
    maneuvers?: {
        worn: number; packed: number;
        dodge_bonus: number; defend_bonus: number; flee_bonus: number;
        dodge_penalty: number; flee_penalty: number;
    };
    dodging: boolean;
    health: number;
    defense: number;
    round: number;
    monster_first: boolean;
    remaining: 1 | 2;
    attack_index: number;
    chances: number[];
    learned: boolean;
};
export type Offer = Omit<GameItem, "image"> & { id: number; price: number; slot: Slot | ""; has_image: boolean };
export type Loot = Offer;
export type Shop = { buy: (Offer & { offer_index: number; remaining: number })[]; resets_at: string };

type Companion = { id: number; username: string };
export type Cellmate = Companion & { avatar: Avatar | null };
export type Squad = {
    leader_id?: number | null;
    ballots?: { student_id: number; candidate_id: number | null }[];
    signals?: { student_id: number; direction: Direction | "OPEN" | null; note: string }[];
    gift?: { sender_id: number; recipient_id: number; item_id: number; name: string; until: string } | null;
    steps?: number | null;
    members: (Companion & { steps: number; avatar?: Avatar | null; companion_kind?: CompanionKind | null })[];
    cellmates?: Cellmate[];
    nearby: Companion[];
    invited_by: Companion | null;
    invited: Companion[];
    proposal: { direction: Direction | "OPEN"; proposer_id: number; confirmed: number[]; until?: string } | null;
    turn_id: number | null;
    can_skip: boolean;
    order: number[];
};
export type SquadCommand = { squad: "INVITE" | "REVOKE" | "ELECT"; student_id: number }
    | { squad: "NOTE"; note: string }
    | { squad: "OFFER"; student_id: number; item_id: number }
    | { squad: "RECEIVE" | "REFUSE" | "WITHDRAW"; item_id: number }
    | { squad: "ACCEPT" | "DECLINE" | "LEAVE" | "CONFIRM" | "CANCEL" | "SKIP" | "CONSENSUS" };

// Первый финиш может случиться за секунду до смены дня, когда closes_at ещё не получен.
export function queueInterval(now = Date.now(), limit = 30_000) {
    const day = 86_400_000;
    const elapsed = (now + 4 * 3_600_000) % day;
    return Math.min(limit, day - elapsed + 100);
}

// По окончании запрета запрашиваем состояние. Разрешить переходы может только сервер.
export function refreshInterval(shop?: Shop | null, now = Date.now(), movementLockedUntil?: string | null) {
    let interval = shop ? 5_000 : queueInterval(now);
    for (const deadline of [shop?.resets_at, movementLockedUntil]) {
        const remaining = deadline ? Date.parse(deadline) - now : 0;
        if (remaining > 0) interval = Math.min(interval, remaining + 100);
    }
    return interval;
}

export type CardAction = { action: "DODGE" | "DEFEND" | "FLEE" }
    | { action: "ATTACK" | "GUARD" | "USE" | "CAST"; item_id: number }
    | { action: "SWAP"; item_id: number; hand_id: number };
export type CompanionAction = "COMPANION_ATTACK" | "COMPANION_GUARD";
export type Action = CardAction | { action: "OPEN" | "RESPAWN" | "END_TURN" | "SAVE_CAMP" | "SKIP_CAMP" | "DISMISS" | CompanionAction }
    | { action: "PITCH" | "RAISE" | "SUMMON" | "GUIDANCE"; item_id: number }
    | { action: "FORGE"; item_id: number; sword_id: number; shield_id: number; confirmed: true }
    | { action: "BUY"; item_id: number; offer_index: number }
    | { action: "LEAVE"; item_id: number }
    | { action: "TAKE"; item_id: number; discard_ids: number[] };
export type Command = { direction: Direction } | Action | SquadCommand;

export type Run = Assignment & {
    guidance?: {
        direction: Direction | null;
        until: string;
        server_time: string;
        receivedAt?: number;
    };
    locks?: {
        keys: DoorSymbol[];
        found: DoorSymbol | null;
        doors: { direction: Direction; symbol: DoorSymbol; locked: boolean }[];
    };
    squad?: Squad | null;
    steps: number;
    revision: number;
    position: number;
    checkpoint: number | null;
    camp_pending: boolean;
    camping: boolean;
    rest_at: string | null;
    respawn_pending: boolean;
    movement_locked_until: string | null;
    facing: Direction;
    directions: Direction[];
    cell: keyof typeof mazes.types;
    visited: number[];
    visited_exits: number[];
    memory: { index: number; path: number }[];
    fallen?: boolean;
    after_victory?: boolean;
    tracks?: { direction: Direction; age: number }[];
    hero: Hero;
    can_open: boolean;
    encounter: Encounter | null;
    battle: Battle | null;
    shop: Shop | null;
    event: string | null;
    defense_result?: number;
    log: string[];
    rolls: Roll[];
};

// Время на устройстве может отличаться от серверного. Перезагрузка не даёт новый час.
export function guidanceDeadline(hint: Run["guidance"]) {
    if (!hint) return 0;
    const end = Date.parse(hint.until);
    return hint.receivedAt == null ? end : hint.receivedAt + (end - Date.parse(hint.server_time));
}

export function runInterval(run?: Run, now = Date.now()) {
    const interval = refreshInterval(run?.shop, now, run?.movement_locked_until);
    const squad = run?.squad;
    if (!squad || run.closed || run.finished_at || run.camping || run.movement_locked_until
        || (run.battle && !squad.members.length)) return interval;
    // В одиночку ждём приглашений. Когда кто-то уже ждёт ответа, опрашиваем чаще.
    const active = squad.members.length || squad.invited_by || squad.invited.length;
    return Math.min(interval, active ? 1_500 : 5_000);
}

export function inviteCandidates(squad: Squad, userId?: number) {
    const { members, invited, nearby } = squad;
    if (squad.proposal || squad.invited_by || (members.length || 1) + invited.length >= 3) return [];
    return nearby.filter(person => person.id !== userId && !invited.some(invite => invite.id === person.id)
        && !members.some(member => member.id === person.id));
}

export function squadSteps(squad?: Squad | null) {
    if (!squad?.members.length) return null;
    return Math.min(squad.steps ?? Infinity, ...squad.members.map(member => member.steps));
}

export function squadBlocksMove(squad?: Squad | null) {
    return !!squad?.proposal || squadSteps(squad) === 0;
}

function canManageSquad(run: Run, command: SquadCommand, userId?: number) {
    const squad = run.squad;
    if (!squad || !run.started || run.camping || run.movement_locked_until) return false;
    if (run.battle || run.encounter) {
        return command.squad === "SKIP" && squad.can_skip && !!userId && !!squad.turn_id
            && squad.turn_id !== userId && squad.order.includes(userId);
    }
    const together = !squad.proposal && squad.members.some(member => member.id === userId);
    switch (command.squad) {
        case "ELECT": return together && command.student_id !== squad.leader_id
            && squad.members.some(member => member.id === command.student_id);
        case "CONSENSUS": return together && !!squad.leader_id;
        case "NOTE": return together && !!squad.leader_id && userId !== squad.leader_id && command.note.length <= 100;
        case "OFFER": return together && !squad.gift && command.student_id !== userId && command.item_id > 0
            && squad.members.some(member => member.id === command.student_id);
        case "WITHDRAW": return together && squad.gift?.item_id === command.item_id && squad.gift.sender_id === userId;
        case "REFUSE":
        case "RECEIVE": return together && squad.gift?.item_id === command.item_id && squad.gift.recipient_id === userId;
        case "INVITE": return inviteCandidates(squad, userId).some(student => student.id === command.student_id);
        case "REVOKE": return squad.invited.some(student => student.id === command.student_id);
        case "ACCEPT":
        case "DECLINE": return !!squad.invited_by;
        case "LEAVE": return squad.members.length > 0;
        case "CONFIRM": return !!squad.proposal && !!userId && !squad.proposal.confirmed.includes(userId)
            && (squad.proposal.direction === "OPEN" || squadSteps(squad) !== 0);
        case "CANCEL": return !!squad.proposal;
        case "SKIP": return false;
    }
}

export type Queue = { loot_assignment_id?: number; camp_assignment_id?: number; steps: number; results: Assignment[] };

export function activeRun(queue: Queue | undefined, requested?: number, group?: number) {
    const pending = queue?.loot_assignment_id ?? queue?.camp_assignment_id;
    const id = pending ?? requested;
    const current = queue?.results.find(row => row.id === id);
    // Добыча или костёр могут вернуть игрока в другую группу. Без доступа к карточке возвращаемся к списку.
    const groupId = group && current?.can_manage !== false
        ? current?.group_id ?? (id === requested ? group : undefined) : undefined;
    return { id, pending, current, groupId };
}

export function queueAfterRun(queue: Queue, run: Run): Queue {
    const { id, started, moves, steps, finished_at, winner, winners, closed, won_at, closes_at } = run;
    return {
        ...queue,
        loot_assignment_id: run.hero.loot ? id : queue.loot_assignment_id !== id ? queue.loot_assignment_id : undefined,
        camp_assignment_id: run.camp_pending ? id : queue.camp_assignment_id !== id ? queue.camp_assignment_id : undefined,
        steps,
        results: queue.results.map(row => row.id === id
            ? { ...row, started, moves, finished_at, winner, winners, closed, won_at, closes_at,
                ...(run.can_manage !== undefined && { can_manage: run.can_manage }) } : row),
    };
}

export function needsStart(queue: Queue, id: number) {
    if (queue.camp_assignment_id || queue.loot_assignment_id) return false;
    const maze = queue.results.find(row => row.id === id);
    return !!maze && !maze.started && !maze.moves && !maze.locked && !maze.closed && !maze.finished_at;
}

// Игрок выбирает, где освободить место. Внутри каждого отделения расходуем один экземпляр.
export function groupPotions(potions: Potion[]) {
    const groups: PotionGroup[] = [];
    for (const potion of potions) {
        const source = potion.slot?.startsWith("bag_") ? "bag" : "pocket";
        const same = groups.find(p => p.name === potion.name && p.value === potion.value
            && (p.resource ?? "health") === (potion.resource ?? "health")
            && p.source === source && p.description === potion.description);
        if (same) same.count++;
        else groups.push({ ...potion, speed: 1, source, count: 1 });
    }
    return groups;
}

export function potionBlocked(hero: Hero, potion: Potion) {
    if (potion.resource === "mana") return hero.mana < hero.max_mana ? undefined : text.fullMana;
    return hero.health < hero.max_health ? undefined : text.fullHealth;
}

export function potionEffect(potion: Potion) {
    return (potion.resource === "mana" ? text.restoreMana : text.heal).replace("{value}", String(potion.value));
}

export function spellCostError(spell: Spell, hero: Hero) {
    if (spell.magic_effect === "FORGED" && spell.mana_cost === 0) return;
    if (usesBlood(spell.magic_effect) && !(hero.health > 1)) return text.needBlood;
    if (!(spell.mana_cost > 0 && spell.mana_cost <= hero.mana)) return text.needMana;
}

export function spellBlocked(spell: Spell, hero: Hero, battle: Battle) {
    const effect = spell.magic_effect;
    if (effect === "GUIDANCE") return text.starOutside;
    if (isSummon(effect)) return effect === "RAISE" ? text.onlyAtBones : text.companion.onlyOutside;
    if (effect && automaticSpell(effect)) {
        const friendly = battle.hero_effects ?? [];
        const hostile = battle.enemy_effects ?? [];
        if (effect === "LUCK" || effect === "CRIT") {
            if (friendly.includes("LUCK") || friendly.includes("CRIT")) return text.luckActive;
        } else if (effect === "JINX" || effect === "FUMBLE") {
            if (hostile.includes("JINX") || hostile.includes("FUMBLE")) return text.jinxActive;
        } else if ((effect === "ECHO" || effect === "BONE" ? friendly : hostile).includes(effect)) return text.magicActive;
    }
    return spellCostError(spell, hero);
}

export function effectText(value: number, effect: string) {
    if (effect === "HEAL") return text.heal.replace("{value}", String(value));
    if (effect === "DEFENSE") return text.block.replace("{value}", String(value));
    return damageLabel(value);
}

export function companionCanAct(hero: Hero, action: CompanionAction) {
    const ally = hero.companion;
    if (!ally || !(ally.remaining > 0) || (ally.kind === "SKELETON" && !(hero.health > 1))) return false;
    if (action === "COMPANION_ATTACK") return ally.attack > 0;
    return ally.kind !== "WOLF" && ally.kind !== "BANSHEE" && ally.defense > 0 && (ally.kind !== "GOLEM" || hero.mana > 0);
}

export function restCost(ally?: HeroCompanion | null) {
    if (ally?.kind === "SKELETON") return text.companion.skeletonRest;
    if (ally?.kind === "BANSHEE") return text.companion.bansheeRest.replace("{value}", String(ally.daily_cost));
    if (ally?.kind === "FORGED") return text.companion.forgedRest;
}

// Баланс шагов ограничивает только перемещение. Состав действий определяет сервер.
export function canPlay(run: Run, command: Command, userId?: number): boolean {
    if (run.finished_at || run.closed || run.locked) return false;
    const respawning = "action" in command && command.action === "RESPAWN";
    if (run.respawn_pending || respawning) return !!run.respawn_pending && respawning;
    if (run.camp_pending) {
        return run.cell === "CAMP" && !run.encounter && !run.hero.loot && "action" in command
            && (command.action === "SAVE_CAMP" || command.action === "SKIP_CAMP");
    }
    if (run.hero?.loot) {
        if (!("action" in command) || (command.action !== "TAKE" && command.action !== "LEAVE")
            || command.item_id !== run.hero.loot.id) return false;
        if (command.action === "LEAVE") return true;
        const ids = command.discard_ids;
        return Array.isArray(ids) && ids.length <= 2 && new Set(ids).size === ids.length
            && ids.every(id => Number.isSafeInteger(id) && id > 0);
    }
    if ("squad" in command) return canManageSquad(run, command, userId);
    if (run.battle && run.squad?.members.length && run.squad.turn_id !== userId) return false;
    if ("direction" in command) {
        return !run.movement_locked_until && !run.encounter && !squadBlocksMove(run.squad)
            && run.steps > 0 && run.directions.includes(command.direction);
    }
    const remaining = run.battle?.remaining ?? 2;
    if (command.action === "USE") return remaining >= 1
        && run.hero.potions.some(p => p.id === command.item_id && !potionBlocked(run.hero, p));
    if (command.action === "COMPANION_ATTACK" || command.action === "COMPANION_GUARD") {
        return !!run.battle && !!run.encounter && companionCanAct(run.hero, command.action);
    }
    if (command.action === "CAST") {
        const spell = run.hero.spells?.find(option => option.id === command.item_id);
        return !!run.battle && !!run.encounter && !!spell && !spellBlocked(spell, run.hero, run.battle);
    }
    if (command.action === "ATTACK" || command.action === "GUARD") {
        const options = command.action === "ATTACK" ? run.hero.weapons : run.hero.shields;
        return !!run.battle && options.some(w => w.id === command.item_id && w.speed <= remaining);
    }
    if (command.action === "END_TURN") return !!run.battle && (remaining === 1 || remaining === 2);
    if (command.action === "DODGE") return !!run.battle && !run.battle.dodging;
    if (command.action === "DEFEND") return run.battle?.defend_chance != null && !run.battle.defending;
    if (command.action === "FLEE") return !!run.battle && remaining === 2;
    if (command.action === "SWAP") return !!run.battle && run.hero.swaps.some(
        item => item.item_id === command.item_id && item.hand_id === command.hand_id);
    if (run.encounter) return false;
    switch (command.action) {
        case "GUIDANCE": {
            const spell = run.hero.spells?.find(option => option.id === command.item_id);
            return !!run.started && !run.camping && !run.battle && !run.movement_locked_until
                && run.steps > 0 && squadSteps(run.squad) !== 0 && guidanceDeadline(run.guidance) <= Date.now()
                && spell?.magic_effect === "GUIDANCE" && !spellCostError(spell, run.hero);
        }
        case "DISMISS": return !!run.started && !run.battle && !!run.hero.companion;
        case "RAISE":
        case "SUMMON":
        case "FORGE": {
            if (!run.started || run.camping || run.battle || run.hero.companion) return false;
            const spell = run.hero.spells?.find(spell => spell.id === command.item_id);
            if (!spell || !isSummon(spell.magic_effect) || spellCostError(spell, run.hero)) return false;
            if (spell.magic_effect === "RAISE") return command.action === "RAISE" && !!run.fallen;
            if (spell.magic_effect === "FORGED") {
                const forge = run.hero.forge;
                return command.action === "FORGE" && command.confirmed === true
                    && command.sword_id !== command.shield_id && spell.mana_cost === 0
                    && !!forge?.swords.some(item => item.id === command.sword_id)
                    && forge.shields.some(item => item.id === command.shield_id);
            }
            return command.action === "SUMMON" && (spell.magic_effect !== "BANSHEE" || run.after_victory === true);
        }
        case "PITCH": return !!run.started && !run.camping && !run.battle && !run.squad?.members.length && !!run.hero.tent_id
            && run.hero.tent_id === command.item_id;
        case "OPEN": return !run.camping && !run.squad?.proposal && run.cell === "CHEST" && run.can_open;
        case "TAKE":
        case "LEAVE": return false;
        case "BUY": return run.cell === "MERCHANT" && !(userId && run.squad?.proposal?.confirmed.includes(userId))
            && !!run.shop?.buy.some(item => item.offer_index === command.offer_index && item.id === command.item_id
                && item.remaining > 0 && item.price <= run.hero.coins);
        default: return false;
    }
}

export function byGroup(list: Assignment[]) {
    const groups = new Map<number, Assignment[]>();
    for (const maze of list) {
        const queue = groups.get(maze.group_id) ?? [];
        queue.push(maze);
        groups.set(maze.group_id, queue);
    }
    return [...groups.values()];
}

export function nextMaze(current: Assignment, list: Assignment[]) {
    if (!current.closed) return;
    return list.find(item => item.group_id === current.group_id && item.id > current.id
        && !item.locked && !item.finished_at && !item.closed);
}

// У короткого касания и почти диагонального жеста нет надёжного направления.
export function swipe(x: number, y: number): Direction | undefined {
    const dx = Math.abs(x), dy = Math.abs(y);
    if (Math.max(dx, dy) < 32 || Math.max(dx, dy) < 1.2 * Math.min(dx, dy)) return;
    if (dx > dy) return x < 0 ? "LEFT" : "RIGHT";
    return y < 0 ? "UP" : "DOWN";
}

// На рисунке видны три стороны. Проход за спиной обозначен нижней стрелкой.
export function passageIndex(exits: Direction[]) {
    return Number(exits.includes("LEFT")) + 2 * Number(exits.includes("UP")) + 4 * Number(exits.includes("RIGHT"));
}
