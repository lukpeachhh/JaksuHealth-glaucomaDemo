import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import DocumentFigure from './components/DocumentFigure.jsx'

const figure = new URLSearchParams(window.location.search).get('figure')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {figure ? <DocumentFigure number={figure} /> : <App />}
  </StrictMode>,
)
