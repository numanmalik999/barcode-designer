# AI Rules

## Tech Stack
- Build the app with React and TypeScript.
- Use React Router for routing, with route definitions kept in `src/App.tsx`.
- Keep all application source code inside the `src/` directory.
- Put page-level components in `src/pages/`; the default page is `src/pages/Index.tsx`.
- Put reusable UI and feature components in `src/components/`.
- Style the app with Tailwind CSS utility classes.
- Prefer shadcn/ui components for common UI primitives and patterns.
- Use `lucide-react` for icons.

## Library and Code Rules
- Use shadcn/ui components whenever a suitable component already exists; do not edit shadcn/ui source files directly.
- Create new custom components in `src/components/` when behavior or styling needs to differ from the base shadcn/ui component.
- Use Tailwind CSS for layout, spacing, typography, colors, responsiveness, and visual states.
- Use React Router for navigation and page routing rather than ad-hoc conditional page switching.
- Keep routes centralized in `src/App.tsx` so navigation remains easy to understand.
- Always update `src/pages/Index.tsx` or the relevant routed page when adding visible components so the user can see the result.
- Use TypeScript types for component props and shared data structures.
- Keep implementations simple and focused; avoid unnecessary abstractions, unused code, and placeholder TODOs.
