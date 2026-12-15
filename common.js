// Shared by every page: client settings, brand colour, logo and the light/dark switch.
const CLIENT = 'teku';
const CLIENT_LOGO = 'teku-logo.png';   // header logo and favicon
const CLIENT_COLOR = '#2f5be3';        // brand colour: borders, header glow, links

document.documentElement.style.setProperty('--brand', CLIENT_COLOR);
['logo', 'favicon', 'touch-icon'].forEach(id => {
  const el = document.getElementById(id);
  if (el) el[id === 'logo' ? 'src' : 'href'] = CLIENT_LOGO;
});

(() => {
  const btn = document.getElementById('theme');
  if (!btn) return;
  const icon = () => btn.textContent = document.documentElement.dataset.theme === 'light' ? '☾' : '☀';
  btn.addEventListener('click', () => {
    const t = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem('theme', t); } catch {}
    icon();
  });
  icon();
})();
