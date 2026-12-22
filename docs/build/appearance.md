# Appearance: colour themes, grayscale, church-season look, greeting fonts

Colour themes, grayscale and the church-season look are **light mode only**. Dark mode keeps its own look whatever is chosen (`html.dark` pins `--accent-rgb`, and the dark mesh uses fixed colours), with one exception: the **Blue sky** theme turns dark mode into a night sky with stars (below).
Printed certificates and lists are never changed.

## Files
| File | Role |
|---|---|
| `web/src/appearance.tsx` | palettes, season palettes, the state and its storage, `AppearanceProvider` / `useAppearance`, `SeasonDecor`, the picker (`AppearanceButton`), greeting fonts (`WISH_FONTS`) |
| `web/src/liturgy.ts` | the church calendar: `easter`, `adventStart`, `churchSeason(date, rite)`, `previewSeason(theme, rite)` |
| `web/src/theme.ts` | `createAppTheme(primary)`: the MUI theme; the glass surface values (`glass`) |
| `web/src/main.tsx` | builds the MUI theme from the accent in force |
| `web/src/index.css` | CSS variables for the light background (`--m-base`, `--m1…4`, `--g-a`, `--g-b`, `--accent-rgb`), `.season-decor` animations, the grayscale rule |

## Colour themes and grayscale
Six palettes (Champagne is the default, then Ocean, Rose, Forest, Sunset, Blue sky) each set the background gradient, the two drifting glows and the accent colour through CSS variables.
**Grayscale** is `html[data-gray="on"]:not(.dark) { filter: grayscale(1) }`, switched off when printing.

## Church-season look
`churchSeason(date, rite)` returns the season, its theme, a name, a detail ("Week 3 of 7"), a greeting (English and Malayalam) and the number of Advent candles lit.
Dates are counted from Easter (Meeus/Jones/Butcher): Pentecost Sunday is Easter + 49; Easter season is Easter to Easter + 48; Holy Week is the 7 days before Easter (Good Friday and Holy Saturday use the gray look);
Lent starts at Ash Wednesday (Latin, Easter − 46) or the Monday of the Great Fast (Syro-Malabar, Easter − 48, with Pethratha Sunday the day before); Christmas runs 25 December to 6 January;
Advent runs from the fourth Sunday before Christmas to 24 December, with Gaudete on its third Sunday. Everything else is Ordinary Time, which uses the chosen colour theme.
The rite comes from *Parish Settings* (cached in `localStorage` as `matricula.rite`); Syro-Malabar uses names such as Annunciation (Subara), Nativity, Great Fast and Resurrection.
The season is re-evaluated every 10 minutes, so it switches by itself at midnight.

Each seasonal look has its own accent, background mesh and two glows (`SEASON_PALETTES`). **Ornaments** (`SeasonDecor`, SVG stars) are:

| Season | Ornaments |
|---|---|
| Christmas | 44, falling |
| Easter | 38, rising |
| Pentecost | 34, rising |
| Advent, Gaudete | 30, blinking slowly at random (each on its own 7–16 s cycle) |
| Lent, Holy Week, Good Friday | none, on purpose |

Falling and rising ornaments are 8–26 px. They are hidden in dark mode, in print and when Windows' "animation effects" are off (a still scatter instead).
The checks that ran: the calendar was tested against known dates for 2024–2030, and every day from 1990 to 2100 gets a season for both rites.

## The picker (palette icon in the top bar)
Colour theme · **Seasonal look** (Automatic, Off, or preview any season, which also shows that season's name and greeting) · *Seasonal decorations* · **Greeting font** · *Grayscale* · Reset.
The choice is stored per browser in `localStorage` as `matricula.appearance` (`{ palette, gray, season, decor, wishFont }`) and applied before the first paint, so there is no flash.

## Greeting fonts
`WISH_FONTS`: **Script** (Great Vibes, default), **Handwritten** (Dancing Script), **Classic italic** (Playfair Display) and **Plain**; Malayalam text uses Chilanka (Script, Handwritten) or Manjari (Classic).
All are bundled with `@fontsource`, so they work offline.

## Surfaces and text
Light-mode text is pure black (`text.primary` `#000000`); grey secondary text is unchanged. The shared glass surface (cards, tables, dialogs) is about 80% opaque in light mode and 74% in dark;
tiles, quick-action buttons and header pills about 90% in light mode (`docs/decisions.md` §11).

## Blue sky: clouds by day, stars by night (`SkyClouds` in `appearance.tsx`, rules at the end of `index.css`)
Shown only when Blue sky is the look in force (`html[data-palette="sky"]`), so a church season that overrides the theme hides it.
* **Light mode:** eight soft white clouds drift left to right at 84 to 165 seconds per crossing, at different heights and with negative delays so the sky is already full on load (`@keyframes cloud-drift`), and bob gently up and down (`cloud-bob`). Each cloud is generated (`cloudShape`) from 23 to 30 puffs of random sizes, taller in the middle and flat underneath, roughened with SVG fractal noise (`feTurbulence` + `feDisplacementMap`) and softened with a blur, over a blurred blue-grey underside, so no two clouds look alike. They run at 60 frames per second.
* **Dark mode:** `html.dark[data-palette="sky"] .mesh-bg` is a deep navy sky that lightens towards the horizon, with 96 twinkling stars at fixed pseudo-random positions (the same sky every visit; about one in ten is larger and brighter).
* Both layers sit behind the glass (`z-index: -1`), are hidden when printing, and stand still when "reduce motion" is on. No other theme's dark mode is touched.

## Light/dark without a flash
A small script in `web/index.html` reads the saved mode (`mui-mode`) or the system setting and sets `html.dark`, the colour scheme and the page colour **before the first paint**; `main.tsx` starts React in the same mode (`initialMode`, not `system`); `ModeClass` in `App.tsx` keeps the class in step with a layout effect and leaves it alone until the mode is known; and `.mesh-bg` no longer has a colour transition. Before this, dark-mode users saw a light first frame and a slow fade on every load.
