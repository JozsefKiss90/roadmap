/**
 * What the check reads off the page on show, in the browser. It reads what a reader can see or open, plus
 * the attributes a page marks its parts with (data-claim, data-headline, data-act-marker, data-grade,
 * data-source-mark, data-plan-item); it does not look at how a drawing is put together.
 *
 * Passed to page.evaluate, so it must hold everything it uses.
 */
export function readPage() {
  const id = window.infographics.current().id;
  const page = document.querySelector(`[data-page="${CSS.escape(id)}"]`);
  if (!page) return { missing: true };

  const visible = (element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true });
  /** Every visible run of text on the page, with the element that holds it. */
  const runs = [];
  const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const holder = node.parentElement;
    const text = node.textContent.replace(/\s+/g, ' ').trim();
    if (!holder || !text || holder.closest('title, desc, style') || !visible(holder)) continue;
    runs.push({ holder, text });
  }

  // 2. Numbers: a digit or a number word, outside anything a claim, the page's position, a source mark or a
  // source's own ledger record (the sources page) carries.
  const NUMBER = /\d|\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|hundred|thousand|million|billion|trillion|half|third|quarter|fifth|twice|double|triple)\b/i;
  const unclaimed = runs.filter(({ holder, text }) => NUMBER.test(text) && !holder.closest('[data-claim], [data-chrome], [data-source-mark], [data-source-record]')).map(({ text }) => text);
  const values = [...page.querySelectorAll('[data-value]')].filter(visible).map((element) => ({
    claim: element.closest('[data-claim]')?.dataset.claim ?? null,
    shown: element.textContent.trim(),
  }));

  // 3. Words outside the drawing's labels: everything visible that is not inside an <svg>.
  const words = runs
    .filter(({ holder }) => !holder.closest('svg'))
    .flatMap(({ text }) => text.match(/[\p{L}\p{N}][\p{L}\p{N}'’.,:;–-]*/gu) ?? []);

  // 5. Contrast (the style guide's contract): text 4.5:1, or 3:1 when large; essential marks 3:1.
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  /** Any CSS colour as [r, g, b, a] in 0..255 and 0..1, by painting it. */
  const rgba = (colour) => {
    if (!colour || colour === 'none' || colour === 'transparent') return [0, 0, 0, 0];
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = '#000';
    canvas.fillStyle = colour;
    canvas.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
  const luminance = ([r, g, b]) => {
    const [R, G, B] = [r, g, b].map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * R + 0.7152 * G + 0.0722 * B;
  };
  const ratio = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  /** The colour behind an element: its ancestors' backgrounds, composited, ending on the panel. */
  const behind = (element) => {
    const layers = [];
    for (let at = element; at && at !== document.documentElement; at = at.parentElement) {
      const background = rgba(getComputedStyle(at).backgroundColor);
      if (background[3] > 0) layers.push(background);
      if (background[3] === 1) break;
    }
    return layers.reverse().reduce((under, top) => over(top, under), [255, 255, 255, 1]);
  };
  // Sizes are judged in panel pixels: a drawing's units times its scale on the panel.
  const panelScale = Number(getComputedStyle(document.documentElement).getPropertyValue('--scale')) || 1;
  const texts = [];
  for (const holder of new Set(runs.map((run) => run.holder))) {
    const style = getComputedStyle(holder);
    const inSvg = holder.closest('svg');
    const scale = inSvg ? (holder.getScreenCTM?.()?.a ?? panelScale) / panelScale : 1;
    const size = parseFloat(style.fontSize) * scale;
    const weight = Number(style.fontWeight);
    const large = size >= 24 || (size >= 18.66 && weight >= 600);
    const ground = behind(inSvg ?? holder);
    const ink = over(rgba(inSvg ? style.fill : style.color), ground);
    const need = large ? 3 : 4.5;
    const got = ratio(ink, ground);
    if (got < need) texts.push(`"${holder.textContent.trim().slice(0, 40)}" ${got.toFixed(2)}:1, needs ${need}:1`);
  }
  const marks = [];
  for (const shape of page.querySelectorAll('svg rect, svg line, svg circle, svg path, svg polygon, svg polyline, svg ellipse')) {
    if (!visible(shape) || shape.closest('defs, clipPath, mask, marker, pattern')) continue;
    const style = getComputedStyle(shape);
    const ground = behind(shape.ownerSVGElement);
    // A line has no inside: its fill paints nothing, whatever the fill is (black, unless a rule says otherwise).
    const fill = shape.tagName === 'line' ? [0, 0, 0, 0] : rgba(style.fill);
    const paints = [fill, parseFloat(style.strokeWidth) > 0 ? rgba(style.stroke) : [0, 0, 0, 0]].filter((paint) => paint[3] >= 0.5);
    // Translucent tints and hairline rules are decorative: no minimum, never the only carrier of meaning.
    if (paints.length === 0) continue;
    // A fill in the ground's own colour is a knock-out (an exploded view's opaque base hiding the part behind): it is not a mark.
    if (paints.every((paint) => ratio(over(paint, ground), ground) < 1.01)) continue;
    const best = Math.max(...paints.map((paint) => ratio(over(paint, ground), ground)));
    if (best < 3) marks.push(`${shape.tagName} ${shape.getAttribute('class') ?? ''} in ${shape.closest('[data-claim]')?.dataset.claim ?? shape.ownerSVGElement.dataset.drawing ?? 'a mark'}: ${best.toFixed(2)}:1`);
  }

  // 1. The parts of a page; 9. its planning items.
  const text = (selector) => [...page.querySelectorAll(selector)].filter(visible).map((element) => element.textContent.trim()).filter(Boolean);
  return {
    missing: false,
    claims: window.infographics.claims(),
    unclaimed,
    values,
    words,
    contrast: { texts, marks },
    parts: {
      headline: text('[data-headline]'),
      act: text('[data-act-marker]'),
      grade: [...page.querySelectorAll('[data-grade]')].filter(visible).map((element) => element.dataset.grade),
      sourceMarks: [...page.querySelectorAll('[data-source-mark]')].filter(visible).map((element) => element.dataset.sourceMark),
    },
    planItems: [...page.querySelectorAll('[data-plan-item]')].map((element) => ({ item: element.textContent.trim().slice(0, 40), refs: (element.dataset.refs ?? '').split(/\s+/).filter(Boolean).map(Number) })),
    visibleText: runs.map((run) => run.text).join('\n'),
  };
}
