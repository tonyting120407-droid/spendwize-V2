import React from './react-lite.js'
import { createRoot } from './react-dom-lite.js'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
