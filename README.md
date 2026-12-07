# liquid-glass

Liquid Glass components for the web, modeled on iOS 27. Use them with Vue 3, React 19 or plain JavaScript.

A WebGL2 lens reads the page behind each piece of glass and bends it at the rim.
Where WebGL2 is not available, every component keeps a CSS look (`backdrop-filter`).

> Unofficial. This project is not affiliated with or endorsed by Apple.
> iOS and Liquid Glass are names of Apple Inc.

## Packages

| Package | For | Contents |
| --- | --- | --- |
| [`@bitoflab/liquid-glass-vue`](packages/vue) | Vue 3.5+ | 44 components, `useGlass`, `glassSettings` |
| [`@bitoflab/liquid-glass-react`](packages/react) | React 19+ | The same 44 components, `useGlass`, `useGlassSettings` |
| [`@bitoflab/liquid-glass-core`](packages/core) | Plain JavaScript | The glass engine and the shared styles. The Vue and React packages use it. |

## Components

The Vue and React packages have the same components, with the same names. The props are the same, with the changes in the React section.

| Family | Components |
| --- | --- |
| Foundation | `GlassSurface`, `GlassPanel`, `GlassGroup` |
| Controls | `GlassButton`, `GlassButtonGroup`, `GlassToggle`, `GlassCheckbox`, `GlassSlider`, `GlassSlideToConfirm`, `GlassSegmented`, `GlassSearchField`, `GlassTokenField`, `GlassTextField`, `GlassTextEditor`, `GlassStepper`, `GlassSelect`, `GlassColorPicker` |
| Bars | `GlassTabBar`, `GlassNavBar`, `GlassToolbar`, `GlassScrollEdge`, `GlassSidebar`, `GlassInspector` |
| Overlays | `GlassSheet`, `GlassAlert`, `GlassPopover`, `GlassMenu`, `GlassConfirmationDialog`, `GlassContextMenu`, `GlassEditMenu`, `GlassToast`, `GlassBanner` |
| Values | `GlassPicker`, `GlassDatePicker`, `GlassProgress`, `GlassGauge`, `GlassPageControl`, `GlassBadge` |
| Lists | `GlassList`, `GlassListSection`, `GlassListRow`, `GlassDisclosure`, `GlassSectionIndex`, `GlassPullToRefresh` |

## Usage

The packages are not on npm yet. Clone the repository and build them with `pnpm build` (see Development).

### Vue

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { GlassSurface, GlassTabBar } from '@bitoflab/liquid-glass-vue'

const tab = ref('home')
const tabs = [
  { value: 'home', label: 'Home' },
  { value: 'library', label: 'Library' },
]
</script>

<template>
  <GlassSurface class="screen" scroll>
    <MyContent />
    <template #chrome>
      <GlassTabBar v-model="tab" :items="tabs" />
    </template>
  </GlassSurface>
</template>
```

### React

```tsx
import { useState } from 'react'
import { GlassSurface, GlassTabBar } from '@bitoflab/liquid-glass-react'

const tabs = [
  { value: 'home', label: 'Home' },
  { value: 'library', label: 'Library' },
]

export function Screen() {
  const [tab, setTab] = useState<string | number>('home')
  return (
    <GlassSurface className="screen" scroll chrome={<GlassTabBar value={tab} onChange={setTab} items={tabs} />}>
      <MyContent />
    </GlassSurface>
  )
}
```

The React props follow the Vue props. These rules convert one to the other:

| Vue | React |
| --- | --- |
| `v-model` | `value` and `onChange`, or `defaultValue` alone |
| `v-model:open`, `v-model:detent` and other named models (`tokens`, `scope`, `selection`) | `open` and `onOpenChange`, `detent` and `onDetentChange`, and so on, or `defaultOpen` / `defaultDetent` alone |
| A named slot, such as `#chrome` or `#trigger` | A prop with the same name, such as `chrome` or `trigger` |
| An event, such as `@select` | A callback prop, such as `onSelect` |
| A scoped slot, such as `#trigger="{ open, toggle }"` | A prop or `children` that takes a function |

These props and events have a different name in React:

- `GlassGauge`: the `#value` slot is the `valueLabel` prop.
- `GlassTabBar`: the `#icon` slot is the `renderIcon` prop. The `#bottom-accessory` slot is the `bottomAccessory` prop (a node, or a function of the placement).
- `GlassListRow`: the `action` event is `onAction`.
- `GlassColorPicker`: the `update:swatches` event is `onSwatchesChange`.
- `GlassTextField`: the `autocomplete` prop is `autoComplete`.
- `GlassTextEditor`: the `maxlength` prop is `maxLength`.

### Notes on some components

- `GlassPullToRefresh`: give it a function that returns a promise (Vue: `@refresh="load"`, React: `onRefresh={load}`). The indicator spins until the promise settles. Only touch input pulls.
- `GlassSidebar` and `GlassInspector` fill their positioned parent, such as the `chrome` slot of a `GlassSurface`. When the parent is narrower than `collapseWidth` (700 px), the sidebar covers the content and the inspector becomes a sheet.
- `GlassSectionIndex` sits on the trailing edge of its positioned parent. Scroll the list to the section in its `select` event.
- `GlassEditMenu` opens on a text selection in its content. A selection inside a text field does not open it: use `trigger="contextmenu"` or `trigger="manual"` there. On iOS Safari the system edit menu can also show.

### Plain JavaScript

```js
import { Surface, attachGlass } from '@bitoflab/liquid-glass-core'
import '@bitoflab/liquid-glass-core/style.css'

// <div class="lg-surface lg-theme-light" id="frame">
//   <div class="lg-surface__content">…page content…</div>
//   <div class="lg-surface__chrome"><div class="lg-glass" id="pill">Hello</div></div>
// </div>
const frame = document.getElementById('frame')
const surface = new Surface(frame, frame.querySelector('.lg-surface__content'), {
  theme: () => 'light',
  frost: () => undefined,
})
const glass = attachGlass(document.getElementById('pill'), () => ({ material: 'regular' }))

// Later: glass.destroy(); surface.destroy()
```

### Notes

- Put glass inside a `GlassSurface`. The surface content is what the glass bends.
- The Vue and React packages load their styles with the components. You do not import a stylesheet.
- To change the glass strength everywhere, like the iOS 27 slider, set the frost (0 to 1):
  - Vue: `glassSettings.frost = 0.5`
  - React: `const [settings, setSettings] = useGlassSettings()`, then `setSettings({ frost: 0.5 })`
  - Plain JavaScript: `setGlassSettings({ frost: 0.5 })`

## How it works

1. `GlassSurface` draws its content into a texture with an SVG `foreignObject` raster. It does this again only when the content changes.
2. One shared WebGL2 context draws every glass element and copies the result into a small canvas behind the element's content.
3. The shader pushes the image inward near the rim, then adds frost, tint and a specular line.
4. Without WebGL2, or when the browser refuses the raster, the CSS look stays.

## Development

The repository is a pnpm workspace.

```bash
pnpm install
pnpm build        # all packages: packages/*/dist
pnpm typecheck    # core, Vue and React
```

- Publish with `pnpm publish`. The core package uses `publishConfig` to point its exports at `dist/`, and only pnpm applies it.

- `packages/core/` holds the engine (`src/engine/`), the shared helpers and the shared styles (`src/styles/glass.css`).
- `packages/vue/` and `packages/react/` hold the components. Both build the same DOM and use the same CSS classes.
- `reference/` holds the native iOS reference: a SwiftUI catalog app and its screenshots.
- The docs site is a separate repository: [liquid-glass-site](https://github.com/tuolib/liquid-glass-site). It imports the packages from source, from a checkout of this repository next to it.

## Contributing

Read the [contributing guide](.github/CONTRIBUTING.md). Report bugs with the [issue forms](https://github.com/bitoflab/liquid-glass/issues/new/choose). Report security problems privately: see [SECURITY.md](.github/SECURITY.md).

## License

MIT. See [`LICENSE`](LICENSE).
