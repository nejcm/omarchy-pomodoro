# 0003: Timer and phase rules

## Context

A QML `Timer` does not catch up after suspend, and QML has no tests here.

## Decision

**Time left is `endsAt - now`**; the ticker only refreshes the display.
`Model.js` decides what happens next and `Service.qml` applies it.

- A pause keeps milliseconds, so repeated pauses do not add time.
- Pausing after the deadline completes the session and starts nothing.
- +/- moves the deadline and logged length, but cannot use up the time left.
- Settings changes do not touch a started session.
- Timer mode is the default, never enters a break and never auto-starts.
- The session's phase, not the current mode, decides whether it is logged.
  Breaks are never logged.
- Skipping a break arms work without starting it, since a skip may be a
  mis-click. Reset arms work and logs nothing.
