# 0004: The countdown comes from a wall-clock deadline

## Context

A QML `Timer` does not catch up on ticks missed during suspend or a stall, so a
counter that goes down once per tick runs late.

## Decision

A running session stores its end time, and the remaining time is always
`endsAt - now`. The ticker only refreshes the display.

- **A paused session keeps its remainder in milliseconds.** Rounding up to
  seconds, as the display does, would add up to a second on every pause.
- **Pausing after the deadline completes the session.** Ticks arrive late, so
  the display can reach 00:00 before the session is completed. Pausing in that
  gap used to leave the widget stuck at 00:00 with nothing logged. The next
  phase does not auto-start, because the user asked to stop.
- **+/- on a started session moves its deadline.** The change is refused if it
  would use up the time that is left, measured against the live clock. The
  session's logged minutes change by the same amount as the deadline.
- **A settings change never touches a started session.** The session's length is
  copied when it starts, so it is logged with the length it actually ran.

## Consequences

Today's count uses a separate clock that changes once a minute, so history is
not scanned on every tick.
