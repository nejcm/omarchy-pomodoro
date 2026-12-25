process.env.TZ = "Europe/Ljubljana";
var assert = require("assert");
var M = require("./Model.js");

assert.strictEqual(M.mmss(0), "00:00");
assert.strictEqual(M.mmss(-5), "00:00");
assert.strictEqual(M.mmss(59), "00:59");
assert.strictEqual(M.mmss(60), "01:00");
assert.strictEqual(M.mmss(61), "01:01");
assert.strictEqual(M.mmss(1500), "25:00");
assert.strictEqual(M.mmss(3600), "60:00");

assert.strictEqual(M.validMinutesOr(0, 25), 25);
assert.strictEqual(M.validMinutesOr(1, 25), 1);
assert.strictEqual(M.validMinutesOr(180, 25), 180);
assert.strictEqual(M.validMinutesOr(181, 25), 25);
assert.strictEqual(M.validMinutesOr("abc", 25), 25);
assert.strictEqual(M.validMinutesOr(null, 25), 25);
assert.strictEqual(M.validMinutesOr(undefined, 25), 25);
assert.strictEqual(M.validMinutesOr(NaN, 25), 25);
assert.strictEqual(M.validMinutesOr(25.7, 25), 26);
assert.strictEqual(M.validMinutesOr(0.6, 25), 25);
assert.strictEqual(M.validMinutesOr(180.4, 25), 25);

assert.strictEqual(M.stepMinutes(25, 5), 30);
assert.strictEqual(M.stepMinutes(25, -5), 20);
assert.strictEqual(M.stepMinutes(3, -5), 1);
assert.strictEqual(M.stepMinutes(178, 5), 180);
assert.strictEqual(M.stepMinutes(1, -5), 1);
assert.strictEqual(M.stepMinutes(180, 5), 180);
assert.strictEqual(M.stepMinutes(25, "abc"), 25);
assert.strictEqual(M.stepMinutes(25, Infinity), 25);
assert.strictEqual(M.stepMinutes(0, 5), 30);
assert.strictEqual(M.stepMinutes(25, 0.333), 25);

var MIN5 = 5 * 60 * 1000;
assert.deepStrictEqual(M.adjustSession(25, 25 * 60 * 1000, 5), { minutes: 30, appliedMs: MIN5 });
assert.deepStrictEqual(M.adjustSession(25, 25 * 60 * 1000, -5), { minutes: 20, appliedMs: -MIN5 });
assert.strictEqual(M.adjustSession(180, 60000, 5), null);
assert.strictEqual(M.adjustSession(1, 60000, -5), null);
assert.strictEqual(M.adjustSession(25, 0, 5), null);
assert.strictEqual(M.adjustSession(25, -1, 5), null);
assert.strictEqual(M.adjustSession(25, MIN5, -5), null);
assert.strictEqual(M.adjustSession(25, MIN5 - 1, -5), null);
assert.deepStrictEqual(M.adjustSession(25, MIN5 + 1, -5), { minutes: 20, appliedMs: -MIN5 });
assert.strictEqual(M.adjustSession(25, "abc", -5), null);
assert.strictEqual(M.adjustSession(25, Infinity, -5), null);
assert.deepStrictEqual(M.adjustSession(178, 60000, 5), { minutes: 180, appliedMs: 2 * 60 * 1000 });
assert.deepStrictEqual(M.adjustSession(4, 10 * 60 * 1000, -5), { minutes: 1, appliedMs: -3 * 60 * 1000 });

(function () {
    var idle = M.start({
        running: false, started: false, durationMinutes: 25, nowMs: 1700000000000
    });
    assert.deepStrictEqual(idle, {
        changed: true,
        running: true,
        started: true,
        sessionStartedAt: 1700000000000,
        sessionMinutes: 25,
        nowMs: 1700000000000,
        endsAt: 1700001500000
    });
    assert.strictEqual(M.start({
        running: false, started: false, durationMinutes: 9999, nowMs: 1700000000000
    }).sessionMinutes, 25);

    assert.deepStrictEqual(M.start({
        running: false, started: true, pausedMs: 1001,
        durationMinutes: 99, sessionStartedAt: 10, sessionMinutes: 25,
        nowMs: 2000
    }), {
        changed: true,
        running: true,
        started: true,
        sessionStartedAt: 10,
        sessionMinutes: 25,
        nowMs: 2000,
        endsAt: 3001
    });

    assert.deepStrictEqual(M.start({ running: true, nowMs: 2000 }), { changed: false });
    assert.deepStrictEqual(M.start({ started: false, durationMinutes: 25 }), { changed: false });
    assert.deepStrictEqual(M.start({ started: true, pausedMs: NaN, nowMs: 2000 }), { changed: false });
    assert.deepStrictEqual(M.start({ started: true, pausedMs: 1000, sessionStartedAt: NaN, sessionMinutes: 25, nowMs: 2000 }), { changed: false });
    assert.deepStrictEqual(M.start({ started: true, pausedMs: Number.MAX_VALUE, sessionStartedAt: 1, sessionMinutes: 25, nowMs: Number.MAX_VALUE }), { changed: false });
    assert.deepStrictEqual(M.start(null), { changed: false });
})();

(function () {
    assert.deepStrictEqual(M.pause({ running: true, endsAt: 5001, nowMs: 4000 }), {
        changed: true, complete: false, nowMs: 4000, pausedMs: 1001, running: false
    });
    assert.deepStrictEqual(M.pause({ running: true, endsAt: 4000, nowMs: 4000 }), {
        changed: true, complete: true, nowMs: 4000
    });
    assert.deepStrictEqual(M.pause({ running: true, endsAt: 3999, nowMs: 4000 }), {
        changed: true, complete: true, nowMs: 4000
    });

    assert.deepStrictEqual(M.pause({ running: false, endsAt: 5001, nowMs: 4000 }), { changed: false });
    assert.deepStrictEqual(M.pause({ running: true, endsAt: 5001, nowMs: Infinity }), { changed: false });
    assert.deepStrictEqual(M.pause({ running: true, endsAt: Infinity, nowMs: 4000 }), { changed: false });
    assert.deepStrictEqual(M.pause({ running: true, endsAt: Number.MAX_VALUE, nowMs: -Number.MAX_VALUE }), { changed: false });
    assert.deepStrictEqual(M.pause(undefined), { changed: false });
})();

(function () {
    assert.deepStrictEqual(M.reset({ started: true, running: true, phase: M.PHASE_LONG }), {
        changed: true, running: false, started: false, phase: M.PHASE_WORK
    });
    assert.deepStrictEqual(M.reset({ started: true, running: false, phase: M.PHASE_SHORT }), {
        changed: true, running: false, started: false, phase: M.PHASE_WORK
    });
    assert.deepStrictEqual(M.reset({ started: false, running: false, phase: M.PHASE_SHORT }), { changed: false });
    assert.deepStrictEqual(M.reset(null), { changed: false });
})();

assert.deepStrictEqual(M.wheelSteps(0, 120), { steps: 1, remainder: 0 });
assert.deepStrictEqual(M.wheelSteps(0, -120), { steps: -1, remainder: 0 });
assert.deepStrictEqual(M.wheelSteps(0, 40), { steps: 0, remainder: 40 });
assert.deepStrictEqual(M.wheelSteps(80, 40), { steps: 1, remainder: 0 });
assert.deepStrictEqual(M.wheelSteps(0, 300), { steps: 2, remainder: 60 });
assert.deepStrictEqual(M.wheelSteps(0, -300), { steps: -2, remainder: -60 });
assert.deepStrictEqual(M.wheelSteps(100, -40), { steps: 0, remainder: 60 });
assert.deepStrictEqual(M.wheelSteps("abc", 120), { steps: 1, remainder: 0 });
assert.deepStrictEqual(M.wheelSteps(50, "abc"), { steps: 0, remainder: 50 });
assert.deepStrictEqual(M.wheelSteps(50, NaN), { steps: 0, remainder: 50 });

(function () {
    var h0 = [];
    var h1 = M.pushSession(h0, { startedAt: 1, minutes: 25 }, 50);
    assert.deepStrictEqual(h1, [{ startedAt: 1, minutes: 25 }]);
    assert.deepStrictEqual(h0, []);

    var h2 = M.pushSession(h1, { startedAt: 2, minutes: 25 }, 50);
    assert.deepStrictEqual(h2, [{ startedAt: 2, minutes: 25 }, { startedAt: 1, minutes: 25 }]);
    assert.deepStrictEqual(h1, [{ startedAt: 1, minutes: 25 }]);

    var full = [{ startedAt: 9, minutes: 25 }, { startedAt: 8, minutes: 25 }];
    var trimmed = M.pushSession(full, { startedAt: 10, minutes: 25 }, 2);
    assert.strictEqual(trimmed.length, 2);
    assert.deepStrictEqual(trimmed, [{ startedAt: 10, minutes: 25 }, { startedAt: 9, minutes: 25 }]);
    assert.strictEqual(full.length, 2);

    var over = [];
    for (var k = 0; k < M.HISTORY_CAP + 10; k++) over.push({ startedAt: k, minutes: 25 });
    assert.strictEqual(M.pushSession(over, { startedAt: 999, minutes: 25 }).length, M.HISTORY_CAP);
    assert.strictEqual(M.pushSession(over, { startedAt: 999, minutes: 25 })[0].startedAt, 999);
})();

assert.strictEqual(M.HISTORY_CAP, 2881);
(function () {
    var generousLocalDayMinutes = 48 * 60;
    var worstCasePerDay = Math.floor(generousLocalDayMinutes / M.MIN_MINUTES);
    assert.strictEqual(worstCasePerDay, 2880);
    assert.ok(M.HISTORY_CAP > worstCasePerDay,
        "HISTORY_CAP (" + M.HISTORY_CAP + ") must exceed the " + worstCasePerDay +
        " back-to-back pomodoros a generous local day can hold, or countToday saturates and long breaks stop");
    assert.ok(M.HISTORY_CAP > 1440, "an ordinary 24h day must fit");
    assert.ok(M.HISTORY_CAP > 1500, "a 25h DST fall-back day must fit");
    assert.ok(M.HISTORY_CAP > 1620, "a 27h Casey-style day must fit");
})();
(function () {
    var many = [];
    for (var i = 0; i < M.HISTORY_CAP + 10; i++) many.push({ startedAt: i + 1, minutes: 25 });
    var written = M.pushSession(many, { startedAt: 999, minutes: 25 });
    assert.strictEqual(M.parseHistory(M.serializeHistory(written)).length, written.length);
})();

(function () {
    var d = new Date(2026, 7, 16, 12, 0, 0);
    var now = d.getTime();

    var midnight = new Date(2026, 7, 16, 0, 0, 1).getTime();
    var yesterdayLate = new Date(2026, 7, 15, 23, 59, 59).getTime();
    var tomorrow = new Date(2026, 7, 17, 0, 0, 1).getTime();

    var history = [
        { startedAt: midnight, minutes: 25 },
        { startedAt: yesterdayLate, minutes: 25 },
        { startedAt: tomorrow, minutes: 25 },
        { startedAt: now, minutes: 25 }
    ];
    assert.strictEqual(M.countToday(history, now), 2);
    assert.strictEqual(M.countToday([], now), 0);
    assert.strictEqual(M.countToday([{ startedAt: midnight, minutes: 25 }, { startedAt: now, minutes: 25 }], now), 2);
    assert.strictEqual(M.countToday([{ startedAt: tomorrow, minutes: 25 }], now), 0);
    assert.strictEqual(M.countToday([{ startedAt: yesterdayLate, minutes: 25 }], now), 0);
    assert.strictEqual(M.countToday([{ startedAt: new Date(2026, 6, 16, 12).getTime(), minutes: 25 }], now), 0);
})();

(function () {
    var now = new Date(2026, 10, 16, 12, 0, 0).getTime();
    var todayOne = { startedAt: new Date(2026, 10, 16, 15, 0, 0).getTime(), minutes: 25 };
    var todayTwo = { startedAt: new Date(2026, 10, 16, 9, 0, 0).getTime(), minutes: 25 };
    var yesterdayOne = { startedAt: new Date(2026, 10, 15, 23, 0, 0).getTime(), minutes: 25 };
    var yesterdayTwo = { startedAt: new Date(2026, 10, 15, 8, 0, 0).getTime(), minutes: 25 };
    var sep12One = { startedAt: new Date(2026, 8, 12, 18, 0, 0).getTime(), minutes: 25 };
    var sep12Two = { startedAt: new Date(2026, 8, 12, 7, 0, 0).getTime(), minutes: 25 };
    var sep3One = { startedAt: new Date(2026, 8, 3, 18, 0, 0).getTime(), minutes: 25 };
    var sep3Two = { startedAt: new Date(2026, 8, 3, 7, 0, 0).getTime(), minutes: 25 };
    var history = [
        todayOne, todayTwo, yesterdayOne, yesterdayTwo,
        sep12One, sep12Two, sep3One,
        { startedAt: NaN, minutes: 25 }, null,
        { startedAt: Infinity, minutes: 25 }, sep3Two
    ];

    assert.deepStrictEqual(M.groupByDay([], now), []);
    assert.deepStrictEqual(M.groupByDay(null, now), []);
    assert.deepStrictEqual(M.groupByDay(history, now), [
        { label: "TODAY", count: 2, sessions: [todayOne, todayTwo] },
        { label: "YESTERDAY", count: 2, sessions: [yesterdayOne, yesterdayTwo] },
        { label: "12. SEP", count: 2, sessions: [sep12One, sep12Two] },
        { label: "3. SEP", count: 2, sessions: [sep3One, sep3Two] }
    ]);
})();

(function () {
    // DST night: 24 hours before Mar 30 00:30 is Mar 28 in Europe/Ljubljana.
    var now = new Date(2026, 2, 30, 0, 30, 0).getTime();
    var yesterday = { startedAt: new Date(2026, 2, 29, 23, 30, 0).getTime(), minutes: 25 };
    var older = { startedAt: new Date(2026, 2, 28, 23, 30, 0).getTime(), minutes: 25 };
    assert.deepStrictEqual(M.groupByDay([yesterday, older], now), [
        { label: "YESTERDAY", count: 1, sessions: [yesterday] },
        { label: "28. MAR", count: 1, sessions: [older] }
    ]);
})();

assert.deepStrictEqual(
    M.parseHistory('{"version":1,"sessions":[{"startedAt":1,"minutes":25}]}'),
    [{ startedAt: 1, minutes: 25 }]
);
assert.deepStrictEqual(M.parseHistory("not json{{{"), []);
assert.deepStrictEqual(M.parseHistory(""), []);
assert.deepStrictEqual(M.parseHistory(null), []);
assert.deepStrictEqual(M.parseHistory(undefined), []);
assert.deepStrictEqual(M.parseHistory("{}"), []);
assert.deepStrictEqual(M.parseHistory('{"sessions":"not-an-array"}'), []);
assert.deepStrictEqual(M.parseHistory('{"sessions":[{"minutes":25}]}'), []);
assert.deepStrictEqual(M.parseHistory('{"sessions":[{"startedAt":"x","minutes":25}]}'), []);
assert.deepStrictEqual(
    M.parseHistory('{"sessions":[{"startedAt":1,"minutes":25},{"startedAt":"bad","minutes":1}]}'),
    [{ startedAt: 1, minutes: 25 }]
);
assert.deepStrictEqual(M.parseHistory(42), []);
assert.deepStrictEqual(M.parseHistory({ sessions: [] }), []);
assert.deepStrictEqual(M.parseHistory({ toString: function () {
    return '{"sessions":[{"startedAt":1,"minutes":25}]}';
} }), []);
assert.deepStrictEqual(M.parseHistory('{"sessions":[{"startedAt":1,"minutes":25,"evil":"x"}]}'), [{ startedAt: 1, minutes: 25 }]);
assert.deepStrictEqual(M.parseHistory("5"), []);
assert.deepStrictEqual(M.parseHistory('"str"'), []);
assert.deepStrictEqual(M.parseHistory('{"__proto__":{"polluted":1}}'), []);
assert.strictEqual({}.polluted, undefined);

(function () {
    var sessions = [];
    for (var i = 10; i >= 1; i--) sessions.push({ startedAt: i, minutes: 25 });
    var text = JSON.stringify({ version: 1, sessions: sessions });
    var capped = M.parseHistory(text, 3);
    assert.strictEqual(capped.length, 3);
    assert.deepStrictEqual(capped, [{ startedAt: 10, minutes: 25 }, { startedAt: 9, minutes: 25 }, { startedAt: 8, minutes: 25 }]);
    var many = [];
    for (var j = M.HISTORY_CAP + 10; j >= 1; j--) many.push({ startedAt: j, minutes: 25 });
    var defaultCapped = M.parseHistory(JSON.stringify({ version: 1, sessions: many }));
    assert.strictEqual(defaultCapped.length, M.HISTORY_CAP);
    assert.strictEqual(defaultCapped[0].startedAt, M.HISTORY_CAP + 10);
})();

assert.deepStrictEqual(M.parseHistory('{"sessions":[{"startedAt":1,"minutes":-3.5}]}'), []);
assert.deepStrictEqual(M.parseHistory('{"sessions":[{"startedAt":1,"minutes":0}]}'), []);
assert.deepStrictEqual(M.parseHistory('{"sessions":[{"startedAt":1,"minutes":1.5}]}'), []);
assert.deepStrictEqual(M.parseHistory('{"sessions":[{"startedAt":1,"minutes":1}]}'), [{ startedAt: 1, minutes: 1 }]);
assert.deepStrictEqual(M.parseHistory('{"sessions":[{"startedAt":1,"minutes":999}]}'), [{ startedAt: 1, minutes: 999 }]);

(function () {
    var history = [{ startedAt: 1762772400000, minutes: 25 }, { startedAt: 1762770000000, minutes: 25 }];
    var text = M.serializeHistory(history);
    assert.deepStrictEqual(M.parseHistory(text), history);
})();

assert.strictEqual(
    M.serializeHistory([{ startedAt: 1, minutes: 25 }]),
    '{"version":1,"sessions":[{"startedAt":1,"minutes":25}]}'
);
assert.strictEqual(M.serializeHistory(null), '{"version":1,"sessions":[]}');

(function () {
    var ID = "io.github.nejcm.pomodoro";
    var one = { left: [], center: [], right: [{ id: ID, minutes: 25 }] };
    assert.deepStrictEqual(M.surveyBarEntries(one, ID), { total: 1, writable: 1 });
    assert.deepStrictEqual(M.surveyBarEntries(one, "omarchy.clock"), { total: 0, writable: 0 });

    assert.deepStrictEqual(M.surveyBarEntries({ right: [{ id: ID }, { id: ID }] }, ID), { total: 2, writable: 2 });
    assert.deepStrictEqual(M.surveyBarEntries({ left: [{ id: ID }], right: [{ id: ID }] }, ID), { total: 2, writable: 2 });
    assert.deepStrictEqual(M.surveyBarEntries({ left: [{ id: ID }], center: [{ id: ID }], right: [{ id: ID }] }, ID), { total: 3, writable: 3 });

    assert.deepStrictEqual(M.surveyBarEntries({ center: [ID] }, ID), { total: 1, writable: 0 });
    assert.deepStrictEqual(M.surveyBarEntries({ center: [ID, { id: ID }] }, ID), { total: 2, writable: 1 });
    assert.deepStrictEqual(M.surveyBarEntries({ left: [ID], right: [ID] }, ID), { total: 2, writable: 0 });
    assert.deepStrictEqual(M.surveyBarEntries({ center: ["omarchy.clock"], right: [{ id: ID }] }, ID), { total: 1, writable: 1 });

    assert.deepStrictEqual(M.surveyBarEntries({ right: [{ id: ID }] }, ID), { total: 1, writable: 1 });
    assert.deepStrictEqual(M.surveyBarEntries({ left: "nope", right: [{ id: ID }] }, ID), { total: 1, writable: 1 });
    assert.deepStrictEqual(M.surveyBarEntries({ right: [null, 0, false, {}, { id: null }, [], { id: ID }] }, ID), { total: 1, writable: 1 });
    assert.deepStrictEqual(M.surveyBarEntries({ top: [{ id: ID }] }, ID), { total: 0, writable: 0 });

    assert.deepStrictEqual(M.surveyBarEntries(null, ID), { total: 0, writable: 0 });
    assert.deepStrictEqual(M.surveyBarEntries(undefined, ID), { total: 0, writable: 0 });
    assert.deepStrictEqual(M.surveyBarEntries("nope", ID), { total: 0, writable: 0 });
    assert.deepStrictEqual(M.surveyBarEntries(one, ""), { total: 0, writable: 0 });
    assert.deepStrictEqual(M.surveyBarEntries(one, null), { total: 0, writable: 0 });

    assert.deepStrictEqual(M.surveyShellEntries({ barConfig: { layout: one } }, ID), { total: 1, writable: 1 });
    assert.deepStrictEqual(M.surveyShellEntries({ barConfig: {} }, ID), { total: 0, writable: 0 });
})();

assert.strictEqual(M.MODE_TIMER, "timer");
assert.strictEqual(M.MODE_POMODORO, "pomodoro");
assert.strictEqual(M.PHASE_WORK, "work");
assert.strictEqual(M.PHASE_SHORT, "short");
assert.strictEqual(M.PHASE_LONG, "long");
assert.strictEqual(M.DEFAULT_BREAK_MINUTES, 5);
assert.strictEqual(M.DEFAULT_LONG_BREAK_MINUTES, 15);
assert.strictEqual(M.DEFAULT_CYCLES, 4);
assert.strictEqual(M.MIN_CYCLES, 1);
assert.strictEqual(M.MAX_CYCLES, 12);

assert.strictEqual(M.validModeOr("timer", "timer"), "timer");
assert.strictEqual(M.validModeOr("pomodoro", "timer"), "pomodoro");
assert.strictEqual(M.validModeOr("Pomodoro", "timer"), "timer");
assert.strictEqual(M.validModeOr("", "timer"), "timer");
assert.strictEqual(M.validModeOr("nonsense", "pomodoro"), "pomodoro");
assert.strictEqual(M.validModeOr(null, "timer"), "timer");
assert.strictEqual(M.validModeOr(undefined, "timer"), "timer");
assert.strictEqual(M.validModeOr(0, "timer"), "timer");
assert.strictEqual(M.validModeOr(true, "timer"), "timer");

assert.strictEqual(M.validCyclesOr(4, 4), 4);
assert.strictEqual(M.validCyclesOr(1, 4), 1);
assert.strictEqual(M.validCyclesOr(12, 4), 12);
assert.strictEqual(M.validCyclesOr(0, 4), 4);
assert.strictEqual(M.validCyclesOr(13, 4), 4);
assert.strictEqual(M.validCyclesOr(-3, 4), 4);
assert.strictEqual(M.validCyclesOr("4", 4), 4);
assert.strictEqual(M.validCyclesOr(null, 4), 4);
assert.strictEqual(M.validCyclesOr(undefined, 4), 4);
assert.strictEqual(M.validCyclesOr(NaN, 4), 4);
assert.strictEqual(M.validCyclesOr(Infinity, 4), 4);
assert.strictEqual(M.validCyclesOr(3.6, 4), 4);
assert.strictEqual(M.validCyclesOr(0.6, 4), 4);
assert.strictEqual(M.validCyclesOr(12.4, 4), 4);

(function () {
    var s = { minutes: 30, breakMinutes: 7, longBreakMinutes: 20 };
    assert.strictEqual(M.phaseMinutes(M.PHASE_WORK, s), 30);
    assert.strictEqual(M.phaseMinutes(M.PHASE_SHORT, s), 7);
    assert.strictEqual(M.phaseMinutes(M.PHASE_LONG, s), 20);

    assert.strictEqual(M.phaseMinutes(M.PHASE_WORK, { minutes: 2500 }), 25);
    assert.strictEqual(M.phaseMinutes(M.PHASE_SHORT, { breakMinutes: "abc" }), 5);
    assert.strictEqual(M.phaseMinutes(M.PHASE_LONG, { longBreakMinutes: 0 }), 15);
    assert.strictEqual(M.phaseMinutes(M.PHASE_SHORT, { minutes: 30 }), 5);
    assert.strictEqual(M.phaseMinutes(M.PHASE_LONG, { breakMinutes: 7 }), 15);

    assert.strictEqual(M.phaseMinutes(M.PHASE_WORK, {}), 25);
    assert.strictEqual(M.phaseMinutes(M.PHASE_SHORT, null), 5);
    assert.strictEqual(M.phaseMinutes(M.PHASE_LONG, undefined), 15);
    assert.strictEqual(M.phaseMinutes("nonsense", s), 30);
    assert.strictEqual(M.phaseMinutes(undefined, undefined), 25);
})();

assert.strictEqual(M.nextPhase(M.PHASE_SHORT, 3, 4), M.PHASE_WORK);
assert.strictEqual(M.nextPhase(M.PHASE_LONG, 4, 4), M.PHASE_WORK);
assert.strictEqual(M.nextPhase(M.PHASE_SHORT, 0, 1), M.PHASE_WORK);
assert.strictEqual(M.nextPhase(M.PHASE_WORK, 1, 4), M.PHASE_SHORT);
assert.strictEqual(M.nextPhase(M.PHASE_WORK, 2, 4), M.PHASE_SHORT);
assert.strictEqual(M.nextPhase(M.PHASE_WORK, 3, 4), M.PHASE_SHORT);
assert.strictEqual(M.nextPhase(M.PHASE_WORK, 4, 4), M.PHASE_LONG);
assert.strictEqual(M.nextPhase(M.PHASE_WORK, 5, 4), M.PHASE_SHORT);
assert.strictEqual(M.nextPhase(M.PHASE_WORK, 7, 4), M.PHASE_SHORT);
assert.strictEqual(M.nextPhase(M.PHASE_WORK, 8, 4), M.PHASE_LONG);
assert.strictEqual(M.nextPhase(M.PHASE_WORK, 9, 4), M.PHASE_SHORT);
assert.strictEqual(M.nextPhase(M.PHASE_WORK, 12, 4), M.PHASE_LONG);
assert.strictEqual(M.nextPhase(M.PHASE_WORK, 1, 1), M.PHASE_LONG);
assert.strictEqual(M.nextPhase(M.PHASE_WORK, 2, 1), M.PHASE_LONG);
assert.strictEqual(M.nextPhase(M.PHASE_WORK, 7, 1), M.PHASE_LONG);
assert.strictEqual(M.nextPhase(M.PHASE_WORK, 0, 4), M.PHASE_SHORT);
assert.strictEqual(M.nextPhase(M.PHASE_WORK, 0, 1), M.PHASE_SHORT);
assert.strictEqual(M.nextPhase(M.PHASE_WORK, -2, 4), M.PHASE_SHORT);
assert.strictEqual(M.nextPhase(M.PHASE_WORK, "3", 4), M.PHASE_SHORT);
assert.strictEqual(M.nextPhase(M.PHASE_WORK, NaN, 4), M.PHASE_SHORT);
assert.strictEqual(M.nextPhase(M.PHASE_WORK, 4, 0), M.PHASE_LONG);
assert.strictEqual(M.nextPhase(M.PHASE_WORK, 4, 99), M.PHASE_LONG);
assert.strictEqual(M.nextPhase(M.PHASE_WORK, 4, undefined), M.PHASE_LONG);
assert.strictEqual(M.nextPhase(M.PHASE_WORK, 3, "1"), M.PHASE_SHORT);
assert.strictEqual(M.nextPhase("nonsense", 4, 4), M.PHASE_LONG);

assert.strictEqual(M.phaseLabel(M.PHASE_WORK), "Focus");
assert.strictEqual(M.phaseLabel(M.PHASE_SHORT), "Short break");
assert.strictEqual(M.phaseLabel(M.PHASE_LONG), "Long break");
assert.strictEqual(M.phaseLabel("nonsense"), "Focus");
assert.strictEqual(M.phaseLabel(undefined), "Focus");

assert.strictEqual(M.cyclePosition(0, 4), 1);
assert.strictEqual(M.cyclePosition(1, 4), 2);
assert.strictEqual(M.cyclePosition(2, 4), 3);
assert.strictEqual(M.cyclePosition(3, 4), 4);
assert.strictEqual(M.cyclePosition(4, 4), 1);
assert.strictEqual(M.cyclePosition(5, 4), 2);
assert.strictEqual(M.cyclePosition(8, 4), 1);
assert.strictEqual(M.cyclePosition(0, 1), 1);
assert.strictEqual(M.cyclePosition(7, 1), 1);
assert.strictEqual(M.cyclePosition(11, 12), 12);
assert.strictEqual(M.cyclePosition(12, 12), 1);
assert.strictEqual(M.cyclePosition("x", 4), 1);
assert.strictEqual(M.cyclePosition(-5, 4), 1);
assert.strictEqual(M.cyclePosition(NaN, 4), 1);
assert.strictEqual(M.cyclePosition(5, 0), 2);
assert.strictEqual(M.cyclePosition(undefined, undefined), 1);

(function () {
    var state = { phase: M.PHASE_WORK, sessionStartedAt: 1700000000000, sessionMinutes: 25, pomodorosToday: 3 };
    var expected = {
        log: { startedAt: 1700000000000, minutes: 25 },
        notify: { title: "Pomodoro complete", body: "25 minute session done" },
        next: { phase: M.PHASE_WORK, minutes: 25 },
        autoStart: false
    };
    assert.deepStrictEqual(M.completion(state, {}), expected);
    assert.deepStrictEqual(M.completion(state, { minutes: 25 }), expected);
    assert.deepStrictEqual(M.completion(state, { mode: "timer", minutes: 25 }), expected);
    assert.deepStrictEqual(M.completion(state, { mode: "nonsense", minutes: 25 }), expected);

    for (var n = 0; n <= 12; n++) {
        var out = M.completion({ phase: M.PHASE_WORK, sessionStartedAt: 1, sessionMinutes: 25, pomodorosToday: n }, {});
        assert.strictEqual(out.next.phase, M.PHASE_WORK);
        assert.strictEqual(out.autoStart, false);
    }
    var eager = M.completion(state, { autoStartBreaks: true, autoStartWork: true });
    assert.strictEqual(eager.next.phase, M.PHASE_WORK);
    assert.strictEqual(eager.autoStart, false);

    var stray = M.completion({ phase: M.PHASE_SHORT, sessionStartedAt: 1, sessionMinutes: 25, pomodorosToday: 3 }, { mode: "timer" });
    assert.strictEqual(stray.next.phase, M.PHASE_WORK);
    assert.strictEqual(stray.log, null);
})();

(function () {
    var state = { phase: M.PHASE_WORK, sessionStartedAt: 1, sessionMinutes: 25, pomodorosToday: 0 };
    assert.notStrictEqual(M.completion(state, {}).notify, null);
    assert.notStrictEqual(M.completion(state, { notify: true }).notify, null);
    assert.strictEqual(M.completion(state, { notify: false }).notify, null);
    assert.notStrictEqual(M.completion(state, { notify: 0 }).notify, null);
    assert.deepStrictEqual(M.completion(state, { notify: false }).log, { startedAt: 1, minutes: 25 });
    var short = { phase: M.PHASE_WORK, sessionStartedAt: 1, sessionMinutes: 3, pomodorosToday: 0 };
    assert.deepStrictEqual(M.completion(short, { minutes: 25 }).notify,
        { title: "Pomodoro complete", body: "3 minute session done" });
})();

(function () {
    var cfg = { mode: "pomodoro", minutes: 25, breakMinutes: 5, longBreakMinutes: 15, cyclesBeforeLongBreak: 4 };
    var work = function (n) {
        return M.completion({ phase: M.PHASE_WORK, sessionStartedAt: 1700000000000, sessionMinutes: 25, pomodorosToday: n }, cfg);
    };

    assert.deepStrictEqual(work(0).next, { phase: M.PHASE_SHORT, minutes: 5 });
    assert.deepStrictEqual(work(1).next, { phase: M.PHASE_SHORT, minutes: 5 });
    assert.deepStrictEqual(work(2).next, { phase: M.PHASE_SHORT, minutes: 5 });
    assert.deepStrictEqual(work(3).next, { phase: M.PHASE_LONG, minutes: 15 });
    assert.deepStrictEqual(work(4).next, { phase: M.PHASE_SHORT, minutes: 5 });
    assert.deepStrictEqual(work(7).next, { phase: M.PHASE_LONG, minutes: 15 });
    assert.deepStrictEqual(work(8).next, { phase: M.PHASE_SHORT, minutes: 5 });

    assert.deepStrictEqual(work(3).log, { startedAt: 1700000000000, minutes: 25 });
    assert.deepStrictEqual(work(3).notify, { title: "Pomodoro complete", body: "25 minute session done" });

    var one = { mode: "pomodoro", cyclesBeforeLongBreak: 1 };
    for (var n = 0; n <= 5; n++) {
        var out = M.completion({ phase: M.PHASE_WORK, sessionStartedAt: 1, sessionMinutes: 25, pomodorosToday: n }, one);
        assert.strictEqual(out.next.phase, M.PHASE_LONG);
        assert.strictEqual(out.next.minutes, 15);
    }

    var junk = { mode: "pomodoro", breakMinutes: "abc", longBreakMinutes: 9999, cyclesBeforeLongBreak: 4 };
    assert.deepStrictEqual(M.completion({ phase: M.PHASE_WORK, sessionStartedAt: 1, sessionMinutes: 25, pomodorosToday: 0 }, junk).next,
        { phase: M.PHASE_SHORT, minutes: 5 });
    assert.deepStrictEqual(M.completion({ phase: M.PHASE_WORK, sessionStartedAt: 1, sessionMinutes: 25, pomodorosToday: 3 }, junk).next,
        { phase: M.PHASE_LONG, minutes: 15 });
})();

(function () {
    var cfg = { mode: "pomodoro", cyclesBeforeLongBreak: 4 };
    var at = function (n) {
        return M.completion({ phase: M.PHASE_WORK, sessionStartedAt: 1, sessionMinutes: 25, pomodorosToday: n }, cfg).next.phase;
    };
    assert.strictEqual(at(3), M.PHASE_LONG);
    assert.strictEqual(at(4), M.PHASE_SHORT);
})();

(function () {
    var cfg = { mode: "pomodoro", minutes: 25, breakMinutes: 5, longBreakMinutes: 15, cyclesBeforeLongBreak: 4 };
    var breakDone = function (phase, n) {
        return M.completion({ phase: phase, sessionStartedAt: 1700000000000, sessionMinutes: 5, pomodorosToday: n }, cfg);
    };

    assert.strictEqual(breakDone(M.PHASE_SHORT, 3).log, null);
    assert.strictEqual(breakDone(M.PHASE_LONG, 4).log, null);
    assert.deepStrictEqual(breakDone(M.PHASE_SHORT, 3).next, { phase: M.PHASE_WORK, minutes: 25 });
    assert.deepStrictEqual(breakDone(M.PHASE_LONG, 4).next, { phase: M.PHASE_WORK, minutes: 25 });
    assert.strictEqual(breakDone(M.PHASE_SHORT, 3).log, null);
    assert.strictEqual(M.cyclePosition(3, 4), 4);
    assert.strictEqual(M.nextPhase(M.PHASE_WORK, 4, 4), M.PHASE_LONG);

    assert.deepStrictEqual(breakDone(M.PHASE_SHORT, 3).notify, { title: "Break over", body: "Time to focus" });
    assert.strictEqual(M.completion({ phase: M.PHASE_SHORT, sessionStartedAt: 1, sessionMinutes: 5, pomodorosToday: 3 },
        { mode: "pomodoro", notify: false }).notify, null);
})();

(function () {
    var state = function (phase) {
        return { phase: phase, sessionStartedAt: 1, sessionMinutes: 25, pomodorosToday: 0 };
    };
    assert.strictEqual(M.completion(state(M.PHASE_WORK), { mode: "pomodoro" }).autoStart, true);
    assert.strictEqual(M.completion(state(M.PHASE_SHORT), { mode: "pomodoro" }).autoStart, false);
    assert.strictEqual(M.completion(state(M.PHASE_WORK), { mode: "pomodoro", autoStartBreaks: false }).autoStart, false);
    assert.strictEqual(M.completion(state(M.PHASE_SHORT), { mode: "pomodoro", autoStartWork: true }).autoStart, true);
    assert.strictEqual(M.completion(state(M.PHASE_WORK), { mode: "pomodoro", autoStartWork: true }).autoStart, true);
    assert.strictEqual(M.completion(state(M.PHASE_WORK), { mode: "pomodoro", autoStartBreaks: false, autoStartWork: true }).autoStart, false);
    assert.strictEqual(M.completion(state(M.PHASE_LONG), { mode: "pomodoro", autoStartBreaks: true }).autoStart, false);
})();

(function () {
    var cfg = { mode: "pomodoro", cyclesBeforeLongBreak: 4 };
    assert.strictEqual(M.completion(null, cfg).log, null);
    assert.strictEqual(M.completion(undefined, undefined).log, null);
    assert.strictEqual(M.completion({ phase: M.PHASE_WORK }, cfg).log, null);
    assert.strictEqual(M.completion({ phase: M.PHASE_WORK, sessionStartedAt: 1, sessionMinutes: "abc", pomodorosToday: 0 }, cfg).log, null);
    assert.strictEqual(M.completion({ phase: M.PHASE_WORK, sessionStartedAt: NaN, sessionMinutes: 25, pomodorosToday: 0 }, cfg).log, null);
    assert.deepStrictEqual(M.completion(undefined, undefined).next, { phase: M.PHASE_WORK, minutes: 25 });
})();

(function () {
    var cfg = { mode: "pomodoro", minutes: 30, breakMinutes: 5, longBreakMinutes: 15 };
    var expected = { log: null, notify: null, next: { phase: M.PHASE_WORK, minutes: 30 }, autoStart: false };

    assert.deepStrictEqual(M.skip({ phase: M.PHASE_SHORT, sessionStartedAt: 1, sessionMinutes: 5, pomodorosToday: 3 }, cfg), expected);
    assert.deepStrictEqual(M.skip({ phase: M.PHASE_LONG, sessionStartedAt: 1, sessionMinutes: 15, pomodorosToday: 4 }, cfg), expected);
    assert.strictEqual(M.skip({ phase: M.PHASE_SHORT }, { mode: "pomodoro", autoStartWork: true }).autoStart, false);
    assert.strictEqual(M.skip({ phase: M.PHASE_LONG }, { mode: "pomodoro", autoStartWork: true }).autoStart, false);
    assert.strictEqual(M.skip({ phase: M.PHASE_SHORT }, { mode: "pomodoro", autoStartWork: true, autoStartBreaks: true }).autoStart, false);
    assert.strictEqual(M.skip({ phase: M.PHASE_SHORT }, { autoStartWork: true }).autoStart, false);
    assert.strictEqual(M.completion({ phase: M.PHASE_SHORT, sessionStartedAt: 1, sessionMinutes: 5, pomodorosToday: 0 },
        { mode: "pomodoro", autoStartWork: true }).autoStart, true);

    assert.strictEqual(M.skip({ phase: M.PHASE_WORK, sessionStartedAt: 1, sessionMinutes: 25, pomodorosToday: 3 }, cfg).log, null);
    assert.strictEqual(M.skip(null, null).log, null);
    assert.strictEqual(M.skip(undefined, undefined).notify, null);
    assert.deepStrictEqual(M.skip(null, null).next, { phase: M.PHASE_WORK, minutes: 25 });
})();

(function () {
    var midnight = new Date(2026, 7, 23, 0, 0, 0).getTime();
    var cfg = { mode: "pomodoro", cyclesBeforeLongBreak: 4 };
    var history = [];
    var t = midnight;
    var phases = [];

    for (var i = 1; i <= 800; i++) {
        var pre = M.countToday(history, t);
        var out = M.completion({ phase: M.PHASE_WORK, sessionStartedAt: t, sessionMinutes: 1, pomodorosToday: pre }, cfg);
        history = M.pushSession(history, out.log);
        phases.push(out.next.phase);
        t += 60 * 1000;
    }

    assert.strictEqual(history.length, 800);
    assert.strictEqual(M.countToday(history, t), 800);

    for (var n = 1; n <= 800; n++) {
        assert.strictEqual(phases[n - 1], n % 4 === 0 ? M.PHASE_LONG : M.PHASE_SHORT,
            "pomodoro " + n + " got the wrong next phase");
    }
    assert.strictEqual(phases[51], M.PHASE_LONG);
    assert.strictEqual(phases[751], M.PHASE_LONG);
    assert.strictEqual(phases[799], M.PHASE_LONG);

    assert.strictEqual(M.countToday(history, t + 24 * 60 * 60 * 1000), 0);
})();

(function () {
    var midnight = new Date(2026, 7, 23, 0, 0, 0).getTime();
    var t = midnight;
    var history = [];
    for (var i = 0; i < 1440; i++) {
        history = M.pushSession(history, { startedAt: t, minutes: 1 });
        t += 60 * 1000;
    }
    assert.strictEqual(history.length, 1440);
    assert.ok(history.length < M.HISTORY_CAP, "a back-to-back day must not reach the cap");
    assert.strictEqual(M.countToday(history, midnight + 12 * 60 * 60 * 1000), 1440);
    assert.strictEqual(M.nextPhase(M.PHASE_WORK, 1440, 4), M.PHASE_LONG);
    assert.strictEqual(M.nextPhase(M.PHASE_WORK, 1438, 4), M.PHASE_SHORT);
    assert.ok(2880 < M.HISTORY_CAP, "the 48-hour safety bound must fit as well");
})();

(function () {
    var armedBreak = function (phase, cfg) {
        return M.completion({ phase: phase, sessionStartedAt: 1700000000000, sessionMinutes: 5, pomodorosToday: 3 }, cfg);
    };

    [M.PHASE_SHORT, M.PHASE_LONG].forEach(function (phase) {
        ["timer", "pomodoro", "nonsense", undefined].forEach(function (mode) {
            var out = armedBreak(phase, { mode: mode });
            assert.strictEqual(out.log, null, phase + " under mode=" + mode + " must not be logged");
            assert.deepStrictEqual(out.notify, { title: "Break over", body: "Time to focus" },
                phase + " under mode=" + mode + " must not send the work notification");
            assert.strictEqual(out.next.phase, M.PHASE_WORK);
        });
    });

    var flipped = armedBreak(M.PHASE_SHORT, { mode: "timer", minutes: 25, breakMinutes: 5 });
    assert.strictEqual(flipped.log, null);
    assert.notStrictEqual(flipped.notify.body, "5 minute session done");
    assert.deepStrictEqual(flipped.next, { phase: M.PHASE_WORK, minutes: 25 });

    assert.strictEqual(armedBreak(M.PHASE_SHORT, { mode: "timer", autoStartWork: true }).autoStart, false);
    assert.strictEqual(armedBreak(M.PHASE_LONG, { mode: "timer", autoStartWork: true }).autoStart, false);
    assert.strictEqual(armedBreak(M.PHASE_SHORT, { mode: "pomodoro", autoStartWork: true }).autoStart, true);

    assert.strictEqual(armedBreak(M.PHASE_LONG, { mode: "timer", notify: false }).log, null);
    assert.strictEqual(armedBreak(M.PHASE_LONG, { mode: "timer", notify: false }).notify, null);

    var work = M.completion({ phase: M.PHASE_WORK, sessionStartedAt: 1, sessionMinutes: 25, pomodorosToday: 3 }, { mode: "pomodoro" });
    assert.deepStrictEqual(work.log, { startedAt: 1, minutes: 25 });
    assert.strictEqual(work.notify.title, "Pomodoro complete");
})();

// Sweep cyclesBeforeLongBreak: at 4 this passes even with the midnight bug, only 1 exposes it.
(function () {
    var check = function (history, startedAt, nowMs, cycles, label) {
        var cfg = { mode: "pomodoro", cyclesBeforeLongBreak: cycles };
        var pre = M.countToday(history, nowMs);
        var out = M.completion({ phase: M.PHASE_WORK, sessionStartedAt: startedAt, sessionMinutes: 5, pomodorosToday: pre, nowMs: nowMs }, cfg);
        var after = M.pushSession(history, out.log);
        var countAfter = M.countToday(after, nowMs);
        assert.strictEqual(out.next.phase, M.nextPhase(M.PHASE_WORK, countAfter, cycles),
            label + " (cycles=" + cycles + "): transition disagrees with countToday() after the push");
        return { out: out, after: after, countAfter: countAfter };
    };

    var y = [];
    var eve = new Date(2026, 7, 23, 21, 0, 0).getTime();
    for (var i = 0; i < 3; i++) y = M.pushSession(y, { startedAt: eve + i * 60000, minutes: 25 });

    var startedAt = new Date(2026, 7, 23, 23, 58, 0).getTime();
    var nowMs = new Date(2026, 7, 24, 0, 3, 0).getTime();

    var one = check(y, startedAt, nowMs, 1, "23:58 -> 00:03");
    assert.strictEqual(one.countAfter, 0);
    assert.strictEqual(one.out.next.phase, M.PHASE_SHORT);
    assert.deepStrictEqual(one.out.log, { startedAt: startedAt, minutes: 5 });
    assert.strictEqual(M.countToday(one.after, startedAt), 4);

    var sameDayStart = new Date(2026, 7, 23, 23, 40, 0).getTime();
    var sameDayNow = new Date(2026, 7, 23, 23, 45, 0).getTime();
    assert.strictEqual(check(y, sameDayStart, sameDayNow, 4, "same-day control").countAfter, 4);
    assert.strictEqual(check(y, sameDayStart, sameDayNow, 4, "same-day control").out.next.phase, M.PHASE_LONG);
    assert.strictEqual(check(y, sameDayStart, sameDayNow, 1, "same-day control").out.next.phase, M.PHASE_LONG);

    var midnight = new Date(2026, 7, 24, 0, 0, 0).getTime();
    [1, 2, 3, 4].forEach(function (cycles) {
        for (var m = -5; m <= 5; m++) {
            check(y, startedAt, midnight + m * 60000, cycles, "boundary " + m);
            check(y, midnight + m * 60000, midnight + 6 * 60000, cycles, "started near boundary " + m);
        }
    });

    var g = M.completion({ phase: M.PHASE_WORK, sessionStartedAt: NaN, sessionMinutes: 25, pomodorosToday: 3, nowMs: nowMs },
        { mode: "pomodoro", cyclesBeforeLongBreak: 4 });
    assert.strictEqual(g.log, null);
    assert.strictEqual(g.next.phase, M.nextPhase(M.PHASE_WORK, 3, 4));
    assert.strictEqual(g.next.phase, M.PHASE_SHORT);

    var noClock = M.completion({ phase: M.PHASE_WORK, sessionStartedAt: 1, sessionMinutes: 25, pomodorosToday: 3 },
        { mode: "pomodoro", cyclesBeforeLongBreak: 4 });
    assert.strictEqual(noClock.next.phase, M.PHASE_LONG);
})();

console.log("Model.test.js: all assertions passed");
