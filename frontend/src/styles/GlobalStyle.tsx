import { createGlobalStyle } from 'styled-components'

/** Page-level resets and the base text and background. */
export const GlobalStyle = createGlobalStyle`
  * {
    box-sizing: border-box;
  }

  html,
  body,
  #root {
    margin: 0;
    min-height: 100%;
  }

  html {
    background: var(--color-bg);
    -webkit-font-smoothing: antialiased;
  }

  .lucide {
    vertical-align: -0.125em;
    flex-shrink: 0;
  }

  body {
    font-family: var(--font-body);
    font-size: var(--text-body);
    color: var(--color-text);
    background: var(--color-bg);
  }
`
