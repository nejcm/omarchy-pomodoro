function mmss(seconds) {
    var s = Math.floor(seconds);
    if (!isFinite(s) || s < 0) s = 0;
    var m = Math.floor(s / 60);
    var r = s % 60;
    var pad = function (n) { return n < 10 ? "0" + n : "" + n; };
    return pad(m) + ":" + pad(r);
}

var HISTORY_CAP = 2881;

var MIN_MINUTES = 1;
var MAX_MINUTES = 180;
var DEFAULT_MINUTES = 25;

function validMinutesOr(value, fallback) {
    if (typeof value !== "number" || !isFinite(value) || value < MIN_MINUTES || value > MAX_MINUTES) return fallback;
    return Math.round(value);
}

var MODE_TIMER = "timer";
var MODE_POMODORO = "pomodoro";

function validModeOr(value, fallback) {
    if (value !== MODE_TIMER && value !== MODE_POMODORO) return fallback;
    return value;
}

var PHASE_WORK = "work";
var PHASE_SHORT = "short";
var PHASE_LONG = "long";

var DEFAULT_BREAK_MINUTES = 5;
var DEFAULT_LONG_BREAK_MINUTES = 15;

var MIN_CYCLES = 1;
var MAX_CYCLES = 12;
var DEFAULT_CYCLES = 4;

function validCyclesOr(value, fallback) {
    if (typeof value !== "number" || !isFinite(value) || value < MIN_CYCLES || value > MAX_CYCLES) return fallback;
    return Math.round(value);
}

function phaseMinutes(phase, settings) {
    var s = (settings && typeof settings === "object") ? settings : {};
    if (phase === PHASE_SHORT) return validMinutesOr(s.breakMinutes, DEFAULT_BREAK_MINUTES);
    if (phase === PHASE_LONG) return validMinutesOr(s.longBreakMinutes, DEFAULT_LONG_BREAK_MINUTES);
    return validMinutesOr(s.minutes, DEFAULT_MINUTES);
}

function validCount(value) {
    if (typeof value !== "number" || !isFinite(value) || value < 0) return 0;
    return Math.floor(value);
}

function nextPhase(phase, pomodorosToday, cyclesBeforeLong) {
    if (phase === PHASE_SHORT || phase === PHASE_LONG) return PHASE_WORK;
    var count = validCount(pomodorosToday);
    var cycles = validCyclesOr(cyclesBeforeLong, DEFAULT_CYCLES);
    if (count > 0 && count % cycles === 0) return PHASE_LONG;
    return PHASE_SHORT;
}

function phaseLabel(phase) {
    if (phase === PHASE_SHORT) return "Short break";
    if (phase === PHASE_LONG) return "Long break";
    return "Focus";
}

function cyclePosition(pomodorosToday, cyclesBeforeLong) {
    var cycles = validCyclesOr(cyclesBeforeLong, DEFAULT_CYCLES);
    return (validCount(pomodorosToday) % cycles) + 1;
}

function autoStartFor(phase, settings) {
    var s = (settings && typeof settings === "object") ? settings : {};
    if (phase === PHASE_SHORT || phase === PHASE_LONG) return s.autoStartBreaks !== false;
    return s.autoStartWork === true;
}

function arm(phase, settings) {
    return { phase: phase, minutes: phaseMinutes(phase, settings) };
}

function start(state) {
    var st = (state && typeof state === "object") ? state : {};
    if (st.running === true || typeof st.nowMs !== "number" || !isFinite(st.nowMs))
        return { changed: false };

    var resumed = st.started === true;
    var minutes = validMinutesOr(st.durationMinutes, DEFAULT_MINUTES);
    var ms = resumed ? st.pausedMs : minutes * 60 * 1000;
    if (typeof ms !== "number" || !isFinite(ms) || ms < 0) return { changed: false };
    if (resumed && (typeof st.sessionStartedAt !== "number" || !isFinite(st.sessionStartedAt) ||
                    typeof st.sessionMinutes !== "number" || !isFinite(st.sessionMinutes)))
        return { changed: false };

    var endsAt = st.nowMs + ms;
    if (!isFinite(endsAt)) return { changed: false };
    return {
        changed: true,
        running: true,
        started: true,
        sessionStartedAt: resumed ? st.sessionStartedAt : st.nowMs,
        sessionMinutes: resumed ? st.sessionMinutes : minutes,
        nowMs: st.nowMs,
        endsAt: endsAt
    };
}

function pause(state) {
    var st = (state && typeof state === "object") ? state : {};
    if (st.running !== true || typeof st.nowMs !== "number" || !isFinite(st.nowMs) ||
        typeof st.endsAt !== "number" || !isFinite(st.endsAt))
        return { changed: false };

    var remainingMs = st.endsAt - st.nowMs;
    if (!isFinite(remainingMs)) return { changed: false };
    if (remainingMs <= 0) return { changed: true, complete: true, nowMs: st.nowMs };
    return { changed: true, complete: false, nowMs: st.nowMs, pausedMs: remainingMs, running: false };
}

function reset(state) {
    var st = (state && typeof state === "object") ? state : {};
    if (st.started !== true) return { changed: false };
    return { changed: true, running: false, started: false, phase: PHASE_WORK };
}

function completion(state, settings) {
    var st = (state && typeof state === "object") ? state : {};
    var cfg = (settings && typeof settings === "object") ? settings : {};
    var mode = validModeOr(cfg.mode, MODE_TIMER);

    if (st.phase === PHASE_SHORT || st.phase === PHASE_LONG) {
        return {
            log: null,
            notify: notifyOr(cfg, "Break over", "Time to focus"),
            next: arm(PHASE_WORK, cfg),
            autoStart: mode === MODE_POMODORO && autoStartFor(PHASE_WORK, cfg)
        };
    }

    var row = logRow(st);
    var next = PHASE_WORK;
    if (mode === MODE_POMODORO) next = nextPhase(PHASE_WORK, projectedCount(st, row), cfg.cyclesBeforeLongBreak);
    return {
        log: row,
        notify: notifyOr(cfg, "Pomodoro complete", st.sessionMinutes + " minute session done"),
        next: arm(next, cfg),
        autoStart: mode === MODE_POMODORO && autoStartFor(next, cfg)
    };
}

function projectedCount(st, row) {
    var base = validCount(st.pomodorosToday);
    if (row === null) return base;
    if (typeof st.nowMs !== "number" || !isFinite(st.nowMs)) return base + 1;
    return sameLocalDay(row.startedAt, st.nowMs) ? base + 1 : base;
}

function logRow(st) {
    if (typeof st.sessionStartedAt !== "number" || !isFinite(st.sessionStartedAt)) return null;
    if (typeof st.sessionMinutes !== "number" || !isFinite(st.sessionMinutes)) return null;
    return { startedAt: st.sessionStartedAt, minutes: st.sessionMinutes };
}

function notifyOr(settings, title, body) {
    if (settings.notify === false) return null;
    return { title: title, body: body };
}

function skip(state, settings) {
    var cfg = (settings && typeof settings === "object") ? settings : {};
    return {
        log: null,
        notify: null,
        next: arm(PHASE_WORK, cfg),
        autoStart: false
    };
}

function stepMinutes(value, delta) {
    var base = validMinutesOr(value, DEFAULT_MINUTES);
    if (typeof delta !== "number" || !isFinite(delta)) return base;
    var next = Math.round(base + delta);
    if (next < MIN_MINUTES) next = MIN_MINUTES;
    if (next > MAX_MINUTES) next = MAX_MINUTES;
    return next;
}

function adjustSession(sessionMinutes, remainingMs, delta) {
    if (typeof remainingMs !== "number" || !isFinite(remainingMs) || remainingMs <= 0) return null;
    var next = stepMinutes(sessionMinutes, delta);
    if (next === sessionMinutes) return null;
    var appliedMs = (next - sessionMinutes) * 60 * 1000;
    if (remainingMs + appliedMs <= 0) return null;
    return { minutes: next, appliedMs: appliedMs };
}

var WHEEL_NOTCH = 120;

function wheelSteps(accumulator, angleDelta) {
    var acc = (typeof accumulator === "number" && isFinite(accumulator)) ? accumulator : 0;
    if (typeof angleDelta !== "number" || !isFinite(angleDelta)) return { steps: 0, remainder: acc };
    acc += angleDelta;
    var steps = acc > 0 ? Math.floor(acc / WHEEL_NOTCH) : Math.ceil(acc / WHEEL_NOTCH);
    return { steps: steps, remainder: acc - steps * WHEEL_NOTCH };
}

function pushSession(history, entry, cap) {
    if (typeof cap !== "number" || !isFinite(cap) || cap < 0) cap = HISTORY_CAP;
    var base = Array.isArray(history) ? history : [];
    var out = [entry].concat(base);
    if (out.length > cap) out = out.slice(0, cap);
    return out;
}

function sameLocalDay(aMs, bMs) {
    var a = new Date(aMs);
    var b = new Date(bMs);
    return a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate();
}

function countToday(history, nowMs) {
    if (!Array.isArray(history)) return 0;
    var count = 0;
    for (var i = 0; i < history.length; i++) {
        var e = history[i];
        if (e && typeof e.startedAt === "number" && isFinite(e.startedAt) && sameLocalDay(e.startedAt, nowMs)) {
            count++;
        }
    }
    return count;
}

function groupByDay(history, nowMs) {
    if (!Array.isArray(history)) return [];
    var now = new Date(nowMs);
    var todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var yesterday = new Date(todayMidnight.getTime());
    yesterday.setDate(yesterday.getDate() - 1);
    var monthLabels = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
    var groups = [];

    for (var i = 0; i < history.length; i++) {
        var e = history[i];
        if (!e || typeof e.startedAt !== "number" || !isFinite(e.startedAt)) continue;

        var group = groups[groups.length - 1];
        if (group && sameLocalDay(e.startedAt, group.sessions[0].startedAt)) {
            group.sessions.push(e);
            group.count++;
            continue;
        }

        var date = new Date(e.startedAt);
        var label = sameLocalDay(e.startedAt, nowMs) ? "TODAY" :
            sameLocalDay(e.startedAt, yesterday.getTime()) ? "YESTERDAY" :
            date.getDate() + ". " + monthLabels[date.getMonth()];
        groups.push({ label: label, count: 1, sessions: [e] });
    }
    return groups;
}

function parseHistory(text, cap) {
    if (typeof cap !== "number" || !isFinite(cap) || cap < 0) cap = HISTORY_CAP;
    if (typeof text !== "string" || text.length === 0) return [];
    var data;
    try {
        data = JSON.parse(text);
    } catch (e) {
        return [];
    }
    if (!data || typeof data !== "object" || !Array.isArray(data.sessions)) return [];

    var out = [];
    for (var i = 0; i < data.sessions.length && out.length < cap; i++) {
        var e = data.sessions[i];
        if (!e || typeof e !== "object") continue;
        if (typeof e.startedAt !== "number" || !isFinite(e.startedAt)) continue;
        if (typeof e.minutes !== "number" || !isFinite(e.minutes)) continue;
        if (Math.floor(e.minutes) !== e.minutes || e.minutes < 1) continue;
        out.push({ startedAt: e.startedAt, minutes: e.minutes });
    }
    return out;
}

// Plugins get a scoped shell that exposes `barConfig`, not the host's `shellConfig`.
function surveyShellEntries(shell, id) {
    return surveyBarEntries(shell && shell.barConfig ? shell.barConfig.layout : null, id);
}

function surveyBarEntries(layout, id) {
    var key = String(id || "");
    var out = { total: 0, writable: 0 };
    if (key === "" || !layout || typeof layout !== "object") return out;
    var sections = ["left", "center", "right"];
    for (var s = 0; s < sections.length; s++) {
        var entries = layout[sections[s]];
        if (!Array.isArray(entries)) continue;
        for (var i = 0; i < entries.length; i++) {
            var entry = entries[i];
            if (typeof entry === "string") {
                if (entry === key) out.total++;
                continue;
            }
            if (!entry || typeof entry !== "object") continue;
            if (String(entry.id || "") !== key) continue;
            out.total++;
            out.writable++;
        }
    }
    return out;
}

function serializeHistory(history) {
    var sessions = Array.isArray(history) ? history : [];
    return JSON.stringify({ version: 1, sessions: sessions });
}

if (typeof module !== "undefined") {
    module.exports = { HISTORY_CAP: HISTORY_CAP, MIN_MINUTES: MIN_MINUTES, MAX_MINUTES: MAX_MINUTES, DEFAULT_MINUTES: DEFAULT_MINUTES, MODE_TIMER: MODE_TIMER, MODE_POMODORO: MODE_POMODORO, PHASE_WORK: PHASE_WORK, PHASE_SHORT: PHASE_SHORT, PHASE_LONG: PHASE_LONG, DEFAULT_BREAK_MINUTES: DEFAULT_BREAK_MINUTES, DEFAULT_LONG_BREAK_MINUTES: DEFAULT_LONG_BREAK_MINUTES, MIN_CYCLES: MIN_CYCLES, MAX_CYCLES: MAX_CYCLES, DEFAULT_CYCLES: DEFAULT_CYCLES, mmss: mmss, validMinutesOr: validMinutesOr, validModeOr: validModeOr, validCyclesOr: validCyclesOr, phaseMinutes: phaseMinutes, nextPhase: nextPhase, phaseLabel: phaseLabel, cyclePosition: cyclePosition, start: start, pause: pause, reset: reset, completion: completion, skip: skip, stepMinutes: stepMinutes, adjustSession: adjustSession, wheelSteps: wheelSteps, pushSession: pushSession, countToday: countToday, groupByDay: groupByDay, parseHistory: parseHistory, serializeHistory: serializeHistory, surveyBarEntries: surveyBarEntries, surveyShellEntries: surveyShellEntries };
}
