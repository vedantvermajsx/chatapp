// Boot diagnostics: show a reload hint if the React app has not mounted yet.
// Kept in a bundled module so index.html needs no inline JavaScript (CSP).
setTimeout(() => {
  const el = document.getElementById('boot-skeleton');
  if (!el) return;
  const p = el.querySelector('p');
  if (!p) return;

  p.textContent = 'Taking longer than expected. ';
  const link = document.createElement('a');
  link.href = '';
  link.textContent = 'Reload';
  link.style.color = '#fff';
  link.style.textDecoration = 'underline';
  link.addEventListener('click', (event) => {
    event.preventDefault();
    window.location.reload();
  });
  p.appendChild(link);
}, 15000);
