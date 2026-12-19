import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { createAvatarSettingsStore } from "../src/stores/avatarSettings.ts";

const defaults = { followCursor: true, idleAnimation: true };

function mockStorage() {
    const data = new Map();
    globalThis.window = {
        localStorage: {
            getItem: key => data.get(key) ?? null,
            setItem: (key, value) => data.set(key, value),
        },
    };
    return data;
}

afterEach(() => {
    delete globalThis.window;
});

test("два флажка независимо переключают четыре режима и сохраняются по ID", () => {
    const data = mockStorage();
    const store = createAvatarSettingsStore(12);
    assert.deepEqual(store.getSnapshot(), defaults);
    assert.equal(data.size, 0);
    for (const [field, enabled, followCursor, idleAnimation] of [
        ["followCursor", false, false, true],
        ["idleAnimation", false, false, false],
        ["followCursor", true, true, false],
        ["idleAnimation", true, true, true],
    ]) {
        store.set(field, enabled);
        assert.deepEqual(store.getSnapshot(), { followCursor, idleAnimation });
        assert.deepEqual(createAvatarSettingsStore(12).getSnapshot(), store.getSnapshot());
        assert.deepEqual(createAvatarSettingsStore(34).getSnapshot(), defaults);
    }
});

test("подписка обновляет профиль сразу и только при изменениях", () => {
    mockStorage();
    const store = createAvatarSettingsStore(12);
    const snapshots = [];
    const unsubscribe = store.subscribe(() => snapshots.push(store.getSnapshot()));
    store.set("followCursor", false);
    store.set("followCursor", false);
    unsubscribe();
    store.set("idleAnimation", false);
    assert.deepEqual(snapshots, [{ followCursor: false, idleAnimation: true }]);
});

test("повреждённые или неполные настройки не ломают профиль", () => {
    const data = mockStorage();
    const key = "crocodile-maze:avatar-motion:12";
    for (const raw of ["{", "null", "[]", '{"idleAnimation":0}']) {
        data.set(key, raw);
        assert.deepEqual(createAvatarSettingsStore(12).getSnapshot(), defaults);
    }
    data.set(key, '{"followCursor":false,"idleAnimation":"false"}');
    assert.deepEqual(createAvatarSettingsStore(12).getSnapshot(), { followCursor: false, idleAnimation: true });
});

test("если localStorage недоступен, флажки остаются рабочими", () => {
    globalThis.window = { get localStorage() { throw new Error("Storage blocked"); } };
    const store = createAvatarSettingsStore(12);
    assert.deepEqual(store.getSnapshot(), defaults);
    store.set("idleAnimation", false);
    assert.deepEqual(store.getSnapshot(), { followCursor: true, idleAnimation: false });
});
