# Harmo

Composable UI building blocks you can install, adapt, or copy into your project.
Familiar to use, polished by default.

Harmo is a CSS-first UI library for dashboards and applications. Every
component is a native HTML element with one class, styled by plain CSS and
themed with custom properties. Use it as HTML and CSS (with `@harmo-ui/js`
for interactive behavior), through its React components, or by copying the
source into your project and making it yours.
Its name comes from the Greek idea of fitting things together: small, useful
pieces that compose into more capable interfaces.

> **Status:** Early development, at `0.x`: APIs may still change between
> releases.

[Website](https://harmo-ui.com) ·
[Components](docs/components/README.md) ·
[Playground](#playground) ·
[Philosophy](docs/philosophy.md) ·
[For AI agents](llms.txt) ·
[Changelog](CHANGELOG.md) ·
[Contributing](CONTRIBUTING.md)

## Why Harmo

- **Composable building blocks.** Each component has one clear job, and they
  fit together without knowing your product: Popup and Listbox make a Select,
  and Field arranges any control's label, description, and error.
- **Native first.** Real `<button>`, `<input>`, and `<a>` elements, with their
  native attributes, keyboard behavior, and semantics preserved.
- **One markup for HTML and React.** The React components render exactly the
  HTML in the docs, which a test checks, and do what the example scripts do.
- **Themeable without fighting CSS.** A palette plus semantic roles, exposed
  as `--harmo-*` custom properties, with low-specificity selectors so your
  overrides win.
- **Polished by default.** Considered spacing, focus states, and motion, with
  reduced-motion alternatives.
- **Ready for agents.** Every component page opens with a Contract table, and
  [llms.txt](llms.txt) indexes the docs and the rules for using them.

The principles behind these choices are in
[docs/philosophy.md](docs/philosophy.md).

## Installation

There are two ways to use Harmo in a project. Choose one.

**Install it,** and get updates through your package manager:

```sh
bun add @harmo-ui/css @harmo-ui/react
# or, for HTML without React:
bun add @harmo-ui/css @harmo-ui/js
```

[`@harmo-ui/react`](https://www.npmjs.com/package/@harmo-ui/react) needs React 19.3
or later. For plain HTML, server-rendered apps, or any other framework, install
[`@harmo-ui/css`](https://www.npmjs.com/package/@harmo-ui/css) and
[`@harmo-ui/js`](https://www.npmjs.com/package/@harmo-ui/js), or load both from a
CDN as below.

**Copy it,** and make it yours:

```sh
npx harmo-ui add tabs
```

[`harmo-ui`](https://www.npmjs.com/package/harmo-ui) copies a component, its styles,
and what it needs into your project, so you can change anything. Copied files don't
get updates on their own.

## Quick start

### HTML and CSS

Load the full stylesheet, tokens and every component, then use the `.h*`
classes:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@harmo-ui/css@0.9/dist/index.css" />

<button class="hbutton" type="button">
  <span class="hbutton-label">Save changes</span>
</button>

<button class="hbutton" data-variant="secondary" type="button">
  <span class="hbutton-label">Cancel</span>
</button>

<a class="hlink" href="/reports">View reports</a>
```

To load only what you need, import `tokens.css` once, then each component:

```css
@import "@harmo-ui/css/tokens.css";
@import "@harmo-ui/css/button.css";
@import "@harmo-ui/css/link.css";
```

Component files use the `--harmo-*` properties without defining them, so
`tokens.css` is required. Some components also need companion files, such as
`popup.css` and `listbox.css` for `select.css`; see
[Loading the CSS](docs/components/README.md#loading-the-css).

`base.css`, which isn't part of `index.css`, puts the page itself in
Harmo's font, text color, and background, with no margin around it, so a
Header's frosted bar and every component sit on Harmo's background in light
and dark mode. Load it once, after the tokens; any rule of yours for `html`
or `body` wins over it, unless it's in a cascade layer, which loses to
Harmo's unlayered styles:

```css
@import "@harmo-ui/css/base.css";
```

It also keeps room for the page's scrollbar when there's nothing to scroll,
where scrollbars take room, as on Windows and Linux, so the page doesn't
shift sideways between a long page and a short one, or as a Dialog or Drawer
opens. In an app whose page never scrolls, only its panes, that room is an
empty strip at its side; turn it off there:

```css
html {
  scrollbar-gutter: auto;
}
```

With the CLI, which copies the styles rather than installing them, copy it
with its own command, as `add --all` leaves it out; it's listed in
`harmo.css` after the tokens:

```sh
npx harmo-ui add base
```

Components with behavior, such as Select, Tabs, and Tooltip, need a script
that keeps their attributes current. [`@harmo-ui/js`](packages/js/README.md)
ships all of them with zero dependencies and zero built-in text — load the
auto-initializing bundle from a CDN, or import `initHarmo()` or individual
component modules such as `@harmo-ui/js/tabs`:

```html
<script src="https://cdn.jsdelivr.net/npm/@harmo-ui/js@0.9/dist/harmo.min.js" defer></script>
```

```ts
import { initHarmo } from "@harmo-ui/js";

const destroy = initHarmo();
```

Each component page's "What a script does" lists the contract it implements.
The React components do it for you.

### React

`@harmo-ui/react` renders the same markup and does what the scripts do. Load the
CSS once, then use the components:

```tsx
import "@harmo-ui/css";
import { Button, Field, Input, Link } from "@harmo-ui/react";

<Button type="submit">Save changes</Button>
<Button variant="secondary">Cancel</Button>

<Link href="/reports">View reports</Link>

<Field label="Email address" description="We'll send your receipt here.">
  <Input name="email" type="email" />
</Field>
```

Set your router's link component and your framework's image component once,
at the root. Every link a component renders uses the link component: Link,
Button and Card with `href`, TabLink, FilterBarItem with `href`,
NavigationMenuLink and NavigationMenuRow, Pagination with `href`, SidebarItem
and SidebarSubItem, and DataTable's `rowHref`; Avatar uses the image component.
In the Next.js App
Router, do it in a Client Component, because a Server Component can't pass
functions to one, and wrap your root layout's `{children}` in it:

```tsx
"use client";

import NextImage from "next/image";
import NextLink from "next/link";
import { HarmoProvider } from "@harmo-ui/react";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <HarmoProvider linkComponent={NextLink} imageComponent={NextImage}>
      {children}
    </HarmoProvider>
  );
}
```

Harmo builds in no text: every word a component shows or announces comes from
you, so an app in any language reads as one. Each component page's React
section lists its props.

## Components

| Group | Components |
| --- | --- |
| Actions | [Button](docs/components/button.md), [Copy Button](docs/components/copy.md), [Link](docs/components/link.md) |
| Forms | [Calendar](docs/components/calendar.md), [Checkbox](docs/components/checkbox.md), [Combobox](docs/components/combobox.md), [Composer](docs/components/composer.md), [Date Picker](docs/components/date-picker.md), [Drop Zone](docs/components/drop-zone.md), [Field](docs/components/field.md), [File Input](docs/components/file-input.md), [File List](docs/components/file-list.md), [Input](docs/components/input.md), [Mentions](docs/components/mentions.md), [OTP Input](docs/components/otp-input.md), [Password Input](docs/components/password.md), [Phone Input](docs/components/phone-input.md), [Radio](docs/components/radio.md), [Search](docs/components/search.md), [Segmented Control](docs/components/segmented.md), [Select](docs/components/select.md), [Settings List](docs/components/settings.md), [Switch](docs/components/switch.md), [TextArea](docs/components/textarea.md), [Time Picker](docs/components/time-picker.md) |
| Overlays | [Dialog](docs/components/dialog.md), [Drawer](docs/components/drawer.md), [Dropdown Menu](docs/components/dropdown-menu.md), [Launcher](docs/components/launcher.md), [Listbox](docs/components/listbox.md), [Popup](docs/components/popup.md), [Tooltip](docs/components/tooltip.md) |
| Navigation | [Account Menu](docs/components/account-menu.md), [Breadcrumb](docs/components/breadcrumb.md), [Command Menu](docs/components/command-menu.md), [Footer](docs/components/footer.md), [Header](docs/components/header.md), [Language Picker](docs/components/language-picker.md), [Menu Button](docs/components/menu-button.md), [Navigation Menu](docs/components/navigation-menu.md), [Pagination](docs/components/pagination.md), [Sidebar](docs/components/sidebar.md), [Table of Contents](docs/components/table-of-contents.md), [Tabs](docs/components/tabs.md) |
| Data | [Date Filter](docs/components/date-filter.md), [Filter Bar](docs/components/filter-bar.md), [Filter Chip](docs/components/filter-chip.md), [Filters](docs/components/filters.md), [Selection Bar](docs/components/selection-bar.md), [Table](docs/components/table.md), [Toolbar](docs/components/toolbar.md) |
| Feedback | [Banner](docs/components/banner.md), [Empty State](docs/components/empty-state.md), [Meter](docs/components/meter.md), [Skeleton](docs/components/skeleton.md), [Spinner](docs/components/spinner.md), [Toast](docs/components/toast.md) |
| Display | [Accordion](docs/components/accordion.md), [Avatar](docs/components/avatar.md), [Badge](docs/components/badge.md), [Card](docs/components/card.md), [Conversation](docs/components/conversation.md), [Kbd](docs/components/kbd.md), [Message](docs/components/message.md), [Prose](docs/components/prose.md), [Section](docs/components/section.md), [Showcase Card](docs/components/showcase-card.md), [Stat](docs/components/stat.md), [Status](docs/components/status.md), [Tag](docs/components/tag.md), [Tag List](docs/components/tag-list.md) |
| Icons | [Icons](docs/components/icons.md), [ChevronToArrow](docs/components/chevron-to-arrow.md), [Expand Chevron](docs/components/expand-chevron.md) |

Every page has the same sections: a Contract table, copyable markup, the
options, appearance and states, accessibility, what a script does, the React
component, and the tokens it reads.

## Patterns

A pattern is an arrangement of components for a whole task, such as signing in.
Copy one into your app with `npx harmo-ui add <pattern>`, then change it as your
own code; each comes in React and in HTML. In React, a form takes `action`, a
form action such as a Next.js server action, and works without JavaScript.

| Pattern | Does |
| --- | --- |
| [Sign-in Form](docs/patterns/sign-in-form.md) | Signs someone in with their email and password, or with another account, such as Google, with a link to reset the password and, if you like, a code as a second step |
| [Sign-up Form](docs/patterns/sign-up-form.md) | Creates an account with a name, an email, and a password, or with another account, such as Google, and, if you like, confirms the email by a link or a code |
| [Reset Password](docs/patterns/reset-password.md) | Sends a link to reset a forgotten password, then sets a new one |
| [Account Forms](docs/patterns/account-forms.md) | Signs someone in, creates an account, or sends a link to reset a password, switching between them in place, such as in a Dialog |
| [Verify Code](docs/patterns/verify-code.md) | Asks for a one-time code, such as a sign-in's second step or one that confirms an email, with a new code after a wait |
| [Chat](docs/patterns/chat.md) | A conversation with an assistant: an AI chat, a copilot beside your app's content, or a support chat that opens from a corner |
| [Globe](docs/patterns/globe.md) | The world in dots, turning slowly, with routes arcing between places, drawn with three.js |
| [Kanban](docs/patterns/kanban.md) | A board whose cards are dragged from column to column, or moved from each card's menu, saving each move with your app |
| [Contact Form](docs/patterns/contact-form.md) | Lets people reach your team: a message, a sales inquiry, a support request, and help with an order |

## Theming

Harmo's colors, type, and shapes are `--harmo-*` custom properties. The quickest
way to change its color is an accent. For your own brand color, generate a
theme. Any token can also be set by hand.

### Accents

`data-harmo-accent` recolors everything inside it, in light and dark mode: text
and links in the primary, checked marks and their tints, buttons, switches, and
the focus ring.

```html
<html data-harmo-accent="blue">
```

The accents are `purple` (the default), `blue`, `teal`, `green`, `amber`, `red`,
`pink`, and `mono`, which is black, or near-white in dark mode. Each has the
same contrast as the purple in every role, so text, and the text on buttons,
pass WCAG AA in both modes. Put the attribute on any element to recolor only
that part of the page. `index.css` includes `accents.css`, and
`npx harmo-ui add` copies it with `tokens.css`; with per-component imports,
load `accents.css` after `tokens.css`.

### Your brand color

```sh
npx harmo-ui theme "#0f75b6"
```

That writes `harmo-theme.css`: your color in every role, in light and dark
mode, adapted from the nearest accent at the same contrast, so text and buttons
pass WCAG AA too. A color too light for white text, such as a bright yellow, is
darkened for text and buttons, and the file says so. A gray's tint, behind the
page you're on in Pagination, is lightened until the gray reads on it, and the
gray is darkened only if that isn't enough. It's ordinary CSS: change
any line you like, since your values win over Harmo's wherever the file loads.
In a project with a `harmo.css` from `npx harmo-ui add`, it's added there.

### Tokens

Token names say what is colored, then the variant, then the state
(`--harmo-color-primary-hover`). `--harmo-color-*` names are semantic roles;
plain names such as `--harmo-purple` are the palette they default to, so you can
re-theme by changing roles without touching components. The font is the
system's by default. To match an existing app, set it once:

```css
:root {
  --harmo-font-family: "Helvetica Neue", Helvetica, sans-serif;
}
```

Token defaults are declared on `:where(:root)`, and accents with `:where()`
too, so your overrides on `:root` win whichever stylesheet loads last, over an
accent on `<html>` as well. An accent on a section sets its colors on that
section, which win inside it over what it inherits from `:root`: to change one,
override it on the section. For a local theme, override the role on the
component or a containing element instead of `:root`. Tokens built from another
token are worked out on `:root`, so a local override doesn't reach them:
redeclare those in the same place.

```css
.dark-panel {
  --harmo-color-focus: #8ab4ff;
  --harmo-focus-outline: 2px solid var(--harmo-color-focus);
}
```

A page's own content can line up with Header and Footer through
`--harmo-page-width`, 75rem, and `--harmo-page-padding`, 16px, which both
default to; change them once, on `:root`, and all three follow:

```css
.page {
  box-sizing: border-box;
  max-inline-size: var(--harmo-page-width);
  margin-inline: auto;
  padding-inline: var(--harmo-page-padding);
}
```

The built tokens are `--harmo-focus-outline`; the primary fills;
`--harmo-color-on-primary` and `--harmo-color-on-danger`; the link, input,
switch, icon, status, and secondary-button tokens;
`--harmo-button-font-weight`; `--harmo-card-padding` and
`--harmo-page-padding`, from `--harmo-space-sm`; and the button and chevron
durations; see `tokens.css`. A role is built from its palette color
too, such as `--harmo-color-text` from `--harmo-black`, so change the role
itself. Each component page lists every token it reads.

To set your primary color by hand, rather than with `harmo-ui theme`, set its
whole family, as a theme and every accent do: `--harmo-color-primary`,
`--harmo-color-primary-hover`, `--harmo-color-primary-active`, and
`--harmo-color-primary-tint`; the fills behind white text,
`--harmo-color-primary-fill`, `-fill-hover`, and `-fill-active`, with
`--harmo-color-on-primary` for that text and
`--harmo-switch-thumb-color-background`; `--harmo-color-focus`, with
`--harmo-focus-outline` redeclared beside it; and `--harmo-link-color-text`,
`--harmo-link-visited-color-text`, and `--harmo-link-hover-text-decoration`.
Only the light fills follow the primary by themselves: the focus ring and
links keep Harmo's purple until you set them.

### Dark mode

Harmo's colors come in light and dark pairs, through CSS's `light-dark()`. A
page stays light, even on a dark system, until it opts in with
`color-scheme`, or a `<meta name="color-scheme">`, such as Next.js's
`viewport.colorScheme` writes:

```css
:root { color-scheme: dark; }        /* always dark */
:root { color-scheme: light dark; }  /* follows the system */
.sidebar { color-scheme: dark; }     /* one part of the page */
```

A bundler that lowers `light-dark()` for older browsers, as Lightning CSS
does by default in Next.js 16, and as Bun's does, writes each color as two,
one of which a pair of variables turns off, set where it sees a
`color-scheme` in the CSS it compiles. `tokens.css` sets them for light, so
every color resolves with no `color-scheme` anywhere. In such a build, the
colors follow the `color-scheme` in your stylesheets, compiled by the same
bundler, not a `<meta>` or one set from a script: to switch at runtime,
toggle a class whose rule sets `color-scheme`, such as `:root.dark`. Keep
that rule out of a cascade layer, such as Tailwind's `@layer base`: Harmo's
own, for light, aren't in one, so they'd win over it. And the tokens are worked out
on `:root`, so a part of the page in its own `color-scheme`, such as
`.sidebar` above, takes it only where the browser does `light-dark()`
itself, as every browser since 2024 does.

Every accent, and every theme `harmo-ui theme` writes, covers both modes. To set
colors by hand for both, give each as a pair, such as
`light-dark(#0f75b6, #30aed9)`. Button and Switch use the
`--harmo-color-primary-fill` tokens rather than the primary: a dark-mode primary
light enough to read as text on a dark page is too light to sit behind white
text.

## Browser support

Harmo targets current versions of Chrome, Edge, Firefox, and Safari. It uses
the popover attribute, CSS anchor positioning (in all major browsers since
January 2026), `field-sizing: content` (since June 2026), `@starting-style`,
and `:has()`; see
[Browser features used](docs/components/README.md#browser-features-used).

## Playground

Two playgrounds show every component and variation, with the code to copy:
one in plain HTML and CSS, the other built with the React components. Both
open straight from disk, no server needed:

```sh
mise run build:playground          # then open examples/html/dist/index.html
mise run build:react-playground    # then open examples/react/dist/index.html
```

## For AI agents

[llms.txt](llms.txt) indexes the docs and the rules for writing Harmo markup
and using the React components. Every component page opens with a Contract
table: the files to load, the elements and parts, the required attributes,
what must be unique, and what a script does.

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) covers setup with mise and Bun, the
project's layout, and how the CSS, docs, examples, and tests fit together.

## About

Harmo is built and maintained by **Imran Hajiyev**, extracted from components
originally built for production dashboard work, so every component here has
already survived real use.

- X: [x.com/imranhajiyev](https://x.com/imranhajiyev)
- LinkedIn: [linkedin.com/in/imranhajiyev](https://www.linkedin.com/in/imranhajiyev)

## License

[MIT](LICENSE)
