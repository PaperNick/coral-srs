import { createGlobalStyle } from 'styled-components'

/** Remaps the legacy neutrals (old screens) onto brand paints. Remove with `styles.css`. */
export const GlobalStyle = createGlobalStyle`
  :root {
    --ink: var(--paint-ink);
    --muted: var(--paint-sea);
    --line: var(--neutral-line);
    --card-bg: var(--neutral-white);
    --card-bg-2: var(--paint-shell);
    --app-bg: var(--neutral-paper);
    --code-bg: var(--paint-shell);
    --input-border: var(--neutral-line);
  }

  html.dark {
    --ink: var(--paint-shell);
    --muted: var(--paint-foam);
    --line: #23464b;
    --card-bg: var(--neutral-trench);
    --card-bg-2: var(--neutral-reef);
    --app-bg: var(--neutral-abyss);
    --code-bg: var(--neutral-reef);
    --input-border: #23464b;
  }

  html {
    background: var(--color-bg);
    -webkit-font-smoothing: antialiased;
  }

  body {
    font-family: var(--font-body);
    font-size: var(--text-body);
    color: var(--color-text);
    background: var(--color-bg);
  }
`
