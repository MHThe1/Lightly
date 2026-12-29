import '@fontsource-variable/inter/wght.css';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { start } from './ui/store';
import './ui/styles.css';

void start();
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {}); // without it the app only needs a connection to open
createRoot(document.getElementById('root')!).render(<App />);
