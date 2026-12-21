/*!
 * Dreame Vacuum Panel Card
 * A panel-mode Lovelace card for the Tasshack/dreame-vacuum integration.
 * Desktop, tablet and phone layouts in one card. MIT License.
 */
(() => {
  const VERSION = '0.6.1';
  const TAG = 'dreame-vacuum-panel-card';

  /* ------------------------------------------------------------------ */
  /* Helpers                                                             */
  /* ------------------------------------------------------------------ */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const human = (s) => {
    if (s === null || s === undefined || s === '') return '';
    const t = String(s).replace(/_/g, ' ').trim();
    return t.charAt(0).toUpperCase() + t.slice(1);
  };
  const ic = (name, extra = '') => `<ha-icon icon="${esc(name)}" ${extra}></ha-icon>`;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const num = (v) => (v === null || v === undefined || v === '' || isNaN(Number(v)) ? null : Number(v));
  const OFF_STATES = ['unavailable', 'unknown'];

  // Short labels for compact segmented buttons (raw option keys and translated text)
  const SHORT = {
    sweeping: 'Vacuum', Sweeping: 'Vacuum',
    mopping: 'Mop', Mopping: 'Mop',
    sweeping_and_mopping: 'Vac + Mop', 'Sweeping and mopping': 'Vac + Mop',
    mopping_after_sweeping: 'Mop after', 'Mopping after sweeping': 'Mop after',
    routine_cleaning: 'Routine', 'Routine cleaning': 'Routine',
    deep_cleaning: 'Deep', 'Deep cleaning': 'Deep',
    in_deep_mode: 'Deep mode', in_all_modes: 'All modes',
    water_saving: 'Water saving', high_frequency: 'High', low_frequency: 'Low',
  };
  // The integration's suction keys differ from the Dreame app's names (strong = Turbo, turbo = Max).
  const SUCTION_APP = { quiet: 'Quiet', standard: 'Standard', strong: 'Turbo', turbo: 'Max' };
  const WET_NAMES = ['Slightly dry', 'Moist', 'Wet'];
  const WET_SHORT = ['Dry', 'Moist', 'Wet'];
  const WET_TOPS = [5, 26]; // last level of the first two bands on a 1-32 scale (observed from the robot)
  const MODE_ICON = {
    sweeping: 'mdi:fan',
    mopping: 'mdi:water-outline',
    sweeping_and_mopping: 'mdi:robot-vacuum',
    mopping_after_sweeping: 'mdi:debug-step-over',
  };
  const CONS = {
    main_brush: ['Main brush', 'mdi:brush'],
    side_brush: ['Side brush', 'mdi:fan'],
    filter: ['Filter', 'mdi:air-filter'],
    sensor_dirty: ['Sensors', 'mdi:radar'],
    mop_pad: ['Mop pads', 'mdi:water-outline'],
    silver_ion: ['Silver-ion module', 'mdi:shield-plus-outline'],
    detergent: ['Detergent', 'mdi:bottle-tonic-outline'],
    squeegee: ['Squeegee', 'mdi:wiper'],
    tank_filter: ['Tank filter', 'mdi:air-filter'],
    deodorizer: ['Deodorizer', 'mdi:scent'],
    wheel_dirty: ['Wheel', 'mdi:tire'],
    scale_inhibitor: ['Scale inhibitor', 'mdi:water-check-outline'],
    dirty_water_tank: ['Dirty water tank', 'mdi:cup-water'],
    onboard_dirty_water_tank: ['Onboard dirty tank', 'mdi:cup-water'],
    fluffing_roller_dirty: ['Fluffing roller', 'mdi:rotate-3d-variant'],
    roller_mop_filter_dirty: ['Roller mop filter', 'mdi:air-filter'],
    water_outlet_filter_dirty: ['Water outlet filter', 'mdi:air-filter'],
    dirty_water_channel: ['Dirty water channel', 'mdi:pipe'],
  };
  // Parts whose counter is named without the "_dirty" suffix (reset_sensor, reset_wheel, ...).
  const RESET_NAME = { sensor_dirty: 'sensor', wheel_dirty: 'wheel', fluffing_roller_dirty: 'fluffing_roller', roller_mop_filter_dirty: 'roller_mop_filter', water_outlet_filter_dirty: 'water_outlet_filter' };
  // A part's remaining-life key. Time counterparts and drying countdowns also end in _left.
  const isPartLeft = (k) => k.endsWith('_left') && !k.endsWith('_time_left') && !k.endsWith('drying_left');
  // Per-room setting keys, labelled from the key itself (see _roomSettings).
  const ROOM_KEYS = ['cleaning_mode', 'suction_level', 'wetness_level', 'mop_pad_humidity', 'water_volume', 'cleaning_route', 'cleaning_times', 'order', 'floor_material', 'floor_material_direction', 'name', 'visibility'];
  // Settings whose entity name repeats its section title ("DND start" under Do not disturb).
  const LABELS = { dnd: 'Do not disturb', dnd_start: 'Start time', dnd_end: 'End time', off_peak_charging_start: 'Start time', off_peak_charging_end: 'End time' };

  // Keys used by the cleaning controls (kept out of the generic settings lists)
  const CLEAN_KEYS = ['cleaning_mode', 'suction_level', 'wetness_level', 'mop_pad_humidity', 'water_volume', 'cleaning_route', 'cleangenius', 'customized_cleaning', 'selected_map'];
  const DOCK_KEYS = ['self_clean', 'self_clean_area', 'self_clean_by_zone', 'self_clean_frequency', 'mop_wash_level', 'auto_rewashing', 'auto_drying', 'drying_time', 'auto_empty_mode', 'auto_dust_collecting', 'auto_empty_frequency', 'auto_water_refilling', 'auto_add_detergent', 'water_electrolysis', 'mop_clean_frequency', 'washing_mode', 'water_temperature', 'smart_mop_washing', 'smart_drying', 'hot_washing'];
  // Settings menu: [id, title, icon, description, sections]. Categories are split into titled sections. Keys a robot lacks are skipped,
  // and a category with nothing left is hidden. Anything unlisted lands in System › More.
  const SETTINGS = [
    ['cleaning', 'Cleaning', 'mdi:broom', 'Recleaning, sequence, edges and gaps', [
      ['Behavior', ['resume_cleaning', 'cleaning_sequence', 'auto_recleaning', 'cleaning_times', 'intelligent_recognition', 'max_suction_power']],
      ['Edges & gaps', ['collision_avoidance', 'floor_direction_cleaning', 'gap_cleaning_extension', 'side_reach']],
    ]],
    ['mopping', 'Mopping', 'mdi:water-outline', 'Mop pads, lifting and where to mop', [
      ['Mop pads', ['mop_pad_swing', 'mop_extend', 'mop_extend_frequency', 'auto_mount_mop', 'mopping_type', 'mop_pressure', 'mop_temperature', 'tight_mopping', 'uv_sterilization']],
      ['Where to mop', ['mopping_under_furnitures', 'stain_avoidance']],
    ]],
    ['carpet', 'Carpet', 'mdi:rug', 'Boost, recognition and carpet handling', [
      [null, ['carpet_boost', 'carpet_recognition', 'carpet_sensitivity', 'carpet_avoidance', 'carpet_cleaning', 'intensive_carpet_cleaning', 'clean_carpets_first']],
    ]],
    ['dock', 'Dock', 'mdi:home-lightning-bolt-outline', 'Mop washing, drying and emptying', [
      ['Mop washing', ['self_clean', 'self_clean_area', 'self_clean_by_zone', 'self_clean_frequency', 'mop_clean_frequency', 'mop_wash_level', 'auto_rewashing', 'washing_mode', 'water_temperature', 'smart_mop_washing', 'hot_washing']],
      ['Drying', ['auto_drying', 'drying_time', 'smart_drying']],
      ['Emptying & water', ['auto_empty_mode', 'auto_dust_collecting', 'auto_empty_frequency', 'auto_water_refilling', 'auto_add_detergent', 'water_electrolysis']],
    ]],
    ['ai', 'Obstacle avoidance', 'mdi:eye-outline', 'Detection, pets and camera', [
      ['Detection', ['obstacle_avoidance', 'ai_obstacle_detection', 'fuzzy_obstacle_detection', 'ai_furniture_detection', 'ai_fluid_detection', 'ai_human_detection', 'human_follow']],
      ['Pets', ['ai_pet_detection', 'pet_focused_detection', 'pet_focused_cleaning', 'pet_picture']],
      ['Camera & photos', ['ai_obstacle_picture', 'ai_obstacle_image_upload', 'fill_light', 'camera_light_brightness_auto', 'camera_light_brightness']],
    ]],
    ['rooms', 'Rooms', 'mdi:floor-plan', 'Per-room suction, water, route and order', []],
    ['maps', 'Maps', 'mdi:map-outline', 'Floors, saving and rotation', [
      [null, ['multi_floor_map', 'map_saving', 'map_rotation']],
    ]],
    ['schedule', 'Schedule', 'mdi:clock-outline', 'Do not disturb and off-peak charging', [
      ['Do not disturb', ['dnd', 'dnd_start', 'dnd_end']],
      ['Off-peak charging', ['off_peak_charging', 'off_peak_charging_start', 'off_peak_charging_end']],
    ]],
    ['sound', 'Voice & sound', 'mdi:volume-high', 'Volume, voice prompts and language', [
      [null, ['volume', 'voice_assistant', 'voice_assistant_language', 'streaming_voice_prompt']],
    ]],
    ['system', 'System', 'mdi:cog-outline', 'Child lock and other settings', [
      ['Safety', ['child_lock']],
    ]],
    ['maint', 'Maintenance', 'mdi:wrench-outline', 'Mapping, dock tools and backups', []],
  ];
  // Buttons for Maintenance, by section; other buttons go to More.
  const MAINT = [
    ['Mapping', ['start_mapping', 'start_fast_mapping', 'backup_saved_map']],
    ['Dock', ['base_station_cleaning', 'base_station_self_repair', 'water_tank_draining']],
    ['Cleaning', ['start_recleaning']],
  ];
  // Buttons the card already offers elsewhere (dock tiles, care resets, warnings).
  const HIDDEN_BTN = /^button\.(reset_|start_auto_empty$|self_clean$|manual_drying$|clear_warning$|start_washing$|pause_washing$|start_drying$|stop_drying$)/;
  const DESTRUCTIVE = ['start_mapping', 'start_fast_mapping', 'base_station_self_repair', 'water_tank_draining', 'backup_saved_map', 'start_recleaning'];

  /* ------------------------------------------------------------------ */
  /* Translations                                                        */
  /* ------------------------------------------------------------------ */
  // Keyed by the English text, which is also the fallback. A "context|" prefix marks keys whose
  // English text is shared but the translation differs (usually a shorter form for tight buttons).
  // Entity states and options come from Home Assistant's own translations (see _fmt).
  const I18N = {
    de: {
      'Vacuum': 'Saugroboter',
      'Map camera (optional)': 'Kartenkamera (optional)',
      'Title (optional)': 'Titel (optional)',
      'Layout': 'Layout',
      'Height (CSS, optional)': 'Höhe (CSS, optional)',
      'Accent color (CSS, optional)': 'Akzentfarbe (CSS, optional)',
      'Corner radius (px, default 12)': 'Eckenradius (px, Standard 12)',
      'Default cleaning target': 'Standard-Reinigungsziel',
      'Show back button': 'Zurück-Schaltfläche anzeigen',
      'Show HA menu button': 'Home-Assistant-Menüschaltfläche anzeigen',
      'Fill the screen in panel views': 'Bildschirm in Panelansichten ausfüllen',
      'Show Water Tank Draining (needs drain & refill kit)': 'Wassertank entleeren anzeigen (benötigt Zu- und Ablaufset)',
      'Show Auto Water Refilling (needs drain & refill kit)': 'Automatisches Nachfüllen anzeigen (benötigt Zu- und Ablaufset)',
      'Care warning at (%)': 'Wartungswarnung ab (%)',
      'Care critical at (%)': 'Kritische Wartung ab (%)',
      'Language': 'Sprache',
      'Additional vacuums (optional)': 'Weitere Saugroboter (optional)',
      'Vacuums': 'Saugroboter',
      'Switch vacuum': 'Saugroboter wechseln',
      'Cleaning settings': 'Reinigungseinstellungen',
      'Unavailable': 'Nicht verfügbar',
      'Auto (by card width)': 'Automatisch (nach Kartenbreite)',
      'Desktop': 'Desktop',
      'Tablet': 'Tablet',
      'Phone': 'Smartphone',
      'Auto (Home Assistant language)': 'Automatisch (Home-Assistant-Sprache)',
      'Set "entity" to your Dreame vacuum, e.g. entity: vacuum.my_robot': 'Gib unter „entity“ deinen Dreame-Saugroboter an, z. B. entity: vacuum.mein_roboter',
      'short|Vacuum': 'Saugen',
      'short|Mop': 'Wischen',
      'short|Vac + Mop': 'Saugen + Wischen',
      'short|Mop after': 'Danach wischen',
      'short|Routine': 'Routine',
      'short|Deep': 'Intensiv',
      'short|Deep mode': 'Intensivmodus',
      'short|All modes': 'Alle Modi',
      'short|Water saving': 'Wassersparen',
      'short|High': 'Hoch',
      'short|Low': 'Niedrig',
      'Quiet': 'Leise',
      'Standard': 'Standard',
      'Slightly dry': 'Leicht trocken',
      'Moist': 'Feucht',
      'Wet': 'Nass',
      'Dry': 'Trocken',
      'Main brush': 'Hauptbürste',
      'Side brush': 'Seitenbürste',
      'Filter': 'Filter',
      'Sensors': 'Sensoren',
      'Mop pads': 'Wischpads',
      'Silver-ion module': 'Silberionenmodul',
      'Detergent': 'Reinigungsmittel',
      'Squeegee': 'Abstreifer',
      'Tank filter': 'Tankfilter',
      'Deodorizer': 'Geruchsfilter',
      'Wheel': 'Rad',
      'Scale inhibitor': 'Kalkschutz',
      'Dirty water tank': 'Schmutzwassertank',
      'Onboard dirty tank': 'Schmutzwassertank im Roboter',
      'Fluffing roller': 'Auflockerungsrolle',
      'Roller mop filter': 'Filter der Wischwalze',
      'Water outlet filter': 'Wasserauslassfilter',
      'Dirty water channel': 'Schmutzwasserkanal',
      'Cleaning': 'Reinigung',
      'Recleaning, sequence, edges and gaps': 'Nachreinigung, Reihenfolge, Kanten und Zwischenräume',
      'Behavior': 'Verhalten',
      'Edges & gaps': 'Kanten und Zwischenräume',
      'Mopping': 'Wischen',
      'Mop pads, lifting and where to mop': 'Wischpads, Anheben und Wischbereiche',
      'Where to mop': 'Wischbereiche',
      'Carpet': 'Teppich',
      'Boost, recognition and carpet handling': 'Verstärkung, Erkennung und Umgang mit Teppichen',
      'Dock': 'Station',
      'Mop washing, drying and emptying': 'Moppwäsche, Trocknung und Entleerung',
      'Mop washing': 'Moppwäsche',
      'Drying': 'Trocknung',
      'Emptying & water': 'Entleerung und Wasser',
      'Obstacle avoidance': 'Hindernisvermeidung',
      'Detection, pets and camera': 'Erkennung, Haustiere und Kamera',
      'Detection': 'Erkennung',
      'Pets': 'Haustiere',
      'Camera & photos': 'Kamera und Fotos',
      'Rooms': 'Räume',
      'Per-room suction, water, route and order': 'Saugleistung, Wasser, Route und Reihenfolge je Raum',
      'Maps': 'Karten',
      'Floors, saving and rotation': 'Etagen, Speichern und Drehen',
      'Schedule': 'Zeitplan',
      'Do not disturb and off-peak charging': 'Nicht stören und Laden außerhalb der Spitzenzeiten',
      'Do not disturb': 'Nicht stören',
      'Off-peak charging': 'Laden außerhalb der Spitzenzeiten',
      'Voice & sound': 'Sprache und Ton',
      'Volume, voice prompts and language': 'Lautstärke, Sprachansagen und Sprache',
      'System': 'System',
      'Child lock and other settings': 'Kindersicherung und weitere Einstellungen',
      'Safety': 'Sicherheit',
      'Maintenance': 'Wartung',
      'Mapping, dock tools and backups': 'Kartierung, Stationswerkzeuge und Sicherungen',
      'Mapping': 'Kartierung',
      'More': 'Mehr',
      'Cleaning mode': 'Reinigungsmodus',
      'Suction level': 'Saugstufe',
      'Wetness level': 'Feuchtigkeitsstufe',
      'Mop pad humidity': 'Wischpadfeuchtigkeit',
      'Water volume': 'Wassermenge',
      'Cleaning route': 'Reinigungsroute',
      'Cleaning times': 'Reinigungsdurchgänge',
      'Order': 'Reihenfolge',
      'Floor material': 'Bodenbelag',
      'Floor material direction': 'Verlegerichtung',
      'Name': 'Name',
      'Visibility': 'Sichtbarkeit',
      'Start time': 'Startzeit',
      'End time': 'Endzeit',
      'Clean': 'Reinigen',
      'Dock & care': 'Station und Pflege',
      'Settings': 'Einstellungen',
      'History': 'Verlauf',
      'Remote': 'Fernsteuerung',
      'Map': 'Karte',
      'Vacuum map': 'Saugroboterkarte',
      'Vacuum sections': 'Saugroboterbereiche',
      'Controls': 'Steuerung',
      'No map yet. Check the map camera entity (camera.*_map).': 'Noch keine Karte vorhanden. Prüfe die Kartenkamera-Entität (camera.*_map).',
      'Entity {id} not found.': 'Entität {id} nicht gefunden.',
      'Back': 'Zurück',
      'Open Home Assistant menu': 'Home-Assistant-Menü öffnen',
      'Close menu': 'Menü schließen',
      'Room {id}': 'Raum {id}',
      'Mop wash paused': 'Moppwäsche pausiert',
      'Washing mops': 'Mopps werden gewaschen',
      'battery': 'Akku',
      'cleaned': 'gereinigt',
      'last run': 'letzte Reinigung',
      'Locate robot': 'Roboter orten',
      'Locate': 'Orten',
      'Send to dock': 'Zur Station schicken',
      'Stop': 'Stoppen',
      'Pause': 'Pausieren',
      'Resume': 'Fortsetzen',
      'Clean all': 'Alles reinigen',
      'Clean {n} room': '{n} Raum reinigen',
      'Clean {n} rooms': '{n} Räume reinigen',
      'Pick rooms': 'Räume auswählen',
      'Clean zone': 'Zone reinigen',
      'Draw a zone': 'Zone zeichnen',
      'Spot clean': 'Punktreinigung',
      'Tap the map': 'Auf die Karte tippen',
      'Per-room settings': 'Raumspezifische Einstellungen',
      'Use each room’s saved preferences': 'Gespeicherte Einstellungen jedes Raums verwenden',
      'Mode': 'Modus',
      'Suction': 'Saugleistung',
      'Mop humidity': 'Wischfeuchtigkeit',
      'Route': 'Route',
      'Passes': 'Durchgänge',
      'Wetness': 'Feuchtigkeit',
      'CleanGenius is choosing suction, water and route.': 'CleanGenius wählt Saugleistung, Wasser und Route.',
      'Per-room settings are on, so each room uses its own settings.': 'Raumspezifische Einstellungen sind aktiv; jeder Raum verwendet seine eigenen Einstellungen.',
      '{n} of {total} rooms': '{n} von {total} Räumen',
      '1 zone': '1 Zone',
      'No zone yet': 'Noch keine Zone',
      '1 spot': '1 Spot',
      'No spot yet': 'Noch kein Spot',
      'Whole map': 'Gesamte Karte',
      'target|All rooms': 'Alle Räume',
      'All rooms': 'Alle Räume',
      'Zone': 'Zone',
      'Spot': 'Spot',
      'What to clean': 'Was soll gereinigt werden?',
      'No rooms found on this map.': 'Keine Räume auf dieser Karte gefunden.',
      'Clear': 'Auswahl löschen',
      'Cleans every room on this map': 'Reinigt alle Räume auf dieser Karte',
      'Drag on the map to draw a zone': 'Auf der Karte ziehen, um eine Zone zu zeichnen',
      'Zone {size}': 'Zone {size}',
      'Spot placed · tap elsewhere to move it': 'Punkt gesetzt · zum Verschieben eine andere Stelle antippen',
      'Tap the map to place a spot': 'Auf die Karte tippen, um einen Punkt zu setzen',
      'Floor': 'Etage',
      'Deselect {name}': '{name} abwählen',
      'Done': 'Fertig',
      'Adjust': 'Anpassen',
      'Drying mops': 'Mopps werden getrocknet',
      '{n} min left': 'Noch {n} Min.',
      'Ready · robot docked': 'Bereit · Roboter an der Station',
      'Ready': 'Bereit',
      'Busy': 'Beschäftigt',
      'Clean water': 'Frischwasser',
      'Dirty water': 'Schmutzwasser',
      'Dust bag': 'Staubbeutel',
      'Emptying…': 'Wird entleert…',
      'Empty bin': 'Staubbehälter entleeren',
      'Resume wash': 'Moppwäsche fortsetzen',
      'Pause wash': 'Moppwäsche pausieren',
      'Wash mops': 'Mopps waschen',
      'Stop drying': 'Trocknung stoppen',
      'Dry mops': 'Mopps trocknen',
      'Stop wash': 'Moppwäsche stoppen',
      'Send robot to dock': 'Roboter zur Station schicken',
      'Care': 'Pflege',
      'Care alerts': 'Wartungshinweise',
      ', {n} new': ', {n} neu',
      'Close care alerts': 'Wartungshinweise schließen',
      'Reported by the robot.': 'Vom Roboter gemeldet.',
      'Clear warning': 'Warnung zurücksetzen',
      ', about {n} {unit} left': ', noch etwa {n} {unit}',
      '{name} at {pct}%': '{name}: {pct} %',
      'Refill the detergent cartridge soon{left}.': 'Reinigungsmittelkartusche bald nachfüllen{left}.',
      'Time to clean or replace{left}.': 'Bald reinigen oder austauschen{left}.',
      'I refilled it': 'Nachgefüllt',
      'Mark as done': 'Als erledigt markieren',
      'Check the clean water tank.': 'Frischwassertank überprüfen.',
      'Check the dock.': 'Station überprüfen.',
      'Clean water tank': 'Frischwassertank',
      'Detergent cartridge': 'Reinigungsmittelkartusche',
      '{label}: {value}': '{label}: {value}',
      '+{n} more care alert': '+{n} weiterer Wartungshinweis',
      '+{n} more care alerts': '+{n} weitere Wartungshinweise',
      '+{n} more': '+{n} weitere',
      'All parts': 'Alle Teile',
      'All parts are in good shape.': 'Alle Teile sind in gutem Zustand.',
      'Remind me tomorrow': 'Morgen erinnern',
      '{n} snoozed until tomorrow': '{n} bis morgen zurückgestellt',
      'Show': 'Anzeigen',
      'View': 'Ansehen',
      'Parts': 'Teile',
      '{n} {unit} left': 'Noch {n} {unit}',
      'Reset': 'Zurücksetzen',
      'Reset {name}': '{name} zurücksetzen',
      'No consumable data reported.': 'Keine Daten zu Verschleißteilen vorhanden.',
      'Lifetime': 'Gesamtnutzung',
      'Cleaning time': 'Reinigungszeit',
      'Cleanings': 'Reinigungen',
      'Total area': 'Gesamtfläche',
      'First cleaning': 'Erste Reinigung',
      'Dock settings': 'Stationseinstellungen',
      'Dock tools': 'Stationswerkzeuge',
      'Dock, parts and lifetime totals': 'Station, Teile und Gesamtnutzung',
      'unit|h': 'Std.',
      'No settings found for this robot.': 'Keine Einstellungen für diesen Roboter gefunden.',
      'Settings categories': 'Einstellungskategorien',
      '{name} · changes apply right away': '{name} · Änderungen gelten sofort',
      'Room': 'Raum',
      'No per-room settings for this room.': 'Keine raumspezifischen Einstellungen für diesen Raum vorhanden.',
      'Run': 'Ausführen',
      'Run "{name}" now?': '„{name}“ jetzt ausführen?',
      'No cleaning history reported yet.': 'Noch kein Reinigungsverlauf vorhanden.',
      '{n} recent run': '{n} letzte Reinigung',
      '{n} recent runs': '{n} letzte Reinigungen',
      'Map of the {title} run': 'Karte der Reinigung {title}',
      'Obstacle photos': 'Hindernisfotos',
      'Show cleaned areas': 'Gereinigte Bereiche anzeigen',
      'Close cleaned areas map': 'Karte der gereinigten Bereiche schließen',
      'Remote control': 'Fernsteuerung',
      'Press and hold to drive. Obstacle sensors stay on.': 'Zum Fahren gedrückt halten. Die Hindernissensoren bleiben aktiv.',
      'Direction pad': 'Richtungstasten',
      'Forward': 'Vorwärts',
      'Backward': 'Rückwärts',
      'Turn left': 'Nach links drehen',
      'Turn right': 'Nach rechts drehen',
      'Speed': 'Geschwindigkeit',
      'Slow': 'Langsam',
      'Normal': 'Normal',
      'Fast': 'Schnell',
      '{service} failed: {error}': '{service} fehlgeschlagen: {error}',
    },
    fr: {
      // Card editor
      'Vacuum': 'Aspirateur', 'Map camera (optional)': 'Caméra de la carte (facultatif)', 'Title (optional)': 'Titre (facultatif)', 'Layout': 'Disposition',
      'Height (CSS, optional)': 'Hauteur (CSS, facultatif)', 'Accent color (CSS, optional)': 'Couleur d’accent (CSS, facultatif)', 'Corner radius (px, default 12)': 'Arrondi des coins (px, 12 par défaut)',
      'Default cleaning target': 'Cible de nettoyage par défaut', 'Show back button': 'Afficher le bouton retour', 'Show HA menu button': 'Afficher le bouton du menu HA',
      'Fill the screen in panel views': 'Remplir l’écran dans les vues panneau',
      'Show Water Tank Draining (needs drain & refill kit)': 'Afficher la vidange du réservoir (kit de vidange et remplissage requis)',
      'Show Auto Water Refilling (needs drain & refill kit)': 'Afficher le remplissage automatique (kit de vidange et remplissage requis)',
      'Care warning at (%)': 'Alerte d’entretien à (%)', 'Care critical at (%)': 'Entretien critique à (%)', 'Language': 'Langue',
      'Additional vacuums (optional)': 'Aspirateurs supplémentaires (facultatif)', 'Vacuums': 'Aspirateurs', 'Switch vacuum': 'Changer d’aspirateur',
      'Cleaning settings': 'Réglages de nettoyage', 'Unavailable': 'Indisponible',
      'Auto (by card width)': 'Auto (selon la largeur)', 'Desktop': 'Ordinateur', 'Tablet': 'Tablette', 'Phone': 'Téléphone',
      'Auto (Home Assistant language)': 'Auto (langue de Home Assistant)',
      'Set "entity" to your Dreame vacuum, e.g. entity: vacuum.my_robot': 'Indiquez votre aspirateur Dreame dans « entity », par ex. entity: vacuum.mon_robot',
      // Compact option labels (SHORT)
      'short|Vacuum': 'Aspiration', 'short|Mop': 'Lavage', 'short|Vac + Mop': 'Asp. + lav.', 'short|Mop after': 'Lav. après', 'short|Routine': 'Routine',
      'short|Deep': 'Intensif', 'short|Deep mode': 'Mode intensif', 'short|All modes': 'Tous modes', 'short|Water saving': 'Éco eau', 'short|High': 'Élevée', 'short|Low': 'Basse',
      'Quiet': 'Silencieux', 'Slightly dry': 'Légèrement sec', 'Moist': 'Humide', 'Wet': 'Mouillé', 'Dry': 'Sec',
      // Parts (CONS)
      'Main brush': 'Brosse principale', 'Side brush': 'Brosse latérale', 'Filter': 'Filtre', 'Sensors': 'Capteurs', 'Mop pads': 'Serpillières',
      'Silver-ion module': 'Module à ions d’argent', 'Detergent': 'Détergent', 'Squeegee': 'Raclette', 'Tank filter': 'Filtre du réservoir', 'Deodorizer': 'Désodorisant',
      'Wheel': 'Roue', 'Scale inhibitor': 'Anticalcaire', 'Dirty water tank': 'Réservoir d’eau sale', 'Onboard dirty tank': 'Réservoir d’eau sale embarqué',
      'Fluffing roller': 'Rouleau démêleur', 'Roller mop filter': 'Filtre du rouleau de lavage', 'Water outlet filter': 'Filtre de sortie d’eau', 'Dirty water channel': 'Canal d’eau sale',
      // Settings menu (SETTINGS, MAINT)
      'Cleaning': 'Nettoyage', 'Recleaning, sequence, edges and gaps': 'Repassage, ordre, bords et interstices', 'Behavior': 'Comportement', 'Edges & gaps': 'Bords et interstices',
      'Mopping': 'Lavage', 'Mop pads, lifting and where to mop': 'Serpillières, levage et zones à laver', 'Where to mop': 'Où laver',
      'Carpet': 'Tapis', 'Boost, recognition and carpet handling': 'Boost, détection et gestion des tapis',
      'Dock': 'Station', 'Mop washing, drying and emptying': 'Lavage des serpillières, séchage et vidage', 'Mop washing': 'Lavage des serpillières', 'Drying': 'Séchage', 'Emptying & water': 'Vidage et eau',
      'Obstacle avoidance': 'Évitement d’obstacles', 'Detection, pets and camera': 'Détection, animaux et caméra', 'Detection': 'Détection', 'Pets': 'Animaux', 'Camera & photos': 'Caméra et photos',
      'Rooms': 'Pièces', 'Per-room suction, water, route and order': 'Aspiration, eau, trajet et ordre par pièce',
      'Maps': 'Cartes', 'Floors, saving and rotation': 'Étages, sauvegarde et rotation',
      'Schedule': 'Planification', 'Do not disturb and off-peak charging': 'Ne pas déranger et charge en heures creuses', 'Do not disturb': 'Ne pas déranger', 'Off-peak charging': 'Charge en heures creuses',
      'Voice & sound': 'Voix et son', 'Volume, voice prompts and language': 'Volume, messages vocaux et langue',
      'System': 'Système', 'Child lock and other settings': 'Sécurité enfant et autres réglages', 'Safety': 'Sécurité',
      'Maintenance': 'Maintenance', 'Mapping, dock tools and backups': 'Cartographie, outils de la station et sauvegardes', 'Mapping': 'Cartographie', 'More': 'Plus',
      // Per-room settings (ROOM_KEYS)
      'Cleaning mode': 'Mode de nettoyage', 'Suction level': 'Puissance d’aspiration', 'Wetness level': 'Niveau d’humidité', 'Mop pad humidity': 'Humidité des serpillières',
      'Water volume': 'Débit d’eau', 'Cleaning route': 'Trajet de nettoyage', 'Cleaning times': 'Nombre de passages', 'Order': 'Ordre',
      'Floor material': 'Type de sol', 'Floor material direction': 'Sens du sol', 'Name': 'Nom', 'Visibility': 'Visibilité',
      'Start time': 'Heure de début', 'End time': 'Heure de fin',
      // Navigation and shells
      'Clean': 'Nettoyage', 'Dock & care': 'Station et entretien', 'Settings': 'Réglages', 'History': 'Historique', 'Remote': 'Pilotage',
      'Map': 'Carte', 'Vacuum map': 'Carte de l’aspirateur', 'Vacuum sections': 'Sections de l’aspirateur', 'Controls': 'Commandes',
      'No map yet. Check the map camera entity (camera.*_map).': 'Pas encore de carte. Vérifiez l’entité caméra de la carte (camera.*_map).',
      'Entity {id} not found.': 'Entité {id} introuvable.', 'Back': 'Retour', 'Open Home Assistant menu': 'Ouvrir le menu de Home Assistant', 'Close menu': 'Fermer le menu',
      // Status and cleaning
      'Room {id}': 'Pièce {id}', 'Mop wash paused': 'Lavage des serpillières en pause', 'Washing mops': 'Lavage des serpillières',
      'battery': 'batterie', 'cleaned': 'nettoyés', 'last run': 'dernier passage',
      'Locate robot': 'Localiser le robot', 'Locate': 'Localiser', 'Send to dock': 'Renvoyer à la station', 'Stop': 'Arrêter',
      'Pause': 'Pause', 'Resume': 'Reprendre', 'Clean all': 'Tout nettoyer', 'Clean {n} room': 'Nettoyer {n} pièce', 'Clean {n} rooms': 'Nettoyer {n} pièces', 'Pick rooms': 'Choisir des pièces',
      'Clean zone': 'Nettoyer la zone', 'Draw a zone': 'Tracer une zone', 'Spot clean': 'Nettoyer le point', 'Tap the map': 'Touchez la carte',
      'Per-room settings': 'Réglages par pièce', 'Use each room’s saved preferences': 'Utilise les préférences enregistrées de chaque pièce',
      'Mode': 'Mode', 'Suction': 'Aspiration', 'Mop humidity': 'Humidité des serpillières', 'Route': 'Trajet', 'Passes': 'Passages', 'Wetness': 'Humidité',
      'CleanGenius is choosing suction, water and route.': 'CleanGenius choisit l’aspiration, l’eau et le trajet.',
      'Per-room settings are on, so each room uses its own settings.': 'Les réglages par pièce sont activés : chaque pièce utilise ses propres réglages.',
      '{n} of {total} rooms': '{n} pièce(s) sur {total}', '1 zone': '1 zone', 'No zone yet': 'Aucune zone', '1 spot': '1 point', 'No spot yet': 'Aucun point', 'Whole map': 'Toute la carte',
      'target|All rooms': 'Toutes', 'All rooms': 'Toutes les pièces', 'Zone': 'Zone', 'Spot': 'Point', 'What to clean': 'Quoi nettoyer',
      'No rooms found on this map.': 'Aucune pièce trouvée sur cette carte.', 'Clear': 'Effacer', 'Cleans every room on this map': 'Nettoie toutes les pièces de cette carte',
      'Drag on the map to draw a zone': 'Faites glisser sur la carte pour tracer une zone', 'Zone {size}': 'Zone {size}',
      'Spot placed · tap elsewhere to move it': 'Point placé · touchez ailleurs pour le déplacer', 'Tap the map to place a spot': 'Touchez la carte pour placer un point',
      'Floor': 'Étage', 'Deselect {name}': 'Désélectionner {name}', 'Done': 'Terminé', 'Adjust': 'Ajuster',
      // Dock
      'Drying mops': 'Séchage des serpillières', '{n} min left': 'encore {n} min', 'Ready · robot docked': 'Prête · robot sur la station', 'Ready': 'Prête', 'Busy': 'Occupée',
      'Clean water': 'Eau propre', 'Dirty water': 'Eau sale', 'Dust bag': 'Sac à poussière',
      'Emptying…': 'Vidage…', 'Empty bin': 'Vider le bac', 'Resume wash': 'Reprendre le lavage', 'Pause wash': 'Suspendre le lavage', 'Wash mops': 'Laver les serpillières',
      'Stop drying': 'Arrêter le séchage', 'Dry mops': 'Sécher les serpillières', 'Stop wash': 'Arrêter le lavage', 'Send robot to dock': 'Renvoyer le robot à la station',
      // Care alerts
      'Care': 'Entretien', 'Care alerts': 'Alertes d’entretien', ', {n} new': ', {n} nouvelle(s)', 'Close care alerts': 'Fermer les alertes d’entretien',
      'Reported by the robot.': 'Signalé par le robot.', 'Clear warning': 'Effacer l’alerte',
      ', about {n} {unit} left': ', il reste environ {n} {unit}', '{name} at {pct}%': '{name} à {pct} %',
      'Refill the detergent cartridge soon{left}.': 'Remplissez bientôt la cartouche de détergent{left}.', 'Time to clean or replace{left}.': 'À nettoyer ou à remplacer{left}.',
      'I refilled it': 'C’est rempli', 'Mark as done': 'Marquer comme fait',
      'Check the clean water tank.': 'Vérifiez le réservoir d’eau propre.', 'Check the dock.': 'Vérifiez la station.',
      'Clean water tank': 'Réservoir d’eau propre', 'Detergent cartridge': 'Cartouche de détergent', '{label}: {value}': '{label} : {value}',
      '+{n} more care alert': '+{n} autre alerte d’entretien', '+{n} more care alerts': '+{n} autres alertes d’entretien', '+{n} more': '+{n} autre(s)',
      'All parts': 'Tous les consommables', 'All parts are in good shape.': 'Tous les consommables sont en bon état.', 'Remind me tomorrow': 'Me le rappeler demain',
      '{n} snoozed until tomorrow': '{n} reportée(s) à demain', 'Show': 'Afficher', 'View': 'Voir',
      // Dock & care page
      'Parts': 'Consommables', '{n} {unit} left': 'encore {n} {unit}', 'Reset': 'Réinit.', 'Reset {name}': 'Réinitialiser {name}',
      'No consumable data reported.': 'Aucune donnée de consommable.', 'Lifetime': 'Au total',
      'Cleaning time': 'Temps de nettoyage', 'Cleanings': 'Nettoyages', 'Total area': 'Surface totale', 'First cleaning': 'Premier nettoyage',
      'Dock settings': 'Réglages de la station', 'Dock tools': 'Outils de la station', 'Dock, parts and lifetime totals': 'Station, consommables et totaux',
      // Settings page
      'No settings found for this robot.': 'Aucun réglage trouvé pour ce robot.', 'Settings categories': 'Catégories de réglages',
      '{name} · changes apply right away': '{name} · les changements s’appliquent immédiatement', 'Room': 'Pièce',
      'No per-room settings for this room.': 'Aucun réglage pour cette pièce.', 'Run': 'Lancer', 'Run "{name}" now?': 'Lancer « {name} » maintenant ?',
      // History
      'No cleaning history reported yet.': 'Aucun historique de nettoyage pour l’instant.', '{n} recent run': '{n} nettoyage récent', '{n} recent runs': '{n} nettoyages récents',
      'Map of the {title} run': 'Carte du nettoyage {title}', 'Obstacle photos': 'Photos d’obstacles',
      'Show cleaned areas': 'Voir les zones nettoyées', 'Close cleaned areas map': 'Fermer la carte des zones nettoyées',
      // Remote
      'Remote control': 'Télécommande', 'Press and hold to drive. Obstacle sensors stay on.': 'Maintenez appuyé pour piloter. Les capteurs d’obstacles restent actifs.',
      'Direction pad': 'Croix directionnelle', 'Forward': 'Avancer', 'Backward': 'Reculer', 'Turn left': 'Tourner à gauche', 'Turn right': 'Tourner à droite',
      'Speed': 'Vitesse', 'Slow': 'Lente', 'Normal': 'Normale', 'Fast': 'Rapide',
      // Errors
      '{service} failed: {error}': 'Échec de {service} : {error}',
    },
    nl: {
      // Card editor
      'Vacuum': 'Stofzuiger', 'Map camera (optional)': 'Kaartcamera (optioneel)',
      'Title (optional)': 'Titel (optioneel)', 'Layout': 'Indeling',
      'Height (CSS, optional)': 'Hoogte (CSS, optioneel)', 'Accent color (CSS, optional)': 'Accentkleur (CSS, optioneel)',
      'Corner radius (px, default 12)': 'Hoekafronding (px, standaard 12)', 'Default cleaning target': 'Standaard schoonmaakdoel',
      'Show back button': 'Terugknop tonen', 'Show HA menu button': 'HA-menuknop tonen',
      'Fill the screen in panel views': 'Scherm vullen in paneelweergaven', 'Show Water Tank Draining (needs drain & refill kit)': 'Waterreservoir legen tonen (afvoer- en navulset vereist)',
      'Show Auto Water Refilling (needs drain & refill kit)': 'Automatisch water bijvullen tonen (afvoer- en navulset vereist)', 'Care warning at (%)': 'Onderhoudswaarschuwing bij (%)',
      'Care critical at (%)': 'Onderhoud kritiek bij (%)', 'Language': 'Taal',
      'Additional vacuums (optional)': 'Extra stofzuigers (optioneel)', 'Vacuums': 'Stofzuigers', 'Switch vacuum': 'Stofzuiger wisselen',
      'Cleaning settings': 'Schoonmaakinstellingen', 'Unavailable': 'Niet beschikbaar',
      'Auto (by card width)': 'Auto (op kaartbreedte)', 'Desktop': 'Desktop',
      'Tablet': 'Tablet', 'Phone': 'Telefoon',
      'Auto (Home Assistant language)': 'Auto (taal van Home Assistant)', 'Set "entity" to your Dreame vacuum, e.g. entity: vacuum.my_robot': 'Stel "entity" in op je Dreame-stofzuiger, bijv. entity: vacuum.mijn_robot',
      // Compact option labels (SHORT)
      'short|Vacuum': 'Zuigen', 'short|Mop': 'Dweilen',
      'short|Vac + Mop': 'Zuig + dweil', 'short|Mop after': 'Dweil erna',
      'short|Routine': 'Routine', 'short|Deep': 'Diep',
      'short|Deep mode': 'Diepmodus', 'short|All modes': 'Alle modi',
      'short|Water saving': 'Waterbesparing', 'short|High': 'Hoog',
      'short|Low': 'Laag', 'Quiet': 'Stil',
      'Standard': 'Standaard', 'Slightly dry': 'Licht droog',
      'Moist': 'Vochtig', 'Wet': 'Nat',
      'Dry': 'Droog',
      // Parts (CONS)
      'Main brush': 'Hoofdborstel', 'Side brush': 'Zijborstel',
      'Filter': 'Filter', 'Sensors': 'Sensoren',
      'Mop pads': 'Dweilpads', 'Silver-ion module': 'Zilverionmodule',
      'Detergent': 'Reinigingsmiddel', 'Squeegee': 'Rakel',
      'Tank filter': 'Tankfilter', 'Deodorizer': 'Geurverfrisser',
      'Wheel': 'Wiel', 'Scale inhibitor': 'Kalkremmer',
      'Dirty water tank': 'Vuilwatertank', 'Onboard dirty tank': 'Vuilwatertank in robot',
      'Fluffing roller': 'Pluisrol', 'Roller mop filter': 'Filter dweilrol',
      'Water outlet filter': 'Wateruitlaatfilter', 'Dirty water channel': 'Vuilwaterkanaal',
      // Settings menu (SETTINGS, MAINT)
      'Cleaning': 'Schoonmaken', 'Recleaning, sequence, edges and gaps': 'Opnieuw reinigen, volgorde, randen en kieren',
      'Behavior': 'Gedrag', 'Edges & gaps': 'Randen en kieren',
      'Mopping': 'Dweilen', 'Mop pads, lifting and where to mop': 'Dweilpads, optillen en waar gedweild wordt',
      'Where to mop': 'Waar dweilen', 'Carpet': 'Tapijt',
      'Boost, recognition and carpet handling': 'Boost, herkenning en tapijtbehandeling', 'Dock': 'Dock',
      'Mop washing, drying and emptying': 'Dweilen wassen, drogen en legen', 'Mop washing': 'Dweilen wassen',
      'Drying': 'Drogen', 'Emptying & water': 'Legen en water',
      'Obstacle avoidance': 'Obstakelontwijking', 'Detection, pets and camera': 'Detectie, huisdieren en camera',
      'Detection': 'Detectie', 'Pets': 'Huisdieren',
      'Camera & photos': 'Camera en foto’s', 'Rooms': 'Kamers',
      'Per-room suction, water, route and order': 'Zuigkracht, water, route en volgorde per kamer', 'Maps': 'Kaarten',
      'Floors, saving and rotation': 'Verdiepingen, opslaan en draaien', 'Schedule': 'Planning',
      'Do not disturb and off-peak charging': 'Niet storen en laden buiten piekuren', 'Do not disturb': 'Niet storen',
      'Off-peak charging': 'Laden buiten piekuren', 'Voice & sound': 'Stem en geluid',
      'Volume, voice prompts and language': 'Volume, stemmeldingen en taal', 'System': 'Systeem',
      'Child lock and other settings': 'Kinderslot en overige instellingen', 'Safety': 'Veiligheid',
      'Maintenance': 'Onderhoud', 'Mapping, dock tools and backups': 'Kaarten maken, docktools en back-ups',
      'Mapping': 'Kaarten maken', 'More': 'Meer',
      // Per-room settings (ROOM_KEYS)
      'Cleaning mode': 'Reinigingsmodus', 'Suction level': 'Zuigkracht',
      'Wetness level': 'Vochtigheidsniveau', 'Mop pad humidity': 'Vochtigheid dweilpad',
      'Water volume': 'Watervolume', 'Cleaning route': 'Reinigingsroute',
      'Cleaning times': 'Aantal keer reinigen', 'Order': 'Volgorde',
      'Floor material': 'Vloermateriaal', 'Floor material direction': 'Richting vloermateriaal',
      'Name': 'Naam', 'Visibility': 'Zichtbaarheid',
      'Start time': 'Starttijd', 'End time': 'Eindtijd',
      // Navigation and shells
      'Clean': 'Schoonmaken', 'Dock & care': 'Dock en onderhoud',
      'Settings': 'Instellingen', 'History': 'Geschiedenis',
      'Remote': 'Afstandsbediening', 'Map': 'Kaart',
      'Vacuum map': 'Kaart van de stofzuiger', 'Vacuum sections': 'Onderdelen van de stofzuiger',
      'Controls': 'Bediening', 'No map yet. Check the map camera entity (camera.*_map).': 'Nog geen kaart. Controleer de kaartcamera-entiteit (camera.*_map).',
      'Entity {id} not found.': 'Entiteit {id} niet gevonden.', 'Back': 'Terug',
      'Open Home Assistant menu': 'Home Assistant-menu openen', 'Close menu': 'Menu sluiten',
      // Status and cleaning
      'Room {id}': 'Kamer {id}', 'Mop wash paused': 'Dweilwassen gepauzeerd',
      'Washing mops': 'Dweilen wassen', 'battery': 'batterij',
      'cleaned': 'gereinigd', 'last run': 'laatste keer',
      'Locate robot': 'Robot lokaliseren', 'Locate': 'Lokaliseren',
      'Send to dock': 'Naar dock sturen', 'Stop': 'Stoppen',
      'Pause': 'Pauzeren', 'Resume': 'Hervatten',
      'Clean all': 'Alles schoonmaken', 'Clean {n} room': '{n} kamer schoonmaken',
      'Clean {n} rooms': '{n} kamers schoonmaken', 'Pick rooms': 'Kies kamers',
      'Clean zone': 'Zone schoonmaken', 'Draw a zone': 'Teken een zone',
      'Spot clean': 'Plek schoonmaken', 'Tap the map': 'Tik op de kaart',
      'Per-room settings': 'Instellingen per kamer', 'Use each room’s saved preferences': 'Gebruik de opgeslagen voorkeuren van elke kamer',
      'Mode': 'Modus', 'Suction': 'Zuigkracht',
      'Mop humidity': 'Dweilvochtigheid', 'Route': 'Route',
      'Passes': 'Keren', 'Wetness': 'Vochtigheid',
      'CleanGenius is choosing suction, water and route.': 'CleanGenius kiest zuigkracht, water en route.', 'Per-room settings are on, so each room uses its own settings.': 'Instellingen per kamer staan aan, dus elke kamer gebruikt zijn eigen instellingen.',
      '{n} of {total} rooms': '{n} van {total} kamers', '1 zone': '1 zone',
      'No zone yet': 'Nog geen zone', '1 spot': '1 plek',
      'No spot yet': 'Nog geen plek', 'Whole map': 'Hele kaart',
      'target|All rooms': 'Alles', 'All rooms': 'Alle kamers',
      'Zone': 'Zone', 'Spot': 'Plek',
      'What to clean': 'Wat schoonmaken', 'No rooms found on this map.': 'Geen kamers gevonden op deze kaart.',
      'Clear': 'Wissen', 'Cleans every room on this map': 'Reinigt elke kamer op deze kaart',
      'Drag on the map to draw a zone': 'Sleep over de kaart om een zone te tekenen', 'Zone {size}': 'Zone {size}',
      'Spot placed · tap elsewhere to move it': 'Plek geplaatst · tik elders om te verplaatsen', 'Tap the map to place a spot': 'Tik op de kaart om een plek te plaatsen',
      'Floor': 'Verdieping', 'Deselect {name}': '{name} deselecteren',
      'Done': 'Klaar', 'Adjust': 'Aanpassen',
      // Dock
      'Drying mops': 'Dweilen drogen', '{n} min left': 'nog {n} min',
      'Ready · robot docked': 'Gereed · robot in dock', 'Ready': 'Gereed',
      'Busy': 'Bezig', 'Clean water': 'Schoon water',
      'Dirty water': 'Vuil water', 'Dust bag': 'Stofzak',
      'Emptying…': 'Legen…', 'Empty bin': 'Stofbak legen',
      'Resume wash': 'Wassen hervatten', 'Pause wash': 'Wassen pauzeren',
      'Wash mops': 'Dweilen wassen', 'Stop drying': 'Drogen stoppen',
      'Dry mops': 'Dweilen drogen', 'Stop wash': 'Wassen stoppen',
      'Send robot to dock': 'Robot naar dock sturen',
      // Care alerts
      'Care': 'Onderhoud', 'Care alerts': 'Onderhoudsmeldingen',
      ', {n} new': ', {n} nieuw', 'Close care alerts': 'Onderhoudsmeldingen sluiten',
      'Reported by the robot.': 'Gemeld door de robot.', 'Clear warning': 'Waarschuwing wissen',
      ', about {n} {unit} left': ', nog ongeveer {n} {unit}', '{name} at {pct}%': '{name} op {pct}%',
      'Refill the detergent cartridge soon{left}.': 'Vul de reinigingsmiddelcartridge binnenkort bij{left}.', 'Time to clean or replace{left}.': 'Tijd om te reinigen of te vervangen{left}.',
      'I refilled it': 'Ik heb het bijgevuld', 'Mark as done': 'Markeren als gedaan',
      'Check the clean water tank.': 'Controleer de schoonwatertank.', 'Check the dock.': 'Controleer het dock.',
      'Clean water tank': 'Schoonwatertank', 'Detergent cartridge': 'Reinigingsmiddelcartridge',
      '{label}: {value}': '{label}: {value}', '+{n} more care alert': '+{n} andere onderhoudsmelding',
      '+{n} more care alerts': '+{n} andere onderhoudsmeldingen', '+{n} more': '+{n} meer',
      'All parts': 'Alle onderdelen', 'All parts are in good shape.': 'Alle onderdelen zijn in goede staat.',
      'Remind me tomorrow': 'Herinner me morgen', '{n} snoozed until tomorrow': '{n} uitgesteld tot morgen',
      'Show': 'Tonen', 'View': 'Bekijken',
      // Dock & care page
      'Parts': 'Onderdelen', '{n} {unit} left': 'nog {n} {unit}',
      'Reset': 'Reset', 'Reset {name}': '{name} resetten',
      'No consumable data reported.': 'Geen gegevens over verbruiksonderdelen gemeld.', 'Lifetime': 'Totaal',
      'Cleaning time': 'Schoonmaaktijd', 'Cleanings': 'Schoonmaakbeurten',
      'Total area': 'Totale oppervlakte', 'First cleaning': 'Eerste schoonmaakbeurt',
      'Dock settings': 'Dockinstellingen', 'Dock tools': 'Docktools',
      'Dock, parts and lifetime totals': 'Dock, onderdelen en totalen', 'unit|h': 'u',
      // Settings page
      'No settings found for this robot.': 'Geen instellingen gevonden voor deze robot.', 'Settings categories': 'Instellingscategorieën',
      '{name} · changes apply right away': '{name} · wijzigingen gelden direct', 'Room': 'Kamer',
      'No per-room settings for this room.': 'Geen instellingen voor deze kamer.', 'Run': 'Starten',
      'Run "{name}" now?': '"{name}" nu starten?',
      // History
      'No cleaning history reported yet.': 'Nog geen schoonmaakgeschiedenis gemeld.', '{n} recent run': '{n} recente schoonmaakbeurt',
      '{n} recent runs': '{n} recente schoonmaakbeurten', 'Map of the {title} run': 'Kaart van schoonmaakbeurt {title}',
      'Obstacle photos': 'Foto’s van obstakels', 'Show cleaned areas': 'Gereinigde gebieden tonen',
      'Close cleaned areas map': 'Kaart met gereinigde gebieden sluiten',
      // Remote
      'Remote control': 'Afstandsbediening', 'Press and hold to drive. Obstacle sensors stay on.': 'Houd ingedrukt om te rijden. Obstakelsensoren blijven actief.',
      'Direction pad': 'Richtingstoetsen', 'Forward': 'Vooruit',
      'Backward': 'Achteruit', 'Turn left': 'Linksaf draaien',
      'Turn right': 'Rechtsaf draaien', 'Speed': 'Snelheid',
      'Slow': 'Langzaam', 'Normal': 'Normaal',
      'Fast': 'Snel',
      // Errors
      '{service} failed: {error}': '{service} mislukt: {error}',
    },
  };
  const haHass = () => document.querySelector('home-assistant')?.hass;
  /** Card language: the `language` option, else Home Assistant's profile language, as a base code ("fr-CA" -> "fr"). */
  const langOf = (hass, config) => {
    const l = config?.language && config.language !== 'auto' ? config.language : hass?.locale?.language || hass?.language || navigator.language || 'en';
    return String(l).toLowerCase().split(/[-_]/)[0];
  };
  const tr = (lang, key, vars) => {
    const s = I18N[lang]?.[key] ?? key.slice(key.indexOf('|') + 1);
    return vars ? s.replace(/\{(\w+)\}/g, (m, k) => String(vars[k] ?? m)) : s;
  };

  /* ------------------------------------------------------------------ */
  /* Styles                                                              */
  /* ------------------------------------------------------------------ */
  const CSS = `
:host{display:block}
:host(.fs){height:0}
*{box-sizing:border-box}
[hidden]{display:none!important}
ha-card.dv{
  --dv-bg:var(--ha-card-background,var(--card-background-color,#fff));
  --dv-page:var(--primary-background-color,#f2f3f5);
  --dv-bg2:var(--secondary-background-color,#eef0f3);
  --dv-text:var(--primary-text-color,#1d2025);
  --dv-text2:var(--secondary-text-color,#5b616b);
  --dv-div:var(--divider-color,rgba(0,0,0,.12));
  --dv-p:var(--dvpc-accent,var(--primary-color,#03a9f4));
  --dv-pbtn:color-mix(in srgb,var(--dv-p) 78%,#000);
  --dv-pt:color-mix(in srgb,var(--dv-p) 72%,var(--dv-text));
  --dv-tint:color-mix(in srgb,var(--dv-p) 15%,transparent);
  --dv-ok:var(--success-color,#43a047);
  --dv-warn:var(--warning-color,#ffa600);
  --dv-err:var(--error-color,#db4437);
  --dv-warnt:color-mix(in srgb,var(--dv-warn) 62%,var(--dv-text));
  --dv-errt:color-mix(in srgb,var(--dv-err) 75%,var(--dv-text));
  --dv-warnbg:color-mix(in srgb,var(--dv-warn) 15%,var(--dv-bg));
  --dv-errbg:color-mix(in srgb,var(--dv-err) 13%,var(--dv-bg));
  --dv-r:12px;
  --dv-r-md:calc(var(--dv-r) * .67);
  --dv-r-xl:calc(var(--dv-r) * 1.34);
  --dv-r-sheet:calc(var(--dv-r) * 2);
  --dv-pill:9999px;
  --dv-inset:8px;
  --dv-mapbg:var(--dv-bg2);
  border-radius:var(--dv-r);height:var(--dv-h);min-height:480px;position:relative;overflow:hidden;isolation:isolate;
  background:var(--dv-page);color:var(--dv-text);
  font-family:var(--ha-font-family-body,Roboto,'Helvetica Neue',system-ui,sans-serif);
  -webkit-font-smoothing:antialiased;
}
ha-card.dv.fs{position:fixed;top:calc(var(--dv-top,0px) + var(--dv-inset));left:calc(var(--dv-left,0px) + var(--dv-inset));width:calc(var(--dv-w,100%) - 2 * var(--dv-inset));bottom:var(--dv-inset);height:auto;min-height:0;z-index:1;overscroll-behavior:none}
ha-icon{--mdc-icon-size:20px;display:inline-flex;flex-shrink:0}
button{font-family:inherit;color:inherit}
.panel{background:var(--dv-bg);border:1px solid var(--dv-div);border-radius:var(--dv-r);min-width:0}
.pad{padding:18px}
.h{font-size:16px;font-weight:500;margin:0;line-height:1.3}
.h-xl{font-size:22px;font-weight:400;margin:0}
.muted{color:var(--dv-text2)}
.small{font-size:13px}
.xs{font-size:12px}
.lbl{font-size:12px;font-weight:500;letter-spacing:.05em;text-transform:uppercase;color:var(--dv-text2)}
.stack{display:flex;flex-direction:column;gap:12px;min-width:0}
.stack-s{display:flex;flex-direction:column;gap:8px;min-width:0}
.rowf{display:flex;align-items:center;gap:10px;min-width:0}
.between{display:flex;align-items:center;justify-content:space-between;gap:12px}
.grow{flex:1 1 auto;min-width:0}
.ell{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dot{width:9px;height:9px;border-radius:50%;flex-shrink:0;background:var(--dv-text2)}
.dot.ok{background:var(--dv-ok)}.dot.warn{background:var(--dv-warn)}.dot.err{background:var(--dv-err)}
.bar{height:6px;border-radius:var(--dv-pill);background:var(--dv-bg2);overflow:hidden}
.bar>i{display:block;height:100%;border-radius:var(--dv-pill);background:var(--dv-p)}
.link{background:none;border:0;padding:8px 0;color:var(--dv-pt);font-size:13px;font-weight:500;cursor:pointer}
/* buttons */
.btn{min-height:44px;border-radius:var(--dv-pill);border:1px solid var(--dv-div);background:var(--dv-bg);color:var(--dv-text);font-size:14px;font-weight:500;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:0 16px;cursor:pointer;white-space:nowrap}
.btn:hover{background:var(--dv-bg2)}
.btn.pri{background:var(--dv-pbtn);color:#fff;border-color:transparent}
.btn.pri:hover{filter:brightness(1.08)}
.btn.stopwash{border-color:var(--dv-err);color:var(--dv-errt);background:var(--dv-errbg);min-height:48px}
.btn.sm{min-height:36px;border-radius:var(--dv-pill);font-size:13px;padding:0 12px}
.btn.ghost{border-color:transparent;background:transparent;color:var(--dv-text2)}
.btn.sq{width:48px;padding:0}
.btn[disabled]{opacity:.45;cursor:default;filter:none}
.ibtn{width:44px;height:44px;border-radius:50%;border:0;background:transparent;color:var(--dv-text2);display:grid;place-items:center;cursor:pointer;padding:0;position:relative}
.ibtn:hover{background:var(--dv-bg2);color:var(--dv-text)}
.fab{width:48px;height:48px;border-radius:50%;border:1px solid var(--dv-div);background:var(--dv-bg);color:var(--dv-text);display:grid;place-items:center;cursor:pointer;padding:0;position:relative;box-shadow:0 2px 8px rgba(0,0,0,.12)}
.fab.on{background:var(--dv-tint);color:var(--dv-pt);border-color:transparent}
.badge{position:absolute;top:-3px;right:-3px;min-width:18px;height:18px;border-radius:var(--dv-pill);background:var(--dv-err);color:#fff;font-size:11px;font-weight:700;display:grid;place-items:center;padding:0 4px}
.tile{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:68px;border-radius:var(--dv-r);border:1px solid var(--dv-div);background:var(--dv-bg);color:var(--dv-text);font-size:13px;font-weight:500;cursor:pointer;padding:6px}
.tile:hover{background:var(--dv-bg2)}
.tile.on{background:var(--dv-tint);border-color:transparent;color:var(--dv-pt)}
.tile[disabled]{opacity:.45;cursor:default}
/* segmented */
.seg{display:flex;gap:4px;padding:4px;background:var(--dv-bg2);border-radius:10px}
.seg button{flex:1 1 0;min-width:0;min-height:38px;border:0;background:transparent;border-radius:8px;font-size:13px;font-weight:500;color:var(--dv-text2);cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:4px 3px;line-height:1.15;text-align:center}
.seg button.on{background:var(--dv-bg);color:var(--dv-pt);box-shadow:0 0 0 1px var(--dv-div),0 1px 3px rgba(0,0,0,.08)}
.seg.float{background:var(--dv-bg);border:1px solid var(--dv-div);box-shadow:0 4px 16px rgba(0,0,0,.14);width:min(440px,100%)}
.seg.float button{white-space:nowrap}
.seg.float button.on{background:var(--dv-tint);box-shadow:none}
.seg.dis{opacity:.45;pointer-events:none}
/* switch */
.sw{width:46px;height:28px;border-radius:var(--dv-pill);border:0;background:var(--dv-div);position:relative;cursor:pointer;flex-shrink:0;padding:0}
.sw[disabled]{opacity:.45;cursor:default}
.sw::after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.3);transition:transform .15s}
.sw[aria-checked="true"]{background:var(--dv-pbtn)}
.sw[aria-checked="true"]::after{transform:translateX(18px)}
button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid var(--dv-p);outline-offset:2px}
/* vacuum switcher */
.vseg{display:inline-flex;gap:3px;padding:3px;background:var(--dv-bg2);border-radius:var(--dv-pill);max-width:100%;overflow-x:auto;scrollbar-width:none;vertical-align:middle}
.vseg::-webkit-scrollbar{display:none}
.vseg button{min-height:34px;border:0;background:transparent;border-radius:var(--dv-pill);padding:0 12px;font-size:13px;font-weight:500;color:var(--dv-text2);cursor:pointer;display:inline-flex;align-items:center;gap:6px;white-space:nowrap;flex-shrink:0}
.vseg button:hover{color:var(--dv-text)}
.vseg button.on{background:var(--dv-bg);color:var(--dv-text);box-shadow:0 0 0 1px var(--dv-div),0 1px 3px rgba(0,0,0,.08)}
.vseg .dot,.vbtn .dot{width:8px;height:8px}
.vbtn{display:inline-flex;align-items:center;gap:6px;min-height:38px;max-width:240px;padding:0 10px 0 12px;border-radius:var(--dv-pill);border:1px solid var(--dv-div);background:var(--dv-bg);color:var(--dv-text);font-size:14px;font-weight:500;cursor:pointer;flex-shrink:0}
.vbtn:hover,.vbtn.on{background:var(--dv-bg2)}
.vbtn ha-icon{--mdc-icon-size:18px;color:var(--dv-text2)}
.vbtn.sm{min-height:34px;max-width:120px;padding:0 6px 0 10px;font-size:13px;gap:5px}
.vbtn.sm ha-icon{--mdc-icon-size:16px}
.vlist{display:flex;flex-direction:column;padding:4px 0}
.vlist button{display:flex;align-items:center;gap:12px;width:100%;min-height:56px;border:0;background:none;padding:8px 16px;text-align:left;cursor:pointer;color:var(--dv-text)}
.vlist button:hover{background:var(--dv-bg2)}
.vlist button.on{background:var(--dv-tint)}
.vlist button .chk{color:var(--dv-pt);--mdc-icon-size:20px}
.me-btn{width:44px;height:44px;border-radius:50%;border:0;background:var(--dv-tint);color:var(--dv-pt);display:grid;place-items:center;margin-bottom:10px;flex-shrink:0;cursor:pointer;position:relative;padding:0}
.me-btn:hover,.me-btn.on{box-shadow:0 0 0 2px var(--dv-p)}
.me-btn .dot{position:absolute;bottom:2px;right:2px;width:10px;height:10px;border:2px solid var(--dv-bg)}
.rail button.me-btn{width:44px;min-height:44px;height:44px;border-radius:50%;color:var(--dv-pt);background:var(--dv-tint);margin-bottom:10px}
.rail button.me-btn:hover,.rail button.me-btn.on{background:var(--dv-tint);color:var(--dv-pt);box-shadow:0 0 0 2px var(--dv-p)}
/* chips */
.chips{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:2px;flex-shrink:0}
.chips::-webkit-scrollbar{display:none}
.chips.wrap{flex-wrap:wrap;justify-content:center;overflow:visible}
.chip{min-height:36px;border-radius:var(--dv-pill);border:1px solid var(--dv-div);background:var(--dv-bg);color:var(--dv-text);font-size:13px;font-weight:500;display:inline-flex;align-items:center;gap:6px;padding:0 12px;cursor:pointer;white-space:nowrap;flex-shrink:0}
.chip.on{background:var(--dv-tint);border-color:transparent;color:var(--dv-pt)}
/* rows / forms */
.row{display:flex;align-items:center;gap:12px;min-height:52px;border-top:1px solid var(--dv-div);padding:6px 0;flex-wrap:wrap}
.row:first-child{border-top:0}
.row .name{flex:1 1 160px;min-width:0;font-size:14px}
.row .val{font-size:14px;color:var(--dv-text2)}
.row .seg{flex:1 1 100%}
select.sel{font:inherit;font-size:14px;color:var(--dv-text);background:var(--dv-bg2);border:1px solid var(--dv-div);border-radius:var(--dv-r-md);min-height:40px;line-height:1.35;padding:8px 30px 8px 10px;max-width:100%;cursor:pointer;-webkit-appearance:none;appearance:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 10px center}
select.sel[disabled]{opacity:.55;cursor:default}
input.time{font:inherit;font-size:14px;color:var(--dv-text);background:var(--dv-bg2);border:1px solid var(--dv-div);border-radius:var(--dv-r-md);min-height:40px;padding:0 8px}
.range{display:flex;align-items:center;gap:10px;flex:1 1 200px}
.range input{flex:1;accent-color:var(--dv-pbtn);height:28px}
.wet{width:100%;accent-color:var(--dv-pbtn);height:28px;margin:0}
.thirds{display:flex;font-size:12px;color:var(--dv-text2);text-align:center;margin-top:2px}
.thirds span{min-width:0;padding-top:2px}
.thirds .on{color:var(--dv-pt);font-weight:600}
.range span{font-size:13px;min-width:44px;text-align:right;font-variant-numeric:tabular-nums}
/* map */
.mapbox{position:relative;overflow:hidden;background:var(--dv-mapbg);min-height:0}
.map{position:absolute;inset:0}
/* One finger scrolls the page over the map, unless it draws a zone or places a spot (.lock). Two fingers move the map. */
.map{touch-action:pan-x pan-y}
.fit{position:absolute;touch-action:pan-x pan-y;visibility:hidden;transform-origin:0 0}
.fit.lock{touch-action:none}
.fit.ready{visibility:visible}
.fit.zoomed .ov{cursor:grab}
.fit.zoomed .ov.zone,.fit.zoomed .ov.spot{cursor:crosshair}
.fit img{width:100%;height:100%;display:block;user-select:none;-webkit-user-drag:none}
.ov{position:absolute;inset:0;cursor:pointer}
.ov.zone,.ov.spot{cursor:crosshair}
.map-empty{position:absolute;inset:0;display:grid;place-items:center;color:var(--dv-text2);font-size:14px;text-align:center;padding:24px}
.map-top{position:absolute;top:12px;left:12px;right:12px;display:flex;justify-content:space-between;align-items:flex-start;gap:8px;pointer-events:none;z-index:2}
.map-bottom{position:absolute;bottom:12px;left:12px;right:12px;display:flex;flex-direction:column;align-items:center;gap:10px;pointer-events:none;z-index:2}
.map-bottom .chips.wrap{max-height:82px;overflow-y:auto;scrollbar-width:thin}
.short .map-bottom .chips.wrap,.narrow-tab .map-bottom .chips.wrap{flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden;justify-content:flex-start;max-height:none;scrollbar-width:none}
.short .map-bottom .chips.wrap::-webkit-scrollbar,.narrow-tab .map-bottom .chips.wrap::-webkit-scrollbar{display:none}
.map-top>*,.map-bottom>*{pointer-events:auto}
.mpill{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:0 14px;border-radius:var(--dv-pill);background:var(--dv-bg);border:1px solid var(--dv-div);font-size:14px;font-weight:500;box-shadow:0 2px 8px rgba(0,0,0,.12)}
.mpill select{border:0;background:transparent;font:inherit;color:inherit;cursor:pointer;min-height:36px}
.hint{font-size:13px;color:var(--dv-text);background:var(--dv-bg);border:1px solid var(--dv-div);border-radius:var(--dv-pill);padding:6px 12px;box-shadow:0 2px 8px rgba(0,0,0,.1);display:inline-flex;align-items:center;gap:8px}
.hint button{border:0;background:none;color:var(--dv-pt);font-weight:500;cursor:pointer;padding:4px}
.pill{position:absolute;transform:translate(-50%,-50%) scale(var(--dv-iz,1));display:inline-flex;align-items:center;gap:6px;min-height:30px;padding:0 12px 0 4px;border-radius:var(--dv-pill);background:var(--dv-pbtn);color:#fff;font-size:13px;font-weight:500;border:2px solid rgba(255,255,255,.85);white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.3);cursor:pointer}
.pill b{width:22px;height:22px;border-radius:50%;background:rgba(255,255,255,.28);display:grid;place-items:center;font-size:12px}
.zbox{position:absolute;border:calc(2px * var(--dv-iz,1)) dashed #fff;outline:calc(2px * var(--dv-iz,1)) dashed var(--dv-p);outline-offset:calc(-2px * var(--dv-iz,1));background:color-mix(in srgb,var(--dv-p) 22%,transparent);border-radius:calc(var(--dv-r-md) * var(--dv-iz,1));pointer-events:none}
.zbox.edit{pointer-events:auto;cursor:move}
.zh{position:absolute;width:20px;height:20px;border-radius:50%;background:#fff;border:2px solid var(--dv-p);box-shadow:0 1px 4px rgba(0,0,0,.3);transform:translate(-50%,-50%) scale(var(--dv-iz,1));box-sizing:border-box}
.zh::before{content:'';position:absolute;inset:-12px;border-radius:50%} /* bigger target for a finger */
.zh-nw{left:0;top:0;cursor:nwse-resize}.zh-ne{left:100%;top:0;cursor:nesw-resize}
.zh-sw{left:0;top:100%;cursor:nesw-resize}.zh-se{left:100%;top:100%;cursor:nwse-resize}
.zbox span{position:absolute;top:calc(-28px * var(--dv-iz,1));left:calc(14px * var(--dv-iz,1));transform:scale(var(--dv-iz,1));transform-origin:0 0;background:var(--dv-pbtn);color:#fff;font-size:12px;font-weight:500;border-radius:var(--dv-pill);padding:3px 10px;white-space:nowrap}
.spt{position:absolute;width:30px;height:30px;transform:translate(-50%,-50%) scale(var(--dv-iz,1));border-radius:50%;border:3px solid #fff;background:var(--dv-pbtn);box-shadow:0 0 0 6px color-mix(in srgb,var(--dv-p) 30%,transparent);pointer-events:none}
/* popovers */
.scrim{position:absolute;inset:0;border:0;padding:0;margin:0;background:rgba(0,0,0,.32);z-index:20;cursor:default;width:100%;height:100%}
.popover{position:absolute;z-index:21;top:70px;right:14px;width:min(420px,calc(100% - 28px));max-height:calc(100% - 90px);overflow:auto;background:var(--dv-bg);border:1px solid var(--dv-div);border-radius:var(--dv-r-xl);box-shadow:0 12px 36px rgba(0,0,0,.25);padding:6px 0}
.note{display:flex;gap:12px;padding:12px 16px;border-top:1px solid var(--dv-div)}
.note .nic{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;flex-shrink:0;background:var(--dv-warnbg);color:var(--dv-warnt)}
.note.crit .nic{background:var(--dv-errbg);color:var(--dv-errt)}
.menu button{display:flex;align-items:center;gap:14px;width:100%;min-height:52px;border:0;background:none;padding:0 18px;font-size:15px;cursor:pointer;text-align:left}
.menu button:hover{background:var(--dv-bg2)}
.toast{position:absolute;left:12px;right:12px;z-index:3;display:flex;align-items:center;gap:10px;min-height:44px;padding:0 8px 0 14px;border-radius:var(--dv-pill);border:0;background:var(--dv-warnbg);color:var(--dv-text);font-size:13px;cursor:pointer;text-align:left;box-shadow:0 2px 10px rgba(0,0,0,.15)}
.ph .toast{bottom:calc(var(--sheet-h,300px) + 2px)}
.toast.crit{background:var(--dv-errbg)}
.alert{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:var(--dv-r);background:var(--dv-warnbg);border:0;width:100%;text-align:left;cursor:pointer;color:var(--dv-text)}
.alert.crit{background:var(--dv-errbg)}
/* levels */
.levels{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.levels.n1{grid-template-columns:1fr}
.levels.n3{grid-template-columns:repeat(3,minmax(0,1fr))}
.lv{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:var(--dv-r-md);background:var(--dv-bg2);font-size:12px;min-width:0}
.lv ha-icon{--mdc-icon-size:20px;color:var(--dv-text2)}
.lv>span{min-width:0}
.lv b{display:block;font-weight:500;margin-top:1px;font-size:14px;color:var(--dv-text)}
.lv.warn ha-icon{color:var(--dv-warnt)}.lv.err ha-icon{color:var(--dv-errt)}.lv.ok ha-icon{color:var(--dv-ok)}
.lv.warn{background:var(--dv-warnbg)}.lv.warn b{color:var(--dv-warnt)}
.lv.err{background:var(--dv-errbg)}.lv.err b{color:var(--dv-errt)}
.lv.ok b{color:var(--dv-ok)}
.grid3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
/* care */
.parts{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:8px}
.part{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:var(--dv-r-md);background:var(--dv-bg2);min-width:0}
.part-name{font-weight:500;font-size:14px;line-height:1.25}
.ring{width:52px;height:52px;border-radius:50%;display:grid;place-items:center;flex-shrink:0}
.ring>span{width:42px;height:42px;border-radius:50%;background:var(--dv-bg2);display:grid;place-items:center;font-size:13px;font-weight:500;font-variant-numeric:tabular-nums}
/* settings */
.grp{padding:6px 18px 10px}
.grp-h{display:flex;align-items:center;gap:10px;padding:12px 0 6px}
.grp-h ha-icon{color:var(--dv-pt)}
.sset{display:grid;grid-template-columns:minmax(260px,320px) minmax(0,1fr);gap:12px;flex:1 1 auto;min-height:0}
.sset>*{overflow:auto;min-height:0}
.slist{padding:6px;display:flex;flex-direction:column;gap:2px;align-self:start;max-height:100%}
.sitem{display:flex;align-items:center;gap:14px;width:100%;min-height:64px;border:0;border-radius:var(--dv-r-md);background:transparent;padding:8px 10px;cursor:pointer;text-align:left;color:var(--dv-text)}
.sitem:hover{background:var(--dv-bg2)}
.sitem.on{background:var(--dv-tint)}
.sitem .sic{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;flex-shrink:0;background:var(--dv-tint);color:var(--dv-pt)}
.sitem.on .sic{background:var(--dv-pbtn);color:#fff}
.sitem b{display:block;font-size:15px;font-weight:500}
.sitem .xs{display:block}
.sitem>ha-icon:last-child{color:var(--dv-text2)}
.ph .slist{max-height:none;padding:0;overflow:hidden}
.ph .sitem{border-radius:0;padding:10px 14px}
.ph .sitem+.sitem{border-top:1px solid var(--dv-div);border-radius:0}
.ph .levels.n3{grid-template-columns:repeat(2,minmax(0,1fr))}
.sdet{display:flex;flex-direction:column;gap:18px;padding:2px 2px 12px}
.sdet>*{width:100%;max-width:820px}
.sdh{display:flex;align-items:center;gap:14px;padding:6px 4px 0}
.sdh .sic{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;flex-shrink:0;background:var(--dv-tint);color:var(--dv-pt)}
.ssec{display:flex;flex-direction:column;gap:8px}
.ssec>.lbl{padding:0 6px}
.ssec>.panel{padding:2px 18px}
/* history */
.hist{display:grid;grid-template-columns:minmax(260px,360px) minmax(0,1fr);gap:12px;height:100%;min-height:0}
.hlist{overflow:auto;padding:8px}
.hitem{display:flex;align-items:center;gap:12px;width:100%;min-height:58px;border:0;border-radius:var(--dv-r-md);background:transparent;padding:8px 10px;cursor:pointer;text-align:left}
.hitem:hover{background:var(--dv-bg2)}
.hitem.on{background:var(--dv-tint)}
.himg{background:var(--dv-mapbg);border-radius:var(--dv-r-md);position:relative;overflow:hidden;min-height:220px;max-height:520px;flex:1 1 260px}
.himg img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block}
.cmap{position:absolute;right:10px;bottom:10px;width:clamp(88px,26%,160px);aspect-ratio:1;padding:0;border:1px solid var(--dv-div);border-radius:var(--dv-r-md);background:var(--dv-bg);box-shadow:0 2px 8px rgba(0,0,0,.18);overflow:hidden;cursor:zoom-in}
.himg .cmap img{inset:4px;width:calc(100% - 8px);height:calc(100% - 8px)}
.cmap-full{position:absolute;inset:0;z-index:21;width:100%;height:100%;border:0;margin:0;padding:12px;background:var(--dv-bg);cursor:zoom-out}
.cmap-full img{display:block;width:100%;height:100%;object-fit:contain}
.cmap-full .fab{position:absolute;top:12px;right:12px}
.obs{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px}
.obs figure{margin:0;display:flex;flex-direction:column;gap:6px;font-size:12px}
.obs img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:var(--dv-r-md);background:var(--dv-bg2)}
/* remote */
.dpad{--b:72px;position:relative;width:280px;height:280px;border-radius:50%;background:var(--dv-bg2);align-self:center;flex-shrink:0;touch-action:none}
.dpad button{position:absolute;width:var(--b);height:var(--b);border-radius:50%;border:0;background:var(--dv-bg);color:var(--dv-text);display:grid;place-items:center;cursor:pointer;box-shadow:0 0 0 1px var(--dv-div),0 2px 6px rgba(0,0,0,.08);user-select:none;-webkit-user-select:none}
.dpad button:active,.dpad button.held{background:var(--dv-tint);color:var(--dv-pt)}
.dpad button ha-icon{--mdc-icon-size:30px}
.dpad .c{background:var(--dv-pbtn);color:#fff}
/* ---------- desktop ---------- */
.desk{display:grid;grid-template-columns:88px minmax(0,1fr) clamp(320px,28%,390px);grid-template-rows:minmax(0,1fr);gap:12px;padding:12px;height:100%}
.desk.v{grid-template-columns:88px minmax(0,1fr)}
.desk.rm{grid-template-columns:88px minmax(0,1fr) clamp(320px,30%,400px)}
.col{display:flex;flex-direction:column;gap:12px;min-width:0;min-height:0}
.col.scroll{overflow:auto;margin:-12px -12px -12px 0;padding:12px 12px 12px 0}
.col .mapbox{flex:1 1 auto}
.rail{display:flex;flex-direction:column;align-items:center;gap:4px;padding:12px 6px;overflow:auto}
.rail .me{width:44px;height:44px;border-radius:50%;background:var(--dv-tint);color:var(--dv-pt);display:grid;place-items:center;margin-bottom:10px;flex-shrink:0}
.rail button{width:72px;min-height:58px;border-radius:var(--dv-r);border:0;background:transparent;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;color:var(--dv-text2);font-size:11px;font-weight:500;cursor:pointer;position:relative;flex-shrink:0}
.rail button:hover{background:var(--dv-bg2);color:var(--dv-text)}
.rail button.on{background:var(--dv-tint);color:var(--dv-pt)}
.rail .badge{top:4px;right:12px}
.rail .hanav{display:flex;flex-direction:column;align-items:center;gap:2px;padding-bottom:8px;margin-bottom:8px;border-bottom:1px solid var(--dv-div);flex-shrink:0}
.rail .hanav .hab,.tabs .hanav .hab{width:44px;min-height:44px;height:44px;border-radius:50%;gap:0;flex:0 0 auto}
.tabs .hanav{display:flex;align-items:center;gap:2px;padding-right:6px;margin-right:4px;border-right:1px solid var(--dv-div);flex-shrink:0}
.tabs .hanav .hab:hover{background:var(--dv-bg2);color:var(--dv-text)}
.view{overflow:auto;min-height:0;min-width:0}
.desk .view{margin:-12px -12px -12px 0;padding:12px 12px 12px 0}
.desk.v .view{display:flex;flex-direction:column}
.desk.v .hist{flex:1 1 auto;height:auto}
.vh{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:4px 4px 12px;flex-wrap:wrap}
.st{display:flex;align-items:center;gap:10px 14px;padding:12px 14px 12px 18px;flex-wrap:wrap}
.st .meta{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:13px;color:var(--dv-text2)}
.st .meta span{display:inline-flex;align-items:center;gap:6px}
.st .meta ha-icon{--mdc-icon-size:16px}
.st .meta b{color:var(--dv-text);font-weight:500}
.st .state{display:inline-flex;align-items:center;gap:8px;font-size:16px;font-weight:500;color:var(--dv-text)}
.st .state .dot{width:10px;height:10px}
.ibtn.on{background:var(--dv-tint);color:var(--dv-pt)}
.ibtn .badge{top:2px;right:2px}
/* ---------- tablet ---------- */
.tab{display:flex;flex-direction:column;height:100%}
.tab-scroll{flex:1 1 auto;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:12px;min-height:0}
.tab-map{height:clamp(320px,52vh,640px);flex-shrink:0}
.L-tablet:not(.short) .tab-remote .tab-map{height:clamp(240px,38vh,420px)}
.L-tablet:not(.narrow-tab).short .tab-remote{display:grid;grid-template-columns:minmax(0,1fr) minmax(300px,360px);gap:12px;overflow:hidden}
.L-tablet:not(.narrow-tab).short .tab-remote .tab-map{height:100%;min-height:0}
.L-tablet:not(.narrow-tab).short .tab-remote>.panel.pad{overflow:auto;min-height:0}
.tab-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}
.narrow-tab .tab-grid{grid-template-columns:1fr}
.L-tablet:not(.narrow-tab) .sset{grid-template-columns:clamp(220px,32%,290px) minmax(0,1fr)}
.narrow-tab .sset{grid-template-columns:minmax(190px,220px) minmax(0,1fr)}
.L-tablet:not(.narrow-tab) .hist{grid-template-columns:clamp(220px,34%,320px) minmax(0,1fr)}
.narrow-tab .hist{grid-template-columns:1fr;height:auto}
.narrow-tab .hlist{max-height:220px}
.tabs{display:flex;justify-content:space-around;padding:4px 8px;border-top:1px solid var(--dv-div);background:var(--dv-bg);flex-shrink:0}
.tabs button{flex:1 1 0;min-width:0;min-height:60px;border:0;background:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:4px 2px;color:var(--dv-text2);font-size:12px;font-weight:500;cursor:pointer;position:relative}
.tabs button span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.tabs button ha-icon{padding:4px 16px;border-radius:var(--dv-pill)}
.tabs button.on{color:var(--dv-pt)}
.tabs button.on ha-icon{background:var(--dv-tint)}
.tabs .badge{top:4px;right:calc(50% - 26px)}
/* ---------- phone ---------- */
.ph{position:relative;height:100%;overflow:hidden;background:var(--dv-mapbg)}
.ph .map{top:62px;bottom:var(--sheet-h,300px)}
.ph-top{position:absolute;top:8px;left:8px;right:8px;display:flex;gap:6px;align-items:center;z-index:4}
.ph-top .fab{width:42px;height:42px}
.spill{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:8px;padding:4px 12px;border-radius:var(--dv-pill);min-height:46px;background:var(--dv-bg);border:1px solid var(--dv-div);box-shadow:0 2px 8px rgba(0,0,0,.12);color:var(--dv-text);text-align:left}
button.spill{cursor:pointer}
button.spill:hover{background:var(--dv-bg2)}
.sheet{position:absolute;left:0;right:0;bottom:0;max-height:76%;overflow:hidden;background:var(--dv-bg);border-radius:var(--dv-r-sheet) var(--dv-r-sheet) 0 0;box-shadow:0 -6px 24px rgba(0,0,0,.18);padding:0;z-index:3;display:flex;flex-direction:column;gap:0}
.sheet-head{flex-shrink:0;display:flex;flex-direction:column}
.grab-btn{border:0;background:none;padding:0;width:100%;min-height:24px;display:flex;align-items:center;justify-content:center;cursor:pointer;touch-action:none;flex-shrink:0}
.grab-wrap{width:100%;min-height:18px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.grab{width:40px;height:5px;border-radius:var(--dv-pill);background:var(--dv-div);flex-shrink:0}
.stabs{display:flex;border-bottom:1px solid var(--dv-div);padding:0 10px;flex-shrink:0}
.stabs button{flex:1 1 0;min-height:44px;border:0;background:none;font-size:14px;font-weight:500;color:var(--dv-text2);cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;border-bottom:2px solid transparent;margin-bottom:-1px}
.stabs button.on{color:var(--dv-pt);border-bottom-color:var(--dv-p)}
.stabs ha-icon{--mdc-icon-size:18px}
.sheet-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 14px;border-bottom:1px solid var(--dv-div);flex-shrink:0}
.sheet-body{flex:1 1 auto;min-height:0;overflow-y:auto;padding:12px 14px;display:flex;flex-direction:column;gap:12px}
.sheet-body>*{flex-shrink:0}
.sheet-foot{flex-shrink:0;padding:10px 14px calc(12px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--dv-div);background:var(--dv-bg)}
.summary{display:flex;align-items:center;gap:10px;min-height:48px;padding:0 14px;border-radius:var(--dv-r);border:0;background:var(--dv-bg2);color:var(--dv-text);font-size:14px;cursor:pointer;text-align:left;width:100%}
.ph.v{background:var(--dv-page);display:flex;flex-direction:column}
.ph-head{display:flex;align-items:center;gap:4px;padding:8px 8px 8px 4px;min-height:60px;background:var(--dv-bg);border-bottom:1px solid var(--dv-div);flex-shrink:0}
.ph.v .view{flex:1 1 auto;padding:12px}
.ph .hist{grid-template-columns:1fr;height:auto}
.ph .dpad{--b:64px;width:250px;height:250px}
@media (prefers-reduced-motion:reduce){.sw::after{transition:none}}
`;

  /* ------------------------------------------------------------------ */
  /* Card                                                                */
  /* ------------------------------------------------------------------ */
  class DreameVacuumPanelCard extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._ui = { view: 'clean', target: null, sel: [], zone: null, spot: null, passes: 1, sheetTab: 'clean', sheetOpen: false, pop: null, hist: 0, room: null, speed: 'normal' };
      this._vacuums = [];
      this._activeIdx = 0;
      this._popAnchor = null;
      this._collapsedSheetH = 0;
      this._regions = {};
      this._shellKey = null;
      this._nat = null;
      this._zoom = { s: 1, x: 0, y: 0 }; // map zoom: scale and offset (px) of the fitted map
      this._pts = new Map();             // pointers down on the map, for pinch zoom
      this._w = 0;
      this._snooze = this._loadSnooze();
      this._cleanMaps = {}; // history run -> true | false | 'checking' | 'failed'
      this._onClick = this._onClick.bind(this);
      this._onChange = this._onChange.bind(this);
      this._onInput = this._onInput.bind(this);
      this._onKey = this._onKey.bind(this);
      this._onDown = this._onDown.bind(this);
      this._onMove = this._onMove.bind(this);
      this._onUp = this._onUp.bind(this);
      this._onWheel = this._onWheel.bind(this);
      this._onTouchMove = this._onTouchMove.bind(this);
    }

    /* ---------- Lovelace API ---------- */
    static getStubConfig(hass) {
      const reg = hass?.entities || {};
      const id = Object.keys(hass?.states || {}).find((e) => e.startsWith('vacuum.') && (reg[e]?.platform === 'dreame_vacuum' || hass.states[e].attributes?.device_class === 'dreame_vacuum'))
        || Object.keys(hass?.states || {}).find((e) => e.startsWith('vacuum.'));
      return { entity: id || 'vacuum.my_vacuum' };
    }

    static getConfigForm() {
      const t = (s) => tr(langOf(haHass()), s);
      const labels = {
        entity: 'Vacuum', vacuums: 'Additional vacuums (optional)', map_entity: 'Map camera (optional)', title: 'Title (optional)', layout: 'Layout',
        height: 'Height (CSS, optional)', accent_color: 'Accent color (CSS, optional)', border_radius: 'Corner radius (px, default 12)', default_target: 'Default cleaning target',
        show_back: 'Show back button', show_menu: 'Show HA menu button', fullscreen: 'Fill the screen in panel views',
        show_water_tank_draining: 'Show Water Tank Draining (needs drain & refill kit)', show_auto_water_refilling: 'Show Auto Water Refilling (needs drain & refill kit)',
        care_warning: 'Care warning at (%)', care_critical: 'Care critical at (%)', language: 'Language',
      };
      return {
        schema: [
          { name: 'entity', required: true, selector: { entity: { filter: { domain: 'vacuum', integration: 'dreame_vacuum' } } } },
          { name: 'vacuums', selector: { entity: { multiple: true, filter: { domain: 'vacuum', integration: 'dreame_vacuum' } } } },
          { name: 'map_entity', selector: { entity: { filter: { domain: 'camera', integration: 'dreame_vacuum' } } } },
          { name: 'title', selector: { text: {} } },
          {
            type: 'grid', name: '', schema: [
              { name: 'layout', selector: { select: { mode: 'dropdown', options: [
                { value: 'auto', label: t('Auto (by card width)') }, { value: 'desktop', label: t('Desktop') }, { value: 'tablet', label: t('Tablet') }, { value: 'phone', label: t('Phone') }] } } },
              { name: 'default_target', selector: { select: { mode: 'dropdown', options: [{ value: 'all', label: t('All rooms') }, { value: 'rooms', label: t('Rooms') }] } } },
              { name: 'language', selector: { select: { mode: 'dropdown', options: [
                { value: 'auto', label: t('Auto (Home Assistant language)') }, { value: 'en', label: 'English' }, { value: 'de', label: 'Deutsch' }, { value: 'fr', label: 'Français' }, { value: 'nl', label: 'Nederlands' }] } } },
              { name: 'height', selector: { text: {} } },
              { name: 'accent_color', selector: { text: {} } },
              { name: 'border_radius', selector: { number: { min: 0, max: 32, mode: 'box' } } },
              { name: 'show_back', selector: { boolean: {} } },
              { name: 'show_menu', selector: { boolean: {} } },
              { name: 'fullscreen', selector: { boolean: {} } },
              { name: 'show_water_tank_draining', selector: { boolean: {} } },
              { name: 'show_auto_water_refilling', selector: { boolean: {} } },
              { name: 'care_warning', selector: { number: { min: 0, max: 100, mode: 'box', unit_of_measurement: '%' } } },
              { name: 'care_critical', selector: { number: { min: 0, max: 100, mode: 'box', unit_of_measurement: '%' } } },
            ],
          },
        ],
        computeLabel: (s) => (labels[s.name] ? t(labels[s.name]) : s.name),
      };
    }

    setConfig(config) {
      const prevEntity = this._vacuums?.[this._activeIdx]?.entity;
      const list = [];
      const seen = new Set();
      const pushVac = (item, isTop = false) => {
        if (!item) return;
        const raw = typeof item === 'string' ? { entity: item } : item;
        const entity = String(raw.entity || '').trim();
        if (!entity.startsWith('vacuum.')) return;
        if (seen.has(entity)) {
          const existing = list.find((v) => v.entity === entity);
          if (existing) {
            if (isTop) {
              if (!existing.title && raw.title) existing.title = raw.title;
              if (!existing.map_entity && raw.map_entity) existing.map_entity = raw.map_entity;
              if (!existing.entities && raw.entities) existing.entities = raw.entities;
            } else {
              if (raw.title) existing.title = raw.title;
              if (raw.map_entity) existing.map_entity = raw.map_entity;
              if (raw.entities) existing.entities = raw.entities;
              if (raw.show_water_tank_draining !== undefined) existing.show_water_tank_draining = raw.show_water_tank_draining;
              if (raw.show_auto_water_refilling !== undefined) existing.show_auto_water_refilling = raw.show_auto_water_refilling;
            }
          }
          return;
        }
        seen.add(entity);
        list.push({
          entity,
          title: raw.title,
          map_entity: raw.map_entity,
          entities: raw.entities,
          show_water_tank_draining: raw.show_water_tank_draining,
          show_auto_water_refilling: raw.show_auto_water_refilling,
        });
      };
      if (config?.entity) {
        pushVac({
          entity: config.entity,
          title: config.title,
          map_entity: config.map_entity,
          entities: config.entities,
        }, true);
      }
      if (Array.isArray(config?.vacuums)) {
        for (const v of config.vacuums) pushVac(v, false);
      }
      if (config?.entity && Array.isArray(config?.vacuums)) {
        // Ensure top-level fallbacks apply if entity was listed in vacuums without overrides
        const topEntry = list.find((v) => v.entity === String(config.entity).trim());
        if (topEntry) {
          if (!topEntry.title && config.title) topEntry.title = config.title;
          if (!topEntry.map_entity && config.map_entity) topEntry.map_entity = config.map_entity;
          if (!topEntry.entities && config.entities) topEntry.entities = config.entities;
        }
      }
      if (!list.length) {
        throw new Error(tr(langOf(this._hass || haHass(), config), 'Set "entity" to your Dreame vacuum, e.g. entity: vacuum.my_robot'));
      }
      this._vacuums = list;
      const keepIdx = prevEntity ? list.findIndex((v) => v.entity === prevEntity) : -1;
      this._activeIdx = keepIdx >= 0 ? keepIdx : 0;
      this._config = { layout: 'auto', fullscreen: true, show_water_tank_draining: false, show_auto_water_refilling: false, care_warning: 20, care_critical: 10, default_target: 'all', ...config };
      this._lang = langOf(this._hass || haHass(), this._config);
      this._ui.target = this._ui.target || this._config.default_target;
      this._map = null;
      this._sig = null;
      this._shellKey = null;
      this._schedule();
    }

    set hass(hass) {
      const first = !this._hass;
      this._hass = hass;
      if (!this._config) return;
      if (!this._map || hass.entities !== this._regRef) this._discover();
      const lang = langOf(hass, this._config);
      const relang = lang !== this._lang;
      this._lang = lang;
      const sig = this._signature();
      if (first || relang || sig !== this._sig) {
        if (relang) this._shellKey = null; // the shell holds text too
        this._sig = sig;
        this._schedule();
      }
    }
    get hass() { return this._hass; }

    // HA sets preview=true while the dashboard is in edit mode (and in the card editor).
    // Full screen steps aside then, so the page scrolls and the Edit button is reachable.
    set preview(v) {
      const on = !!v;
      if (on === !!this._preview) return;
      this._preview = on;
      if (this._config) this._schedule();
    }
    get preview() { return !!this._preview; }

    getCardSize() { return 12; }
    getGridOptions() { return { columns: 'full', rows: 10, min_rows: 6, min_columns: 6 }; }

    connectedCallback() {
      const root = this.shadowRoot;
      root.addEventListener('click', this._onClick);
      root.addEventListener('change', this._onChange);
      root.addEventListener('input', this._onInput);
      root.addEventListener('pointerdown', this._onDown);
      root.addEventListener('pointermove', this._onMove);
      root.addEventListener('pointerup', this._onUp);
      root.addEventListener('pointercancel', this._onUp);
      root.addEventListener('pointerleave', this._onUp, true);
      root.addEventListener('wheel', this._onWheel, { passive: false });
      root.addEventListener('touchmove', this._onTouchMove, { passive: false });
      if (!this._ro) {
        this._ro = new ResizeObserver(() => {
          const w = this.clientWidth;
          if (w > 0) this._w = w;
          const rendered = this._shellKey ? this._shellKey.split(':')[0] : null;
          if (rendered !== this._layout()) this._schedule();
          else { this._syncSizeClasses(); this._applyFs(); this._fit(); this._positionPop(); }
        });
      }
      this._ro.observe(this);
      this._onWin = this._onWin || (() => { this._syncSizeClasses(); this._applyFs(); this._positionPop(); });
      // A held drive button must never outlive the page: stop if it is hidden, blurred or unloaded.
      this._onHide = this._onHide || (() => this._stopHold());
      document.addEventListener('visibilitychange', this._onHide);
      window.addEventListener('keydown', this._onKey);
      window.addEventListener('blur', this._onHide);
      window.addEventListener('pagehide', this._onHide);
      window.addEventListener('resize', this._onWin);
      window.visualViewport && window.visualViewport.addEventListener('resize', this._onWin);
      this._schedule();
      // HA lays out its header after the card connects, so measure again once it settles.
      this._hTimer = setTimeout(this._onWin, 400);
    }

    disconnectedCallback() {
      document.removeEventListener('visibilitychange', this._onHide);
      window.removeEventListener('keydown', this._onKey);
      window.removeEventListener('blur', this._onHide);
      window.removeEventListener('pagehide', this._onHide);
      window.removeEventListener('resize', this._onWin);
      window.visualViewport && window.visualViewport.removeEventListener('resize', this._onWin);
      clearTimeout(this._hTimer);
      this._unlockScroll();
      this._ro && this._ro.disconnect();
      this._sheetRO && this._sheetRO.disconnect();
      this._stopHold();
    }

    /* ---------- discovery ---------- */
    _discover() {
      const h = this._hass;
      const vac = this._activeVac;
      const vid = this._activeEntity;
      const obj = vid.split('.')[1];
      const reg = h.entities || {};
      this._regRef = h.entities;
      const dev = reg[vid]?.device_id;
      let ids = dev ? Object.keys(reg).filter((id) => reg[id].device_id === dev) : [];
      if (!ids.length) ids = Object.keys(h.states).filter((id) => (id.split('.')[1] || '').startsWith(obj + '_'));
      const map = {};
      for (const id of ids) {
        const [d, o] = id.split('.');
        const key = o.startsWith(obj + '_') ? o.slice(obj.length + 1) : (reg[id]?.translation_key || o);
        if (!map[`${d}.${key}`]) map[`${d}.${key}`] = id;
      }
      const overrides = vac?.entities || (this._activeIdx === 0 ? this._config.entities : null) || {};
      for (const [k, v] of Object.entries(overrides)) map[k] = v;
      this._map = map;
      const d = dev && h.devices ? h.devices[dev] : null;
      this._devName = d ? (d.name_by_user || d.name) : null;
      const camOverride = vac?.map_entity || (this._activeIdx === 0 ? this._config.map_entity : null);
      this._camId = camOverride || map['camera.map'] || null;
      const vacIds = (this._vacuums || []).map((v) => v.entity);
      this._tracked = [...new Set([...vacIds, vid, this._camId, ...Object.values(map)].filter(Boolean))];
    }

    _signature() {
      const s = this._hass.states;
      let out = '';
      for (const id of this._tracked || []) out += (s[id]?.last_updated || '-') + '|';
      return out;
    }

    /** UI text in the card's language. */
    _t(key, vars) { return tr(this._lang, key, vars); }

    /* ---------- state accessors ---------- */
    get _activeVac() { return this._vacuums?.[this._activeIdx] || this._vacuums?.[0] || null; }
    get _activeEntity() { return this._activeVac?.entity || this._config?.entity; }
    _optFlag(key) {
      const v = this._activeVac;
      return v && v[key] !== undefined ? v[key] : this._config?.[key];
    }
    _id(domain, key) { return this._map?.[`${domain}.${key}`]; }
    _st(domain, key) { const id = this._id(domain, key); return id ? this._hass.states[id] : undefined; }
    _live(domain, key) { const s = this._st(domain, key); return s && !OFF_STATES.includes(s.state) ? s : undefined; }
    get _v() { return this._hass?.states[this._activeEntity]; }
    get _a() { return this._v?.attributes || {}; }
    get _cam() { return this._camId ? this._hass.states[this._camId] : undefined; }

    _name(id) {
      const s = this._hass.states[id];
      let n = s?.attributes?.friendly_name || id;
      const dn = this._devName;
      if (dn && n.toLowerCase().startsWith(dn.toLowerCase())) n = n.slice(dn.length).trim();
      return human(n) || id;
    }
    _vacTitle(vac) {
      if (!vac) return '';
      if (vac.title) return vac.title;
      const reg = this._hass?.entities || {};
      const devId = reg[vac.entity]?.device_id;
      const dev = devId && this._hass?.devices ? this._hass.devices[devId] : null;
      if (dev) return dev.name_by_user || dev.name;
      const fn = this._hass?.states[vac.entity]?.attributes?.friendly_name || vac.entity;
      return fn.split(/\s{2,}/)[0];
    }
    _vacSummary(vac) {
      const so = this._hass?.states[vac.entity];
      const title = this._vacTitle(vac);
      if (!so) return { title, entity: vac.entity, dot: 'err', stateText: this._t('Unavailable'), battery: null, available: false };
      const a = so.attributes || {};
      const st = so.state;
      const vs = String(a.vacuum_state || '');
      const washingPaused = !!a.washing_paused || vs === 'washing_paused';
      const washing = !washingPaused && (!!a.washing || vs === 'washing');
      const running = st === 'cleaning' || st === 'returning' || (a.running && !a.paused);
      const paused = st === 'paused' || (!!a.paused && !running);
      let stateText = human(a.status) || this._fmt(so);
      if (washingPaused) stateText = this._t('Mop wash paused');
      else if (washing) stateText = this._t('Washing mops');
      let dot = '';
      if (st === 'error' || OFF_STATES.includes(st)) dot = 'err';
      else if (washingPaused) dot = 'warn';
      else if (running) dot = 'ok';
      else if (paused || st === 'returning') dot = 'warn';
      const battery = num(a.battery);
      return { title, entity: vac.entity, dot, stateText, battery, available: !OFF_STATES.includes(st) };
    }
    _title() {
      return this._vacTitle(this._activeVac);
    }

    _selectVacuum(idx) {
      if (!this._vacuums || idx < 0 || idx >= this._vacuums.length) return;
      this._ui.pop = null;
      this._popAnchor = null;
      if (idx === this._activeIdx) { this._schedule(); return; }
      this._stopHold();
      this._activeIdx = idx;
      this._ui.sel = [];
      this._ui.zone = null;
      this._ui.spot = null;
      this._ui.hist = 0;
      this._ui.room = null;
      this._map = null;
      this._nat = null;
      this._fitW = 0;
      this._fitH = 0;
      this._imgSrc = null;
      this._zoom = { s: 1, x: 0, y: 0 };
      this._shellKey = null;
      if (this._hass) {
        this._discover();
        this._sig = this._signature();
      }
      this._schedule();
    }

    _isNarrowTab() {
      return this._layout() === 'tablet' && (this.clientWidth || this._w || 1200) < 740;
    }

    _syncSizeClasses() {
      const card = this.shadowRoot?.querySelector('ha-card.dv');
      if (!card) return;
      const w = this.clientWidth || this._w || card.clientWidth || 0;
      const h = card.clientHeight || this.clientHeight || 0;
      card.classList.toggle('narrow-tab', this._layout() === 'tablet' && w > 0 && w < 740);
      card.classList.toggle('short', h > 0 && h < 720);
    }

    _layout() {
      const l = this._config?.layout || 'auto';
      if (l !== 'auto') return l;
      const w = this.clientWidth || this._w || 1200;
      if (w < 600) return 'phone';
      if (w < 1080) return 'tablet';
      return 'desktop';
    }

    _rooms() {
      const cam = this._cam?.attributes?.rooms;
      if (cam && typeof cam === 'object' && Object.keys(cam).length) {
        return Object.values(cam)
          .filter((r) => r.visibility !== 'Hidden')
          .map((r) => ({ id: Number(r.room_id ?? r.id), name: r.custom_name || r.name || this._t('Room {id}', { id: r.room_id }), x: r.x, y: r.y, x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 }));
      }
      const all = this._a.rooms;
      if (all && typeof all === 'object') {
        const list = all[this._a.selected_map] || Object.values(all)[0] || [];
        return list.map((r) => ({ id: Number(r.id), name: r.name }));
      }
      return [];
    }

    _status() {
      const v = this._v; const a = this._a;
      const st = v.state;
      const running = st === 'cleaning' || st === 'returning' || (a.running && !a.paused);
      const paused = st === 'paused' || (!!a.paused && !running);
      const err = st === 'error' || !!a.has_error && st === 'error';
      const ss = this._live('sensor', 'status');
      let text = ss ? this._fmt(ss) : (human(a.status) || this._fmt(v));
      const fl = this._dockFlags();
      if (fl.washingPaused) text = this._t('Mop wash paused');
      else if (fl.washing) text = this._t('Washing mops');
      const room = this._live('sensor', 'current_room')?.state;
      if ((running || paused) && room) text += ` · ${room}`;
      let dot = '';
      if (st === 'error') dot = 'err';
      else if (fl.washingPaused) dot = 'warn';
      else if (running) dot = 'ok';
      else if (paused || st === 'returning') dot = 'warn';
      return { running, paused, err, text, dot, state: st };
    }

    _select(key) {
      const s = this._live('select', key);
      if (!s) return null;
      return { id: s.entity_id, value: s.state, options: s.attributes.options || [], so: s };
    }

    /** Translated state text, using Home Assistant's own entity translations when available. */
    _fmt(stateObj, value) {
      const raw = value === undefined ? stateObj?.state : value;
      if (raw === undefined || raw === null) return '';
      let out = '';
      try { out = stateObj && this._hass.formatEntityState ? this._hass.formatEntityState(stateObj, raw) : ''; } catch (e) { out = ''; }
      if (!out || out === raw) out = human(raw);
      const opts = stateObj?.attributes?.options;
      if (/_suction_level$/.test(stateObj?.entity_id || '') && SUCTION_APP[raw] && Array.isArray(opts) && !opts.includes('max')) out = this._t(SUCTION_APP[raw]);
      return out;
    }

    /** Label for a select option: short form for compact buttons, otherwise translated. */
    _opt(stateObj, o, short = true) {
      const full = this._fmt(stateObj, o);
      const s = short && (SHORT[o] || SHORT[full]);  // suction keys are absent from SHORT on purpose
      return s ? this._t(`short|${s}`) : full;
    }

    /** Numeric sensor with its own unit, rounded for display. */
    _measure(key, attrFallback, unitFallback) {
      const s = this._live('sensor', key);
      let v = s ? num(s.state) : num(this._a[attrFallback]);
      if (v === null) return null;
      const unit = s ? (s.attributes.unit_of_measurement || '') : unitFallback;
      v = Math.abs(v) >= 10 ? Math.round(v) : Math.round(v * 10) / 10;
      return { v, unit, text: `${v.toLocaleString()}${unit ? ` ${unit}` : ''}` };
    }

    /* ---------- care ---------- */
    _consumables() {
      const a = this._a;
      const out = [];
      // The integration reports some parts as attributes even on models without them (an L20 Ultra
      // lists silver_ion_left but has no silver-ion module). It only creates a sensor for parts the
      // robot has, so when this robot has part sensors, list only the parts that have one.
      const hasSensors = Object.keys(this._map || {}).some((k) => k.startsWith('sensor.') && isPartLeft(k));
      for (const [k, v] of Object.entries(a)) {
        if (!isPartLeft(k)) continue;
        const key = k.slice(0, -5);
        if (hasSensors && !this._id('sensor', k)) continue;
        const p = num(v);
        if (p === null) continue;
        const sens = this._live('sensor', `${key}_time_left`);
        const tl = sens ? num(sens.state) : num(a[`${key}_time_left`]);
        const unit = sens?.attributes?.unit_of_measurement || (key === 'silver_ion' ? 'd' : 'h');
        out.push({ key, pct: clamp(p, 0, 100), timeLeft: tl, unit, name: CONS[key] ? this._t(CONS[key][0]) : human(key), icon: (CONS[key] || [0, 'mdi:wrench-outline'])[1] });
      }
      return out;
    }

    _notes(includeSnoozed = false) {
      const a = this._a;
      const warn = Number(this._config.care_warning ?? 20);
      const crit = Number(this._config.care_critical ?? 10);
      const notes = [];
      const faults = a.faults && typeof a.faults === 'object' ? Object.entries(a.faults) : [];
      for (const [code, text] of faults) {
        notes.push({ id: `fault_${code}`, level: 'crit', icon: 'mdi:alert-circle-outline', title: human(text), desc: this._t('Reported by the robot.'), action: this._id('button', 'clear_warning') ? { a: 'press', e: this._id('button', 'clear_warning'), label: this._t('Clear warning') } : null });
      }
      if (!faults.length && a.error && !/no error/i.test(String(a.error)) && this._v.state === 'error') {
        notes.push({ id: 'error', level: 'crit', icon: 'mdi:alert-circle-outline', title: human(a.error), desc: this._t('Reported by the robot.'), action: null });
      }
      for (const c of this._consumables()) {
        if (c.pct > warn) continue;
        const level = c.pct <= crit ? 'crit' : 'warn';
        const left = c.timeLeft !== null ? this._t(', about {n} {unit} left', { n: c.timeLeft, unit: c.unit }) : '';
        notes.push({ id: `cons_${c.key}`, level, icon: c.icon, title: this._t('{name} at {pct}%', { name: c.name, pct: c.pct }), desc: this._t(c.key === 'detergent' ? 'Refill the detergent cartridge soon{left}.' : 'Time to clean or replace{left}.', { left }), action: { a: 'reset', v: c.key, label: this._t(c.key === 'detergent' ? 'I refilled it' : 'Mark as done') } });
      }
      if (a.low_water_warning && !/no warning/i.test(String(a.low_water_warning))) {
        notes.push({ id: 'low_water', level: 'warn', icon: 'mdi:water-alert-outline', title: human(a.low_water_warning), desc: this._t('Check the clean water tank.'), action: null });
      }
      const tanks = [['dust_bag_status', 'Dust bag'], ['clean_water_tank_status', 'Clean water tank'], ['dirty_water_tank_status', 'Dirty water tank'], ['detergent_status', 'Detergent cartridge']];
      for (const [k, label] of tanks) {
        const v = a[k];
        if (v && !/^(installed|normal|idle|ok)$/i.test(String(v))) notes.push({ id: `tank_${k}`, level: 'warn', icon: 'mdi:home-alert-outline', title: this._t('{label}: {value}', { label: this._t(label), value: human(v) }), desc: this._t('Check the dock.'), action: null });
      }
      const now = Date.now();
      const ent = this._activeEntity;
      return includeSnoozed ? notes : notes.filter((n) => !((this._snooze[`${ent}:${n.id}`] > now) || (this._snooze[n.id] > now)));
    }

    _loadSnooze() { try { return JSON.parse(localStorage.getItem('dvpc-snooze') || '{}'); } catch (e) { return {}; } }
    _saveSnooze() { try { localStorage.setItem('dvpc-snooze', JSON.stringify(this._snooze)); } catch (e) { /* ignore */ } }

    /* ---------- map math ---------- */
    _calib() {
      const cp = this._cam?.attributes?.calibration_points;
      if (!Array.isArray(cp) || cp.length < 3) return null;
      const [p0, p1, p2] = cp;
      const dx1 = p1.vacuum.x - p0.vacuum.x, dy1 = p1.vacuum.y - p0.vacuum.y;
      const dx2 = p2.vacuum.x - p0.vacuum.x, dy2 = p2.vacuum.y - p0.vacuum.y;
      const det = dx1 * dy2 - dx2 * dy1;
      if (!det) return null;
      // Solve map = M * (vac - v0) + m0 using the two difference vectors.
      const mx1 = p1.map.x - p0.map.x, my1 = p1.map.y - p0.map.y;
      const mx2 = p2.map.x - p0.map.x, my2 = p2.map.y - p0.map.y;
      const a = (mx1 * dy2 - mx2 * dy1) / det, b = (mx2 * dx1 - mx1 * dx2) / det;
      const c = (my1 * dy2 - my2 * dy1) / det, d = (my2 * dx1 - my1 * dx2) / det;
      const idet = a * d - b * c;
      return {
        v2m: (x, y) => ({ x: p0.map.x + a * (x - p0.vacuum.x) + b * (y - p0.vacuum.y), y: p0.map.y + c * (x - p0.vacuum.x) + d * (y - p0.vacuum.y) }),
        m2v: (mx, my) => {
          const u = mx - p0.map.x, w = my - p0.map.y;
          return { x: p0.vacuum.x + (d * u - b * w) / idet, y: p0.vacuum.y + (-c * u + a * w) / idet };
        },
      };
    }

    _pctPos(x, y) {
      const cal = this._calib();
      if (!cal || !this._nat) return null;
      const m = cal.v2m(x, y);
      return { l: (m.x / this._nat.w) * 100, t: (m.y / this._nat.h) * 100 };
    }

    _evtToVac(ev) {
      const fit = this.shadowRoot.querySelector('[data-fit]');
      const cal = this._calib();
      if (!fit || !cal || !this._nat) return null;
      const r = fit.getBoundingClientRect();
      const px = ((ev.clientX - r.left) / r.width) * this._nat.w;
      const py = ((ev.clientY - r.top) / r.height) * this._nat.h;
      const v = cal.m2v(px, py);
      return { x: Math.round(v.x), y: Math.round(v.y), fx: (ev.clientX - r.left) / r.width, fy: (ev.clientY - r.top) / r.height };
    }

    _imgUrl() {
      const p = this._cam?.attributes?.entity_picture;
      if (!p) return null;
      return this._hass.hassUrl ? this._hass.hassUrl(p) : p;
    }

    _fit() {
      const root = this.shadowRoot;
      const box = root.querySelector('[data-map]');
      const fit = root.querySelector('[data-fit]');
      if (!box || !fit || !this._nat) return;
      const lay = this._layout();
      const top = box.querySelector('.map-top');
      const bot = box.querySelector('.map-bottom');
      const padT = lay === 'phone' ? (top && top.offsetHeight ? top.offsetHeight + 16 : 8) : (top ? top.offsetHeight + 20 : 12);
      const padB = lay === 'phone' ? 8 : (bot ? bot.offsetHeight + 20 : 12);
      const W = box.clientWidth - 24, H = box.clientHeight - padT - padB;
      if (W <= 0 || H <= 0) return;
      const s = Math.min(W / this._nat.w, H / this._nat.h);
      const w = this._nat.w * s, h = this._nat.h * s;
      fit.classList.add('ready');
      fit.style.width = `${w}px`;
      fit.style.height = `${h}px`;
      fit.style.left = `${(box.clientWidth - w) / 2}px`;
      fit.style.top = `${padT + (H - h) / 2}px`;
      // Keep the zoomed view on the same spot when the fitted size changes (resize, sheet height).
      const z = this._zoom;
      if (this._fitW && this._fitW !== w) { z.x *= w / this._fitW; z.y *= h / this._fitH; }
      this._fitW = w; this._fitH = h;
      this._applyZoom();
    }

    /* ---------- map zoom ---------- */
    _applyZoom() {
      const fit = this.shadowRoot.querySelector('[data-fit]');
      if (!fit) return;
      const z = this._zoom;
      const on = z.s > 1.001;
      fit.style.transform = on ? `translate(${z.x}px,${z.y}px) scale(${z.s})` : '';
      fit.style.setProperty('--dv-iz', on ? String(1 / z.s) : '1'); // keeps pills and markers their usual size
      fit.classList.toggle('zoomed', on);
      this._lockMap();
    }

    /** Takes one-finger gestures from the browser when they draw on the map (zone, spot). */
    _lockMap() {
      const fit = this.shadowRoot.querySelector('[data-fit]');
      if (fit) fit.classList.toggle('lock', this._ui.view === 'clean' && ['zone', 'spot'].includes(this._ui.target));
    }

    // A two-finger gesture on the map is a pinch: keep the browser from scrolling the page with it.
    _onTouchMove(ev) {
      if (ev.touches.length > 1 && ev.cancelable && ev.target.closest?.('[data-map]')) ev.preventDefault();
    }

    /** Zooms to scale s, keeping the screen point (cx, cy) over the same spot of the map. */
    _zoomAt(s, cx, cy, from = this._zoom) {
      const fit = this.shadowRoot.querySelector('[data-fit]');
      const box = this.shadowRoot.querySelector('[data-map]');
      if (!fit || !box || !this._nat) return;
      const r = box.getBoundingClientRect();
      const bx = r.left + fit.offsetLeft, by = r.top + fit.offsetTop; // fitted map's untransformed origin
      const w = fit.offsetWidth, h = fit.offsetHeight;
      s = clamp(s, 1, 8);
      // Map point under (cx, cy) at the starting zoom, in untransformed pixels.
      const mx = (cx - bx - from.x) / from.s, my = (cy - by - from.y) / from.s;
      this._zoom = { s, x: clamp(cx - bx - mx * s, w * (1 - s), 0), y: clamp(cy - by - my * s, h * (1 - s), 0) };
      this._applyZoom();
    }

    _panBy(dx, dy) {
      const fit = this.shadowRoot.querySelector('[data-fit]');
      if (!fit) return;
      const z = this._zoom;
      z.x = clamp(z.x + dx, fit.offsetWidth * (1 - z.s), 0);
      z.y = clamp(z.y + dy, fit.offsetHeight * (1 - z.s), 0);
      this._applyZoom();
    }

    _onWheel(ev) {
      // A trackpad pinch arrives here too, as ctrl + wheel. The controls on top of the map are left alone.
      if (!ev.target.closest('[data-map]') || ev.target.closest('.map-top > *, .map-bottom > *')) return;
      // At full view, scrolling down is left to the page so a scrollable layout still scrolls.
      if (this._zoom.s <= 1.001 && ev.deltaY > 0) return;
      ev.preventDefault();
      const step = ev.deltaMode === 1 ? ev.deltaY * 16 : ev.deltaY; // lines to pixels
      this._zoomAt(this._zoom.s * Math.exp(-step * 0.002), ev.clientX, ev.clientY);
    }

    /* ---------- render pipeline ---------- */
    _schedule() {
      if (this._raf) return;
      this._raf = requestAnimationFrame(() => { this._raf = null; this._render(); });
    }

    _render() {
      const root = this.shadowRoot;
      if (!this._config || !this._hass) return;
      if (!this._map) this._discover();
      const v = this._v;
      if (!v) {
        const sw = this._vacSwitch('inline');
        root.innerHTML = `<style>${CSS}</style><ha-card class="dv" style="--dv-h:auto;min-height:0"><div class="pad stack"><b>Dreame Vacuum Panel Card</b>${sw ? `<div>${sw}</div>` : ''}<p class="muted" style="margin:0">${this._t('Entity {id} not found.', { id: `<code>${esc(this._activeEntity)}</code>` })}</p></div><div data-r="pop"></div></ha-card>`;
        this._shellKey = null;
        this._renderRegions(true);
        this._positionPop();
        return;
      }
      const lay = this._layout();
      const view = this._ui.view;
      const key = `${lay}:${view}`;
      if (key !== this._shellKey) {
        this._shellKey = key;
        this._regions = {};
        this._zoom = { s: 1, x: 0, y: 0 }; // a new shell starts at full view
        this._pts.clear();
        this._pinch = null;
        this._pan = null;
        const h = this._config.height || 'calc(100dvh - var(--header-height, 56px) - 16px)';
        const accent = (this._config.accent_color ? `--dvpc-accent:${esc(this._config.accent_color)};` : '')
          + (this._config.border_radius !== undefined && this._config.border_radius !== '' ? `--dv-r:${esc(/^\d+(\.\d+)?$/.test(String(this._config.border_radius)) ? `${this._config.border_radius}px` : this._config.border_radius)};` : '');
        root.innerHTML = `<style>${CSS}</style><ha-card class="dv L-${lay}${this._fsGeo && this._fsWanted() ? ' fs' : ''}" style="--dv-h:${esc(h)};${accent}${this._fsGeo && this._fsWanted() ? `--dv-top:${this._fsGeo.top}px;--dv-left:${this._fsGeo.left}px;--dv-w:${this._fsGeo.width}px;` : ''}">${this._shell(lay, view)}</ha-card>`;
        const img = root.querySelector('[data-img]');
        if (img) {
          img.addEventListener('load', () => {
            this._nat = { w: img.naturalWidth, h: img.naturalHeight };
            this._sampleBg(img);
            this._fit();
            this._renderRegions(true);
          });
          img.addEventListener('error', () => { this._imgSrc = null; });
          this._imgSrc = null;
        }
        const sheet = root.querySelector('.sheet');
        this._sheetRO && this._sheetRO.disconnect();
        if (sheet) {
          this._sheetRO = new ResizeObserver(() => this._placeSheet());
          this._sheetRO.observe(sheet);
        }
      }
      this._syncSizeClasses();
      this._applyFs(false); // reuse cached geometry so a rebuilt shell is born in place
      this._renderRegions();
      const img = root.querySelector('[data-img]');
      const url = this._imgUrl();
      if (img && url && url !== this._imgSrc) { this._imgSrc = url; img.src = url; }
      const empty = root.querySelector('[data-empty]');
      if (empty) empty.hidden = !!url;
      this._placeSheet();
      this._fit();
      this._positionPop();
    }

    /* "App within an app": in a panel view the card leaves HA's flow and pins itself to the
       visible viewport (position:fixed), starting just below HA's header. The page scroller is
       locked while mounted, so there is no height maths to get wrong and nothing to scroll. */
    _scrollers() {
      const out = [];
      for (let n = this.parentElement || this.getRootNode().host; n; n = n.parentElement || (n.getRootNode && n.getRootNode().host)) {
        if (n === document.documentElement) { out.push(document.documentElement); continue; }
        const oy = getComputedStyle(n).overflowY;
        if (oy === 'auto' || oy === 'scroll' || oy === 'overlay') out.push(n);
      }
      return out;
    }

    _fsWanted() {
      const fs = this._config?.fullscreen;
      if (fs === false || this._preview) return false;
      for (let n = this.parentElement || this.getRootNode().host; n; n = n.parentElement || (n.getRootNode && n.getRootNode().host)) {
        if (/dialog|preview|hui-card-options|edit-mode/.test(n.localName)) return false;
      }
      if (fs === 'force') return true;
      for (let n = this.parentElement || this.getRootNode().host; n; n = n.parentElement || (n.getRootNode && n.getRootNode().host)) {
        if (n.localName === 'hui-panel-view') return true;
      }
      return false;
    }

    _unlockScroll() {
      if (!this._locked) return;
      this._locked.forEach((prev, el) => { el.style.overflow = prev; });
      this._locked = null;
    }

    _applyFs(measure = true) {
      const card = this.shadowRoot.querySelector('ha-card.dv');
      if (!card || !this.isConnected) return;
      const on = this._fsWanted();
      this.classList.toggle('fs', on);
      card.classList.toggle('fs', on);
      if (!on) { this._unlockScroll(); return; }
      this._locked = this._locked || new Map();
      this._scrollers().forEach((el) => {
        if (this._locked.has(el)) return;
        this._locked.set(el, el.style.overflow);
        el.scrollTop = 0;
        el.style.overflow = 'hidden';
      });
      if (measure || !this._fsGeo) {
        const r = this.getBoundingClientRect();
        this._fsGeo = { top: Math.max(0, r.top), left: r.left, width: r.width };
      }
      const g = this._fsGeo;
      card.style.setProperty('--dv-top', `${g.top}px`);
      card.style.setProperty('--dv-left', `${g.left}px`);
      card.style.setProperty('--dv-w', `${g.width}px`);
      const size = `${card.clientWidth}x${card.clientHeight}`;
      if (size !== this._fsSize) { this._fsSize = size; this._fit(); }
    }

    _placeSheet() {
      const root = this.shadowRoot;
      const sheet = root.querySelector('.sheet');
      const ph = root.querySelector('.ph');
      if (!sheet || !ph) return;
      if (this._ui.sheetOpen && this._collapsedSheetH) {
        ph.style.setProperty('--sheet-h', `${this._collapsedSheetH}px`);
        return;
      }
      const hgt = sheet.offsetHeight;
      const cap = Math.min(hgt + 8, Math.round((ph.clientHeight || 800) * 0.56));
      if (!this._ui.sheetOpen) this._collapsedSheetH = cap;
      ph.style.setProperty('--sheet-h', `${cap}px`);
      this._fit();
    }

    _positionPop() {
      const root = this.shadowRoot;
      const pop = root?.querySelector('.popover');
      const card = root?.querySelector('ha-card.dv');
      if (!pop || !card) return;
      const cr = card.getBoundingClientRect();
      if (!cr.width || !cr.height) return;
      const lay = this._layout();
      const v = this._ui.pop;
      // On phone, anchor below the top bar or phone header so it never covers the pills weirdly
      let anchor = this._popAnchor && this._popAnchor.isConnected ? this._popAnchor : null;
      if (!anchor) anchor = root.querySelector(`[data-a="pop"][data-v="${v}"]`);
      if (anchor && !anchor.offsetParent && anchor.getBoundingClientRect().width === 0) anchor = null;
      pop.style.left = '';
      pop.style.right = '';
      pop.style.top = '';
      pop.style.bottom = '';
      if (!anchor) {
        pop.style.top = '70px';
        pop.style.right = '14px';
        pop.style.maxHeight = `${Math.max(160, cr.height - 86)}px`;
        return;
      }
      const ar = anchor.getBoundingClientRect();
      const popW = Math.min(pop.offsetWidth || 320, cr.width - 24);
      const inRail = lay === 'desktop' && anchor.closest('.rail');
      let left;
      if (inRail) {
        left = ar.right - cr.left + 10;
      } else {
        left = ar.right - cr.left - popW;
      }
      left = clamp(left, 12, Math.max(12, cr.width - popW - 12));
      const spaceBelow = cr.bottom - ar.bottom - 16;
      const spaceAbove = ar.top - cr.top - 16;
      if (inRail) {
        const top = clamp(ar.top - cr.top, 12, Math.max(12, cr.height - 200));
        pop.style.top = `${Math.round(top)}px`;
        pop.style.maxHeight = `${Math.max(160, Math.round(cr.height - top - 16))}px`;
      } else if (spaceBelow >= 220 || spaceBelow >= spaceAbove) {
        const top = ar.bottom - cr.top + 8;
        pop.style.top = `${Math.round(top)}px`;
        pop.style.maxHeight = `${Math.max(140, Math.round(cr.height - top - 16))}px`;
      } else {
        const bottom = cr.bottom - ar.top + 8;
        pop.style.bottom = `${Math.round(bottom)}px`;
        pop.style.maxHeight = `${Math.max(140, Math.round(cr.height - bottom - 16))}px`;
      }
      pop.style.left = `${Math.round(left)}px`;
    }

    _sampleBg(img) {
      try {
        const c = document.createElement('canvas');
        c.width = 1; c.height = 1;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, 1, 1, 0, 0, 1, 1);
        const [r, g, b, al] = ctx.getImageData(0, 0, 1, 1).data;
        if (al > 200) this.shadowRoot.querySelector('ha-card')?.style.setProperty('--dv-mapbg', `rgb(${r},${g},${b})`);
      } catch (e) { /* cross-origin or not ready */ }
    }

    _renderRegions(force = false) {
      const root = this.shadowRoot;
      root.querySelectorAll('[data-r]').forEach((el) => {
        const name = el.getAttribute('data-r');
        const html = this._region(name);
        if (force || this._regions[name] !== html) {
          const sc = el.querySelector('.chips');
          const left = sc ? sc.scrollLeft : 0;
          const scrollTop = el.scrollTop;
          const keep = {};
          el.querySelectorAll('[data-keep]').forEach((k) => { keep[k.dataset.keep] = k.scrollTop; });
          el.innerHTML = html;
          el.querySelectorAll('[data-keep]').forEach((k) => { if (keep[k.dataset.keep]) k.scrollTop = keep[k.dataset.keep]; });
          this._regions[name] = html;
          const sc2 = el.querySelector('.chips');
          if (sc2) sc2.scrollLeft = left;
          if (scrollTop) el.scrollTop = scrollTop;
        }
      });
      const ov = root.querySelector('[data-r="overlay"]');
      if (ov) ov.className = `ov ${this._ui.view === 'clean' ? this._ui.target : ''}`;
      this._lockMap();
    }

    /* ---------- shells ---------- */
    _mapShell(withChrome = true) {
      return `<section class="panel mapbox" aria-label="${this._t('Map')}"><div class="map" data-map>
        <div class="map-empty" data-empty hidden>${this._t('No map yet. Check the map camera entity (camera.*_map).')}</div>
        <div class="fit" data-fit><img data-img alt="${this._t('Vacuum map')}" draggable="false"><div class="ov" data-r="overlay"></div></div>
        ${withChrome ? '<div class="map-top" data-r="maptop"></div><div class="map-bottom" data-r="mapbottom"></div>' : ''}
      </div></section>`;
    }

    _shell(lay, view) {
      if (lay === 'desktop') {
        if (view === 'clean') {
          return `<div class="desk"><nav class="panel rail" data-r="nav" aria-label="${this._t('Vacuum sections')}"></nav>
            <div class="col"><section class="panel" data-r="status"></section>${this._mapShell()}</div>
            <div class="col scroll"><section class="panel pad" data-r="cleaning"></section><section class="panel pad" data-r="dock"></section></div>
            <div data-r="pop"></div></div>`;
        }
        if (view === 'remote') {
          return `<div class="desk rm"><nav class="panel rail" data-r="nav" aria-label="${this._t('Vacuum sections')}"></nav>
            <div class="col">${this._mapShell(false)}</div><div class="col scroll"><section class="panel pad" data-r="view"></section></div><div data-r="pop"></div></div>`;
        }
        return `<div class="desk v"><nav class="panel rail" data-r="nav" aria-label="${this._t('Vacuum sections')}"></nav><div class="view" data-r="view"></div><div data-r="pop"></div></div>`;
      }
      if (lay === 'tablet') {
        if (view === 'clean') {
          return `<div class="tab"><div class="tab-scroll">
            <section class="panel" data-r="status"></section>
            <div class="tab-map">${this._mapShell().replace('class="panel mapbox"', 'class="panel mapbox" style="height:100%"')}</div>
            <div class="tab-grid"><section class="panel pad" data-r="cleaning"></section><div class="stack"><section class="panel pad" data-r="dock"></section><div data-r="carebanner"></div></div></div>
            </div><nav class="tabs" data-r="nav" aria-label="${this._t('Vacuum sections')}"></nav><div data-r="pop"></div></div>`;
        }
        if (view === 'remote') {
          return `<div class="tab"><div class="tab-scroll tab-remote"><div class="tab-map">${this._mapShell(false).replace('class="panel mapbox"', 'class="panel mapbox" style="height:100%"')}</div><section class="panel pad" data-r="view"></section></div><nav class="tabs" data-r="nav"></nav><div data-r="pop"></div></div>`;
        }
        return `<div class="tab"><div class="tab-scroll" data-r="view"></div><nav class="tabs" data-r="nav" aria-label="${this._t('Vacuum sections')}"></nav><div data-r="pop"></div></div>`;
      }
      // phone
      if (view === 'clean') {
        return `<div class="ph">${this._mapShell(false).replace('class="panel mapbox"', 'class="mapbox" style="position:absolute;inset:0;border:0;border-radius:0"').replace('</div></section>', '<div class="map-top" data-r="maptop"></div></div></section>')}
          <div class="ph-top" data-r="phtop"></div><div data-r="toast"></div>
          <section class="sheet" data-r="sheet" aria-label="${this._t('Controls')}"></section><div data-r="pop"></div></div>`;
      }
      return `<div class="ph v"><header class="ph-head" data-r="phhead"></header><div class="view" data-r="view"></div><div data-r="pop"></div></div>`;
    }

    /* ---------- regions ---------- */
    _region(name) {
      switch (name) {
        case 'nav': return this._nav();
        case 'status': return this._statusBlock();
        case 'cleaning': return this._cleaningBlock();
        case 'dock': return this._dockBlock(false);
        case 'carebanner': return this._careBanner();
        case 'overlay': return this._overlay();
        case 'maptop': return this._mapTop();
        case 'mapbottom': return this._mapBottom();
        case 'pop': return this._pop();
        case 'phtop': return this._phoneTop();
        case 'toast': return this._toast();
        case 'sheet': return this._sheet();
        case 'phhead': return this._phoneHead();
        case 'view': return this._viewBody();
        default: return '';
      }
    }

    _views() {
      return [
        ['clean', 'Clean', 'mdi:robot-vacuum'],
        ['care', 'Dock & care', 'mdi:home-lightning-bolt-outline'],
        ['settings', 'Settings', 'mdi:tune-variant'],
        ['history', 'History', 'mdi:history'],
        ['remote', 'Remote', 'mdi:gamepad-variant-outline'],
      ].map(([id, label, icon]) => [id, this._t(label), icon]);
    }

    _nav() {
      const n = this._notes().length;
      const lay = this._layout();
      const items = this._views().map(([id, label, icon]) => {
        const on = this._ui.view === id;
        const badge = id === 'care' && n ? `<span class="badge">${n}</span>` : '';
        return `<button class="${on ? 'on' : ''}" data-a="view" data-v="${id}" ${on ? 'aria-current="page"' : ''}>${ic(icon)}<span>${label}</span>${badge}</button>`;
      }).join('');
      const ha = this._haNav();
      if (lay === 'desktop') {
        const multi = (this._vacuums?.length || 0) > 1;
        const cur = multi ? this._vacSummary(this._activeVac) : null;
        const me = multi
          ? `<button class="me-btn ${this._ui.pop === 'vac' ? 'on' : ''}" data-a="pop" data-v="vac" aria-label="${this._t('Switch vacuum')}" title="${esc(this._title())}">${ic('mdi:robot-vacuum')}<span class="dot ${cur.dot}"></span></button>`
          : `<div class="me" title="${esc(this._title())}">${ic('mdi:robot-vacuum')}</div>`;
        return `${ha ? `<div class="hanav">${ha}</div>` : ''}${me}${items}`;
      }
      return ha ? `<div class="hanav">${ha}</div>${items}` : items;
    }

    _vacSwitch(mode = 'inline') {
      if ((this._vacuums?.length || 0) <= 1) return '';
      const cur = this._vacSummary(this._activeVac);
      if (mode === 'compact') {
        return `<button class="vbtn sm ${this._ui.pop === 'vac' ? 'on' : ''}" data-a="pop" data-v="vac" aria-label="${this._t('Switch vacuum')}" title="${esc(cur.title)}"><span class="dot ${cur.dot}"></span><span class="ell">${esc(cur.title)}</span>${ic('mdi:chevron-down')}</button>`;
      }
      if (this._vacuums.length <= 3 && !this._isNarrowTab()) {
        return `<div class="vseg" role="group" aria-label="${this._t('Switch vacuum')}">${this._vacuums.map((vac, i) => {
          const s = this._vacSummary(vac);
          const on = i === this._activeIdx;
          return `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-a="vac" data-v="${i}" title="${esc(s.stateText)}"><span class="dot ${s.dot}"></span><span class="ell">${esc(s.title)}</span></button>`;
        }).join('')}</div>`;
      }
      return `<button class="vbtn ${this._ui.pop === 'vac' ? 'on' : ''}" data-a="pop" data-v="vac" aria-label="${this._t('Switch vacuum')}" title="${esc(cur.title)}"><span class="dot ${cur.dot}"></span><span class="ell">${esc(cur.title)}</span>${ic('mdi:chevron-down')}</button>`;
    }

    // Back / HA-menu buttons for kiosk mode (HA header hidden). Shared by every layout.
    _haNav(cls = 'hab') {
      const c = this._config;
      return `${c.show_back ? `<button class="${cls}" data-a="nav" data-v="back" aria-label="${this._t('Back')}">${ic('mdi:arrow-left')}</button>` : ''}${c.show_menu ? `<button class="${cls}" data-a="nav" data-v="menu" aria-label="${this._t('Open Home Assistant menu')}">${ic('mdi:menu')}</button>` : ''}`;
    }

    _battery() {
      const b = num(this._a.battery ?? this._live('sensor', 'battery_level')?.state);
      if (b === null) return { v: null, icon: 'mdi:battery-unknown' };
      const step = clamp(Math.round(b / 10) * 10, 0, 100);
      const charging = this._a.charging || this._v.state === 'docked' && b < 100;
      const icon = step === 100 ? 'mdi:battery' : step === 0 ? 'mdi:battery-outline' : `mdi:battery${charging ? '-charging' : ''}-${step}`;
      return { v: b, icon };
    }

    _runButton(cls = 'btn pri', extra = '') {
      const s = this._status();
      const u = this._ui;
      let label, icon = 'mdi:play', dis = false;
      if (s.running) { label = 'Pause'; icon = 'mdi:pause'; }
      else if (s.paused) { label = 'Resume'; }
      else {
        const n = u.sel.length;
        if (u.target === 'rooms') { label = n ? (n === 1 ? 'Clean {n} room' : 'Clean {n} rooms') : 'Pick rooms'; dis = !n; }
        else if (u.target === 'zone') { label = u.zone ? 'Clean zone' : 'Draw a zone'; dis = !u.zone; }
        else if (u.target === 'spot') { label = u.spot ? 'Spot clean' : 'Tap the map'; dis = !u.spot; }
        else label = 'Clean all';
      }
      return `<button class="${cls}" data-a="run" ${dis ? 'disabled' : ''} ${extra}>${ic(icon)}${this._t(label, { n: u.sel.length })}</button>`;
    }

    /** Care alerts bell, the same one the phone layout shows. */
    _bell(cls = 'ibtn') {
      const n = this._notes().length;
      return `<button class="${cls} ${this._ui.pop === 'care' ? 'on' : ''}" data-a="pop" data-v="care" aria-label="${this._t('Care alerts')}${n ? this._t(', {n} new', { n }) : ''}" title="${this._t('Care alerts')}">${ic('mdi:bell-outline')}${n ? `<span class="badge">${n}</span>` : ''}</button>`;
    }

    _statusBlock() {
      const s = this._status();
      const a = this._a;
      const bat = this._battery();
      const prog = num(a.cleaning_progress);
      const area = this._measure('cleaned_area', 'cleaned_area', 'm²');
      const time = this._measure('cleaning_time', 'cleaning_time', 'min');
      const showProg = (s.running || s.paused) && prog !== null;
      const multi = (this._vacuums?.length || 0) > 1;
      const titleEl = multi ? this._vacSwitch('inline') : `<h1 class="h" style="font-size:22px">${esc(this._title())}</h1>`;
      return `<div class="st">
        <div class="stack-s grow">
          <div class="rowf" style="flex-wrap:wrap;gap:6px 14px">
            ${titleEl}
            <span class="state"><span class="dot ${s.dot}"></span>${esc(s.text)}</span>
          </div>
          ${showProg ? `<div class="rowf"><div class="bar grow"><i style="width:${clamp(prog, 0, 100)}%"></i></div><span class="small" style="font-variant-numeric:tabular-nums">${prog}%</span></div>` : ''}
          <div class="meta">
            ${bat.v !== null ? `<span>${ic(bat.icon)}<b>${bat.v}%</b> ${this._t('battery')}</span>` : ''}
            ${area ? `<span>${ic('mdi:texture-box')}<b>${esc(area.text)}</b> ${this._t(s.running || s.paused ? 'cleaned' : 'last run')}</span>` : ''}
            ${time ? `<span>${ic('mdi:timer-outline')}<b>${esc(time.text)}</b></span>` : ''}
          </div>
        </div>
        <div class="rowf" style="gap:4px">
          ${this._bell()}
          <button class="ibtn" data-a="svc" data-v="locate" aria-label="${this._t('Locate robot')}" title="${this._t('Locate')}">${ic('mdi:map-marker-radius-outline')}</button>
          <button class="ibtn" data-a="svc" data-v="return_to_base" aria-label="${this._t('Send to dock')}" title="${this._t('Send to dock')}">${ic('mdi:home-import-outline')}</button>
          <button class="ibtn" data-a="svc" data-v="stop" aria-label="${this._t('Stop')}" title="${this._t('Stop')}">${ic('mdi:stop')}</button>
          ${this._runButton('btn pri', 'style="min-width:132px;margin-left:4px"')}
        </div>
      </div>`;
    }

    _seg(sel, opts = {}) {
      if (!sel || !sel.options.length) return '';
      const label = opts.label ? `<span class="lbl">${esc(opts.label)}</span>` : '';
      if (sel.options.length > (opts.max || 4)) {
        return `<div class="stack-s">${label}<select class="sel" data-a="optsel" data-e="${sel.id}" aria-label="${esc(opts.label || '')}">${sel.options.map((o) => `<option value="${esc(o)}" ${o === sel.value ? 'selected' : ''}>${esc(this._opt(sel.so, o, false))}</option>`).join('')}</select></div>`;
      }
      const btns = sel.options.map((o) => {
        const on = o === sel.value;
        const icon = opts.icons && MODE_ICON[o] ? ic(MODE_ICON[o]) : '';
        return `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-a="opt" data-e="${sel.id}" data-v="${esc(o)}" title="${esc(this._opt(sel.so, o, false))}" ${opts.icons ? 'style="min-height:58px"' : ''}>${icon}${esc(this._opt(sel.so, o))}</button>`;
      }).join('');
      return `<div class="stack-s">${label}<div class="seg ${opts.dis ? 'dis' : ''}" role="group" aria-label="${esc(opts.label || '')}">${btns}</div></div>`;
    }

    _switchRow(key, title, sub, icon) {
      const s = this._live('switch', key);
      if (!s) return '';
      const on = s.state === 'on';
      return `<div class="rowf" style="min-height:48px">${icon ? ic(icon, 'style="color:var(--dv-text2)"') : ''}<div class="grow"><div style="font-size:14px;font-weight:500">${esc(title)}</div>${sub ? `<div class="xs muted">${esc(sub)}</div>` : ''}</div>
        <button class="sw" role="switch" aria-checked="${on}" aria-label="${esc(title)}" data-a="toggle" data-e="${s.entity_id}"></button></div>`;
    }

    /** Wetness slider (1-32) split into thirds named like the select it replaces. */
    _wet() {
      const st = this._live('number', 'wetness_level');
      if (!st) return null;
      const min = Number(st.attributes.min ?? 1), max = Number(st.attributes.max ?? 32);
      const v = Number(st.state);
      const std = min === 1 && max === 32;
      const tops = std ? WET_TOPS : [min + Math.ceil((max - min + 1) / 3) - 1, min + Math.ceil(2 * (max - min + 1) / 3) - 1];
      const third = v <= tops[0] ? 0 : v <= tops[1] ? 1 : 2;
      const sizes = [tops[0] - min + 1, tops[1] - tops[0], max - tops[1]];
      // The robot decides where the level bands start (observed: not exact thirds), so prefer
      // the humidity select, which the integration derives from the same value.
      const hs = this._live('select', 'mop_pad_humidity');
      const idx = hs ? ['slightly_dry', 'moist', 'wet'].indexOf(hs.state) : -1;
      const band = idx >= 0 ? idx : third;
      return { id: st.entity_id, v, min, max, step: st.attributes.step ?? 1, third: band, name: this._t(WET_NAMES[band]), sizes };
    }

    _wetControl(dis) {
      const w = this._wet();
      if (!w) return '';
      return `<div class="stack-s"><div class="between"><span class="lbl">${this._t('Wetness')}</span><span class="small muted">${esc(w.name)} · ${w.v}</span></div>
        <div class="${dis ? 'dis' : ''}" style="${dis ? 'opacity:.5;pointer-events:none' : ''}"><input class="wet" type="range" min="${w.min}" max="${w.max}" step="${w.step}" value="${w.v}" data-a="num" data-e="${w.id}" aria-label="${this._t('Wetness')}" aria-valuetext="${esc(w.name)}" ${dis ? 'disabled' : ''}>
        <div class="thirds">${WET_SHORT.map((n, i) => `<span class="${i === w.third ? 'on' : ''}" style="flex:${w.sizes[i]} 1 0">${this._t(n)}</span>`).join('')}</div></div></div>`;
    }

    _cleaningControls() {
      const genius = this._select('cleangenius');
      const geniusOn = genius && !/^off$/i.test(genius.value);
      const custom = this._live('switch', 'customized_cleaning')?.state === 'on';
      const manualDis = geniusOn || custom;
      const parts = [];
      const toggles = [];
      if (genius) toggles.push(this._seg(genius, { label: 'CleanGenius' }));
      const cust = this._switchRow('customized_cleaning', this._t('Per-room settings'), this._t('Use each room’s saved preferences'), 'mdi:view-grid-outline');
      if (cust) toggles.push(cust);
      if (toggles.length) parts.push(`<div class="stack-s">${toggles.join('')}</div>`);
      parts.push(this._seg(this._select('cleaning_mode'), { label: this._t('Mode'), icons: true }));
      parts.push(this._seg(this._select('suction_level'), { label: this._t('Suction'), dis: manualDis }));
      parts.push(this._wetControl(manualDis) || this._seg(this._select('mop_pad_humidity') || this._select('water_volume'), { label: this._t(this._select('mop_pad_humidity') ? 'Mop humidity' : 'Water volume'), dis: manualDis }));
      parts.push(this._seg(this._select('cleaning_route'), { label: this._t('Route'), dis: manualDis }));
      if (this._ui.target !== 'all') {
        parts.push(`<div class="stack-s"><span class="lbl">${this._t('Passes')}</span><div class="seg" role="group" aria-label="${this._t('Passes')}">${[1, 2, 3].map((p) => `<button class="${this._ui.passes === p ? 'on' : ''}" aria-pressed="${this._ui.passes === p}" data-a="passes" data-v="${p}">${p}×</button>`).join('')}</div></div>`);
      }
      if (manualDis) parts.push(`<div class="xs muted">${this._t(geniusOn ? 'CleanGenius is choosing suction, water and route.' : 'Per-room settings are on, so each room uses its own settings.')}</div>`);
      return parts.filter(Boolean).join('');
    }

    _scopeText() {
      const u = this._ui;
      const rooms = this._rooms();
      if (u.target === 'rooms') return this._t('{n} of {total} rooms', { n: u.sel.length, total: rooms.length });
      if (u.target === 'zone') return this._t(u.zone ? '1 zone' : 'No zone yet');
      if (u.target === 'spot') return this._t(u.spot ? '1 spot' : 'No spot yet');
      return this._t('Whole map');
    }

    _cleaningBlock() {
      return `<div class="stack" style="gap:16px"><div class="between"><h2 class="h">${this._t('Cleaning')}</h2><span class="small muted">${esc(this._scopeText())}</span></div>${this._cleaningControls()}</div>`;
    }

    /* On Beep-0 the `washing` attribute stays false during a mop wash; the reliable signal is the
       `vacuum_state` attribute (washing / washing_paused), while HA's own state reads cleaning / paused. */
    _dockFlags() {
      const a = this._a;
      const vs = String(a.vacuum_state || '');
      const washingPaused = !!a.washing_paused || vs === 'washing_paused';
      const washing = !washingPaused && (!!a.washing || vs === 'washing');
      const drying = !!a.drying || vs === 'drying';
      return { washing, washingPaused, drying, busy: washing || washingPaused || drying };
    }

    _dockState() {
      const a = this._a;
      const f = this._dockFlags();
      if (f.washingPaused) return this._t('Mop wash paused');
      if (f.washing) return this._t('Washing mops');
      if (f.drying) {
        const left = num(a.drying_left ?? this._live('sensor', 'drying_left')?.state);
        return `${this._t('Drying mops')}${left ? ` · ${this._t('{n} min left', { n: left })}` : ''}`;
      }
      const ae = this._live('sensor', 'auto_empty_status');
      if (ae && !/idle/i.test(ae.state)) return this._fmt(ae);
      if (!ae && a.auto_empty_status && !/idle/i.test(a.auto_empty_status)) return human(a.auto_empty_status);
      const base = this._live('sensor', 'self_wash_base_status');
      if (base && !/idle/i.test(base.state)) return this._fmt(base);
      return this._t(a.docked || this._v.state === 'docked' ? 'Ready · robot docked' : 'Ready');
    }

    _levels() {
      const a = this._a;
      const lv = [];
      const item = (cls, icon, label, value) => lv.push(`<div class="lv ${cls}">${ic(icon)}<span><span class="muted">${this._t(label)}</span><b>${esc(value)}</b></span></div>`);
      const tank = (k, label, icon) => {
        const v = a[k];
        if (v === undefined) return;
        const ok = /^(installed|normal|ok)$/i.test(String(v));
        item(ok ? '' : 'warn', icon, label, ok ? 'OK' : human(v));
      };
      if (a.low_water_warning && !/no warning/i.test(a.low_water_warning)) item('warn', 'mdi:water-alert-outline', 'Clean water', human(a.low_water_warning));
      else tank('clean_water_tank_status', 'Clean water', 'mdi:water-outline');
      tank('dirty_water_tank_status', 'Dirty water', 'mdi:cup-water');
      tank('dust_bag_status', 'Dust bag', 'mdi:delete-outline');
      const det = num(a.detergent_left);
      if (det !== null) item(det <= (this._config.care_warning ?? 20) ? 'warn' : '', 'mdi:bottle-tonic-outline', 'Detergent', `${det}%`);
      return lv.length ? `<div class="levels n${lv.length}">${lv.join('')}</div>` : '';
    }

    _dockActions() {
      const a = this._a;
      const acts = [];
      const empty = this._id('button', 'start_auto_empty');
      if (empty) {
        const busy = a.auto_empty_status && !/idle/i.test(a.auto_empty_status);
        acts.push(`<button class="tile ${busy ? 'on' : ''}" data-a="press" data-e="${empty}" ${busy ? 'disabled' : ''}>${ic('mdi:delete-empty-outline')}${this._t(busy ? 'Emptying…' : 'Empty bin')}</button>`);
      }
      const wash = this._id('button', 'self_clean') || this._id('button', 'start_washing');
      const fl = this._dockFlags();
      if (wash) acts.push(`<button class="tile ${fl.washing || fl.washingPaused ? 'on' : ''}" data-a="press" data-e="${wash}" aria-pressed="${fl.washing || fl.washingPaused}">${ic('mdi:water-sync')}${this._t(fl.washingPaused ? 'Resume wash' : fl.washing ? 'Pause wash' : 'Wash mops')}</button>`);
      const dry = this._id('button', 'manual_drying') || this._id('button', 'start_drying');
      if (dry) acts.push(`<button class="tile ${a.drying ? 'on' : ''}" data-a="press" data-e="${a.drying && this._id('button', 'stop_drying') ? this._id('button', 'stop_drying') : dry}" aria-pressed="${!!a.drying}">${ic('mdi:heat-wave')}${this._t(a.drying ? 'Stop drying' : 'Dry mops')}</button>`);
      // Pause/Resume is one toggle button, so a running or paused wash gets its own clear Stop.
      // vacuum.stop ends the wash task (confirmed on Beep-0); the tile only toggles pause.
      const stopWash = fl.washing || fl.washingPaused
        ? `<button class="btn stopwash" data-a="svc" data-v="stop" style="width:100%;margin-bottom:10px">${ic('mdi:stop-circle-outline')}${this._t('Stop wash')}</button>` : '';
      return acts.length ? `${stopWash}<div class="grid3">${acts.join('')}</div>` : stopWash;
    }

    _dockBlock(phone, inSheet = false) {
      const a = this._a;
      const prog = a.drying ? num(a.drying_progress) : null;
      return `<div class="stack" style="gap:14px">
        <div class="between"><div class="grow"><h2 class="h">${this._t('Dock')}</h2><div class="small muted" style="margin-top:2px">${esc(this._dockState())}</div></div>
          ${this._ui.view === 'care' ? '' : `<button class="${phone ? 'btn sm' : 'link'}" data-a="view" data-v="care">${esc(this._t('Dock & care'))}</button>`}</div>
        ${prog !== null ? `<div class="bar"><i style="width:${clamp(prog, 0, 100)}%"></i></div>` : ''}
        ${this._levels()}
        ${this._dockActions()}
        ${phone && !inSheet ? `<button class="btn" data-a="svc" data-v="return_to_base">${ic('mdi:home-import-outline')}${this._t('Send robot to dock')}</button>` : ''}
      </div>`;
    }

    _careBanner() {
      const notes = this._notes();
      if (!notes.length) return '';
      const n = notes[0];
      return `<button class="alert ${n.level === 'crit' ? 'crit' : ''}" data-a="pop" data-v="care">${ic(n.icon, `style="color:var(${n.level === 'crit' ? '--dv-errt' : '--dv-warnt'})"`)}
        <span class="grow"><b style="font-weight:500;font-size:14px;display:block">${esc(n.title)}</b><span class="xs muted">${notes.length > 1 ? this._t(notes.length === 2 ? '+{n} more care alert' : '+{n} more care alerts', { n: notes.length - 1 }) : esc(n.desc)}</span></span>${ic('mdi:chevron-right')}</button>`;
    }

    _targets(cls = '') {
      const t = this._ui.target;
      const opts = [['all', 'target|All rooms'], ['rooms', 'Rooms'], ['zone', 'Zone'], ['spot', 'Spot']];
      return `<div class="seg ${cls}" role="group" aria-label="${this._t('What to clean')}">${opts.map(([id, l]) => `<button class="${t === id ? 'on' : ''}" aria-pressed="${t === id}" data-a="target" data-v="${id}" style="font-size:14px">${this._t(l)}</button>`).join('')}</div>`;
    }

    _chips(wrap) {
      const sel = this._ui.sel;
      const rooms = this._rooms();
      if (!rooms.length) return `<span class="small muted">${this._t('No rooms found on this map.')}</span>`;
      return `<div class="chips ${wrap ? 'wrap' : ''}">${rooms.map((r) => {
        const i = sel.indexOf(r.id);
        return `<button class="chip ${i >= 0 ? 'on' : ''}" aria-pressed="${i >= 0}" data-a="room" data-v="${r.id}">${i >= 0 ? `${i + 1} · ` : ''}${esc(r.name)}</button>`;
      }).join('')}</div>`;
    }

    _hint() {
      const u = this._ui;
      const clear = `<button data-a="clearsel">${this._t('Clear')}</button>`;
      if (u.target === 'all') return this._t('Cleans every room on this map');
      if (u.target === 'zone') {
        if (!u.zone) return this._t('Drag on the map to draw a zone');
        const w = Math.abs(u.zone[2] - u.zone[0]) / 1000, h = Math.abs(u.zone[3] - u.zone[1]) / 1000;
        return `${this._t('Zone {size}', { size: this._dim(w, h) })}${clear}`;
      }
      if (u.target === 'spot') return u.spot ? `${this._t('Spot placed · tap elsewhere to move it')}${clear}` : this._t('Tap the map to place a spot');
      return '';
    }

    _mapTop() {
      const sm = this._select('selected_map');
      let floor = '';
      if (sm && sm.options.length > 1) floor = `<label class="mpill">${ic('mdi:layers-outline')}<select data-a="optsel" data-e="${sm.id}" aria-label="${this._t('Floor')}">${sm.options.map((o) => `<option ${o === sm.value ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
      else if (this._a.selected_map) floor = `<span class="mpill">${ic('mdi:layers-outline')}${esc(this._a.selected_map)}</span>`;
      return `${floor}<span></span>`;
    }

    _mapBottom() {
      const u = this._ui;
      const chips = u.target === 'rooms' ? `<div style="max-width:min(780px,100%)">${this._chips(true)}</div>` : `<span class="hint">${this._hint()}</span>`;
      return `${chips}${this._targets('float')}`;
    }

    _overlay() {
      if (this._ui.view !== 'clean' || !this._nat || !this._calib()) return '';
      const u = this._ui;
      let html = '';
      if (u.target === 'rooms') {
        const rooms = this._rooms();
        u.sel.forEach((id, i) => {
          const r = rooms.find((x) => x.id === id);
          if (!r || r.x === undefined) return;
          const p = this._pctPos(r.x, r.y);
          html += `<button class="pill" style="left:${p.l}%;top:${p.t}%" data-a="room" data-v="${r.id}" aria-label="${this._t('Deselect {name}', { name: esc(r.name) })}"><b>${i + 1}</b>${esc(r.name)}</button>`;
        });
      }
      if (u.target === 'zone' && u.zone) html += this._zoneBox(u.zone);
      if (u.target === 'spot' && u.spot) {
        const p = this._pctPos(u.spot[0], u.spot[1]);
        html += `<div class="spt" style="left:${p.l}%;top:${p.t}%"></div>`;
      }
      html += '<div class="zbox" data-live hidden></div>';
      return html;
    }

    /** Zone size in the user's unit system (map coordinates are millimetres). */
    _dim(wm, hm) {
      const us = this._hass.config?.unit_system;
      if (us?.length === 'mi' || us?.area === 'ft²') return `${(wm * 3.28084).toFixed(1)} × ${(hm * 3.28084).toFixed(1)} ft`;
      return `${wm.toFixed(1)} × ${hm.toFixed(1)} m`;
    }

    _zoneBox(z) {
      const p0 = this._pctPos(z[0], z[1]), p1 = this._pctPos(z[2], z[3]);
      const l = Math.min(p0.l, p1.l), t = Math.min(p0.t, p1.t);
      const w = Math.abs(p1.l - p0.l), h = Math.abs(p1.t - p0.t);
      const mw = Math.abs(z[2] - z[0]) / 1000, mh = Math.abs(z[3] - z[1]) / 1000;
      // Drag inside to move the zone, or a corner handle to resize it.
      const handles = ['nw', 'ne', 'sw', 'se'].map((c) => `<i class="zh zh-${c}" data-zone="${c}"></i>`).join('');
      return `<div class="zbox edit" data-zone="move" style="left:${l}%;top:${t}%;width:${w}%;height:${h}%"><span>${this._dim(mw, mh)} · ${this._ui.passes}×</span>${handles}</div>`;
    }

    /** Starts moving or resizing the drawn zone from a pointer on its box or one of its handles. */
    _startZoneEdit(ev, el, p) {
      const z = this._ui.zone;
      const mode = el.dataset.zone;
      const edit = { mode, orig: [...z], start: p };
      if (mode !== 'move') {
        // The corner opposite the handle stays put. Find it on screen, so a flipped map still works.
        const r = el.closest('.zbox').getBoundingClientRect();
        const ax = mode.includes('w') ? r.right : r.left, ay = mode.includes('n') ? r.bottom : r.top;
        const a = this._evtToVac({ clientX: ax, clientY: ay });
        const h = this._evtToVac({ clientX: ax === r.left ? r.right : r.left, clientY: ay === r.top ? r.bottom : r.top });
        if (!a || !h) return null;
        // Snap the anchor to the zone's own corner and keep the direction the handle grows in.
        edit.anchor = { x: Math.abs(a.x - z[0]) < Math.abs(a.x - z[2]) ? z[0] : z[2], y: Math.abs(a.y - z[1]) < Math.abs(a.y - z[3]) ? z[1] : z[3] };
        edit.corner = { x: edit.anchor.x === z[0] ? z[2] : z[0], y: edit.anchor.y === z[1] ? z[3] : z[1] }; // the handle's corner
        edit.dir = { x: Math.sign(h.x - a.x) || 1, y: Math.sign(h.y - a.y) || 1 };
      }
      return edit;
    }

    _zoneEditTo(edit, p) {
      const MIN = 300; // same minimum as a drawn zone (mm)
      if (edit.mode === 'move') {
        const dx = p.x - edit.start.x, dy = p.y - edit.start.y;
        const o = edit.orig;
        return [o[0] + dx, o[1] + dy, o[2] + dx, o[3] + dy];
      }
      const a = edit.anchor, d = edit.dir;
      // The corner follows the finger's movement (not its position, so grabbing a handle off-centre
      // doesn't make it jump), and can't cross its anchor or shrink the zone below the minimum.
      const cx = edit.corner.x + p.x - edit.start.x, cy = edit.corner.y + p.y - edit.start.y;
      const x = d.x > 0 ? Math.max(cx, a.x + MIN) : Math.min(cx, a.x - MIN);
      const y = d.y > 0 ? Math.max(cy, a.y + MIN) : Math.min(cy, a.y - MIN);
      return [Math.min(a.x, x), Math.min(a.y, y), Math.max(a.x, x), Math.max(a.y, y)].map(Math.round);
    }

    _pop() {
      const p = this._ui.pop;
      if (!p) return '';
      if (p === 'cleanmap') {
        const sel = this._historySel(this._historyItems());
        const clean = sel && this._cleanMapUrl(sel.url);
        if (!clean) return '';
        return `<button class="cmap-full" data-a="closepop" aria-label="${this._t('Close cleaned areas map')}"><img src="${esc(this._hass.hassUrl ? this._hass.hassUrl(clean) : clean)}" alt=""><span class="fab">${ic('mdi:close')}</span></button>`;
      }
      if (p === 'menu') {
        return `<button class="scrim" data-a="closepop" aria-label="${this._t('Close menu')}"></button>
          <div class="popover menu" role="menu">${this._views().filter(([id]) => id !== 'clean').map(([id, l, i]) => `<button role="menuitem" data-a="view" data-v="${id}">${ic(i)}${l}${id === 'care' && this._notes().length ? `<span class="badge" style="position:static;margin-left:auto">${this._notes().length}</span>` : ''}</button>`).join('')}</div>`;
      }
      if (p === 'vac') {
        return `<button class="scrim" data-a="closepop" aria-label="${this._t('Close menu')}"></button>
          <section class="popover" role="dialog" aria-label="${this._t('Vacuums')}">
            <div class="between" style="padding:10px 16px 6px"><span class="h">${this._t('Vacuums')}</span></div>
            <div class="vlist">${this._vacuums.map((vac, i) => {
              const s = this._vacSummary(vac);
              const on = i === this._activeIdx;
              return `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-a="vac" data-v="${i}">
                <span class="dot ${s.dot}"></span>
                <span class="grow" style="min-width:0"><b class="ell" style="display:block;font-size:15px;font-weight:500">${esc(s.title)}</b><span class="xs muted ell" style="display:block">${esc(s.stateText)}${s.battery !== null ? ` · ${s.battery}%` : ''}</span></span>
                ${on ? ic('mdi:check', 'class="chk"') : ''}
              </button>`;
            }).join('')}</div>
          </section>`;
      }
      const notes = this._notes();
      const all = this._notes(true);
      const snoozed = all.length - notes.length;
      return `<button class="scrim" data-a="closepop" aria-label="${this._t('Close care alerts')}"></button>
        <section class="popover" role="dialog" aria-label="${this._t('Care alerts')}">
          <div class="between" style="padding:8px 16px"><span class="h">${this._t('Care')}</span><button class="link" data-a="view" data-v="care">${this._t('All parts')}</button></div>
          ${notes.map((n) => `<div class="note ${n.level === 'crit' ? 'crit' : ''}"><span class="nic">${ic(n.icon)}</span><div class="grow">
              <div style="font-size:14px;font-weight:500">${esc(n.title)}</div><div class="small muted" style="margin-top:2px">${esc(n.desc)}</div>
              <div class="rowf" style="margin-top:10px;flex-wrap:wrap">${n.action ? `<button class="btn sm" data-a="${n.action.a}" ${n.action.e ? `data-e="${n.action.e}"` : ''} ${n.action.v ? `data-v="${n.action.v}"` : ''}>${esc(n.action.label)}</button>` : ''}
              <button class="btn sm ghost" data-a="snooze" data-v="${n.id}">${this._t('Remind me tomorrow')}</button></div></div></div>`).join('')}
          ${!notes.length ? `<div class="note"><span class="small muted">${this._t('All parts are in good shape.')}</span></div>` : ''}
          ${snoozed ? `<div class="note"><span class="xs muted grow">${this._t('{n} snoozed until tomorrow', { n: snoozed })}</span><button class="btn sm ghost" data-a="unsnooze">${this._t('Show')}</button></div>` : ''}
        </section>`;
    }

    /* phone */
    _phoneTop() {
      const s = this._status();
      const bat = this._battery();
      const nav = this._haNav('fab');
      const area = s.running || s.paused ? this._measure('cleaned_area', 'cleaned_area', 'm²') : null;
      const multi = (this._vacuums?.length || 0) > 1;
      const inner = `<span class="dot ${s.dot}"></span><div class="grow" style="min-width:0">
          <div class="ell" style="font-size:14px;font-weight:500">${esc(s.text)}</div>
          <div class="ell xs muted">${esc(this._title())}${bat.v !== null ? ` · ${bat.v}%` : ''}${area ? ` · ${esc(area.text)}` : ''}</div></div>${multi ? ic('mdi:chevron-down', 'style="--mdc-icon-size:18px;color:var(--dv-text2)"') : ''}`;
      const pill = multi
        ? `<button class="spill ${this._ui.pop === 'vac' ? 'on' : ''}" data-a="pop" data-v="vac" aria-label="${this._t('Switch vacuum')}">${inner}</button>`
        : `<div class="spill">${inner}</div>`;
      return `${nav}${pill}
        ${this._bell('fab')}
        <button class="fab ${this._ui.pop === 'menu' ? 'on' : ''}" data-a="pop" data-v="menu" aria-label="${this._t('More')}">${ic('mdi:dots-vertical')}</button>`;
    }

    _toast() {
      if (this._ui.pop || this._ui.sheetOpen) return '';
      // Consumable upkeep (cons_*) lives in the bell badge only; the banner is for faults and problems.
      const notes = this._notes().filter((x) => !x.id.startsWith('cons_'));
      if (!notes.length) return '';
      const n = notes[0];
      return `<button class="toast ${n.level === 'crit' ? 'crit' : ''}" data-a="pop" data-v="care">${ic(n.icon, `style="--mdc-icon-size:18px;color:var(${n.level === 'crit' ? '--dv-errt' : '--dv-warnt'})"`)}
        <span class="grow ell"><b style="font-weight:500">${esc(n.title)}</b>${notes.length > 1 ? `<span class="muted"> · ${this._t('+{n} more', { n: notes.length - 1 })}</span>` : ''}</span><span style="font-weight:500;padding:0 8px;color:var(${n.level === 'crit' ? '--dv-errt' : '--dv-warnt'})">${this._t('View')}</span></button>`;
    }

    _summary() {
      const parts = [];
      const lab = (sel) => (sel ? this._opt(sel.so, sel.value) : '');
      const m = this._select('cleaning_mode'); if (m) parts.push(lab(m));
      const g = this._select('cleangenius');
      if (g && !/^off$/i.test(g.value)) parts.push(`CleanGenius ${lab(g)}`);
      else {
        const su = this._select('suction_level'); if (su) parts.push(lab(su));
        const hu = this._select('mop_pad_humidity') || this._select('water_volume'); if (this._wet()) parts.push(this._wet().name); else if (hu) parts.push(this._opt(hu.so, hu.value, false));
      }
      if (this._ui.target !== 'all') parts.push(`${this._ui.passes}×`);
      return parts.join(' · ');
    }

    _sheet() {
      const u = this._ui;
      const dockTab = u.sheetTab === 'dock';
      const dockShort = this._t(this._dockFlags().busy || (this._a.auto_empty_status && !/idle/i.test(this._a.auto_empty_status)) ? 'Busy' : 'Ready');
      const grab = !dockTab
        ? `<button class="grab-btn" data-a="sheet" data-grab="1" aria-label="${this._t(u.sheetOpen ? 'Done' : 'Adjust')}" aria-expanded="${u.sheetOpen}"><span class="grab"></span></button>`
        : `<div class="grab-wrap"><span class="grab"></span></div>`;
      const tabs = `<div class="stabs" role="tablist">
        <button role="tab" class="${!dockTab ? 'on' : ''}" aria-selected="${!dockTab}" data-a="sheettab" data-v="clean">${ic('mdi:robot-vacuum')}${this._t('Clean')}</button>
        <button role="tab" class="${dockTab ? 'on' : ''}" aria-selected="${dockTab}" data-a="sheettab" data-v="dock">${ic('mdi:home-lightning-bolt-outline')}${this._t('Dock')}<span class="xs muted" style="font-weight:400">· ${dockShort}</span></button></div>`;
      const bar = !dockTab && u.sheetOpen
        ? `<div class="sheet-bar"><span class="lbl">${this._t('Cleaning settings')}</span><button class="btn sm ghost" data-a="sheet" style="min-height:32px;padding:0 8px">${ic('mdi:chevron-down')}${this._t('Done')}</button></div>`
        : '';
      const head = `<div class="sheet-head">${grab}${tabs}${bar}</div>`;
      if (dockTab) {
        return `${head}<div class="sheet-body">${this._dockBlock(true, true)}</div><div class="sheet-foot"><button class="btn" style="width:100%" data-a="svc" data-v="return_to_base">${ic('mdi:home-import-outline')}${this._t('Send robot to dock')}</button></div>`;
      }
      const body = [this._targets()];
      if (u.target === 'rooms') body.push(this._chips(false));
      else body.push(`<div class="small muted" style="min-height:24px;display:flex;align-items:center;gap:8px">${this._hint().replace(/<button/g, '<button class="link"')}</div>`);
      if (u.sheetOpen) body.push(`<div class="stack" style="gap:14px">${this._cleaningControls()}</div>`);
      else body.push(`<button class="summary" data-a="sheet">${ic('mdi:tune-variant', 'style="color:var(--dv-pt)"')}<span class="grow ell">${esc(this._summary())}</span><span style="font-size:13px;font-weight:500;color:var(--dv-pt)">${this._t('Adjust')}</span></button>`);
      const foot = `<div class="sheet-foot"><div class="rowf">${this._runButton('btn pri', 'style="flex:1;min-height:50px;border-radius:var(--dv-pill);font-size:16px"')}
        <button class="btn sq" style="min-height:50px;width:50px;border-radius:var(--dv-pill)" data-a="svc" data-v="stop" aria-label="${this._t('Stop')}">${ic('mdi:stop')}</button>
        <button class="btn sq" style="min-height:50px;width:50px;border-radius:var(--dv-pill)" data-a="svc" data-v="return_to_base" aria-label="${this._t('Send to dock')}">${ic('mdi:home-import-outline')}</button></div></div>`;
      return `${head}<div class="sheet-body" data-keep="sheet">${body.join('')}</div>${foot}`;
    }

    _phoneHead() {
      const v = this._views().find((x) => x[0] === this._ui.view);
      const cat = this._ui.view === 'settings' ? this._setCat() : null;
      const back = cat ? 'data-a="setcat" data-v=""' : 'data-a="view" data-v="clean"';
      return `<button class="ibtn" ${back} aria-label="${this._t('Back')}">${ic('mdi:arrow-left')}</button><h1 class="h grow ell" style="font-size:18px">${esc(cat ? cat.title : v ? v[1] : '')}</h1>
        ${this._vacSwitch('compact')}${this._config.show_menu ? `<button class="ibtn" data-a="nav" data-v="menu" aria-label="${this._t('Open Home Assistant menu')}">${ic('mdi:menu')}</button>` : ''}${this._bell()}`;
    }

    /* ---------- full views ---------- */
    _viewBody() {
      switch (this._ui.view) {
        case 'care': return this._careView();
        case 'settings': return this._settingsView();
        case 'history': return this._historyView();
        case 'remote': return this._remoteView();
        default: return '';
      }
    }

    _viewHead(title, sub) {
      if (this._layout() === 'phone') return '';
      return `<div class="vh"><div><h1 class="h-xl">${esc(title)}</h1>${sub ? `<div class="small muted" style="margin-top:2px">${esc(sub)}</div>` : ''}</div>${this._vacSwitch('inline')}</div>`;
    }

    _control(id, labelOverride) {
      const s = this._hass.states[id];
      if (!s) return '';
      const d = id.split('.')[0];
      const name = esc(labelOverride || this._name(id));
      const off = d === 'button' ? s.state === 'unavailable' : OFF_STATES.includes(s.state);
      if (d === 'switch') {
        return `<div class="row"><span class="name">${name}</span><button class="sw" role="switch" aria-checked="${s.state === 'on'}" aria-label="${name}" data-a="toggle" data-e="${id}" ${off ? 'disabled' : ''}></button></div>`;
      }
      if (d === 'select') {
        const opts = s.attributes.options || [];
        const labels = opts.map((o) => this._opt(s, o));
        const short = !off && opts.length <= 4 && labels.join('').length <= 34;
        if (short) return `<div class="row"><span class="name">${name}</span><div class="seg" role="group" aria-label="${name}">${opts.map((o, i) => `<button class="${o === s.state ? 'on' : ''}" aria-pressed="${o === s.state}" data-a="opt" data-e="${id}" data-v="${esc(o)}">${esc(labels[i])}</button>`).join('')}</div></div>`;
        return `<div class="row"><span class="name">${name}</span><select class="sel" data-a="optsel" data-e="${id}" aria-label="${name}" ${off ? 'disabled' : ''}>${off ? `<option>${esc(this._fmt(s))}</option>` : opts.map((o) => `<option value="${esc(o)}" ${o === s.state ? 'selected' : ''}>${esc(this._opt(s, o, false))}</option>`).join('')}</select></div>`;
      }
      if (d === 'number') {
        const at = s.attributes;
        const unit = at.unit_of_measurement || '';
        return `<div class="row"><span class="name">${name}</span><label class="range"><input type="range" min="${at.min ?? 0}" max="${at.max ?? 100}" step="${at.step ?? 1}" value="${esc(s.state)}" data-a="num" data-e="${id}" aria-label="${name}" ${off ? 'disabled' : ''}><span>${esc(this._numLabel(s.state, unit))}</span></label></div>`;
      }
      if (d === 'time') {
        return `<div class="row"><span class="name">${name}</span><input class="time" type="time" value="${esc(String(s.state).slice(0, 5))}" data-a="time" data-e="${id}" aria-label="${name}" ${off ? 'disabled' : ''}></div>`;
      }
      if (d === 'button') {
        const key = id.split('.')[1];
        const risky = DESTRUCTIVE.some((k) => key.endsWith(k));
        return `<div class="row"><span class="name">${name}</span><button class="btn sm" data-a="press" data-e="${id}" ${risky ? 'data-confirm="1"' : ''} ${off ? 'disabled' : ''}>${this._t('Run')}</button></div>`;
      }
      if (d === 'sensor' || d === 'binary_sensor') {
        const u = s.attributes.unit_of_measurement || '';
        return `<div class="row"><span class="name">${name}</span><span class="val">${esc(this._fmt(s))}${u && !this._hass.formatEntityState ? ` ${esc(u)}` : ''}</span></div>`;
      }
      return '';
    }

    /* HA converts sensor units to the user's unit system, but number entities keep the
       integration's native unit. Convert area for display only; the slider stays native. */
    _numLabel(v, unit) {
      const us = this._hass.config?.unit_system;
      if (unit === 'm²' && (us?.area === 'ft²' || us?.length === 'mi')) return `${Math.round(Number(v) * 10.7639)} ft²`;
      return `${v}${unit}`;
    }

    _group(title, icon, ids) {
      const rows = ids.map((id) => this._control(id)).filter(Boolean).join('');
      if (!rows) return '';
      return `<section class="panel grp"><div class="grp-h">${ic(icon)}<h2 class="h">${esc(title)}</h2></div>${rows}</section>`;
    }

    _keysFor(list, domains = ['switch', 'select', 'number', 'time']) {
      const out = [];
      for (const k of list) for (const d of domains) { const id = this._id(d, k); if (id && !out.includes(id)) out.push(id); }
      return out;
    }

    /** Dock and care on one page: dock status, actions and settings next to parts and totals. */
    _careView() {
      const lay = this._layout();
      const c = this._config;
      const parts = this._consumables();
      const notes = this._notes();
      const warn = Number(c.care_warning ?? 20), crit = Number(c.care_critical ?? 10);
      const faults = notes.filter((n) => n.id.startsWith('fault_') || n.id === 'error');
      const stat = (key, attr, label, icon, fmt) => {
        const s = this._live('sensor', key);
        const raw = s ? s.state : this._a[attr];
        if (raw === undefined || raw === null) return '';
        return `<div class="lv">${ic(icon)}<span><span class="muted">${this._t(label)}</span><b>${esc(fmt ? fmt(raw, s) : raw)}</b></span></div>`;
      };
      const mins = (v, s) => {
        const u = s?.attributes?.unit_of_measurement || 'min';
        const n = num(v); if (n === null) return v;
        if (/^min/.test(u)) return `${Math.round(n / 60).toLocaleString()} ${this._t('unit|h')}`;
        return `${n.toLocaleString()} ${u}`;
      };
      const stats = [
        stat('total_cleaning_time', 'total_cleaning_time', 'Cleaning time', 'mdi:timer-outline', mins),
        stat('cleaning_count', 'cleaning_count', 'Cleanings', 'mdi:counter', (v) => Number(v).toLocaleString()),
        stat('total_cleaned_area', 'total_cleaned_area', 'Total area', 'mdi:texture-box', (v, s) => `${Math.round(Number(v)).toLocaleString()} ${s?.attributes?.unit_of_measurement || 'm²'}`),
        stat('first_cleaning_date', 'first_cleaning_date', 'First cleaning', 'mdi:calendar-start', (v) => { const d = new Date(v); return isNaN(d) ? v : d.toLocaleDateString(); }),
      ].filter(Boolean);
      const settingIds = this._keysFor(DOCK_KEYS.filter((k) => k !== 'auto_water_refilling' || this._optFlag('show_auto_water_refilling')));
      const toolIds = this._keysFor(['base_station_cleaning', 'water_tank_draining', 'base_station_self_repair'].filter((k) => k !== 'water_tank_draining' || this._optFlag('show_water_tank_draining')), ['button']);

      const faultHtml = faults.map((n) => `<div class="alert crit" style="cursor:default">${ic(n.icon, 'style="color:var(--dv-errt)"')}<span class="grow"><b style="font-weight:500;display:block">${esc(n.title)}</b><span class="xs muted">${esc(n.desc)}</span></span>${n.action ? `<button class="btn sm" data-a="${n.action.a}" data-e="${n.action.e || ''}">${esc(n.action.label)}</button>` : ''}</div>`).join('');
      const dock = `<section class="panel pad">${this._dockBlock(lay === 'phone')}</section>`;
      const partsHtml = `<section class="panel pad stack" style="gap:14px"><h2 class="h">${this._t('Parts')}</h2><div class="parts">${parts.map((p) => {
        const color = p.pct <= crit ? 'var(--dv-err)' : p.pct <= warn ? 'var(--dv-warn)' : 'var(--dv-p)';
        const tcol = p.pct <= crit ? 'var(--dv-errt)' : p.pct <= warn ? 'var(--dv-warnt)' : 'var(--dv-text2)';
        return `<div class="part"><div class="ring" style="background:conic-gradient(${color} ${p.pct}%, var(--dv-div) 0)" role="img" aria-label="${esc(p.name)} ${p.pct}%"><span>${p.pct}%</span></div>
          <div class="grow" style="min-width:0"><div class="rowf" style="gap:6px">${ic(p.icon, 'style="--mdc-icon-size:16px;color:var(--dv-text2)"')}<b class="part-name">${esc(p.name)}</b></div>
          <div class="xs" style="margin-top:2px;color:${tcol}">${p.timeLeft !== null ? this._t('{n} {unit} left', { n: p.timeLeft, unit: esc(p.unit) }) : '&nbsp;'}</div></div>
          <button class="btn sm" data-a="reset" data-v="${p.key}" aria-label="${this._t('Reset {name}', { name: esc(p.name) })}">${this._t('Reset')}</button></div>`;
      }).join('') || `<span class="muted small">${this._t('No consumable data reported.')}</span>`}</div></section>`;
      const lifetime = stats.length ? `<section class="panel pad stack" style="gap:14px"><h2 class="h">${this._t('Lifetime')}</h2><div class="levels n${stats.length}">${stats.join('')}</div></section>` : '';
      const settings = this._group(this._t('Dock settings'), 'mdi:tune-variant', settingIds);
      const tools = this._group(this._t('Dock tools'), 'mdi:toolbox-outline', toolIds);
      const head = this._viewHead(this._t('Dock & care'), this._t('Dock, parts and lifetime totals'));
      if (lay === 'desktop') {
        return `${head}<div class="stack">${faultHtml}<div style="display:grid;grid-template-columns:minmax(320px,420px) minmax(0,1fr);gap:12px;align-items:start">
          <div class="stack">${dock}${settings}${tools}</div><div class="stack">${partsHtml}${lifetime}</div></div></div>`;
      }
      return `${head}<div class="stack">${faultHtml}${dock}${partsHtml}${settings}${tools}${lifetime}</div>`;
    }

    /** Settings categories with this robot's controls; empty ones are dropped. */
    _setCats() {
      const c = this._config;
      const all = Object.entries(this._map).filter(([k]) => !k.includes('.room_'));
      const used = new Set();
      const ids = (keys, domains) => this._keysFor(keys.filter((k) => k !== 'auto_water_refilling' || this._optFlag('show_auto_water_refilling')), domains);
      const cats = SETTINGS.map(([id, title, icon, desc, secs]) => {
        let sections = secs.map(([t, keys]) => ({ title: t && this._t(t), ids: ids(keys) }));
        if (id === 'maint') {
          const btns = all.filter(([k]) => k.startsWith('button.') && !HIDDEN_BTN.test(k) && (k !== 'button.water_tank_draining' || this._optFlag('show_water_tank_draining'))).map(([, e]) => e);
          sections = MAINT.map(([t, keys]) => ({ title: this._t(t), ids: ids(keys, ['button']).filter((e) => btns.includes(e)) }));
          const taken = new Set(sections.flatMap((x) => x.ids));
          sections.push({ title: this._t('More'), ids: btns.filter((e) => !taken.has(e)) });
        }
        sections.forEach((x) => x.ids.forEach((e) => used.add(e)));
        return { id, title: this._t(title), icon, desc: this._t(desc), sections };
      });
      // Leftover settings the lists above don't know about go to System › More.
      const skip = new Set(CLEAN_KEYS);
      const other = all.filter(([k, e]) => {
        const [d, key] = k.split('.');
        return ['switch', 'select', 'number', 'time'].includes(d) && !used.has(e) && !skip.has(key)
          && (key !== 'auto_water_refilling' || this._optFlag('show_auto_water_refilling'));
      }).map(([, e]) => e);
      cats.find((x) => x.id === 'system').sections.push({ title: this._t('More'), ids: other });
      const roomKeys = Object.keys(this._map).filter((k) => /^(switch|select|number|time)\.room_\d+_/.test(k));
      const out = cats.map((cat) => {
        cat.sections = cat.sections.filter((x) => x.ids.length);
        cat.count = cat.id === 'rooms' ? roomKeys.length : cat.sections.reduce((n, x) => n + x.ids.length, 0);
        return cat;
      }).filter((cat) => cat.count && (cat.id !== 'rooms' || this._rooms().length));
      return out;
    }

    /** The open category. Phone shows the list until one is picked; wider layouts open the first. */
    _setCat() {
      const cats = this._setCats();
      const cur = cats.find((x) => x.id === this._ui.setcat);
      if (cur) return cur;
      return this._layout() === 'phone' ? null : cats[0] || null;
    }

    _settingsView() {
      const cats = this._setCats();
      const lay = this._layout();
      const cur = this._setCat();
      if (!cats.length) return `${this._viewHead(this._t('Settings'))}<section class="panel pad muted">${this._t('No settings found for this robot.')}</section>`;
      const list = `<nav class="panel slist" aria-label="${this._t('Settings categories')}">${cats.map((cat) => {
        const on = cur && cat.id === cur.id && lay !== 'phone';
        return `<button class="sitem ${on ? 'on' : ''}" data-a="setcat" data-v="${cat.id}" ${on ? 'aria-current="true"' : ''}><span class="sic">${ic(cat.icon)}</span>
          <span class="grow" style="min-width:0"><b>${esc(cat.title)}</b><span class="xs muted ell">${esc(cat.desc)}</span></span>${ic('mdi:chevron-right')}</button>`;
      }).join('')}</nav>`;
      if (lay === 'phone') return cur ? `<div class="sdet">${this._setDetail(cur)}</div>` : list;
      return `${this._viewHead(this._t('Settings'), this._t('{name} · changes apply right away', { name: this._title() }))}
        <div class="sset">${list}<div class="sdet" data-keep="set-${cur.id}">${this._setDetail(cur)}</div></div>`;
    }

    _setDetail(cat) {
      const head = this._layout() === 'phone' ? '' : `<div class="sdh"><span class="sic">${ic(cat.icon)}</span><div><h2 class="h" style="font-size:20px">${esc(cat.title)}</h2>
        <div class="small muted" style="margin-top:2px">${esc(cat.desc)}</div></div></div>`;
      if (cat.id === 'rooms') return head + this._roomSettings();
      return head + cat.sections.map((x) => `<section class="ssec">${x.title ? `<h3 class="lbl" style="margin:0">${esc(x.title)}</h3>` : ''}
        <div class="panel">${x.ids.map((e) => this._control(e, this._label(e))).join('')}</div></section>`).join('');
    }

    /** Card label for a setting listed in LABELS, otherwise undefined (the entity's own name is used). */
    _label(id) {
      const k = Object.keys(this._map).find((x) => this._map[x] === id);
      const key = k && k.split('.')[1];
      return LABELS[key] ? this._t(LABELS[key]) : undefined;
    }

    _roomSettings() {
      const rooms = this._rooms();
      if (!rooms.length) return '';
      const rid = rooms.some((r) => r.id === this._ui.room) ? this._ui.room : rooms[0].id;
      const pre = `room_${rid}_`;
      const rank = (k) => { const i = ROOM_KEYS.indexOf(k); return i < 0 ? ROOM_KEYS.length : i; };
      const ids = Object.entries(this._map).filter(([k]) => /^(switch|select|number|time)\./.test(k) && k.split('.')[1]?.startsWith(pre))
        .map(([k, id]) => [k.split('.')[1].slice(pre.length), id]).sort((x, y) => rank(x[0]) - rank(y[0]));
      const rows = ids.map(([k, id]) => this._control(id, ROOM_KEYS.includes(k) ? this._t(human(k)) : human(k))).join('');
      const chips = `<div class="chips wrap" style="justify-content:flex-start">${rooms.map((r) => `<button class="chip ${r.id === rid ? 'on' : ''}" aria-pressed="${r.id === rid}" data-a="setroom" data-v="${r.id}">${esc(r.name)}</button>`).join('')}</div>`;
      return `<section class="ssec"><h3 class="lbl" style="margin:0">${this._t('Room')}</h3>${chips}</section>
        <section class="ssec"><h3 class="lbl" style="margin:0">${esc((rooms.find((r) => r.id === rid) || {}).name || '')}</h3>
        <div class="panel">${rows || `<div class="row small muted">${this._t('No per-room settings for this room.')}</div>`}</div></section>`;
    }

    _historyItems() {
      const pics = this._cam?.attributes?.cleaning_history_picture || {};
      return Object.entries(pics).map(([k, url]) => {
        const m = k.match(/^\s*(\d+):\s*(.+?)\s+-\s+(.+?)(?:\s*\((.+)\))?$/);
        return m ? { idx: Number(m[1]), when: m[2], title: m[3], status: m[4] || '', url } : { idx: 0, when: '', title: k, status: '', url };
      });
    }

    _historySel(items) { return items[this._ui.hist] || items[0]; }

    /** Address of a run's second (cleaned / not cleaned) map, or null if it has none or that isn't
        known yet. No attribute says which runs have one, and asked for a missing one the integration
        sends the normal map back, so each run is checked once, the first time it is shown. */
    _cleanMapUrl(url) {
      const run = `${this._activeEntity}:${url.replace(/([?&])token=[^&]*&?/, '$1')}`; // the camera token rotates; the run doesn't
      if (!(run in this._cleanMaps)) this._checkCleanMap(run, url);
      return this._cleanMaps[run] === true ? `${url}&cleaning=1` : null;
    }

    async _checkCleanMap(run, url) {
      this._cleanMaps[run] = 'checking';
      try {
        const data = `${url}&data=1`;
        const res = await fetch(this._hass.hassUrl ? this._hass.hassUrl(data) : data);
        if (!res.ok) throw new Error(res.status);
        const d = await res.json();
        this._cleanMaps[run] = Boolean(d.cleaning_map_data && (d.has_cleaned_area || d.has_dirty_area));
        this._schedule();
      } catch (e) {
        this._cleanMaps[run] = 'failed'; // tried again the next time a run is picked
      }
    }

    _historyView() {
      const items = this._historyItems();
      const sel = this._historySel(items);
      const obs = Object.entries(this._cam?.attributes?.obstacle_picture || {});
      const url = (u) => (this._hass.hassUrl ? this._hass.hassUrl(u) : u);
      if (!items.length) return `${this._viewHead(this._t('History'))}<section class="panel pad muted">${this._t('No cleaning history reported yet.')}</section>`;
      const list = items.map((it, i) => {
        const on = it === sel;
        const ok = /complete/i.test(it.status);
        return `<button class="hitem ${on ? 'on' : ''}" aria-pressed="${on}" data-a="hist" data-v="${i}">
          <span style="width:36px;height:36px;border-radius:50%;background:var(--dv-bg2);display:grid;place-items:center;flex-shrink:0;color:${ok ? 'var(--dv-pt)' : 'var(--dv-warnt)'}">${ic(/zone/i.test(it.title) ? 'mdi:selection-drag' : 'mdi:robot-vacuum')}</span>
          <span class="grow"><span style="display:block;font-size:14px;font-weight:500">${esc(it.title)}</span><span class="xs muted">${esc(it.when)}</span></span>
          <span class="xs" style="color:${ok ? 'var(--dv-text2)' : 'var(--dv-warnt)'}">${esc(it.status)}</span></button>`;
      }).join('');
      const clean = this._cleanMapUrl(sel.url);
      const thumb = clean ? `<button class="cmap" data-a="pop" data-v="cleanmap" aria-label="${this._t('Show cleaned areas')}" title="${this._t('Show cleaned areas')}"><img src="${esc(url(clean))}" alt=""></button>` : '';
      return `${this._viewHead(this._t('History'), this._t(items.length === 1 ? '{n} recent run' : '{n} recent runs', { n: items.length }))}
        <div class="hist"><section class="panel hlist" data-keep="hist">${list}</section>
          <section class="panel pad stack" style="min-height:0;overflow:auto">
            <div class="between"><div><h2 class="h">${esc(sel.title)}</h2><div class="small muted">${esc(sel.when)}</div></div><span class="small" style="color:${/complete/i.test(sel.status) ? 'var(--dv-ok)' : 'var(--dv-warnt)'}">${esc(sel.status)}</span></div>
            <div class="himg"><img src="${esc(url(sel.url))}" alt="${this._t('Map of the {title} run', { title: esc(sel.title) })}" loading="lazy">${thumb}</div>
            ${obs.length ? `<div class="stack-s"><span class="lbl">${this._t('Obstacle photos')}</span><div class="obs">${obs.slice(0, 8).map(([k, u]) => `<figure><img src="${esc(url(u))}" alt="${esc(k)}" loading="lazy"><figcaption class="muted">${esc(k.replace(/^\d+:\s*/, '').replace(/%(\d+)/, '$1%'))}</figcaption></figure>`).join('')}</div></div>` : ''}
          </section></div>`;
    }

    _remoteView() {
      const sp = this._ui.speed;
      const lay = this._layout();
      const head = lay === 'phone'
        ? `<div class="small muted">${this._t('Press and hold to drive. Obstacle sensors stay on.')}</div>`
        : `<div class="stack-s"><div class="between" style="flex-wrap:wrap"><h1 class="h-xl">${this._t('Remote control')}</h1>${this._vacSwitch('inline')}</div><div class="small muted">${this._t('Press and hold to drive. Obstacle sensors stay on.')}</div></div>`;
      return `<div class="stack" style="gap:${lay === 'phone' ? '14' : '18'}px">
        ${head}
        <div class="dpad" role="group" aria-label="${this._t('Direction pad')}">
          <button style="top:10px;left:calc(50% - var(--b) / 2)" data-hold="fwd" aria-label="${this._t('Forward')}">${ic('mdi:arrow-up-bold')}</button>
          <button style="bottom:10px;left:calc(50% - var(--b) / 2)" data-hold="back" aria-label="${this._t('Backward')}">${ic('mdi:arrow-down-bold')}</button>
          <button style="top:calc(50% - var(--b) / 2);left:10px" data-hold="left" aria-label="${this._t('Turn left')}">${ic('mdi:rotate-left')}</button>
          <button style="top:calc(50% - var(--b) / 2);right:10px" data-hold="right" aria-label="${this._t('Turn right')}">${ic('mdi:rotate-right')}</button>
          <button class="c" style="top:calc(50% - var(--b) / 2);left:calc(50% - var(--b) / 2)" data-a="svc" data-v="stop" aria-label="${this._t('Stop')}">${ic('mdi:stop')}</button>
        </div>
        <div class="stack-s"><span class="lbl">${this._t('Speed')}</span><div class="seg" role="group" aria-label="${this._t('Speed')}">${[['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']].map(([id, l]) => `<button class="${sp === id ? 'on' : ''}" aria-pressed="${sp === id}" data-a="speed" data-v="${id}">${this._t(l)}</button>`).join('')}</div></div>
        <div class="rowf"><button class="btn" style="flex:1" data-a="svc" data-v="return_to_base">${ic('mdi:home-import-outline')}${this._t('Send to dock')}</button></div>
      </div>`;
    }

    /* ---------- events ---------- */
    _onClick(ev) {
      const el = ev.target.closest('[data-a]');
      if (!el || el.disabled) return;
      const a = el.dataset.a;
      const v = el.dataset.v;
      const e = el.dataset.e;
      const u = this._ui;
      if (['optsel', 'num', 'time'].includes(a)) return; // handled on change
      switch (a) {
        case 'view': u.view = v === 'dock' ? 'care' : v; u.pop = null; this._popAnchor = null; if (u.view === 'settings') u.setcat = null; break;
        case 'vac': this._selectVacuum(Number(v)); return;
        case 'setcat': {
          u.setcat = v || null;
          const vw = this.shadowRoot.querySelector('[data-r="view"]');
          if (vw) vw.scrollTop = 0; // open a category, or go back to the list, at the top
          break;
        }
        case 'setroom': u.room = Number(v); break;
        case 'target': u.target = v; break;
        case 'room': {
          const id = Number(v);
          u.sel = u.sel.includes(id) ? u.sel.filter((x) => x !== id) : [...u.sel, id];
          break;
        }
        case 'passes': u.passes = Number(v); break;
        case 'clearsel': u.zone = null; u.spot = null; break;
        case 'sheettab': u.sheetTab = v; break;
        case 'sheet':
          if (this._suppressGrabClick) { this._suppressGrabClick = false; return; }
          u.sheetOpen = !u.sheetOpen;
          break;
        case 'nav':
          if (v === 'back') history.back();
          else if (v === 'menu') this.dispatchEvent(new CustomEvent('hass-toggle-menu', { bubbles: true, composed: true }));
          break;
        case 'pop':
          if (u.pop === v) { u.pop = null; this._popAnchor = null; }
          else { u.pop = v; this._popAnchor = el; }
          break;
        case 'closepop': u.pop = null; this._popAnchor = null; break;
        case 'hist':
          u.hist = Number(v);
          for (const run in this._cleanMaps) if (this._cleanMaps[run] === 'failed') delete this._cleanMaps[run];
          break;
        case 'speed': u.speed = v; break;
        case 'snooze': this._snooze[`${this._activeEntity}:${v}`] = Date.now() + 24 * 3600 * 1000; this._saveSnooze(); break;
        case 'unsnooze': {
          const pre = `${this._activeEntity}:`;
          for (const k of Object.keys(this._snooze)) {
            if (k.startsWith(pre) || !k.includes(':')) delete this._snooze[k];
          }
          this._saveSnooze();
          break;
        }
        case 'run': this._run(); break;
        case 'svc': this._call('vacuum', v, { entity_id: this._activeEntity }); break;
        case 'opt': this._call('select', 'select_option', { entity_id: e, option: v }); break;
        case 'toggle': this._call('switch', 'toggle', { entity_id: e }); break;
        case 'press':
          if (el.dataset.confirm && !window.confirm(this._t('Run "{name}" now?', { name: this._name(e) }))) return;
          this._call('button', 'press', { entity_id: e });
          break;
        case 'reset': this._reset(v); break;
        default: return;
      }
      this._schedule();
    }

    _onChange(ev) {
      const el = ev.target.closest('[data-a]');
      if (!el) return;
      const { a, e } = el.dataset;
      if (a === 'optsel') {
        if (e && e === this._id('select', 'selected_map')) {
          this._ui.sel = [];
          this._ui.zone = null;
          this._ui.spot = null;
          this._schedule();
        }
        this._call('select', 'select_option', { entity_id: e, option: el.value });
      }
      else if (a === 'num') this._call('number', 'set_value', { entity_id: e, value: Number(el.value) });
      else if (a === 'time') this._call('time', 'set_value', { entity_id: e, time: `${el.value}:00` });
    }

    _onInput(ev) {
      const el = ev.target.closest('input[type="range"][data-a="num"]');
      if (!el) return;
      const e = el.dataset.e;
      const s = this._hass?.states[e];
      if (!s) return;
      if (el.classList.contains('wet')) {
        const min = Number(s.attributes.min ?? 1), max = Number(s.attributes.max ?? 32);
        const v = Number(el.value);
        const std = min === 1 && max === 32;
        const tops = std ? WET_TOPS : [min + Math.ceil((max - min + 1) / 3) - 1, min + Math.ceil(2 * (max - min + 1) / 3) - 1];
        const band = v <= tops[0] ? 0 : v <= tops[1] ? 1 : 2;
        const name = this._t(WET_NAMES[band]);
        const wrap = el.closest('.stack-s');
        const lbl = wrap?.querySelector('.between .small.muted');
        if (lbl) lbl.textContent = `${name} · ${v}`;
        wrap?.querySelectorAll('.thirds span').forEach((sp, i) => sp.classList.toggle('on', i === band));
        el.setAttribute('aria-valuetext', name);
      } else {
        const span = el.closest('.range')?.querySelector('span');
        if (span) span.textContent = this._numLabel(el.value, s.attributes.unit_of_measurement || '');
      }
    }

    _onKey(ev) {
      if (ev.key !== 'Escape') return;
      if (this._ui.pop) {
        this._ui.pop = null;
        this._popAnchor = null;
        this._schedule();
      } else if (this._layout() === 'phone' && this._ui.sheetOpen) {
        this._ui.sheetOpen = false;
        this._schedule();
      }
    }

    _onDown(ev) {
      const grab = ev.target.closest('[data-grab]');
      if (grab) {
        this._grab = { id: ev.pointerId, y: ev.clientY, swiped: false };
        try { grab.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
        return;
      }
      const hold = ev.target.closest('[data-hold]');
      if (hold) {
        ev.preventDefault();
        this._startHold(hold);
        return;
      }
      // Two fingers on the map zoom and move it; one finger keeps selecting rooms, spots and zones.
      if (ev.pointerType !== 'mouse' && ev.target.closest('[data-map]') && !ev.target.closest('.map-top > *, .map-bottom > *')) {
        this._pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        if (this._pts.size === 2) { this._startPinch(); return; }
        if (this._pinch) return;
      }
      const ov = ev.target.closest('[data-r="overlay"]');
      if (!ov || ev.target.closest('[data-a]') || this._ui.view !== 'clean') return;
      const p = this._evtToVac(ev);
      if (!p) return;
      this._drag = { start: p, cur: p, id: ev.pointerId, moved: false };
      const zh = this._ui.target === 'zone' && this._ui.zone && ev.target.closest('[data-zone]');
      if (zh) this._drag.zone = this._startZoneEdit(ev, zh, p);
      // A mouse drag moves the zoomed map, except in Zone and Spot modes. A finger scrolls the page instead.
      const pan = ev.pointerType === 'mouse' && this._zoom.s > 1.001 && ['all', 'rooms'].includes(this._ui.target);
      if (pan) this._drag.pan = { x: ev.clientX, y: ev.clientY, sx: ev.clientX, sy: ev.clientY };
      if (this._ui.target === 'zone' || pan) {
        try { ov.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
        ev.preventDefault();
      }
    }

    /** Drops the gesture in progress, putting back a zone that was being moved or resized. */
    _cancelDrag() {
      const d = this._drag;
      if (!d) return;
      this._drag = null;
      if (d.zone) { this._ui.zone = d.zone.orig; this._schedule(); }
      const live = this.shadowRoot.querySelector('[data-live]');
      if (live) live.hidden = true;
    }

    _startPinch() {
      this._cancelDrag(); // the first finger was not a selection after all
      const [a, b] = [...this._pts.values()];
      this._pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, from: { ...this._zoom } };
    }

    _onMove(ev) {
      if (this._grab && ev.pointerId === this._grab.id) {
        const dy = ev.clientY - this._grab.y;
        if (!this._grab.swiped && Math.abs(dy) > 28) {
          this._grab.swiped = true;
          const wantOpen = dy < 0;
          this._suppressGrabClick = true;
          clearTimeout(this._grabT);
          this._grabT = setTimeout(() => { this._suppressGrabClick = false; }, 400);
          if (this._ui.sheetOpen !== wantOpen) {
            this._ui.sheetOpen = wantOpen;
            this._schedule();
          }
        }
        return;
      }
      if (this._pts.has(ev.pointerId)) {
        this._pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        const pi = this._pinch;
        if (pi) {
          if (this._pts.size !== 2) return;
          const [a, b] = [...this._pts.values()];
          const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
          // Zoom around where the fingers started, then follow them as they move.
          this._zoomAt(pi.from.s * Math.hypot(a.x - b.x, a.y - b.y) / pi.d, pi.cx, pi.cy, pi.from);
          this._panBy(cx - pi.cx, cy - pi.cy);
          return;
        }
      }
      const d = this._drag;
      if (!d || ev.pointerId !== d.id) return;
      if (d.pan) {
        // The map moves with the cursor, so measure the drag on screen, not on the map.
        this._panBy(ev.clientX - d.pan.x, ev.clientY - d.pan.y);
        d.pan.x = ev.clientX; d.pan.y = ev.clientY;
        if (Math.abs(ev.clientX - d.pan.sx) + Math.abs(ev.clientY - d.pan.sy) > 4) d.moved = true;
        return;
      }
      const p = this._evtToVac(ev);
      if (!p) return;
      d.cur = p;
      if (Math.abs(p.fx - d.start.fx) + Math.abs(p.fy - d.start.fy) > 0.01 / this._zoom.s) d.moved = true;
      if (d.zone) {
        if (d.moved) { this._ui.zone = this._zoneEditTo(d.zone, p); this._schedule(); }
        return;
      }
      if (this._ui.target === 'zone' && d.moved) {
        const box = this.shadowRoot.querySelector('[data-live]');
        if (box) {
          box.hidden = false;
          box.style.left = `${Math.min(d.start.fx, p.fx) * 100}%`;
          box.style.top = `${Math.min(d.start.fy, p.fy) * 100}%`;
          box.style.width = `${Math.abs(p.fx - d.start.fx) * 100}%`;
          box.style.height = `${Math.abs(p.fy - d.start.fy) * 100}%`;
        }
      }
    }

    _onUp(ev) {
      if (this._grab && ev.pointerId === this._grab.id && ev.type !== 'pointerleave') {
        if (this._grab.swiped) this._suppressGrabClick = true;
        this._grab = null;
        return;
      }
      if (this._hold && (ev.type !== 'pointerleave' || ev.target.closest?.('[data-hold]'))) this._stopHold();
      if (ev.type !== 'pointerleave' && this._pts.delete(ev.pointerId) && this._pinch && this._pts.size < 2) this._pinch = null;
      // The browser took the touch to scroll the page: that was not a tap on the map.
      if (ev.type === 'pointercancel' && this._drag?.id === ev.pointerId) {
        this._cancelDrag();
        return;
      }
      const d = this._drag;
      if (!d || (ev.pointerId !== undefined && ev.pointerId !== d.id) || ev.type === 'pointerleave') return;
      this._drag = null;
      const u = this._ui;
      if (d.zone) {
        // Moved or resized in _onMove; a tap on the zone leaves it as it is.
      } else if (u.target === 'zone' && d.moved) {
        const a = d.start, b = d.cur;
        u.zone = [Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y)];
        if (Math.abs(u.zone[2] - u.zone[0]) < 300 || Math.abs(u.zone[3] - u.zone[1]) < 300) u.zone = null;
      } else if (u.target === 'spot' && !d.moved) {
        u.spot = [d.start.x, d.start.y];
      } else if (u.target === 'rooms' && !d.moved) {
        const hit = this._rooms().filter((r) => r.x0 !== undefined && d.start.x >= Math.min(r.x0, r.x1) && d.start.x <= Math.max(r.x0, r.x1) && d.start.y >= Math.min(r.y0, r.y1) && d.start.y <= Math.max(r.y0, r.y1))
          .sort((r1, r2) => Math.abs((r1.x1 - r1.x0) * (r1.y1 - r1.y0)) - Math.abs((r2.x1 - r2.x0) * (r2.y1 - r2.y0)));
        if (hit.length) {
          const id = hit[0].id;
          u.sel = u.sel.includes(id) ? u.sel.filter((x) => x !== id) : [...u.sel, id];
        }
      } else if (u.target === 'all' && !d.moved) {
        return;
      }
      this._schedule();
    }

    _move(rotation, velocity) {
      return this._call('dreame_vacuum', 'vacuum_remote_control_move_step', { entity_id: this._activeEntity, rotation, velocity }, true);
    }

    _startHold(btn) {
      this._stopHold();
      const dir = btn.dataset.hold;
      const vel = { slow: 100, normal: 200, fast: 300 }[this._ui.speed] || 200;
      // rotation is an angular speed (spdw), so turns scale with the speed setting and stay gentle
      const rot = { slow: 20, normal: 32, fast: 48 }[this._ui.speed] || 32;
      const cmd = { fwd: [0, vel], back: [0, -vel], left: [rot, 0], right: [-rot, 0] }[dir];
      if (!cmd) return;
      btn.classList.add('held');
      const hold = { btn, dead: false, t: null };
      this._hold = hold;
      // Wait for each step to finish before sending the next. Firing on a fixed timer queues
      // commands faster than the robot runs them, so it keeps rolling after release.
      const tick = async () => {
        if (hold.dead) return;
        await this._move(cmd[0], cmd[1]);
        if (!hold.dead) hold.t = setTimeout(tick, 100);
      };
      tick();
    }

    _stopHold() {
      const hold = this._hold;
      if (!hold) return;
      hold.dead = true;
      clearTimeout(hold.t);
      hold.btn.classList.remove('held');
      this._hold = null;
      this._move(0, 0); // explicit stop step
    }

    /* ---------- actions ---------- */
    _run() {
      const s = this._status();
      const u = this._ui;
      const ent = this._activeEntity;
      if (s.running) return this._call('vacuum', 'pause', { entity_id: ent });
      if (s.paused) return this._call('vacuum', 'start', { entity_id: ent });
      if (u.target === 'rooms' && u.sel.length) {
        return this._call('dreame_vacuum', 'vacuum_clean_segment', { entity_id: ent, segments: u.sel, repeats: u.passes });
      }
      if (u.target === 'zone' && u.zone) {
        return this._call('dreame_vacuum', 'vacuum_clean_zone', { entity_id: ent, zone: [u.zone], repeats: u.passes });
      }
      if (u.target === 'spot' && u.spot) {
        // The robot accepts vacuum_clean_spot but aborts and returns to the dock (seen on Beep-0,
        // firmware 1639), so spot cleaning is sent as a small zone clean (about 1.2 m square, the
        // same ~1.5 m2 patch a native spot cleans), which this robot runs reliably.
        const half = 600;
        const zone = [u.spot[0] - half, u.spot[1] - half, u.spot[0] + half, u.spot[1] + half];
        return this._call('dreame_vacuum', 'vacuum_clean_zone', { entity_id: ent, zone: [zone], repeats: u.passes });
      }
      if (u.target === 'all') return this._call('vacuum', 'start', { entity_id: ent });
      return null;
    }

    _reset(key) {
      const btn = this._id('button', `reset_${RESET_NAME[key] || key}`) || this._id('button', `reset_${key}`);
      if (btn) return this._call('button', 'press', { entity_id: btn });
      return this._call('dreame_vacuum', 'vacuum_reset_consumable', { entity_id: this._activeEntity, consumable: RESET_NAME[key] || key });
    }

    async _call(domain, service, data, quiet = false) {
      try {
        await this._hass.callService(domain, service, data);
      } catch (err) {
        if (!quiet) {
          this.dispatchEvent(new CustomEvent('hass-notification', { detail: { message: this._t('{service} failed: {error}', { service: `${domain}.${service}`, error: err?.message || err }) }, bubbles: true, composed: true }));
        }
        // eslint-disable-next-line no-console
        console.warn(`[${TAG}]`, domain, service, err);
      }
    }
  }

  if (!customElements.get(TAG)) customElements.define(TAG, DreameVacuumPanelCard);
  window.customCards = window.customCards || [];
  if (!window.customCards.some((c) => c.type === TAG)) {
    window.customCards.push({
      type: TAG,
      name: 'Dreame Vacuum Panel Card',
      description: 'Full-screen control for Dreame robot vacuums: map, rooms, zones, dock, care alerts and settings. Adapts to desktop, tablet and phone.',
      preview: false,
      documentationURL: 'https://github.com/The-Croz/dreame-vacuum-panel-card',
    });
  }
  // eslint-disable-next-line no-console
  console.info(`%c DREAME-VACUUM-PANEL-CARD %c v${VERSION} `, 'background:#0a76b8;color:#fff;font-weight:700;border-radius:3px 0 0 3px;padding:2px 4px', 'background:#e8eef3;color:#0a76b8;border-radius:0 3px 3px 0;padding:2px 4px');
})();
