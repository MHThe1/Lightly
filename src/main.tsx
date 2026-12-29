import '@fontsource-variable/inter/wght.css';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { start } from './ui/store';
import './ui/styles.css';

void start();
createRoot(document.getElementById('root')!).render(<App />);
