# 0001: Derive cycle position from history

## Context

The timer needs the number of completed pomodoros today to choose a short or
long break. Counting them only in memory would lose the cycle position on a
plugin reload. Persisting a separate counter would duplicate information
already present in the tested history model.

## Decision

Derive the cycle position from today's rows in `pomodoro.json`. This survives
a reload and reuses the history parsing and counting code. A hand-edit that
adds, removes, or changes today's rows also moves the cycle position; that is
an accepted consequence of treating history as the source.

## Consequences

History retention is now cycle state, not just a display concern. The old
50-row cap froze today's count once reached, which silently stopped long
breaks, so `HISTORY_CAP` is sized so a single local day can never fill it.
Retaining that many rows made rendering the full history too expensive, so the
history screen renders only a bounded slice of the newest rows, independently
of the cap.

The cap must exceed the number of 1-minute pomodoros a 48-hour day can hold.
Budgeting a break between them would halve the bound and be wrong: breaks can
be skipped, and Timer mode has none. 48 hours is a margin, not a real day
length. The count is per local day, and a local day stretches when its zone
moves west (Antarctica/Casey had a 27-hour day in 2023). `Model.test.js` fails
if the cap drops below the bound.

A row belongs to the day its session started. A session that crosses midnight
is logged under yesterday, so `Model.completion` does not count it towards
today. The caller passes today's count without the finishing session, plus the
same clock value it counted with; two different clocks could disagree at
midnight.

Rows are kept newest first. Day grouping relies on that order and never sorts.
