const test = require('node:test');
const assert = require('node:assert/strict');
const { PassThrough } = require('node:stream');
const fixture = require('./helpers/hue-runtime.cjs');

// Virtual time, real command queue and Hue response parsing; no network or hardware.
async function setup(t, { failure = 'communication', readAgain, failRepair = false, holdPut, listen = false, delay = 0 } = {}) {
    t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 });
    const entries = ['top', 'bottom', 'other'].map(id => ({
        hue_uuid: id, hue_type: 'light', loxone_name: id, power_switched: true,
        multi_sync: true, multi_sync_group: 'a', sync_cluster: id === 'other' ? 'other' : 'Datura', power_on_delay_ms: delay
    }));
    const levels = { top: 80, bottom: 31, other: 45 };
    const counts = {};
    let injected = false;
    const ok = state => ({ data: { data: state ? [state] : [] } });
    const light = brightness => ({ on: { on: true }, dimming: { brightness } });
    const stream = listen ? new PassThrough() : null;
    const f = fixture(t, { mapping: entries, stream,
        get: async url => {
            if (url.endsWith('/device')) return { data: { data: entries.map(({ hue_uuid: id }) => ({
                id: 'd-' + id, services: [{ rid: id, rtype: 'light' }, { rid: 'radio-' + id, rtype: 'zigbee_connectivity' }]
            })) } };
            if (url.includes('/zigbee_connectivity/')) return ok({ status: 'connected' });
            const id = url.split('/').at(-1);
            if (!Object.hasOwn(levels, id)) return ok();
            counts[id] = (counts[id] || 0) + 1;
            if (counts[id] === 1 || !readAgain) return ok(light(levels[id]));
            return ok(await readAgain(id, light, counts[id]));
        },
        put: (n, url) => {
            if (url.endsWith('/hold')) return holdPut();
            if (url.endsWith('/top') && !injected && failure) {
                injected = true;
                if (failure === 'rate') throw Object.assign(new Error('rate'), { response: { status: 429 } });
                return { data: { errors: [{ error_code: 'communication_error' }] } };
            }
            if (failRepair && counts.bottom >= 2 && url.endsWith('/bottom')) {
                return { data: { errors: [{ error_code: 'communication_error' }] } };
            }
            return ok();
        }
    });
    const advance = async ms => {
        for (let elapsed = 0; elapsed < ms; elapsed += 20) {
            t.mock.timers.tick(20);
            for (let i = 0; i < 40; i++) await Promise.resolve();
        }
    };
    const putValues = id => f.calls.puts.filter(call => call.uuid === id)
        .map(call => call.payload.on.on ? call.payload.dimming?.brightness : 0);
    if (stream) await f.hue.startEventStream();
    else await f.hue.buildDeviceMap();
    const event = (id, fields) => stream.write('data: ' + JSON.stringify([
        { type: 'update', data: [{ id, type: 'light', ...fields }] }
    ]) + '\n\n');
    for (const e of entries) await f.hue.executeCommand(e, String(levels[e.hue_uuid]));
    return { ...f, counts, advance, putValues, bottom: entries[1], event };
}

test('Fehler oben, Rückfall nur unten: zwei getrennte Nachkontrollen, genau eine Korrektur', async t => {
    const f = await setup(t, { readAgain: (id, light) => light(id === 'bottom' ? 0 : 79.84), failRepair: true });
    await f.advance(1600);
    assert.deepEqual(f.counts, { top: 1, bottom: 1, other: 1 });
    assert.ok(f.hue.getLampDiagnostics().every(row => row.startupStatus === 'confirmed'));
    assert.deepEqual(f.putValues('other'), [45]);
    assert.deepEqual(f.putValues('bottom'), [31]);
    await f.advance(6000);
    assert.deepEqual(f.counts, { top: 2, bottom: 2, other: 1 });
    assert.deepEqual(f.putValues('bottom'), [31, 31], 'kein dritter PUT, auch wenn die Korrektur scheitert');
    assert.deepEqual(f.putValues('top'), [80, 80], 'nur Netzstart-Retry, keine Korrektur');
    assert.equal(f.config.statusCache.bottom.bri, 0, 'der gesendete Sollwert ist kein Istwert');
});

test('beide Teile bleiben bei 0: jeder erhält maximal zwei Korrekturen mit seiner eigenen Helligkeit', async t => {
    const f = await setup(t, { readAgain: (_, light) => light(0) });
    await f.advance(20000);
    assert.deepEqual(f.counts, { top: 4, bottom: 4, other: 1 });
    assert.deepEqual(f.putValues('top'), [80, 80, 80, 80]); // initial, startup retry, two corrections
    assert.deepEqual(f.putValues('bottom'), [31, 31, 31]);
    assert.deepEqual(f.putValues('other'), [45]);
    assert.equal(f.calls.logs.filter(l => l.args[0].includes('Nach Korrektur 2: bri=0')).length, 2);
});

for (const failure of [false, 'rate']) {
    test('kein zusätzlicher GET ohne Kommunikationsfehler: ' + failure, async t => {
        const f = await setup(t, { failure });
        await f.advance(7000);
        assert.deepEqual(f.counts, { top: 1, bottom: 1, other: 1 });
    });
}

test('unvollständiger oder fehlgeschlagener GET löst keine Korrektur aus', async t => {
    const f = await setup(t, { readAgain: id => {
        if (id === 'top') throw new Error('GET failed');
        return { on: { on: false } };
    } });
    await f.advance(7000);
    assert.equal(f.counts.top, 2);
    assert.equal(f.counts.bottom, 2);
    assert.deepEqual(f.putValues('top'), [80, 80]);
    assert.deepEqual(f.putValues('bottom'), [31]);
});

test('Aus vor der Nachkontrolle verwirft nur den Timer dieser Lampe', async t => {
    const f = await setup(t, { readAgain: (id, light, n) => light(n === 2 ? 0 : level(id)) });
    await f.advance(1600);
    await f.hue.executeCommand(f.bottom, '0');
    await f.advance(6000);
    assert.equal(f.counts.bottom, 1);
    assert.deepEqual(f.putValues('bottom'), [31, 0]);
    assert.deepEqual(f.putValues('top'), [80, 80, 80]);
});

test('Dimmen während der Nachkontrolle wartet nicht auf den GET und gewinnt gegen dessen Antwort', async t => {
    let release, reads = 0;
    const f = await setup(t, { readAgain: (id, light) => {
        if (id === 'bottom' && ++reads === 1) return new Promise(resolve => { release = () => resolve(light(0)); });
        return light(id === 'top' ? 80 : 65);
    } });
    await f.advance(3200);
    assert.ok(release);
    await f.hue.executeCommand(f.bottom, '65');
    await f.advance(650);
    assert.deepEqual(f.putValues('bottom'), [31, 65]);
    release();
    await f.advance(5000);
    assert.deepEqual(f.putValues('bottom'), [31, 65]);
    assert.equal(f.config.statusCache.bottom.bri, 65);
});

test('Aus nach abweichendem GET verwirft auch einen bereits eingereihten Korrektur-PUT', async t => {
    let release;
    const f = await setup(t, { readAgain: (id, light) => light(id === 'bottom' ? 0 : 80),
        holdPut: () => new Promise(resolve => { release = () => resolve({ data: {} }); }) });
    await f.advance(1600);
    const blocked = f.hue._internals.updateLightWithQueue('hold', 'light', { on: { on: true } }, 'hold',
        null, { powerManaged: true, powerDeadline: Date.now() + 5000 });
    await f.advance(1600);
    assert.ok(release);
    assert.equal(f.counts.bottom, 2);
    assert.deepEqual(f.hue.getLampDiagnostics().find(row => row.name === 'bottom').letzteVerifikation.abweichungen, ['bri=0 statt 31']);
    assert.deepEqual(f.putValues('bottom'), [31]);
    await f.hue.executeCommand(f.bottom, '0');
    release();
    await f.advance(6000);
    await blocked;
    assert.deepEqual(f.putValues('bottom'), [31, 0]);
});

const zero = { dimming: { brightness: 0 } };
const level = id => ({ top: 79.84, bottom: 30.83, other: 45 })[id];

test('Null vor der geplanten frühen Prüfung wird mit demselben GET geprüft', async t => {
    const f = await setup(t, { listen: true, readAgain: (id, light, n) => light(id === 'bottom' && n === 2 ? 0 : level(id)) });
    await f.advance(1600);
    assert.equal(f.counts.bottom, 1);
    f.event('bottom', zero);
    await f.advance(5000);
    assert.equal(f.counts.bottom, 3, 'Start, gemeinsame Nachkontrolle und Erfolgskontrolle');
    assert.deepEqual(f.putValues('bottom'), [31, 31]);
});

test('Null während eines frühen GET braucht eine nachfolgende eigene Messung', async t => {
    let release;
    const f = await setup(t, { listen: true, readAgain: (id, light, n) => {
        if (id === 'bottom' && n === 2) return new Promise(resolve => { release = () => resolve(light(30.83)); });
        return light(level(id));
    } });
    await f.advance(3900);
    assert.ok(release);
    f.event('bottom', zero);
    release();
    await f.advance(2000);
    assert.equal(f.counts.bottom, 3);
    assert.deepEqual(f.putValues('bottom'), [31]);
});

test('Kaltstart: 600 ms, passende Nachkontrolle, dann 0 % nur unten; genau ein Einzel-PUT', async t => {
    const f = await setup(t, { listen: true, delay: 600, failRepair: true,
        readAgain: (id, light, count) => light(id === 'bottom' && count > 2 ? 0 : level(id)) });
    await f.advance(580);
    assert.equal(f.calls.puts.length, 0);
    await f.advance(7120);
    for (const id of ['top', 'bottom']) assert.ok(f.calls.puts.find(c => c.uuid === id).at >= 100600);
    assert.deepEqual(f.counts, { top: 2, bottom: 2, other: 1 });
    const before = f.calls.puts.length;
    f.event('bottom', zero);
    f.event('bottom', zero);
    await f.advance(1000);
    f.event('bottom', zero);
    await f.advance(1500);
    assert.equal(f.counts.bottom, 3);
    assert.deepEqual(f.calls.puts.slice(before).map(c => [c.uuid, c.payload.on.on, c.payload.dimming.brightness]),
        [['bottom', true, 31]]);
    assert.ok(f.calls.logs.some(l => l.args[0].includes('Späte 0 % bestätigt')));
});

test('Bei einem gesunden Kaltstart löst nur die tatsächliche 0-Meldung einen GET aus, pro Teil unabhängig', async t => {
    const f = await setup(t, { listen: true, failure: false, readAgain: (_, light) => light(0) });
    await f.advance(6000);
    assert.deepEqual(f.counts, { top: 1, bottom: 1, other: 1 });
    f.event('top', zero);
    await f.advance(500);
    assert.deepEqual(f.putValues('top'), [80, 80]);
    assert.equal(f.counts.bottom, 1);
    f.event('bottom', zero);
    await f.advance(500);
    assert.deepEqual(f.putValues('bottom'), [31, 31]);
    assert.deepEqual(f.putValues('other'), [45]);
});

test('Eine erfolgreiche frühe Korrektur startet bei späterer 0-Meldung keine zweite Prüfreihe', async t => {
    const f = await setup(t, { listen: true, readAgain: (id, light, n) => light(id === 'bottom' && n === 2 ? 0 : level(id)) });
    await f.advance(6500);
    f.event('bottom', zero);
    await f.advance(1200);
    assert.equal(f.counts.bottom, 3);
    assert.deepEqual(f.putValues('bottom'), [31, 31]);
    assert.ok(f.calls.logs.some(l => l.args[0].includes('Korrektur 1 bestätigt')));
});

test('Datura: nach 600 ms Anlauf und spätem Rückfall nur unten einmal nachsteuern, Übergang abwarten', async t => {
    const f = await setup(t, { listen: true, delay: 600, readAgain: (id, light, n) =>
        light(id === 'bottom' && (n === 3 || n === 4) ? 0 : level(id)) });
    f.bottom.transition_time_ms = 1100;
    await f.advance(580);
    assert.equal(f.calls.puts.length, 0);
    await f.advance(7120);
    assert.deepEqual(f.counts, { top: 2, bottom: 2, other: 1 });
    f.event('bottom', zero);
    await f.advance(1200);
    assert.deepEqual(f.putValues('bottom'), [31, 31]);
    assert.equal(f.counts.bottom, 3, 'keine Messung mitten im Übergang');
    f.event('bottom', zero);
    await f.advance(3500);
    f.event('bottom', zero);
    await f.advance(12000);
    assert.deepEqual(f.putValues('bottom'), [31, 31, 31]);
    assert.deepEqual(f.putValues('top'), [80, 80]);
    assert.deepEqual(f.putValues('other'), [45]);
    assert.deepEqual(f.counts, { top: 2, bottom: 5, other: 1 });
    assert.ok(f.calls.logs.some(l => l.args[0].includes('Erneut 0 % bestätigt')));
    assert.ok(f.calls.logs.some(l => l.args[0].includes('Korrektur 2 bestätigt')));
});

for (const result of ['Sollwert', 'anderer Dimmwert', 'AUS', 'unvollständig', 'Fehler']) {
    test('Keine letzte Korrektur nach Rückmeldung: ' + result, async t => {
        const f = await setup(t, { listen: true, failure: false, readAgain: (id, light, n) => {
            if (n === 2) return light(0);
            if (result === 'Fehler') throw new Error('offline');
            if (result === 'unvollständig') return zero;
            if (result === 'AUS') return { ...zero, on: { on: false } };
            return light(result === 'Sollwert' ? level(id) : 0.1);
        } });
        await f.advance(5000);
        f.event('bottom', zero);
        await f.advance(3000);
        assert.equal(f.counts.bottom, 3);
        assert.deepEqual(f.putValues('bottom'), [31, 31]);
    });
}

for (const change of ['Aus', 'Dimmen', 'Hue erholt', 'Messung widerspricht Null-Event']) {
    test('Erfolgskontrolle darf neuen Zustand nicht überschreiben: ' + change, async t => {
        let release;
        const f = await setup(t, { failure: false, listen: true, readAgain: (id, light, n) => {
            if (n === 3) return new Promise(resolve => { release = () =>
                resolve(light(change === 'Messung widerspricht Null-Event' ? 31 : 0)); });
            return light(n === 2 ? 0 : 65);
        } });
        await f.advance(5000);
        f.event('bottom', zero);
        await f.advance(1200);
        assert.ok(release);
        if (change === 'Hue erholt') f.event('bottom', { dimming: { brightness: 31 } });
        else if (change === 'Messung widerspricht Null-Event') f.event('bottom', zero);
        else await f.hue.executeCommand(f.bottom, change === 'Aus' ? '0' : '65');
        release();
        await f.advance(3000);
        const newValues = change === 'Aus' ? [0] : change === 'Dimmen' ? [65] : [];
        assert.deepEqual(f.putValues('bottom'), [31, 31, ...newValues]);
    });
}

for (const result of ['target', 'other-level', 'off', 'incomplete', 'failed']) {
    test('Späte 0 % genügt nicht: neue Hue-Abfrage ergibt ' + result, async t => {
        let release;
        const f = await setup(t, { listen: true, failure: false, readAgain: (_, light) => new Promise((resolve, reject) => {
            release = () => result === 'failed' ? reject(new Error('offline')) : resolve(
                result === 'target' ? light(30.83) : result === 'other-level' ? light(5) :
                    result === 'off' ? { ...light(0), on: { on: false } } : { on: { on: true } });
        }) });
        await f.advance(7500);
        f.event('bottom', zero);
        await f.advance(200);
        f.event('bottom', zero); // even a repeat during the GET cannot replace the raw readback
        release();
        await f.advance(800);
        assert.equal(f.counts.bottom, 2);
        assert.deepEqual(f.putValues('bottom'), [31]);
    });
}

test('Abgelaufenes Zeitfenster oder erneuter Warmbefehl: keine späte Nachsteuerung', async t => {
    const f = await setup(t, { listen: true, failure: false, readAgain: (_, light) => light(65) });
    await f.advance(19000);
    f.event('top', zero);
    await f.hue.executeCommand(f.bottom, '65');
    await f.advance(1000);
    const bottomReads = f.counts.bottom;
    f.event('bottom', zero);
    await f.advance(1000);
    assert.equal(f.counts.top, 1);
    assert.equal(f.counts.bottom, bottomReads);
    assert.deepEqual(f.putValues('bottom'), [31, 65]);
});

for (const change of ['Aus', 'Dimmen', 'Hue erholt']) {
    test('Neuerer Zustand während der späten Kontrollabfrage: ' + change, async t => {
        let release;
        const f = await setup(t, { listen: true, failure: false, readAgain: (_, light, n) =>
            n === 2 ? new Promise(resolve => { release = () => resolve(light(0)); }) : light(65) });
        await f.advance(7500);
        f.event('bottom', zero);
        await f.advance(200);
        assert.ok(release);
        if (change === 'Hue erholt') f.event('bottom', { dimming: { brightness: 30.83 } });
        else await f.hue.executeCommand(f.bottom, change === 'Aus' ? '0' : '65');
        release();
        await f.advance(2500);
        assert.deepEqual(f.putValues('bottom'), change === 'Hue erholt' ? [31] : [31, change === 'Aus' ? 0 : 65]);
    });
}

for (const attempt of [1, 2]) {
    test(`Korrektur ${attempt} in der Warteschlange: neuer AUS-Befehl gewinnt`, async t => {
        let release;
        const f = await setup(t, { listen: true, failure: false, readAgain: (_, light) => light(0),
            holdPut: () => new Promise(resolve => { release = () => resolve({ data: {} }); }) });
        await f.advance(7500);
        f.event('bottom', zero);
        if (attempt === 2) await f.advance(300); // let the first correction through
        const blocked = f.hue._internals.updateLightWithQueue('hold', 'light', { on: { on: true } }, 'hold',
            null, { powerManaged: true, powerDeadline: Date.now() + 5000 });
        await f.advance(700);
        assert.ok(f.calls.logs.some(l => l.args[0].includes(`Korrektur ${attempt} angefordert`)));
        const sent = attempt === 1 ? [31] : [31, 31];
        assert.deepEqual(f.putValues('bottom'), sent);
        await f.hue.executeCommand(f.bottom, '0');
        release();
        await f.advance(3000);
        await blocked;
        assert.deepEqual(f.putValues('bottom'), [...sent, 0]);
        assert.equal(f.counts.bottom, attempt + 1);
    });
}
