# 0006: Never overwrite history that was not read

## Context

Each save rewrites the whole history file. A failed read and an empty log both
give an empty list, so saving after a failed read would erase the only copy.

## Decision

Nothing is written until the file has been loaded or found missing. If it has
content but no valid sessions, saving stops until someone fixes or removes the
file. Writes are atomic, so a crash leaves the previous file intact.

## Consequences

Sessions finished while the file is unreadable are not saved; the log says so.
Read errors are not printed, because the file is missing on first run. Save
errors are.
