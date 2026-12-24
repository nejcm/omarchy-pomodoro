import QtQuick
import qs.Ui
import "Model.js" as Model

BarWidget {
    id: root

    readonly property string idleGlyph: String.fromCharCode(0xf252)

    readonly property var timer: bar && bar.shell && moduleName !== ""
                                 && typeof bar.shell.serviceFor === "function"
                                 ? bar.shell.serviceFor(moduleName) : null

    function warnIfNoServiceApi() {
        if (!bar || !bar.shell) return
        if (typeof bar.shell.serviceFor === "function") return
        console.warn("pomodoro: host shell has no serviceFor();",
                     "the timer cannot start. Update omarchy-shell.")
    }

    function pushSettings() {
        // The bar sets `bar` before `settings`; pushing in between sends fallbacks that undo a nudge.
        if (!settingsReceived) return
        if (!timer || typeof timer.applySettings !== "function") return
        timer.applySettings({
            minutes: setting("minutes", Model.DEFAULT_MINUTES),
            breakMinutes: setting("breakMinutes", Model.DEFAULT_BREAK_MINUTES),
            longBreakMinutes: setting("longBreakMinutes", Model.DEFAULT_LONG_BREAK_MINUTES),
            cyclesBeforeLongBreak: setting("cyclesBeforeLongBreak", Model.DEFAULT_CYCLES),
            mode: setting("mode", Model.MODE_TIMER),
            autoStartBreaks: setting("autoStartBreaks", true) === true,
            autoStartWork: setting("autoStartWork", false) === true,
            notify: setting("notify", true) === true
        })
    }

    function persistSettings(patch) {
        if (!settingsReceived) return
        if (!bar || !bar.shell || typeof bar.shell.updateEntryInline !== "function") return
        if (!timer || typeof timer.claimSettingsWriter !== "function") return
        if (!timer.claimSettingsWriter(root)) return

        var config = bar.shell.shellConfig
        var census = Model.surveyBarEntries(config && config.bar ? config.bar.layout : null,
                                            root.moduleName)
        if (census.total !== 1 || census.writable !== 1) {
            if (census.total > 1)
                warnAboutEntry("duplicate", "'" + root.moduleName + "' appears " + census.total
                    + " times in bar.layout, so there is no single entry to save to")
            else if (census.total === 1)
                warnAboutEntry("stringEntry", "'" + root.moduleName + "' is listed in bar.layout"
                    + " as a bare id string; give it the object form { \"id\": \""
                    + root.moduleName + "\" } so settings can be written to it")
            else
                warnAboutEntry("noEntry", "no writable '" + root.moduleName + "' entry was found"
                    + " in bar.layout")
            return
        }

        var unchanged = true
        for (var patchedKey in patch) {
            if (setting(patchedKey) !== patch[patchedKey]) {
                unchanged = false
                break
            }
        }
        if (unchanged) return

        // updateEntryInline replaces the whole entry, so a key left out here is deleted from shell.json.
        var entry = { id: root.moduleName }
        for (var key in root.settings) if (key !== "id") entry[key] = root.settings[key]
        for (var patchKey in patch) entry[patchKey] = patch[patchKey]

        // Set before the write: pushSettings() reads it, and a stale value would undo the change.
        root.settings = entry
        bar.shell.updateEntryInline(root.moduleName, entry)
    }

    function warnAboutEntry(reason, problem) {
        if (!timer || typeof timer.claimEntryWarning !== "function") return
        if (!timer.claimEntryWarning(reason)) return
        console.warn("pomodoro:", problem + "; settings changes will not be saved to shell.json")
    }

    Connections {
        target: root.timer
        function onSettingsCommitted(patch) { root.persistSettings(patch) }
    }

    readonly property string barText: !timer || timer.idle ? idleGlyph
        : (timer.mode === Model.MODE_POMODORO
           && (timer.phase === Model.PHASE_SHORT || timer.phase === Model.PHASE_LONG)
           ? String.fromCharCode(0xf0f4) + (root.vertical ? "\n" : " ") : "")
          + (root.vertical ? Model.mmss(timer.remainingSeconds).replace(":", "\n")
                      : Model.mmss(timer.remainingSeconds))

    // Bar.qml looks up these members on the bar-widget root, so they cannot move into Panel.qml.
    readonly property bool opened: panelLoader.item ? panelLoader.item.opened === true : false

    function open() {
        if (panelLoader.item) panelLoader.item.open()
    }

    function close() {
        if (panelLoader.item) panelLoader.item.close()
    }

    function togglePanel() {
        if (panelLoader.item) panelLoader.item.toggle()
    }

    readonly property bool popoutSwitchClosing: panelLoader.item ? panelLoader.item.popoutSwitchClosing === true : false

    function closeForPopoutSwitch() {
        if (panelLoader.item) panelLoader.item.closeForPopoutSwitch()
    }

    function injectPanel() {
        var target = panelLoader.item
        if (!target) return
        if ("bar" in target) target.bar = root.bar
        if ("settings" in target) target.settings = root.settings
        if ("anchorItem" in target) target.anchorItem = button
        if ("hostWidget" in target) target.hostWidget = root
        if ("timer" in target) target.timer = root.timer
    }

    property bool settingsReceived: false

    onBarChanged: {
        warnIfNoServiceApi()
        injectPanel()
        pushSettings()
    }

    onSettingsChanged: {
        settingsReceived = true
        injectPanel()
        pushSettings()
    }

    onTimerChanged: {
        injectPanel()
        pushSettings()
    }

    implicitWidth: button.implicitWidth
    implicitHeight: button.implicitHeight

    WidgetButton {
        id: button
        anchors.fill: parent
        bar: root.bar
        text: root.barText
        dimmed: !!root.timer && root.timer.paused
        onPressed: function (b) {
            if (b === Qt.LeftButton) root.togglePanel()
        }
    }

    Loader {
        id: panelLoader
        active: true
        source: Qt.resolvedUrl("Panel.qml")
        visible: false
        onLoaded: {
            root.injectPanel()
            Qt.callLater(root.injectPanel)
        }
    }

    Component.onCompleted: warnIfNoServiceApi()
}
