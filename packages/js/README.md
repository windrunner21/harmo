# @harmo-ui/js

Zero-dependency vanilla JavaScript behaviors for [Harmo](https://harmo-ui.com):
the same interactions, animations, and keyboard accessibility as `@harmo-ui/react`,
for plain HTML, server-rendered apps (Laravel Blade/Blaze, Rails, Django, HTMX,
Blood `pkg/http`), and any frontend framework.

## Installation

```sh
bun add @harmo-ui/css @harmo-ui/js
# or: npm install @harmo-ui/css @harmo-ui/js
```

## Quick start

Initialize everything on the page once:

```ts
import "@harmo-ui/css";
import { initHarmo, toast } from "@harmo-ui/js";

const destroy = initHarmo();

toast({
  status: "success",
  title: "Saved",
  description: "Your workspace settings are live.",
});
```

Or import only the components you use (every module is tree-shakeable and exposed as a subpath export):

```ts
import { initTabs } from "@harmo-ui/js/tabs";
import { initSelect } from "@harmo-ui/js/select";
import { initPopup } from "@harmo-ui/js/popup";
import { initListbox } from "@harmo-ui/js/listbox";

initTabs();
initPopup();
initListbox();
initSelect();
```

Or auto-initialize on load with a bundler:

```ts
import "@harmo-ui/js/auto";
```

Without a build step, load the browser bundle from a CDN (it auto-initializes on
load and exposes `window.Harmo`):

```html
<script src="https://cdn.jsdelivr.net/npm/@harmo-ui/js@0.9/dist/harmo.min.js" defer></script>
```

## Partial DOM swaps (HTMX / Turbo / Livewire / Blood)

`initHarmo(container)` tracks initialized elements with `WeakSet`s, so calling it
again on a swapped fragment safely binds new elements without double-binding
existing ones, and returns a cleanup function that removes all listeners,
observers, and timers.

## Included component modules

- **Controls & inputs:** `button`, `checkbox`, `combobox`, `copy`, `file-input`, `highlight`, `mentions`, `otp-input`, `password`, `search`, `select`, `textarea`
- **Dates & time:** `calendar`, `date-picker`, `time-picker`, `date-filter`
- **Menus & overlays:** `command-menu`, `dialog`, `dropdown-menu`, `language-picker`, `launcher`, `listbox`, `popup`, `toast`, `tooltip`
- **Navigation & layout:** `footer`, `header`, `menu-button`, `navigation-menu`, `sidebar`, `table`, `table-of-contents`, `tabs`
- **Filtering, tags & files:** `drag-files`, `drop-zone`, `file-list`, `filter-bar`, `filter-chip`, `filters`, `tag`, `tag-list`
- **Chat & AI:** `composer`, `conversation`

## Zero built-in text

`@harmo-ui/js` never hardcodes English strings into your DOM. Any localized label,
empty-state text, plural template, or validation message comes from your HTML
attributes (`data-empty-label`, `data-clear-label`, `data-copied-label`,
`data-show-label`/`data-hide-label`, `data-more-text`/`data-more-label`,
`data-error-message`, etc.) or `Intl` APIs using the page's `[lang]` / `data-locale`.

## Custom events

- `harmo:tab` — `.htabs` active tab change (`detail: { tab, panel }`)
- `harmo:select` — `.hselect` selection change (`detail: { values, labels }`)
- `harmo:change` — `.hcombobox` value change (`detail: { value, values, label }`)
- `harmo:command` — `.hcommand-menu` option picked, cancelable (`detail: { option, value }`)
- `harmo:date` — `.hcalendar` / `.hdate-picker` date selection (`detail: { date }` or `{ value }`)
- `harmo:time` — `.htime-picker` time selection (`detail: { value }`)
- `harmo:date-filter` — `.hfilter-chip` date filter applied/cleared (`detail: { gte, lte }`)
- `harmo:filter` — `.hfilter-chip` values updated (`detail: { values, labels }`)
- `harmo:filter-bar` — `.hfilter-bar` active item changed (`detail: { item, value }`)
- `harmo:language` — `.hlanguage-picker` language selected (`detail: { lang, option }`)
- `harmo:mention` — `.hmentions` mention inserted (`detail: { trigger, value, option }`)
- `harmo:complete` — `.hotp-input` full code entered, cancelable (`detail: { value }`)
- `harmo:files` — `.hdrop-zone` / `.hfile-input` / `.hcomposer` files picked or dropped (`detail: { files }`)
- `harmo:file-remove` — `.hfile-list` row remove clicked, cancelable (`detail: { row }`)
- `harmo:tag-remove` — `.htag-remove[data-remove]` clicked, cancelable (`detail: { tag }`)
- `harmo:hold` — `.hbutton[data-hold]` held to completion
- `harmo:toggle` — `.hbutton[data-toggle]`, `.hmenu-button`, or `.hlauncher` toggled
- `harmo:collapse` — `.hsidebar` collapsed/expanded (`detail: { collapsed }`)
- `harmo:copy` — `.hcopy` clipboard copy succeeded (`detail: { value }`)
- `harmo:submit` / `harmo:stop` — `.hcomposer` message submitted (cancelable) or stopped
- `harmo:jump` — `.hconversation` Jump to latest clicked
- `harmo:toast` — dispatch on `document` with `ToastOptions` in `detail` to trigger a toast from anywhere

## License

MIT
