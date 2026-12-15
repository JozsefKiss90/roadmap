/* Dark mode only, and at rest with one lit cluster focused (3B) unless the fragment names a focus or a state. */
{
  const q = new URLSearchParams(location.hash.slice(1));
  if (!location.hash) q.set('focus', '3B');
  q.set('theme', 'dark');
  history.replaceState(null, '', '#' + q);
  addEventListener('hashchange', () => {
    const h = new URLSearchParams(location.hash.slice(1));
    if (h.get('theme') !== 'dark') { h.set('theme', 'dark'); location.hash = h.toString(); }
  });
}
