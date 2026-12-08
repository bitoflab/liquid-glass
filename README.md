# liquid-glass

Liquid Glass components for the web, modeled on iOS 27. Use them with Vue 3, React 19 or plain JavaScript.

A WebGL2 lens reads the page behind each piece of glass and bends it at the rim.
Where WebGL2 is not available, every component keeps a CSS look (`backdrop-filter`).

> Unofficial. This project is not affiliated with or endorsed by Apple.
> iOS and Liquid Glass are names of Apple Inc.

## Packages

| Package | For | Contents |
| --- | --- | --- |
| [`@bitoflab/liquid-glass-vue`](packages/vue) | Vue 3.5+ | 81 components, `useGlass`, `glassSettings` |
| [`@bitoflab/liquid-glass-react`](packages/react) | React 19+ | The same 81 components, `useGlass`, `useGlassSettings` |
| [`@bitoflab/liquid-glass-core`](packages/core) | Plain JavaScript | The glass engine and the shared styles. The Vue and React packages use it. |

## Components

The Vue and React packages have the same components, with the same names. The props are the same, with the changes in the React section.

| Family | Components |
| --- | --- |
| Foundation | `GlassSurface`, `GlassPanel`, `GlassGroup` |
| Controls | `GlassButton`, `GlassButtonGroup`, `GlassToggle`, `GlassCheckbox`, `GlassSlider`, `GlassSlideToConfirm`, `GlassSegmented`, `GlassSearchField`, `GlassTokenField`, `GlassTextField`, `GlassTextEditor`, `GlassStepper`, `GlassSelect`, `GlassColorPicker`, `GlassFindBar`, `GlassSearchSuggestions`, `GlassControlButton`, `GlassControlSlider`, `GlassPasscode`, `GlassComposer`, `GlassRangeSlider`, `GlassDownloadButton`, `GlassFloatingButton`, `GlassSearchButton` |
| Bars | `GlassTabBar`, `GlassNavBar`, `GlassToolbar`, `GlassScrollEdge`, `GlassSidebar`, `GlassInspector`, `GlassKeyboardBar`, `GlassAddressBar`, `GlassFilterBar`, `GlassScrollIndicator` |
| Overlays | `GlassSheet`, `GlassAlert`, `GlassPopover`, `GlassMenu`, `GlassConfirmationDialog`, `GlassContextMenu`, `GlassEditMenu`, `GlassToast`, `GlassBanner`, `GlassTip`, `GlassShareSheet`, `GlassFullScreenCover`, `GlassImageViewer`, `GlassNotificationStack`, `GlassHud`, `GlassReactionPicker`, `GlassLoupe`, `GlassSpotlight`, `GlassWelcomeSheet` |
| Values | `GlassPicker`, `GlassDatePicker`, `GlassCalendar`, `GlassTimerPicker`, `GlassProgress`, `GlassGauge`, `GlassPageControl`, `GlassCarousel`, `GlassBadge` |
| Content | `GlassMediaControls`, `GlassContentUnavailable`, `GlassLinkPreview`, `GlassMapControls`, `GlassWidget`, `GlassWidgetStack`, `GlassAppIcon`, `GlassDock`, `GlassFolder`, `GlassLiveActivity` |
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
| `v-model:open`, `v-model:detent` and other named models (`tokens`, `scope`, `selection`, `dates`, `replacement`, `replacing`, `options`) | `open` and `onOpenChange`, `detent` and `onDetentChange`, and so on, or `defaultOpen` / `defaultDetent` alone |
| A named slot, such as `#chrome` or `#trigger` | A prop with the same name, such as `chrome` or `trigger` |
| An event, such as `@select` | A callback prop, such as `onSelect` |
| A scoped slot, such as `#trigger="{ open, toggle }"` | A prop or `children` that takes a function |

These props and events have a different name in React:

- `GlassGauge`: the `#value` slot is the `valueLabel` prop.
- `GlassTabBar`: the `#icon` slot is the `renderIcon` prop. The `#bottom-accessory` slot is the `bottomAccessory` prop (a node, or a function of the placement).
- `GlassListRow`: the `action` event is `onAction`, and `delete` is `onDelete`.
- `GlassListSection`: the `move` event is `onMove`.
- `GlassColorPicker`: the `update:swatches` event is `onSwatchesChange`.
- `GlassTextField`: the `autocomplete` prop is `autoComplete`.
- `GlassTextEditor`: the `maxlength` prop is `maxLength`.
- `GlassFindBar`: the `v-model` is `value` and `onChange` (the query). The `replace` event is `onReplace`, and `matches` is `onMatchesChange`.
- `GlassMediaControls`: the `autoplay` prop is `autoPlay`, and `crossorigin` is `crossOrigin`. The `play`, `pause`, `ended` and `timeupdate` events are `onPlay`, `onPause`, `onEnded` and `onTimeUpdate`.
- `GlassAlert`: the `autocomplete` key of an item in `fields` is `autoComplete`.
- `GlassKeyboardBar`: the `#trailing` slot is the `trailing` prop. The `done` event is `onDone`.
- `GlassImageViewer`: the `crossorigin` prop is `crossOrigin`. `v-model:immersive` is `immersive` / `onImmersiveChange`. The `zoom` event is `onZoomChange`. The `#title`, `#top`, `#leading` and `#trailing` slots are the `title`, `top`, `leading` and `trailing` props. The exposed `zoomTo` and `reset` are on the `ref` handle.
- `GlassMapControls`: `v-model:heading`, `v-model:tracking` and `v-model:pitch` are `heading` / `onHeadingChange`, `tracking` / `onTrackingChange` and `pitch` / `onPitchChange`. The `zoom-in` and `zoom-out` events are `onZoomIn` and `onZoomOut`.
- `GlassControlButton`: the default slot (the icon) is `children`. The `#title` and `#subtitle` slots are the `title` and `subtitle` props. The `expand` event is `onExpand`. Set `value` or `defaultValue` for a toggle.
- `GlassControlSlider`: the default slot (the icon) is `children`. `onChange` fires while the value moves. The `change` event is `onChangeEnd`.
- `GlassPasscode`: the `#title` slot is the `title` prop, and `#leading` is the `leading` prop. The `complete` and `cancel` events are `onComplete` and `onCancel`. `autofocus` is `autoFocus`. The exposed `reject` and `clear` are on the `ref` handle.
- `GlassComposer`: the `send` and `add` events are `onSend` and `onAdd`. The `#leading` and `#trailing` slots are the `leading` and `trailing` props. The exposed `focus` is on the `ref` handle.
- `GlassNotificationStack`: `v-model:expanded` and `v-model:open` are `expanded` / `onExpandedChange` and `open` / `onOpenChange`. The `press`, `clear`, `options` and `option` events are `onPress`, `onClear`, `onOptions` and `onOption`. `options-items` is `optionsItems`. The `#icon` slot is the `renderIcon` prop.
- `GlassWidgetStack`: `v-model` is `index` and `onIndexChange`, or `defaultIndex` alone. `GlassWidget` takes `onClick`.
- `GlassAppIcon` takes `onClick`. The default slot (the picture) is `children`.
- `GlassFolder`: `v-model:open` is `open` and `onOpenChange`, or `defaultOpen` alone. `className` and `style` go to the folder icon.
- `GlassHud`: `v-model` is `value` and `onChange`, or `defaultValue` alone; without both, the HUD is a pill. `v-model:open` is `open` and `onOpenChange`. The default slot (the icon) is `children`. The exposed `show` is on the `ref` handle (`GlassHudHandle`).
- `GlassReactionPicker`: `v-model` is `value` and `onChange`, or `defaultValue` alone. `v-model:open` is `open` and `onOpenChange`. The `select` and `more` events are `onSelect` and `onMore`. The `#trigger` slot is the `trigger` prop.
- `GlassContextMenu`: `v-model:reaction` is `reaction` and `onReactionChange`, or `defaultReaction` alone. The `react` and `more-reactions` events are `onReact` and `onMoreReactions`.
- `GlassLoupe`: `v-model:open` is `open` and `onOpenChange`. The `move` and `end` events are `onMove` and `onEnd`.
- `GlassLiveActivity`: the `#icon` slot is the `icon` prop, which also takes an element (a string is a picture URL). The `#value` slot is the `value` prop, which also takes an element. The `end` event is `onEnd`. The default slot is `children`.
- `GlassAddressBar`: `v-model:editing` is `editing` and `onEditingChange`; `v-model:minimized` is `minimized` and `onMinimizedChange`. The `back`, `more`, `page`, `reload`, `stop` and `submit` events are `onBack`, `onMore`, `onPage`, `onReload`, `onStop` and `onSubmit`.
- `GlassFilterBar`: `v-model` is `value` and `onChange`, or `defaultValue` alone. An item `icon` is a component.
- `GlassRangeSlider`: `v-model` is `value` and `onChange`, or `defaultValue` alone.
- `GlassDownloadButton`: the `start`, `stop` and `open` events are `onStart`, `onStop` and `onOpen`.
- `GlassFloatingButton`: the `#icon` slot is the `icon` prop. The default slot is `children`. `v-model:minimized` is `minimized` and `onMinimizedChange`.
- `GlassSearchButton`: `v-model` is `value` and `onChange`; `v-model:expanded` is `expanded` and `onExpandedChange`. The `submit` event is `onSubmit`.
- `GlassSpotlight`: `v-model:open` is `open` and `onOpenChange`; `v-model:query` is `query` and `onQueryChange`. The `select` event is `onSelect`. An item `icon` is a component.
- `GlassWelcomeSheet`: `v-model:open` is `open` and `onOpenChange`. The `continue` and `secondary` events are `onContinue` and `onSecondary`. The `#header` slot is the `header` prop. A feature `icon` is a component.

### Notes on some components

- `GlassSheet` takes the focus when it opens: a control with `autofocus` or `data-autofocus` in it, else the sheet itself. When it closes, the focus goes back to the control that had it.
- `GlassPullToRefresh`: give it a function that returns a promise (Vue: `@refresh="load"`, React: `onRefresh={load}`). The indicator spins until the promise settles. Only touch input pulls.
- `GlassSidebar` and `GlassInspector` fill their positioned parent, such as the `chrome` slot of a `GlassSurface`. When the parent is narrower than `collapseWidth` (700 px), the sidebar covers the content and the inspector becomes a sheet.
- `GlassSectionIndex` sits on the trailing edge of its positioned parent. Scroll the list to the section in its `select` event.
- `GlassFindBar` finds the text in its `target` element and highlights the matches with the CSS Custom Highlight API. Each bar keeps its own highlights. It does not change your text: in its `replace` event, change the text yourself, for example with `replaceInText` from the package. The `matches` event gives the match count and the current match. Put it in the `chrome` slot of a `GlassSurface`.
- `GlassCarousel`: each child is one page. `layout="page"` makes each child as wide as the carousel. `layout="free"` keeps the width of each child, so the next one peeks in.
- `GlassCalendar`: `v-model` holds one date. With `multiple`, `v-model:dates` holds the dates. A click on a day keeps the time of day, inside `min` and `max`.
- `GlassTimerPicker`: `v-model` is the duration in seconds. A value that the wheels cannot show changes to the value they show (on the step, up to `maxHours`).
- `GlassShareSheet`: `detents`, `v-model:detent` and `dismissible` work as on `GlassSheet`.
- `GlassTip` is an inline card. With a `trigger` slot it is a popover that points at the trigger.
- `GlassMediaControls`: give it a `src`, or put your own `<video>` in it. It is 16:9 at full width unless you set a size. Its glass bends the video frames while the controls show. The video must be same-origin, or served with CORS and `crossorigin="anonymous"`. Otherwise the controls keep the CSS glass look.
- `GlassFullScreenCover` zooms out of its `source` element, or slides up without one. It is a glass surface: glass in it bends the cover's content. A drag down anywhere on the cover closes it while its content is at the top. Menus, alerts and popovers in the cover show over it and bend its content. When it opens, an element with `autofocus` or `data-autofocus` in it takes the focus (GlassImageViewer does the same).
- `GlassAlert`: `fields` adds text fields under the message. The `action` event gives the action value and the field texts. The texts start again from `fields` each time the alert opens. Enter in a field runs the first action that is not a cancel action.
- `GlassMenu`: an item with `row: 'controls'` or `row: 'palette'` shows its `items` side by side in one row. A palette item uses `color` for its icon. Arrow Left and Arrow Right move inside a row. Without a `trigger` slot, give `anchor` an element: the menu opens at that element while `v-model:open` is true.
- `GlassKeyboardBar` shows while a text field in its `target` has focus. It sits on top of the on-screen keyboard. Without a keyboard, it sits at the bottom of the surface. A press on the bar keeps the focus in the field. The Done button removes the focus from the field.
- `GlassMapControls` draws only the controls, not the map. Connect its models to your map library: for example, set `heading` from the map bearing, and turn the map to north when the compass sets `heading` to 0. With `compass="auto"`, the compass shows only while the map is turned.
- `GlassControlButton` and `GlassControlSlider` are Control Center modules. They sit on a grid of 68 px units with 16 px gaps; set `--lg-ctl-unit` and `--lg-ctl-gap` on the grid, or on one module, to change it. A circle is 1×1, a tile is 2×1, and a slider is 1×2 (`orientation="horizontal"`: 2×1).
  - `GlassControlButton` is a toggle when `v-model` is bound. Without it, the button is an action button with no on state. A circle that is on fills with `tint`. A tile keeps clear glass, and its icon circle takes the tint. A long press fires `expand` and skips the click.
  - `GlassControlSlider`: a drag moves the value from where it is, so a press does not jump. Past an end, the slider stretches. `change` fires when a drag or a key changed the value.
- `GlassPasscode` is the lock-screen keypad. `v-model` holds the digits typed so far. When all `length` digits are in, it fires `complete`. Give `check` a function that returns true or false (or a promise of it): on false, the dots shake and the code clears. Without `check`, call `reject()` yourself. The number keys and Backspace type while the focus is in the keypad; `autofocus` puts it there. Change the texts with `labels`.
- List edit mode: set `editing` on `GlassList`, for example from an Edit / Done button. A row with `deletable` shows a red delete control; a press on it shows the Delete button, which fires `delete`. A row with `movable` shows a reorder handle. A drag on the handle, or Arrow Up / Arrow Down on it, fires `move(from, to)` on the `GlassListSection`. `to` is the index of the row after the move. Change the order of your data in `move`; the rows then take their new places. Edit mode hides the chevrons and the swipe actions.
- `GlassComposer` is the compose bar of Messages. Put it at the bottom of your chat view. The field grows up to `maxRows` lines, then scrolls. Enter sends and Shift+Enter starts a new line; with `enter-to-send` false, only the button sends. Enter that ends an input-method composition (such as Chinese input) does not send. After `send`, the field clears and keeps the focus.
- `GlassNotificationStack` shows notification cards as in Notification Center. Notifications with the same `group` stack: the newest card is in front, with plates under it. A press on a stack expands it; the group header has Show less and a × button that turns into Clear. A swipe to the left shows Options and Clear, and a long swipe clears. `layout="stack"` is the Lock Screen pile: one stack for all notifications, with the count on the plate behind; a press spreads them out. The component does not remove notifications: remove them in the `clear` event. A group that is gone, or that has one notification left, leaves `v-model:expanded`, so new notifications of the group come in collapsed.
  - Options fires `options` with the notification and the Options button. With `options-items`, Options also opens a menu at the button, such as Mute for 1 hour / Turn Off. The `option` event gives the chosen menu item and the notification. The row stays open until the menu closes.
- `GlassWidget` is a Home Screen widget. `size` is `small` (170 × 170 px), `medium` (two columns wide) or `large` (two columns, two rows). Set `--lg-widget` (170 px), `--lg-widget-gap-x` (24 px) and `--lg-widget-gap-y` (42 px) on the grid, or on one widget, to change the sizes. Use the same values for the grid gaps. `label` shows the name under the widget. With `href` or a click listener, the widget is a link or a button, and it shrinks a little while pressed.
- `GlassWidgetStack` is a Smart Stack: widgets of one size on top of each other. Put `GlassWidget` children in it; they take the size and the glass of the stack. A vertical swipe, the wheel, or Arrow Up / Arrow Down shows the next widget. The page dots show while the stack moves. `v-model` is the index of the widget in view.
- `GlassAppIcon` is a Home Screen app icon: a rounded picture (`src`, or the default slot on a white square) with the name under it. `badge` shows a red count. With `href` or a click listener, the icon is a link or a button, and it darkens while pressed. `appearance="clear"` draws clear glass with a light glyph. An opaque `src` picture, such as a full app icon, covers the glass: for the clear look, use a glyph in the default slot or a transparent picture. Set `--lg-app-icon` to change the size (62 px).
- `GlassDock` is a glass row of app icons without their names. Place it at the bottom of the Home Screen yourself, for example 16 px from the edges, in the `chrome` slot of a `GlassSurface`. Set `--lg-dock-gap` to change the space between the icons (24 px).
- `GlassFolder` holds `GlassAppIcon` children. Closed, it is a glass icon with small copies of the first nine icons. A press opens it: the page behind blurs, and a glass panel with the folder name grows out of the icon. The panel shows nine icons a page; more icons go on pages to the side, with page dots. A press outside the panel, or Escape, closes it, and the focus goes back to the folder icon.
- `GlassHud` is a system indicator, such as volume. With a `v-model` value, it is a bar at the top edge (`placement="top"`) or at the leading edge (`placement="leading"`). It shows when the value changes, and hides `duration` ms (1500) after the last change. A drag or the arrow keys change the value; the HUD stays while the pointer is down or the focus is in it. Without a value, it is a pill with the icon and `label`, such as Silent Mode: show it with `v-model:open` or `show()`. Put it in the `chrome` slot of a `GlassSurface`.
- Icons: each key of `ICONS` in the core package is a component in the Vue and React packages. The name is `Icon` and the key in PascalCase, for example `IconChevronUpDown`. The icons are 1em in size and use `currentColor`.
- `GlassSearchSuggestions` shows completions for a search field. `placement="inline"` is a plain list, as on iPhone. `placement="popover"` is a glass panel under the field; it shows while the field has focus. With `target`, the field gets the combobox keys. The component does not filter the items or change the query: do that in the `select` event.
- `GlassImageViewer` shows one picture over the whole surface. Pinch, the wheel or a double tap zooms, and a drag pans the zoomed picture. A tap hides the bars (immersive mode). A drag down or Escape closes it. With `source`, the picture moves out of that element and back. The glass bars bend the picture while it zooms; the picture must be same-origin or CORS. Put the dialogs, alerts and menus that open from the viewer in its default slot (React: `children`): they show over the viewer and bend the picture. Escape and the zoom keys go to the top overlay only.
- `GlassEditMenu` opens on a text selection in its content. A selection inside a text field does not open it: use `trigger="contextmenu"` or `trigger="manual"` there. On iOS Safari the system edit menu can also show.
- `GlassReactionPicker` is the Tapback bar of Messages: a glass row of emoji reactions over its trigger. Without `items`, it shows the six Tapback reactions (❤️ 👍 👎 😂 ‼️ ❓); give emoji, or `{ value, label }` for an accessible name. A press on a reaction sets `v-model`; a press on the chosen one sets it to null. The bar then closes. `more` adds a button for more emoji, which fires `more`. Open it from the `trigger` slot, or give `anchor` an element and set `v-model:open`. Set `--lg-reaction-size` to change the button size (42 px). On a narrow surface the bar makes its buttons smaller itself, so that it fits (to 28 px at the least). The Tapback bar of `GlassContextMenu` does the same.
- `GlassContextMenu` with `reactions` shows a Tapback bar over the lifted content and the menu under it, as Messages does for a message. `reactions` is true (the six Tapback reactions) or your own emoji. `v-model:reaction` holds the chosen reaction; a press on a reaction fires `react` and closes the menu. `more-reactions` adds the more button. In Vue, attributes such as `class` go to the content wrapper (React: `className`).
- `GlassLoupe` is the iOS text loupe: a glass lens above the pointer that shows the content under the pointer, larger (`magnify`, 1.6). Give `target` an element: a press and hold on it shows the loupe, and the loupe follows the pointer until the press ends. A move before `delay` (350 ms) cancels the hold, so a touch can still scroll. While the loupe shows, the text does not select. With `trigger="manual"`, set `x`, `y` (client coordinates) and `v-model:open` yourself. The loupe shows the content of its `GlassSurface`. Set `--lg-loupe-width` and `--lg-loupe-height` to change its size (120 × 44 px).
- `GlassLiveActivity` is a Lock Screen Live Activity: a glass card with an icon, a title, a subtitle, a large `value` at the trailing edge and an optional `progress` bar (0–1). With `end` (a Date or epoch ms), the value is a countdown to that time, and `end` fires at zero. `tint` colours the value and the bar. With `href` or a click listener, the card is a link or a button.
- `GlassAddressBar` is the Safari bar of iOS 26: a Back button, a glass pill with the site name (the host of `url`, without `www.`) and a More button. A press on the site name opens a field with the full address; Return fires `submit` with the text, and Escape closes the field. `progress` (0–1) shows a loading line in the pill, and the reload button becomes a stop button. With `minimize="onScrollDown"`, the bar shrinks to a small pill with the site name when the content scrolls down; a press on it expands the bar. `page` and `more` give the pressed button, so a `GlassMenu` can open at it with `anchor`. The bar is not positioned: place it at the bottom of the `chrome` slot yourself.
- `GlassFilterBar` is a row of glass chips that filter a list, as the categories of Mail. The chosen chip is tinted (`tint`, or the item `tint`) and shows its label. The other chips show only their icon; chips without an icon always show the label. The row scrolls sideways when it is too wide. Arrow Left / Right, Home and End choose a chip.
- `GlassScrollIndicator` is the fast-scroll grip of iOS: a glass thumb at the trailing edge of long content. Put it in the `chrome` slot of a `GlassSurface` with `scroll`, or give `target` the element that scrolls. It shows while the content scrolls and hides `hideDelay` ms (1500) after the scroll stops. It shows only when the content is at least `minPages` views tall (2). Drag it to move through the content at once; `format` gives the text of a bubble beside the thumb, such as a date. The arrow keys, Page Up / Page Down, Home and End also scroll. `--lg-scrollind-inset` sets the space at the top and the bottom (8 px). To hide the browser scroll bar under it, give the content `scrollbar-width: none`.
- `GlassRangeSlider` is a slider with two glass thumbs, for a range such as a price. `v-model` is `[lower, upper]` (default: `[min, max]`). A press on the track moves the nearer thumb. The thumbs do not pass each other, and `gap` keeps a smallest distance between them. When the thumbs touch, a drag past the other thumb moves that thumb. Each thumb is a `slider` for assistive technology: `labels` names them (Minimum, Maximum), and `format` gives the value text, such as "$40".
- `GlassDownloadButton` is the download button of the App Store. Your app sets `state`: `idle` shows Get, `waiting` a spinner, `loading` a progress ring (`progress`, 0–1) with a stop square, and `done` shows Open. The button changes between a capsule and a circle. A press fires `start` (Get), `stop` (spinner or ring) or `open` (Open). `labels` changes the texts; `--lg-download-width` sets the capsule width (74 px).
- `GlassFloatingButton` is a floating glass capsule with an icon and a label, such as New Reminder. `variant="prominent"` fills it with `tint`. With `minimize="onScrollDown"`, it shrinks to a circle with only the icon while the content scrolls down. The label stays the accessible name. The button is not positioned: place it over the content, for example in the `chrome` slot.
- `GlassSearchButton` is search that starts as a glass button, as `searchToolbarBehavior(.minimize)` on iOS 26. A press grows the button into a search field, with a Close button beside it. Return fires `submit`. Close or Escape clears the text, closes the field and focuses the button again; a blur while the field is empty also closes it. In a flex row, such as a toolbar, the open field takes the free space; use `v-model:expanded` to hide the other items of the row.
- `GlassSpotlight` is a Spotlight search panel: a glass field at the top of the screen with the results under it, in sections (`section` of an item). The first result is active: Arrow Down and Arrow Up move, Return chooses (`select`), and the panel closes. Escape clears the text, and a second Escape closes the panel; so does a press on the dimmed page. `shortcut`, such as `"mod+k"` (⌘K on Apple devices, Ctrl+K elsewhere), opens and closes it. The default filter finds items whose label, detail or `keywords` have words that start with the words of the query; case and accents do not count. Set `filter` to `null` to filter the items yourself with `v-model:query`. `--lg-spotlight-top` (12%) and `--lg-spotlight-width` (600 px) place the panel.
- `GlassWelcomeSheet` is the welcome or "What's New" sheet of iOS apps: a large title, feature rows with an icon each (`tint`, or the feature `tint`), and a Continue button (`action`) that stays at the bottom. Continue fires `continue` and closes the sheet. `secondary` adds a plain button under it, such as Not Now, which fires `secondary`; close the sheet there if you want. The sheet is a large `GlassSheet`; by default only Continue closes it (`dismissible`). Continue has the focus when the sheet opens. While features scroll under the buttons, a scroll edge blurs them.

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
- The glass options of `attachGlass` include `magnify` (a lens zoom) and `lens` (`{ x, y }` in px): with `lens`, the glass shows the content at that offset, in place of the content under it. `GlassLoupe` uses both.
- A `<video>` in the surface content shows as an empty box in the raster. Add `data-glass-live` to it: the glass then bends each new frame. Remove the attribute to stop, for example while no glass is over the video. The video must be same-origin or CORS.
- `data-glass-live` also works on an `<img>` or a `<canvas>` that moves or changes often, such as a zoomed picture. The glass paints it again when its attributes change (a `style` transform, for example) and during its CSS transitions and animations. After you draw into a live canvas, call `refreshLive(canvas)`.
- The Vue and React packages load their styles with the components. You do not import a stylesheet.
- To change the glass strength everywhere, like the iOS 27 slider, set the frost (0 to 1):
  - Vue: `glassSettings.frost = 0.5`
  - React: `const [settings, setSettings] = useGlassSettings()`, then `setSettings({ frost: 0.5 })`
  - Plain JavaScript: `setGlassSettings({ frost: 0.5 })`

## How it works

1. `GlassSurface` draws its content into a texture with an SVG `foreignObject` raster. It does this again only when the content changes. A live element (`data-glass-live` on a video, an image or a canvas) paints into the texture at its place: a video on each new frame, an image or a canvas when it moves or changes.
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
