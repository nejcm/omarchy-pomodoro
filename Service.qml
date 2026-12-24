import QtQuick
import Quickshell
import Quickshell.Io
import "Model.js" as Model

Item {
    id: root

    // Reassign whole, never mutate: bindings do not see changes inside a `var` object.
    property var settingsSnapshot: ({
        minutes: Model.DEFAULT_MINUTES,
        breakMinutes: Model.DEFAULT_BREAK_MINUTES,
        longBreakMinutes: Model.DEFAULT_LONG_BREAK_MINUTES,
        cyclesBeforeLongBreak: Model.DEFAULT_CYCLES,
        mode: Model.MODE_TIMER,
        autoStartBreaks: true,
        autoStartWork: false,
        notify: true
    })

    readonly property var settingsKeys: ["minutes", "breakMinutes", "longBreakMinutes",
                                         "cyclesBeforeLongBreak", "mode",
                                         "autoStartBreaks", "autoStartWork", "notify"]

    readonly property string mode: settingsSnapshot.mode

    readonly property int durationMinutes: Model.phaseMinutes(phase, settingsSnapshot)

    function normalizeSetting(key, value) {
        if (key === "minutes") return Model.validMinutesOr(value, Model.DEFAULT_MINUTES)
        if (key === "breakMinutes") return Model.validMinutesOr(value, Model.DEFAULT_BREAK_MINUTES)
        if (key === "longBreakMinutes") return Model.validMinutesOr(value, Model.DEFAULT_LONG_BREAK_MINUTES)
        if (key === "cyclesBeforeLongBreak") return Model.validCyclesOr(value, Model.DEFAULT_CYCLES)
        if (key === "mode") return Model.validModeOr(value, Model.MODE_TIMER)
        if (key === "autoStartBreaks") return value !== false
        if (key === "autoStartWork") return value === true
        if (key === "notify") return value !== false
        return value
    }

    property var appliedSettings: ({})

    function applySettings(obj) {
        var src = obj || ({})
        var patch = ({})
        var applied = null
        for (var i = 0; i < settingsKeys.length; i++) {
            var key = settingsKeys[i]
            var value = normalizeSetting(key, src[key])
            if (appliedSettings[key] === value) continue
            if (!applied) {
                applied = ({})
                for (var k in appliedSettings) applied[k] = appliedSettings[k]
            }
            applied[key] = value
            patch[key] = value
        }
        if (!applied) return
        appliedSettings = applied
        installSettings(patch)
    }

    function installSettings(patch) {
        var next = ({})
        for (var k in settingsSnapshot) next[k] = settingsSnapshot[k]
        for (var p in patch) next[p] = patch[p]
        settingsSnapshot = next

        if (!started && next.mode === Model.MODE_TIMER && phase !== Model.PHASE_WORK)
            phase = Model.PHASE_WORK
    }

    property bool running: false
    property bool started: false
    property var history: []
    property string phase: Model.PHASE_WORK
    // Epoch milliseconds overflow QML's 32-bit int, so sessionStartedAt, endsAt and nowMs must be double.
    property double sessionStartedAt: 0
    property int sessionMinutes: 0

    property double endsAt: 0
    property double pausedMs: 0
    property double nowMs: 0

    SystemClock {
        id: cycleClock
        precision: SystemClock.Minutes
    }
    readonly property double cycleClockMs: cycleClock.date.getTime()

    readonly property int pomodorosToday: Model.countToday(history, cycleClockMs)

    readonly property int remainingSeconds: running ? Math.max(0, Math.ceil((endsAt - nowMs) / 1000))
                                                    : (started ? Math.max(0, Math.ceil(pausedMs / 1000))
                                                               : durationMinutes * 60)

    readonly property bool idle: !started
    readonly property bool paused: started && !running

    function start() {
        var decision = Model.start({
            running: root.running,
            started: root.started,
            pausedMs: root.pausedMs,
            durationMinutes: root.durationMinutes,
            sessionStartedAt: root.sessionStartedAt,
            sessionMinutes: root.sessionMinutes,
            nowMs: Date.now()
        })
        if (!decision.changed) return
        started = decision.started
        sessionStartedAt = decision.sessionStartedAt
        sessionMinutes = decision.sessionMinutes
        nowMs = decision.nowMs
        endsAt = decision.endsAt
        running = decision.running
    }

    function pause() {
        var decision = Model.pause({
            running: root.running,
            endsAt: root.endsAt,
            nowMs: Date.now()
        })
        if (!decision.changed) return
        nowMs = decision.nowMs
        if (decision.complete) {
            complete(false)
            return
        }
        pausedMs = decision.pausedMs
        running = decision.running
    }

    function reset() {
        var decision = Model.reset({ started: root.started })
        if (!decision.changed) return
        running = decision.running
        started = decision.started
        phase = decision.phase
    }

    function toggleRunning() {
        if (running) pause()
        else start()
    }

    function complete(allowAutoStart) {
        var completionClockMs = root.cycleClockMs
        var decision = Model.completion({
            phase: root.phase,
            sessionStartedAt: root.sessionStartedAt,
            sessionMinutes: root.sessionMinutes,
            pomodorosToday: Model.countToday(root.history, completionClockMs),
            nowMs: completionClockMs
        }, root.settingsSnapshot)

        if (decision.log) {
            history = Model.pushSession(history, decision.log)
            persistHistory()
        }
        if (decision.notify) sendCompletionNotification(decision.notify)
        settle(decision, allowAutoStart)
    }

    function skipBreak() {
        if (phase !== Model.PHASE_SHORT && phase !== Model.PHASE_LONG) return
        settle(Model.skip({ phase: root.phase }, root.settingsSnapshot))
    }

    function settle(decision, allowAutoStart) {
        running = false
        started = false
        // Must be set before start(), which snapshots the armed phase's duration.
        phase = decision.next.phase
        if (decision.autoStart && allowAutoStart !== false) start()
    }

    // Date.now(), not nowMs: nowMs is up to a second old and would let -5 end the session.
    function liveRemainingMs() {
        if (running) return endsAt - Date.now()
        if (started) return pausedMs
        return durationMinutes * 60 * 1000
    }

    function canAdjust(delta) {
        if (idle) return Model.stepMinutes(durationMinutes, delta) !== durationMinutes
        // Reading nowMs is what makes the +/- `enabled` bindings re-evaluate each tick.
        var tick = nowMs
        return tick >= 0 && Model.adjustSession(sessionMinutes, liveRemainingMs(), delta) !== null
    }

    function adjustMinutes(delta) {
        if (idle) {
            var next = Model.stepMinutes(durationMinutes, delta)
            if (next === durationMinutes) return
            var patch = ({})
            patch[settingsKeyFor(phase)] = next
            commitSettings(patch)
            return
        }
        var step = Model.adjustSession(sessionMinutes, liveRemainingMs(), delta)
        if (!step) return
        sessionMinutes = step.minutes
        if (running) endsAt += step.appliedMs
        else pausedMs += step.appliedMs
    }

    signal settingsCommitted(var patch)

    function settingsKeyFor(p) {
        if (p === Model.PHASE_SHORT) return "breakMinutes"
        if (p === Model.PHASE_LONG) return "longBreakMinutes"
        return "minutes"
    }

    property var pendingCommit: ({})

    // Leave appliedSettings alone here: moving it makes another monitor's re-push undo this change.
    function commitSettings(patch) {
        if (!patch || typeof patch !== "object") return
        var next = ({})
        var pending = ({})
        for (var k in pendingCommit) pending[k] = pendingCommit[k]
        var any = false
        for (var key in patch) {
            var value = normalizeSetting(key, patch[key])
            if (settingsSnapshot[key] === value) continue
            next[key] = value
            pending[key] = true
            any = true
        }
        if (!any) return
        installSettings(next)
        pendingCommit = pending
        commitDebounce.restart()
    }

    Timer {
        id: commitDebounce
        interval: 400
        repeat: false
        onTriggered: {
            var patch = ({})
            var any = false
            for (var key in root.pendingCommit) {
                patch[key] = root.settingsSnapshot[key]
                any = true
            }
            root.pendingCommit = ({})
            if (any) root.settingsCommitted(patch)
        }
    }

    // Item, not var: QML nulls it when that monitor's widget is destroyed, which reopens the election.
    property Item settingsWriter: null

    function claimSettingsWriter(view) {
        if (!settingsWriter) settingsWriter = view
        return settingsWriter === view
    }

    property var entryWarnings: ({})

    function claimEntryWarning(reason) {
        var key = String(reason)
        if (entryWarnings[key]) return false
        var next = ({})
        for (var k in entryWarnings) next[k] = entryWarnings[k]
        next[key] = true
        entryWarnings = next
        return true
    }

    Timer {
        id: ticker
        interval: 1000
        repeat: true
        running: root.running
        onTriggered: {
            root.nowMs = Date.now()
            if (root.remainingSeconds <= 0) root.complete()
        }
    }

    function sendCompletionNotification(notify) {
        Quickshell.execDetached(["notify-send", "-a", "Pomodoro", "-u", "normal",
                                 notify.title, notify.body])
    }

    readonly property string stateDir: Quickshell.env("HOME") + "/.local/state/omarchy"
    readonly property string historyPath: stateDir + "/pomodoro.json"

    Process {
        id: ensureStateDirProc
        command: ["mkdir", "-p", root.stateDir]
        running: false
    }

    property bool historyLoaded: false

    property bool historyUnreadable: false

    FileView {
        id: historyFile
        path: root.historyPath
        watchChanges: false
        atomicWrites: true
        printErrors: false
        onLoaded: {
            var raw = text()
            var parsed = Model.parseHistory(raw, Model.HISTORY_CAP)
            root.history = parsed
            root.historyUnreadable = parsed.length === 0 && raw.trim().length > 0
            if (root.historyUnreadable)
                console.warn("pomodoro: could not parse", root.historyPath,
                             "- leaving it untouched; sessions will not be saved until it is fixed or removed")
            root.historyLoaded = true
        }
        onLoadFailed: {
            root.history = []
            root.historyUnreadable = false
            root.historyLoaded = true
        }
        onSaveFailed: function (error) { console.warn("pomodoro: history save failed", error) }
    }

    function persistHistory() {
        if (!historyLoaded) return
        if (historyUnreadable) {
            console.warn("pomodoro: refusing to overwrite unparseable", root.historyPath)
            return
        }
        historyFile.setText(Model.serializeHistory(root.history))
    }

    Component.onCompleted: {
        ensureStateDirProc.running = true
    }
}
