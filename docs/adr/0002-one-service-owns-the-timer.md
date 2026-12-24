# 0002: One service owns the timer; bar widgets are views

## Context

The bar creates one `BarWidget.qml` per place the widget is shown: zero, one,
or several per monitor. When each widget owned a timer, every monitor ran its
own countdown, sent its own notification, and rewrote the whole history file.

## Decision

`Service.qml` owns the timer, the notification and the history file. Widgets
and panels read the service directly and keep no copy of its state.

- **Only the host mounts the service.** The plugin never calls
  `ensureService()`. Older hosts could mount two copies when it was called
  while the service was still loading, and the host mounts it anyway for any
  plugin on the bar.
- **The service is looked up by `moduleName`, not by a fixed id.** A renamed
  copy of the plugin is mounted under its new id, and a fixed id would find
  nothing and log nothing.
- **The panel has two references.** `hostWidget` is the widget that opened it,
  one per monitor, used for popout routing and anchoring. `timer` is the one
  shared service.
- **`notify-send` gets its arguments as a list.** No shell parses them, so
  nothing needs quoting.

## Consequences

`timer` is null until the service mounts and again after it is torn down, so
every read is guarded and the widget shows the idle glyph meanwhile. The widget
pushes a new `timer` into the panel whenever it changes. On a host without
`serviceFor()` the widget stays idle and logs a warning.

A plugin reload recreates the service, so a running session is lost.
