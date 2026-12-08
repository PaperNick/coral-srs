import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './fonts'
import './tokens.css'
// Legacy stylesheet; shrinks as each screen is converted.
import './styles.css'
import App from './App'
import { GlobalStyle } from './styles/GlobalStyle'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GlobalStyle />
    <App />
  </StrictMode>
)
