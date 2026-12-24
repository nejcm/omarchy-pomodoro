# 0001: The history file is the source of truth

## Decision

**The cycle position is today's rows in `pomodoro.json`**, not a separate
counter. It survives a reload and reuses the counting code. Editing today's rows
by hand moves the cycle too; that is accepted.

**Never overwrite history that was not read.** Each save rewrites the whole
file, and a failed read looks like an empty log. Nothing is written until the
file has loaded or is known to be missing, and a file with content but no valid
session stops saving until someone fixes it. Writes are atomic. Read errors are
not printed, because the file is missing on first run.

## Consequences

- **`HISTORY_CAP` must exceed the 1-minute pomodoros in a 48-hour day**, with no
  allowance for breaks (they can be skipped). A cap reached within one day
  freezes the count and stops long breaks. `Model.test.js` checks the bound.
- The history screen renders only the newest rows, because rendering all of them
  is too slow.
- A session belongs to the day it started. The finishing session is counted with
  the same clock value as the earlier rows, so midnight cannot split them.
- Rows are kept newest first; day grouping never sorts.
