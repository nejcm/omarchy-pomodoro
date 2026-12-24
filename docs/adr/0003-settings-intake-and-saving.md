# 0003: Settings are validated once and saved by one widget

## Context

Settings live on the widget's entry in `shell.json`, which people edit by hand.
The host gives them to bar widgets, not to the service. With several monitors,
several widgets push the same settings and any of them could write them back.

## Decision

**Invalid values fall back to the default; they are not clamped.** A typed 2500
is a typo, and 25 is a better guess than 180. Every value enters the service
through `normalizeSetting`, whether it came from the file or the panel.

**The service ignores settings it has already applied.** `appliedSettings`
holds what `shell.json` last said, per key. A repeated push from another
monitor, or our own write coming back, changes nothing, while a real edit still
applies. Panel changes must not update it, or the next repeated push would look
like an edit and undo them.

**The service decides when to save; one widget does the writing.** Changes are
saved 400 ms after the last one, so a wheel flick is one write. That is longer
than the gap between wheel notches and short enough to feel immediate. The
first widget able to write is elected, and the election reopens if its monitor
is unplugged.

**Nothing is written unless `bar.layout` has exactly one object entry for the
widget.** With duplicates, the host would overwrite each entry with the
settings of one. A bare id string is shown by the bar but skipped by the host's
write, so the change would be lost at the next restart. The host would also
search the top-level `plugins` array; a plugin listed only there has no widget,
so that case is not handled.

## Consequences

A refused save is logged once per reason for the life of the service, and only
saving stops: the timer and history keep working.

The host replaces the whole entry, so the widget copies every existing key into
what it writes. The return value of `updateEntryInline` is ignored because
`false` also means the entry already had these values.
