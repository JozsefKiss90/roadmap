/* Dark by default (the page's Light | Dark keys switch it), and at rest with one lit cluster focused (3B) unless the fragment names a focus or a state. */
{
  const q = new URLSearchParams(location.hash.slice(1));
  if (!location.hash) q.set('focus', '3B');
  if (q.get('theme') !== 'light') q.set('theme', 'dark');
  history.replaceState(null, '', '#' + q);
}
