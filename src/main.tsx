import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

if (new URLSearchParams(window.location.search).has('welcome')) document.documentElement.classList.add('welcome-page');

createRoot(document.getElementById('root')!).render(
  <App />
)
