# Contributing to liquid-glass

Thank you for your help. This guide tells you how to report a problem, ask for a feature and send a pull request.

## Ways to help

- Report a bug. Use the [bug report form](https://github.com/bitoflab/liquid-glass/issues/new?template=bug_report.yml).
- Ask for a feature. Use the [feature request form](https://github.com/bitoflab/liquid-glass/issues/new?template=feature_request.yml).
- Answer questions in [Discussions](https://github.com/bitoflab/liquid-glass/discussions).
- Fix a bug or improve the docs with a pull request.

Report security problems privately. See [SECURITY.md](SECURITY.md).

Everyone in the project follows the [code of conduct](CODE_OF_CONDUCT.md).

## Make a minimal reproduction

A reproduction lets us see the problem on our computer. We fix issues with a reproduction first.

1. Start from an empty project: a [StackBlitz](https://stackblitz.com) project, or a new Vite project in a GitHub repository.
2. Install one liquid-glass package.
3. Add only the code that shows the problem. Remove your router, your store and other libraries.
4. Use plain colors or a public image as the content behind the glass.
5. Write the steps that show the problem.

Also tell us the browser, the browser version and the device. The glass uses WebGL2, so the result can change with the GPU.

## Set up the project

You need Node.js 22 or later and pnpm 10.

```bash
git clone https://github.com/bitoflab/liquid-glass.git
cd liquid-glass
pnpm install
pnpm build
```

To see a change live, use the docs site, [liquid-glass-site](https://github.com/tuolib/liquid-glass-site). Clone it next to this repository and run `pnpm dev` there. The site imports the packages from source, so a change shows at once.

## Project structure

| Folder | Content |
| --- | --- |
| `packages/core` | The WebGL2 engine, the shared helpers and the shared styles. It has no framework code. |
| `packages/vue` | The Vue 3 components. |
| `packages/react` | The React 19 components. |
| `reference` | The native iOS reference: a SwiftUI catalog app and its screenshots. |

## Rules for a change

- Follow the iOS behavior. Add a screenshot or a recording of iOS to a pull request that changes a look or an animation.
- Change a component in both `packages/vue` and `packages/react`. Both packages build the same DOM and use the same CSS classes.
- Put shared code in `packages/core`.
- Keep the React props in step with the Vue props:
  - `v-model` is `value` and `onChange`.
  - `v-model:open` is `open` and `onOpenChange`. `v-model:detent` is `detent` and `onDetentChange`.
  - A named slot is a prop with the same name.
  - A scoped slot is a prop that takes a function.
  - An event such as `select` is `onSelect`.
  - Two names are different: the GlassGauge `#value` slot is `valueLabel`, and the GlassTabBar `#icon` slot is `renderIcon`.
  - The README section "Usage → React" has the full table.
- For a new prop, event or component, also send a pull request to [liquid-glass-site](https://github.com/tuolib/liquid-glass-site): `docs.ts` and an example in `examples/`.
- Give icon-only buttons an accessible name. Respect reduced motion.
- Do not copy code from other Liquid Glass projects. Write it from the iOS reference.

## Before you send a pull request

Run these commands. All of them must pass.

```bash
pnpm typecheck
pnpm build
```

Then check the change in the docs site:

- Light mode and dark mode.
- A phone width and a desktop width.
- Chrome, Safari and Firefox, if the change touches the engine.

## Send a pull request

1. Fork the repository and make a branch from `main`.
2. Make one change in each pull request. Split large changes.
3. Write the commit message in the [Conventional Commits](https://www.conventionalcommits.org) format, for example `fix(slider): keep the thumb inside the track`.
4. Fill in the pull request template.
5. Link the issue that the pull request closes.

A maintainer reviews the pull request. Small changes are easier to review and merge.

## License

By contributing, you agree that your contribution uses the [MIT License](../LICENSE) of this project.
