# 0007: Panel input and glyphs

## Decision

- **Glyphs are built with `String.fromCharCode` from hex codes.** A pasted
  private-use character is invisible in review. The icons use the classic Font
  Awesome range (U+F0xx to U+F2xx), which Nerd Fonts v3 kept; it removed the old
  Material Design range (U+F500 to U+FD46).
- **The wheel changes the duration only while idle.** A touchpad is easy to
  brush, and changing a live countdown should take a button press.
- **Part of a wheel notch is saved for the next event**, so a touchpad flick
  does not jump many steps. The saved part is dropped when a session starts or
  the duration cannot change, so it cannot cause a step later.
- **Play/pause and +/- are larger than the host's default action button**, which
  is sized for the edge of a list row. The sizes are theme tokens, so they still
  follow the theme.
- **The panel opens under the widget's icon**, because it controls that widget.
- **`Panel.qml` uses `pragma ComponentBehavior: Bound`** so list delegates can
  safely read ids outside themselves. Delegates must then declare the model
  properties they use as `required`.
- **An empty item on top of the countdown row takes the wheel.** The host's
  buttons swallow wheel events, so scrolling over +/- did nothing. The item
  handles only the wheel; clicks and tooltips still reach the buttons.

## Consequences

The wheel over the countdown never scrolls anything else, even when it cannot
change the duration.
