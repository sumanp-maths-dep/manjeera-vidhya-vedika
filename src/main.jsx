import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App.jsx';

// Optional bundled Telugu font: if public/fonts/NotoSansTelugu.woff2 exists it is used,
// otherwise the computer's own Telugu font is used. Nothing breaks if the file is missing.
try {
  const f = new FontFace('Noto Sans Telugu', 'url(fonts/NotoSansTelugu.woff2)', { unicodeRange: 'U+0C00-0C7F' });
  f.load().then((ff) => document.fonts.add(ff)).catch(() => {});
} catch (e) { /* older browser: ignore */ }

createRoot(document.getElementById('root')).render(<App />);
