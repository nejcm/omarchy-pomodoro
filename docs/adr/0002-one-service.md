# 0002: One service owns the timer and settings

## Context

The bar creates a widget per place it is shown, often one per monitor. When each
owned a timer, every monitor counted, notified and rewrote history on its own.

## Decision

`Service.qml` owns the timer, notification and history. Widgets and panels read
it and keep no copy. Only the host mounts it (older hosts could mount two if the
plugin asked while it loaded), and it is looked up by `moduleName` so a renamed
copy still works. `timer` can be null, so every read is guarded. A plugin reload
loses a running session.

Settings live on the widget's entry in `shell.json`, which people edit by hand:

- **Invalid values fall back to the default, not the nearest limit.** A typed
  2500 is a typo.
- **A setting that was already applied is ignored**, so a repeat from another
  monitor changes nothing. Panel changes do not count as applied, or that repeat
  would undo them.
- **One elected widget writes**, 400 ms after the last change, so a wheel flick
  is one write.
- **It writes only when `bar.layout` has exactly one object entry.** The host
  would give duplicates the same settings and skips bare id strings. A refused
  save is logged once; the timer keeps working.
- **The host replaces the whole entry**, so existing keys are copied. Its
  `false` return is ignored because it also means "unchanged".
