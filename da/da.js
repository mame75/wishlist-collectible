// Essais de direction artistique : logo de chaque direction (voir da/*.css). À retirer avec le dossier da.
{ const L = {
  1: '<rect x="1" y="3" width="28" height="28" rx="7" fill="#ffd21e"/><path d="M5.6 10h4.3l1.7 8.6L13.6 10h2.9l2 8.6 1.7-8.6h4.2l-3.6 14h-4.1l-1.7-7-1.7 7H9.2z" fill="#141200"/>',
  2: '<g transform="rotate(-7 15 18)"><rect x="4" y="5" width="21" height="28" rx="4.5" fill="#f6f8f0"/><path d="M4 16.4h21v4.4H4zM12.3 5h4.4v28h-4.4z" fill="#ff9dbd"/><path d="M14.5 17.4c-2.9-5.8-9.3-5.6-8.6-1.7.5 2.6 5 2.8 8.6 1.7zm0 0c2.9-5.8 9.3-5.6 8.6-1.7-.5 2.6-5 2.8-8.6 1.7z" fill="#ff9dbd" stroke="#0e281f" stroke-width="1.5" stroke-linejoin="round"/></g>',
  3: '<g fill="#f5f6f6" stroke="#101314" stroke-width="2"><rect x="3.6" y="7" width="15" height="21" rx="3" transform="rotate(-13 11 17)"/><rect x="11.4" y="7" width="15" height="21" rx="3" transform="rotate(13 19 17)"/></g><rect x="7.5" y="5.5" width="15" height="21" rx="3" fill="#101314"/>' };
  const go = () => { const s = document.querySelector('header .logo svg'); if (s) s.innerHTML = L[document.documentElement.dataset.da] || s.innerHTML; };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go) : go(); }
