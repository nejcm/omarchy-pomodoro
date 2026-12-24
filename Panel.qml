pragma ComponentBehavior: Bound

import QtQuick
import QtQuick.Controls as QQC
import Quickshell
import qs.Commons
import qs.Commons as Commons
import qs.Ui
import "Model.js" as Model

Panel {
  id: root
  moduleName: "io.github.nejcm.pomodoro"

  property var anchorItem: null

  property var hostWidget: null

  property var timer: null

  // Popouts are keyed by the bar-widget root; the base switchPanel would pass this nested panel.
  readonly property var barIdentity: hostWidget || root

  readonly property int historyCount: timer ? timer.history.length : 0
  readonly property int historyRenderLimit: 200
  readonly property var renderedHistory: timer ? timer.history.slice(0, historyRenderLimit) : []
    readonly property var historyGroups: root.screen === "history"
        ? Model.groupByDay(timer ? timer.history : [], clock.date.getTime())
        : []
  readonly property var renderedHistoryGroups: Model.groupByDay(renderedHistory, clock.date.getTime())
  readonly property int cycleCount: timer ? timer.settingsSnapshot.cyclesBeforeLongBreak : Model.DEFAULT_CYCLES
  readonly property int completedCycleCount: !timer ? 0
    : timer.phase === Model.PHASE_LONG ? cycleCount
    : timer.pomodorosToday % cycleCount

  property string screen: "timer"
  onScreenChanged: keyCatcher.forceActiveFocus()
  onOpenedChanged: if (opened) screen = "timer"

  readonly property int controlGlyphSize: Style.font.display
  readonly property int controlHitSize: Style.space(44)

  readonly property int adjustGlyphSize: Style.font.iconLarge
  readonly property int adjustHitSize: Style.space(32)

  function switchPanel(direction) {
    if (root.bar && typeof root.bar.switchPanelFrom === "function")
      return root.bar.switchPanelFrom(root.barIdentity, direction)
    return false
  }

  readonly property color contentForeground: bar ? bar.foreground : Commons.Color.foreground
  readonly property string contentFontFamily: bar ? bar.fontFamily : Style.font.family

  readonly property string playGlyph: String.fromCharCode(0xf04b)
  readonly property string pauseGlyph: String.fromCharCode(0xf04c)
  readonly property string resetGlyph: String.fromCharCode(0xf0e2)
  readonly property string plusGlyph: String.fromCharCode(0xf067)
  readonly property string minusGlyph: String.fromCharCode(0xf068)
  readonly property string dotGlyph: String.fromCharCode(0xb7)
  readonly property string filledDotGlyph: String.fromCharCode(0x25cf)
  readonly property string hollowDotGlyph: String.fromCharCode(0x25cb)
  readonly property string settingsGlyph: String.fromCharCode(0xf013)
  readonly property string historyGlyph: String.fromCharCode(0xf03a)
  readonly property string skipGlyph: String.fromCharCode(0xf04e)
  readonly property string backGlyph: String.fromCharCode(0xf060)

  property real wheelAccumulator: 0

  readonly property bool wheelAdjusts: !!timer && timer.idle
  onWheelAdjustsChanged: wheelAccumulator = 0

  function scrollPanelRows(rows) {
    var flick = root.screen === "history" ? panelFlick
              : root.screen === "settings" ? settingsFlick : null
    if (!flick) return
    var max = Math.max(0, flick.contentHeight - flick.height)
    flick.contentY = Math.max(0, Math.min(flick.contentY + rows * Style.space(56), max))
  }

  SystemClock {
    id: clock
    precision: SystemClock.Minutes
  }

  KeyboardPanel {
    id: panel
    anchorItem: root.anchorItem
    owner: root.barIdentity
    bar: root.bar
    open: root.opened
    centerOnBar: false
    focusTarget: keyCatcher
    contentWidth: panel.fittedContentWidth(Style.space(320))
    contentHeight: panel.fittedContentHeight(screenActions.height + Style.space(14) + (
      root.screen === "timer" ? headColumn.implicitHeight
      : root.screen === "history" ? historyScreen.implicitHeight
      : settingsScreen.implicitHeight), Style.space(560))

    PanelKeyCatcher {
      id: keyCatcher
      anchors.fill: parent
      blocked: root.screen === "settings" && (
        focusMinutesField.field.activeFocus
        || breakMinutesField.field.activeFocus
        || longBreakMinutesField.field.activeFocus
        || cyclesField.field.activeFocus)
      onCloseRequested: {
        if (root.screen === "timer") root.close()
        else root.screen = "timer"
      }
      onActivateRequested: {
        if (root.screen === "timer" && root.timer) root.timer.toggleRunning()
      }
      onTabRequested: function (direction) { root.switchPanel(direction) }
      onTextKey: function (text) {
        text = text.toLowerCase()
        if (text === "t") root.screen = "timer"
        else if (text === "y") root.screen = "history"
        else if (text === "s") root.screen = "settings"
      }
      onMoveRequested: function (dx, dy) {
        if (dx !== 0) {
          if (root.screen === "timer" && root.timer && !root.timer.started)
            root.timer.commitSettings({ mode: dx < 0 ? Model.MODE_TIMER : Model.MODE_POMODORO })
          return
        }
        if (dy === 0) return
        root.scrollPanelRows(dy)
      }

      Item {
        id: screenActions
        anchors.top: parent.top
        anchors.left: parent.left
        anchors.right: parent.right
        implicitHeight: Math.max(leftActions.implicitHeight, rightActions.implicitHeight)
        height: Math.max(Style.space(30), implicitHeight)

        Row {
          id: leftActions
          anchors.left: parent.left
          anchors.verticalCenter: parent.verticalCenter

          ModeTabs {
            anchors.verticalCenter: parent.verticalCenter
            visible: root.screen === "timer"
            width: Style.space(180)
            value: root.timer ? root.timer.mode : root.setting("mode", Model.MODE_TIMER)
            enabled: !!root.timer && !root.timer.started
            foreground: root.contentForeground
            fontFamily: root.contentFontFamily
            onChanged: function (value) {
              if (root.timer) root.timer.commitSettings({ mode: value })
            }
          }

          PanelActionButton {
            anchors.verticalCenter: parent.verticalCenter
            visible: root.screen !== "timer"
            iconText: root.backGlyph
            tooltipText: "Timer (T / Esc)"
            foreground: root.contentForeground
            fontFamily: root.contentFontFamily
            onClicked: root.screen = "timer"
          }
        }

        Row {
          id: rightActions
          anchors.right: parent.right
          anchors.verticalCenter: parent.verticalCenter
          spacing: Style.spacing.sm

          PanelActionButton {
            anchors.verticalCenter: parent.verticalCenter
            iconText: root.settingsGlyph
            tooltipText: "Settings (S)"
            foreground: root.contentForeground
            fontFamily: root.contentFontFamily
            bordered: root.screen === "settings"
            onClicked: root.screen = "settings"
          }

          PanelActionButton {
            anchors.verticalCenter: parent.verticalCenter
            iconText: root.historyGlyph
            tooltipText: "History (Y)"
            foreground: root.contentForeground
            fontFamily: root.contentFontFamily
            bordered: root.screen === "history"
            onClicked: root.screen = "history"
          }
        }
      }

      Column {
        id: headColumn
        anchors.top: screenActions.bottom
        anchors.topMargin: Style.space(14)
        anchors.left: parent.left
        anchors.right: parent.right
        spacing: Style.space(14)
        visible: root.screen === "timer"

        Text {
          visible: root.timer && root.timer.mode === Model.MODE_POMODORO
          width: parent.width
          text: root.timer ? Model.phaseLabel(root.timer.phase) : ""
          horizontalAlignment: Text.AlignHCenter
          color: root.contentForeground
          font.family: root.contentFontFamily
          font.pixelSize: Style.font.body
          font.bold: true
        }

        Item {
          width: parent.width
          height: countdownRow.height

          Row {
            id: countdownRow
            anchors.horizontalCenter: parent.horizontalCenter
            spacing: Style.space(18)

            PanelActionButton {
              anchors.verticalCenter: parent.verticalCenter
              iconText: root.minusGlyph
              tooltipText: "5 minutes less"
              foreground: root.contentForeground
              fontSize: root.adjustGlyphSize
              size: root.adjustHitSize
              fontFamily: root.contentFontFamily
              enabled: !!root.timer && root.timer.canAdjust(-5)
              onClicked: if (root.timer) root.timer.adjustMinutes(-5)
            }

            Text {
              anchors.verticalCenter: parent.verticalCenter
              text: root.timer ? Model.mmss(root.timer.remainingSeconds) : "00:00"
              color: root.contentForeground
              opacity: root.timer && root.timer.paused ? 0.6 : 1.0
              font.family: root.contentFontFamily
              font.pixelSize: Style.font.display
              font.bold: true
            }

            PanelActionButton {
              anchors.verticalCenter: parent.verticalCenter
              iconText: root.plusGlyph
              tooltipText: "5 minutes more"
              foreground: root.contentForeground
              fontSize: root.adjustGlyphSize
              size: root.adjustHitSize
              fontFamily: root.contentFontFamily
              enabled: !!root.timer && root.timer.canAdjust(5)
              onClicked: if (root.timer) root.timer.adjustMinutes(5)
            }
          }

          // Must stay after countdownRow: the buttons' MouseAreas swallow the wheel before a handler below them.
          Item {
            anchors.fill: parent

            WheelHandler {
              onWheel: function (event) {
                if (event.angleDelta.y === 0) {
                  event.accepted = false
                  return
                }
                event.accepted = true

                var direction = event.angleDelta.y > 0 ? 5 : -5
                if (root.wheelAdjusts && root.timer.canAdjust(direction)) {
                  var wheel = Model.wheelSteps(root.wheelAccumulator, event.angleDelta.y)
                  root.wheelAccumulator = wheel.remainder
                  if (wheel.steps !== 0) root.timer.adjustMinutes(wheel.steps * 5)
                  return
                }

                root.wheelAccumulator = 0
              }
            }
          }
        }

        Item {
          width: parent.width
          height: cycleDots.height
          visible: root.timer && root.timer.mode === Model.MODE_POMODORO

          Row {
            id: cycleDots
            anchors.horizontalCenter: parent.horizontalCenter
            spacing: Style.spacing.sm

            Repeater {
              model: root.cycleCount

              delegate: Text {
                required property int index
                text: index < root.completedCycleCount ? root.filledDotGlyph : root.hollowDotGlyph
                color: root.contentForeground
                font.family: root.contentFontFamily
                font.pixelSize: Style.font.body
              }
            }
          }
        }

        Item {
          width: parent.width
          height: controlsRow.height

          Row {
            id: controlsRow
            anchors.horizontalCenter: parent.horizontalCenter
            spacing: Style.space(18)

            PanelActionButton {
              iconText: root.timer && root.timer.running ? root.pauseGlyph : root.playGlyph
              tooltipText: root.timer && root.timer.running ? "Pause" : "Start"
              foreground: root.contentForeground
              fontFamily: root.contentFontFamily
              fontSize: root.controlGlyphSize
              size: root.controlHitSize
              onClicked: if (root.timer) root.timer.toggleRunning()
            }

            PanelActionButton {
              visible: root.timer && (root.timer.phase === Model.PHASE_SHORT
                                      || root.timer.phase === Model.PHASE_LONG)
              iconText: root.skipGlyph
              tooltipText: "Skip break"
              foreground: root.contentForeground
              fontFamily: root.contentFontFamily
              fontSize: root.controlGlyphSize
              size: root.controlHitSize
              onClicked: if (root.timer) root.timer.skipBreak()
            }

            PanelActionButton {
              iconText: root.resetGlyph
              tooltipText: "Reset"
              foreground: root.contentForeground
              hoverColor: root.bar ? root.bar.urgent : root.contentForeground
              fontFamily: root.contentFontFamily
              fontSize: root.controlGlyphSize
              size: root.controlHitSize
              enabled: !!root.timer && root.timer.started
              onClicked: if (root.timer) root.timer.reset()
            }
          }
        }
      }

      // Item, not Column: a positioner would size itself from the Flickable it contains and loop.
      Item {
        id: historyScreen
        anchors.top: screenActions.bottom
        anchors.topMargin: Style.space(14)
        anchors.left: parent.left
        anchors.right: parent.right
        anchors.bottom: parent.bottom
        visible: root.screen === "history"
        implicitHeight: historyColumn.implicitHeight

        Flickable {
          id: panelFlick
          width: parent.width
          height: parent.height
          contentWidth: width
          contentHeight: historyColumn.implicitHeight
          clip: true
          boundsBehavior: Flickable.StopAtBounds
          flickableDirection: Flickable.VerticalFlick
          interactive: contentHeight > height
          QQC.ScrollBar.vertical: QQC.ScrollBar { policy: QQC.ScrollBar.AsNeeded }

          Column {
            id: historyColumn
            width: panelFlick.width
            spacing: Style.space(14)

            Text {
              visible: root.historyCount === 0
              width: parent.width
              horizontalAlignment: Text.AlignHCenter
              text: "No sessions yet."
              color: Qt.darker(root.contentForeground, 1.4)
              font.family: root.contentFontFamily
              font.pixelSize: Style.font.body
            }

            Text {
              visible: root.historyCount > root.historyRenderLimit
              width: parent.width
              horizontalAlignment: Text.AlignHCenter
              text: "Showing latest " + root.historyRenderLimit + " of " + root.historyCount + "."
              color: Qt.darker(root.contentForeground, 1.4)
              font.family: root.contentFontFamily
              font.pixelSize: Style.font.body
            }

            Column {
              id: historyRows
              visible: root.historyCount > 0
              width: parent.width
              spacing: Style.space(12)

              Repeater {
                model: root.renderedHistoryGroups

                delegate: Column {
                  id: dayGroup
                  required property int index
                  required property var modelData
                  width: historyRows.width
                  spacing: Style.space(6)

                    PanelSectionHeader {
                        text: dayGroup.modelData.label + " " + root.dotGlyph + " " + (root.historyGroups[dayGroup.index] || dayGroup.modelData).count
                    foreground: root.contentForeground
                    fontFamily: root.contentFontFamily
                  }

                  Repeater {
                    model: dayGroup.modelData.sessions

                    delegate: Text {
                      required property var modelData
                      width: dayGroup.width
                      text: Qt.formatDateTime(new Date(modelData.startedAt), "HH:mm") + " " + root.dotGlyph + " " + modelData.minutes + " min"
                      color: root.contentForeground
                      font.family: root.contentFontFamily
                      font.pixelSize: Style.font.body
                    }
                  }
                }
              }
            }
          }
        }
      }

      Item {
        id: settingsScreen
        anchors.top: screenActions.bottom
        anchors.topMargin: Style.space(14)
        anchors.left: parent.left
        anchors.right: parent.right
        anchors.bottom: parent.bottom
        visible: root.screen === "settings"
        implicitHeight: settingsColumn.implicitHeight
        Keys.onEscapePressed: keyCatcher.forceActiveFocus()

        Flickable {
          id: settingsFlick
          width: parent.width
          height: parent.height
          contentWidth: width
          contentHeight: settingsColumn.implicitHeight
          clip: true
          boundsBehavior: Flickable.StopAtBounds
          flickableDirection: Flickable.VerticalFlick
          interactive: contentHeight > height
          QQC.ScrollBar.vertical: QQC.ScrollBar { policy: QQC.ScrollBar.AsNeeded }

          Column {
            id: settingsColumn
            width: settingsFlick.width
            spacing: Style.space(16)

            // SpinBox drops its value binding after an edit, so every onModified below restores it.
            NumberField {
              id: focusMinutesField
              width: parent.width
              label: "Focus minutes"
              from: Model.MIN_MINUTES
              to: Model.MAX_MINUTES
              value: root.timer ? root.timer.settingsSnapshot.minutes : root.setting("minutes", Model.DEFAULT_MINUTES)
              field.live: false
              foreground: root.contentForeground
              fontFamily: root.contentFontFamily
              onModified: function (value) {
                if (root.timer) root.timer.commitSettings({ minutes: value })
                focusMinutesField.field.value = Qt.binding(function () { return focusMinutesField.value })
              }
            }

            NumberField {
              id: breakMinutesField
              width: parent.width
              label: "Short break"
              from: Model.MIN_MINUTES
              to: Model.MAX_MINUTES
              value: root.timer ? root.timer.settingsSnapshot.breakMinutes : root.setting("breakMinutes", Model.DEFAULT_BREAK_MINUTES)
              field.live: false
              foreground: root.contentForeground
              fontFamily: root.contentFontFamily
              onModified: function (value) {
                if (root.timer) root.timer.commitSettings({ breakMinutes: value })
                breakMinutesField.field.value = Qt.binding(function () { return breakMinutesField.value })
              }
            }

            NumberField {
              id: longBreakMinutesField
              width: parent.width
              label: "Long break"
              from: Model.MIN_MINUTES
              to: Model.MAX_MINUTES
              value: root.timer ? root.timer.settingsSnapshot.longBreakMinutes : root.setting("longBreakMinutes", Model.DEFAULT_LONG_BREAK_MINUTES)
              field.live: false
              foreground: root.contentForeground
              fontFamily: root.contentFontFamily
              onModified: function (value) {
                if (root.timer) root.timer.commitSettings({ longBreakMinutes: value })
                longBreakMinutesField.field.value = Qt.binding(function () { return longBreakMinutesField.value })
              }
            }

            NumberField {
              id: cyclesField
              width: parent.width
              label: "Cycles before long break"
              from: Model.MIN_CYCLES
              to: Model.MAX_CYCLES
              value: root.timer ? root.timer.settingsSnapshot.cyclesBeforeLongBreak : root.setting("cyclesBeforeLongBreak", Model.DEFAULT_CYCLES)
              field.live: false
              foreground: root.contentForeground
              fontFamily: root.contentFontFamily
              onModified: function (value) {
                if (root.timer) root.timer.commitSettings({ cyclesBeforeLongBreak: value })
                cyclesField.field.value = Qt.binding(function () { return cyclesField.value })
              }
            }

            Row {
              width: parent.width
              spacing: Style.spacing.md

              Text {
                anchors.verticalCenter: parent.verticalCenter
                width: parent.width - autoStartBreaksSwitch.implicitWidth - parent.spacing
                text: "Auto-start breaks"
                color: root.contentForeground
                font.family: root.contentFontFamily
                font.pixelSize: Style.font.body
              }

              ToggleSwitch {
                id: autoStartBreaksSwitch
                anchors.verticalCenter: parent.verticalCenter
                checked: root.timer ? root.timer.settingsSnapshot.autoStartBreaks === true : root.setting("autoStartBreaks", true) === true
                foreground: root.contentForeground
                onToggled: if (root.timer) root.timer.commitSettings({ autoStartBreaks: !autoStartBreaksSwitch.checked })
              }
            }

            Row {
              width: parent.width
              spacing: Style.spacing.md

              Text {
                anchors.verticalCenter: parent.verticalCenter
                width: parent.width - autoStartWorkSwitch.implicitWidth - parent.spacing
                text: "Auto-start work"
                color: root.contentForeground
                font.family: root.contentFontFamily
                font.pixelSize: Style.font.body
              }

              ToggleSwitch {
                id: autoStartWorkSwitch
                anchors.verticalCenter: parent.verticalCenter
                checked: root.timer ? root.timer.settingsSnapshot.autoStartWork === true : root.setting("autoStartWork", false) === true
                foreground: root.contentForeground
                onToggled: if (root.timer) root.timer.commitSettings({ autoStartWork: !autoStartWorkSwitch.checked })
              }
            }

            Row {
              width: parent.width
              spacing: Style.spacing.md

              Text {
                anchors.verticalCenter: parent.verticalCenter
                width: parent.width - notifySwitch.implicitWidth - parent.spacing
                text: "Notify on completion"
                color: root.contentForeground
                font.family: root.contentFontFamily
                font.pixelSize: Style.font.body
              }

              ToggleSwitch {
                id: notifySwitch
                anchors.verticalCenter: parent.verticalCenter
                checked: root.timer ? root.timer.settingsSnapshot.notify === true : root.setting("notify", true) === true
                foreground: root.contentForeground
                onToggled: if (root.timer) root.timer.commitSettings({ notify: !notifySwitch.checked })
              }
            }
          }
        }
      }
    }
  }
}
