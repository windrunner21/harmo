# Skeleton

A placeholder shaped like the content that's loading, holding its space until
data arrives so the layout doesn't jump. Pair with [Spinner](spinner.md) for
in-flight actions and [Empty State](empty-state.md) when there's nothing to
show.

## Contract

| Item | Requirement |
| --- | --- |
| CSS | `skeleton.css` |
| Element | `<span class="hskeleton">` for standalone placeholders; `<div class="hskeleton-wrap">` around real content; `<div class="hskeleton-region">` around live data that revalidates |
| Parts | `.hskeleton-line` inside a multi-line `.hskeleton[data-lines]`; `.hskeleton-content` and `.hskeleton hskeleton-overlay` inside `.hskeleton-wrap` |
| Required | `aria-hidden="true"` on standalone `.hskeleton` and `.hskeleton-overlay`; `aria-busy="true"` on `.hskeleton-wrap` (with `inert` and `aria-hidden="true"` on `.hskeleton-content`) while loading, and on `.hskeleton-region` while refreshing |
| Unique | None |
| Script | None |

## Markup

Standalone shapes:

```html
<span class="hskeleton" style="--hskeleton-width: 100%; --hskeleton-height: 200px" aria-hidden="true"></span>

<span class="hskeleton" data-shape="text" data-lines aria-hidden="true">
  <span class="hskeleton-line"></span>
  <span class="hskeleton-line"></span>
  <span class="hskeleton-line"></span>
</span>

<span class="hskeleton" data-shape="circle" style="--hskeleton-width: 32px; --hskeleton-height: 32px" aria-hidden="true"></span>
```

Wrapping real content so its exact footprint is preserved while loading:

```html
<div class="hskeleton-wrap" aria-busy="true">
  <div class="hskeleton-content" inert aria-hidden="true">
    <div class="hstat">…</div>
  </div>
  <span class="hskeleton hskeleton-overlay" aria-hidden="true"></span>
</div>
```

When data arrives, remove `aria-busy="true"` from `.hskeleton-wrap` and `inert`
and `aria-hidden="true"` from `.hskeleton-content`: `.hskeleton-overlay` hides
automatically and `.hskeleton-content` fades in over 200ms.

Dimming stale data while a region revalidates (e.g. changing a filter with
previous data kept on screen):

```html
<div class="hskeleton-region" aria-busy="true">
  …existing stats, table, or chart…
</div>
```

## Options

| Hook | Effect |
| --- | --- |
| (default) | Rectangle with `--harmo-border-radius` (8px), full width, 1rem tall |
| `data-shape="text"` | Single line of text: `1em` tall with vertical margin matching `--harmo-font-line-height` and `--harmo-border-radius-sm` (4px) |
| `data-lines` with `.hskeleton-line` children | Flex column of text lines `--harmo-space-2xs` (6px) apart, with the last line at `--hskeleton-last-line-width` (70%) |
| `data-shape="circle"` | Round (`--harmo-border-radius-full`), defaulting to `--harmo-avatar-size` (40px); setting `--hskeleton-width` alone keeps it circular |
| `data-static` | Disables the shimmer sweep |
| `aria-busy="true"` on `.hskeleton-wrap` | Shows `.hskeleton-overlay` over the wrapped content's footprint; removing it fades `.hskeleton-content` in |
| `aria-busy="true"` on `.hskeleton-region` | Dims the region to `--hskeleton-refreshing-opacity` (0.55) while keeping controls interactive |
| `--hskeleton-width`, `--hskeleton-height` | Inline and block size of the placeholder; on `.hskeleton-wrap`, applies only while `aria-busy="true"` so loaded content sizes naturally |
| `--hskeleton-color-background` | Placeholder surface color; translucent neutral tint over `--harmo-color-text` by default so it stays visible on both `--harmo-color-background` and tinted [Cards](card.md) |
| `--hskeleton-color-shimmer` | Sheen highlight color |
| `--hskeleton-duration` | Shimmer loop length: `1.6s` |
| `--hskeleton-last-line-width` | Width of the final `.hskeleton-line`: `70%` |
| `--hskeleton-refreshing-opacity` | Opacity of `.hskeleton-region[aria-busy="true"]`: `0.55` |

## Appearance and states

- Surface: a subtle translucent neutral tint (`8%` light / `10%` dark of
  `--harmo-color-text`) so placeholders read cleanly on white, dark mode, and
  default tinted [Cards](card.md) alike.
- Shimmer: a GPU-composited `transform: translateX()` sweep on `::after` over
  `--hskeleton-duration` (`1.6s`) with a calm pause between sweeps, mirrored in
  right-to-left layouts. No per-frame `background-position` repaints.
- Loaded reveal (`.hskeleton-wrap`): when `aria-busy="true"` is removed,
  `.hskeleton-content` fades from `0` to `1` over 200ms
  (`--harmo-duration-normal`, `--harmo-ease-out-cubic`) with no scale or
  translate movement. Content mounted without `aria-busy="true"` starts at full
  opacity with no replay fade.
- Revalidation (`.hskeleton-region`): fades between `1` and `0.55` over 150ms
  (`--harmo-duration-fast`, `--harmo-ease-out-cubic`) while staying interactive
  so rapid filter changes remain interruptible.
- Reduced motion (`prefers-reduced-motion: reduce`): the looping shimmer stops
  so placeholders render as calm static surfaces; the gentle opacity fades for
  loaded reveal and revalidation dimming stay.
- Forced colors (Windows contrast themes): placeholders draw a `1px solid
  GrayText` outline with a transparent fill and no shimmer.

## Accessibility

- Standalone `.hskeleton` bars and `.hskeleton-overlay` carry
  `aria-hidden="true"` so screen readers skip decorative placeholders.
- Containers holding loading placeholders, `.hskeleton-wrap`, and
  `.hskeleton-region` use `aria-busy="true"` while loading or refreshing. Add a
  visually hidden `role="status"` region in your app's language when screen
  readers should announce loading or completion.
- Inside `.hskeleton-wrap[aria-busy="true"]`, `.hskeleton-content` carries
  `inert` and `aria-hidden="true"` so hidden controls cannot receive keyboard
  focus or be read until data arrives.

## What a script does

None. Toggle `aria-busy="true"` (along with `inert` and `aria-hidden="true"` on
`.hskeleton-content`) as your data loads or revalidates.

## React

`<Skeleton>` renders a standalone `<span class="hskeleton">` placeholder, or,
when given `loading` and `children`, wraps its children in
`<div class="hskeleton-wrap">` to preserve their intrinsic dimensions and fade
them in when `loading` flips from `true` to `false`. `<SkeletonRegion>` renders
`<div class="hskeleton-region">` and dims its children while `refreshing` is
`true`. Other props are the underlying `<span>` or `<div>`'s attributes.

| Prop | Effect |
| --- | --- |
| `shape` | `"rect"` (default), `"text"`, or `"circle"` |
| `width`, `height` | Size (`number` in px, or any CSS length); sets `--hskeleton-width` and `--hskeleton-height` (in wrapper mode, only while `loading` is `true` so loaded content isn't constrained) |
| `lines` | Number of text lines (`shape="text"`, standalone only); renders `.hskeleton-line` children with a shorter last line |
| `animated` | Shimmer sweep, `true` by default; `false` sets `data-static` |
| `loading` | Enables wrapper mode around `children`: shows the skeleton overlay while `true` and fades children in when it flips to `false` |
| `refreshing` on `SkeletonRegion` | Sets `aria-busy="true"` to dim the region while stale data revalidates |

```tsx
<Skeleton width="100%" height={200} />
<Skeleton shape="text" lines={3} />
<Skeleton shape="circle" width={32} height={32} />

<Skeleton loading={isLoading}>
  <Stat label="Open tickets" value={data?.total ?? 0} />
</Skeleton>

<SkeletonRegion refreshing={isFetching}>
  <StatGroup>…</StatGroup>
</SkeletonRegion>
```

## Tokens

`--harmo-avatar-size`, `--harmo-border-radius`, `--harmo-border-radius-full`,
`--harmo-border-radius-sm`, `--harmo-color-text`, `--harmo-duration-fast`,
`--harmo-duration-normal`, `--harmo-ease-out-cubic`, `--harmo-font-line-height`,
`--harmo-space-2xs`.
