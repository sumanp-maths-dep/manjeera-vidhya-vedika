export const TEAM_COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#14b8a6', '#ec4899', '#84cc16'];
const IDS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export const teamColor = (id) => TEAM_COLORS[Math.max(0, IDS.indexOf(id))] || '#94a3b8';

// Image names refer to files in the "images" folder next to index.html.
export function imgSrc(v) {
  if (!v) return '';
  if (/^(https?:|data:|blob:|\/)/i.test(v)) return v;
  return 'images/' + v;
}

export function downloadFile(name, text, mime = 'text/plain') {
  const blob = new Blob([text], { type: mime + ';charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
