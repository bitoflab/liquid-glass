# @bitoflab/liquid-glass-core

The framework-free core of [liquid-glass](../../README.md): the WebGL2 glass engine, the shared helpers and the shared styles.

- `@bitoflab/liquid-glass-vue` and `@bitoflab/liquid-glass-react` use this package. Install one of them for components.
- Use this package alone to put glass on plain HTML.

```js
import { Surface, attachGlass, setGlassSettings } from '@bitoflab/liquid-glass-core'
import '@bitoflab/liquid-glass-core/style.css'

const surface = new Surface(frameEl, contentEl, { theme: () => 'light', frost: () => undefined })
const glass = attachGlass(pillEl, () => ({ material: 'regular' }))
setGlassSettings({ frost: 0.5 })
```

The root README shows the DOM that `Surface` expects.

Unofficial. This project is not affiliated with or endorsed by Apple. MIT license.
