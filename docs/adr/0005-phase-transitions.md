# 0005: Phase transitions are pure decisions in Model.js

## Context

The timer has two modes, three phases, and several ways to end a session. QML
is not covered by tests; `Model.js` is.

## Decision

`Model.js` decides what happens next and `Service.qml` applies it. Both
completing and skipping go through `settle()`, so the cycle advances in one
place. `Model.js` is loaded by QML and by Node, so it uses no API specific to
either.

- **Timer mode is a branch, not a second state machine.** It never moves into a
  break and never auto-starts. It is the default, so an install without a
  `mode` key behaves as it did before Pomodoro mode existed.
- **The session's own phase decides what ran, not the current mode.** With
  `autoStartBreaks` off, a break can be armed when the user switches to Timer.
  Deciding from the mode would log that break as a pomodoro. Switching to Timer
  while idle also re-arms work.
- **Breaks are never logged**, so they cannot move the cycle.
- **Skipping a break arms work but never starts it**, even with `autoStartWork`
  on. That setting is for a break that ran out; a skip may be a mis-click.
- **Reset always arms work**, whichever phase was abandoned, and logs nothing.

## Consequences

Decisions accept missing or invalid state and return a safe answer, because
history and settings come from files people edit.
