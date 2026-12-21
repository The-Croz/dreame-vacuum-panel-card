# Changelog

## 0.6.1

- **German translation.** Added German (`de`) translations for the card UI and visual editor,
  selectable via the `language` option or automatically from your Home Assistant profile language
  ([#18](https://github.com/The-Croz/dreame-vacuum-panel-card/pull/18)).

## 0.6.0

- **Multiple vacuums.** Switch between two or more Dreame robots in the same card via the new
  `vacuums` option (or visual editor multi-entity picker), accessible from every layout and view.
  Inline pills appear for 2–3 robots on desktop and tablet, switching to a dropdown popover for
  4+ robots, narrow tablets, and phones; each robot keeps its own map, rooms, dock, care alerts,
  snoozes, settings and history ([#17](https://github.com/The-Croz/dreame-vacuum-panel-card/issues/17)).
- **Mobile drawer overhaul.** The phone bottom sheet now keeps the drag handle, Clean/Dock tabs,
  a pinned Done header when expanded, and the primary Clean/Stop/Dock action bar fixed in place
  while cleaning controls scroll in the middle. Fixes clipped room chips while expanded, keeps
  the map stable behind the open drawer, hides alert toasts while adjusting settings, and
  tightens the phone top bar for kiosk navigation buttons.
- **Layout, popover and polish fixes.** Care, menu and vacuum popovers now anchor to the button
  that opened them and close with `Escape`; tablet bottom tab labels align on one baseline;
  narrow and landscape tablets stack cleanly (including side-by-side map and D-pad in Remote and
  scrollable obstacle photos in History); room chips stay scrollable on compact maps; consumable
  names no longer truncate; sliders update their labels live while dragging; light-theme empty
  map text and disabled switches have clearer states; and native selects use consistent alignment.

## 0.5.0

- **Dutch translation.** Added Dutch (`nl`) translations for the card UI and visual editor,
  selectable via the `language` option (`auto`, `en`, `fr`, `nl`) or automatically from your
  Home Assistant profile language ([#17](https://github.com/The-Croz/dreame-vacuum-panel-card/issues/17)).
- Localized the lifetime cleaning time hours unit (`h` / `u`).

## 0.4.2

- **Cleaned areas map in History.** When the integration has a second map of a run showing what
  was and wasn't cleaned, a thumbnail of it appears in the corner of the history map. Tap it to
  see it full size ([#15](https://github.com/The-Croz/dreame-vacuum-panel-card/issues/15)).

## 0.4.1

- Robots that dry the dust bag no longer get a false "Dust bag drying at 0%" care alert with a
  reset button that fails. The drying countdown is no longer treated as a part, and its sensor
  no longer hides the other parts on robots without percentage sensors
  ([#13](https://github.com/The-Croz/dreame-vacuum-panel-card/issues/13)).

## 0.4.0

- **Map zoom.** Pinch with two fingers to zoom and move the map, on every layout. With a
  mouse, the wheel zooms around the cursor and dragging moves the zoomed map. Room pills, the
  spot and the zone outline keep their size while zoomed. The map goes back to the full view
  when you switch pages or layouts.
- **Edit a drawn zone.** Like in the Dreame app, a zone has a handle at each corner: drag
  inside it to move it, or drag a handle to resize it while the opposite corner stays put.
  Dragging outside the zone still draws a new one. The zone keeps its 30 cm minimum, the size
  label updates as you go, and a pinch started mid-edit puts the zone back.
- **Floor picker on phones.** The phone layout now shows the floor dropdown above the map when
  the robot has more than one map. With a single map it shows the map's name, as on desktop.
- **The page scrolls over the map again.** In All rooms and Rooms, a one-finger swipe on the
  map scrolls the page instead of doing nothing, zoomed or not; a tap still picks a room. In
  Zone and Spot, one finger only draws the zone or places the spot, and nothing scrolls.
- **French translation.** The card's own labels (menus, buttons, hints, care alerts, the
  settings menu, part names and the visual editor) are now available in French. The card
  follows your Home Assistant profile language and falls back to English; the new `language`
  option (`auto`, `en`, `fr`) overrides it. Entity names, states and options still come from
  Home Assistant's own translations.
- Parts whose key ends in `_dirty` (wheel, fluffing roller, roller mop filter, water outlet
  filter) now show their name instead of "Wheel dirty" and the like, and their reset uses the
  right counter. The dirty water channel gets a name too.
- **Schedule** settings drop the repeated prefix: "DND start" and "DND end" read Start time and
  End time under Do not disturb (same for Off-peak charging), and the DND switch reads
  Do not disturb.
- The per-room **Visibility** setting is labelled like the other room settings.
- The screenshot harness takes a `lang` query parameter and pins English by default.

## 0.3.1

- **New screenshots** of the 0.3.0 layout, with more in a "More screenshots" section. Images
  use full URLs so they show up inside HACS.
- **Troubleshooting** notes for settings under System › More and for parts that are hidden.
- No changes to the card itself.

## 0.3.0

- **Settings menu.** Settings are now a menu like Home Assistant's own: Cleaning, Mopping,
  Carpet, Dock, Obstacle avoidance, Rooms, Maps, Schedule, Voice & sound, System and
  Maintenance, each split into short titled sections. Desktop and tablet show the menu and
  the open category side by side; on a phone each category opens as its own screen with a
  back arrow. Categories your robot has nothing for are hidden.
- **Rooms settings** pick the room with chips, and list each room's settings in a fixed order
  (mode, suction, wetness, route, passes, order, floor).
- Toggling a setting no longer scrolls the settings pane back to the top.
- **Dock & care on one page.** The Dock and Care pages are merged. Dock status, actions,
  settings and tools sit next to parts and lifetime totals, without the repeated status line
  and the separate drying panel.
- **Status bar.** The state is larger, the suction and wetness summary is gone (it is already
  in the Cleaning panel), and the "1 care alert" chip is now the same bell with a badge that
  the phone layout uses.
- **Dock levels** are an even grid (2 × 2 for four) with an icon for each level.
- **Wetness** labels no longer have bars over them; the current band is highlighted.
- **Parts your robot doesn't have are hidden.** Some models report parts they lack (an
  L20 Ultra lists a silver-ion module). The card now lists only parts that have a sensor.

## 0.2.3

- **Corners stay rounded under any theme.** 0.2.2 read Home Assistant's radius variables, and a
  theme that sets them to 0 made the whole card square. The card now uses its own 12 px radius
  (including the outer card) and ignores the theme's value.
- New `border_radius` option (px) to change it; panels, tiles, inputs and the phone sheet scale
  from that value.

## 0.2.2

- **Native rounded corners.** Radii now come from Home Assistant's own tokens
  (`--ha-card-border-radius`, `--ha-border-radius-*`), so panels, tiles, popovers, the phone
  sheet and zone boxes match the default look and follow your theme. Buttons, chips and
  pills are fully round like HA's own buttons.
- **Full-screen mode floats like a card.** It now sits inside a small gutter with rounded
  corners and a border instead of a square slab pinned to the screen edges.
- **Scrolling columns** are clipped at the card edge, so panels no longer end in a flat cut
  mid-gutter.

## 0.2.1

- **Edit mode.** Full-screen mode now steps aside while the dashboard is in edit mode, so
  the page scrolls and the card's Edit button is reachable again.

## 0.2.0

- **Phone layout fixes.** The bottom controls no longer run off screen, the banner no longer
  hides behind the top bar, and the toolbar no longer overlaps Home Assistant's header.
- **Full-screen mode** (`fullscreen`). In panel views the card pins itself to the visible
  screen, locks page scrolling and keeps its size steady while it redraws.
- **Kiosk mode buttons** (`show_back`, `show_menu`) in the phone, tablet and desktop layouts.
- **Suction** shown as Quiet, Standard, Turbo, Max. **Wetness** is a 1–32 slider that uses the
  robot's own bands.
- **Units.** Areas and zone sizes follow Home Assistant's unit system.
- **Care alerts.** Maintenance reminders live in the bell badge only; the banner is for faults
  and problems.
- **Mop washing** is detected from `vacuum_state`, with Pause, Resume and a clear Stop wash
  button.
- **Remote control** waits for each move step, sends an explicit stop, stops when the page is
  hidden, turns more gently and has a centered direction pad.
- **Spot cleaning** is sent as a small zone clean, because the robot aborts native spot cleans.
- **Optional dock toggles** `show_water_tank_draining` and `show_auto_water_refilling` for docks
  with the drain-and-refill kit.

## 0.1.0

- First release.
