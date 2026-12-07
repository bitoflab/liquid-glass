# @bitoflab/liquid-glass-react

Liquid Glass components for React 19+, modeled on iOS 27. Part of [liquid-glass](../../README.md).

```tsx
import { useState } from 'react'
import { GlassSurface, GlassToggle } from '@bitoflab/liquid-glass-react'

export function Screen() {
  const [on, setOn] = useState(false)
  return (
    <GlassSurface className="screen" chrome={<GlassToggle value={on} onChange={setOn} label="Glass" />}>
      <MyContent />
    </GlassSurface>
  )
}
```

- The components, props and CSS classes match `@bitoflab/liquid-glass-vue`.
- `v-model` becomes `value` and `onChange`. `v-model:open` becomes `open` and `onOpenChange`.
- Named slots become props with the same name, such as `chrome`, `trigger` and `icon`.
- Each controlled prop also has an uncontrolled form: `defaultValue` or `defaultOpen`.
- The styles load with the components.
- `useGlassSettings()` reads and sets the glass strength (`frost`, 0 to 1) everywhere.

Unofficial. This project is not affiliated with or endorsed by Apple. MIT license.
