# harmo-ui

Copy the components of [Harmo](https://harmo-ui.com), a CSS-first
UI library for dashboards and applications, into your project, with their styles,
and make them yours.

## Use

From your project's root:

```sh
npx harmo-ui add tabs
```

That copies Tabs, its styles, and whatever it needs:

```text
src/components/harmo/
  harmo.css
  tokens.css
  accents.css
  tabs/Tabs.tsx
  tabs/TabNav.tsx
  tabs/useTabsMotion.ts
  tabs/tabs.css
  provider/HarmoProvider.tsx
  lib/children.ts
  lib/customProperties.ts
  lib/types.ts
  lib/withClass.ts
```

Import `harmo.css` once, in your root layout or entry file. It lists the tokens, the
[accents](https://github.com/windrunner21/harmo#accents), and each component's styles,
and `npx harmo-ui add` keeps it up to date. `lib/customProperties.ts` lets a
component's `style` set Harmo's tokens and variables, such as
`--harmo-card-padding`, without a cast. Then use the component:

```tsx
import "@/components/harmo/harmo.css";
import { Tabs, TabList, Tab, TabPanel } from "@/components/harmo/tabs/Tabs";
```

`@/` is the path alias a default Next.js project sets up. Without one, use a relative
path.

The files are yours to change, and only React and React DOM are left to depend on.
They need both at 19.3 or later, and TypeScript.

## Commands

| Command | Effect |
| --- | --- |
| `npx harmo-ui add <name...>` | Copies components or patterns, with their styles and what they need |
| `npx harmo-ui add --all` | Copies every component |
| `npx harmo-ui add base` | Copies the optional page styles, `base.css`: the page in Harmo's font, text color, and background, with no margin around it, and room kept for its scrollbar. Listed in `harmo.css` after the tokens; `--all` leaves it out |
| `npx harmo-ui list` | Lists the components and patterns, then the page styles |
| `npx harmo-ui theme <color>` | Writes `harmo-theme.css`: your brand color, as a hex code, in every role, in light and dark mode |

| Option for `add` and `theme` | Effect |
| --- | --- |
| `-p`, `--path <folder>` | Where to write. By default `components/harmo`, or `src/components/harmo` if the project has a `src` folder. Pass it each time you use another folder |
| `-o`, `--overwrite` | Replaces files that differ from Harmo's, without asking |
| `--dry-run` | Shows what would change, and changes nothing |
| `--no-install` | For a pattern that needs npm packages, prints the command that installs them, rather than run it |

A pattern that needs npm packages, such as `kanban` with `dnd-kit`, installs
them with your project's package manager: the one `package.json`'s
`packageManager` names; inside a workspace, such as `apps/web`, the one its
root names, or whose lockfile it has; otherwise the one whose lockfile your
project has; or npm. Only the packages your project doesn't list yet, as a
dependency of any kind, at the versions Harmo's copies are tested with, and
type packages, such as `@types/three`, as dev dependencies; one you already
list is kept as it is. Nothing else installs them: not `@harmo-ui/react`,
and not any other component or pattern.

## Patterns

A pattern is an arrangement of components for a whole task, such as signing in:

```sh
npx harmo-ui add sign-in-form
```

That copies it into `patterns/sign-in-form/`, with the components it uses, and adds
its styles to `harmo.css`, after the components': first those it shares with
other patterns, such as `patterns/auth-form/`'s look, then its own. It's yours to change from
there: its words, its fields, and what it does. `npx harmo-ui list` shows the
patterns after the components.

## Your brand color

```sh
npx harmo-ui theme "#0f75b6"
```

That writes `harmo-theme.css` next to `harmo.css`, and adds it there: your color in
every role, in light and dark mode, adapted from the nearest of Harmo's accents at
the same contrast, so text and buttons pass WCAG AA. A color too light for white
text, such as a bright yellow, is darkened for text and buttons, and the file says
so. A gray's tint, behind the page you're on in Pagination, is lightened until the
gray reads on it, and the gray is darkened only if that isn't enough. Change any line you like; running it again asks before replacing a file you've
changed.

## Updates

Copied files don't update on their own, so they don't get Harmo's fixes either.
To take a newer version, run `npx harmo-ui@latest add <component>`. It never replaces a
file you've changed without asking, and files it can't ask about stay as they are.

For updates through your package manager instead, install the packages:

```sh
bun add @harmo-ui/css @harmo-ui/react
```

Choose one way for a project: copied components and installed ones each have their
own `HarmoProvider`, so a project using both needs to wrap its app in both.

## Learn more

- [Components](https://github.com/windrunner21/harmo/blob/master/docs/components/README.md):
  each one's props, under its React section
- [Theming](https://github.com/windrunner21/harmo#theming): change the copied
  `tokens.css`, or override its custom properties

Harmo is at `0.x`, so its APIs may still change between releases.

## License

[MIT](LICENSE)
