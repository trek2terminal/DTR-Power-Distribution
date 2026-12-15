/* Fits dashboard text and panels to the available viewport. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  const doc = root.document;
  const html = doc.documentElement;
  const desktopQuery = root.matchMedia('(min-width:1024px) and (orientation:landscape)');
  const titleWrapQuery = root.matchMedia('(max-width:699px)');
  let frame = 0;

  function hasOverflow(el) {
    const style = root.getComputedStyle(el);
    // The radar's rotated bounds are intentionally clipped to the map viewport.
    if (style.display === 'none' || style.textOverflow === 'ellipsis' ||
        el.classList.contains('map-container')) return false;
    const heightOverflow = el.scrollHeight > el.clientHeight + 1;
    const widthOverflow = el.scrollWidth > el.clientWidth + 1;
    if (el.classList.contains('card')) return heightOverflow || widthOverflow;
    return (heightOverflow && style.overflow !== 'visible') ||
      (widthOverflow && style.overflowX !== 'visible');
  }

  function overflowing() {
    const dash = doc.querySelector('.dash');
    if (dash && !dash.hidden && dash.scrollHeight > root.innerHeight + 1) return true;
    if (doc.documentElement.scrollWidth > root.innerWidth + 1) return true;

    const cardsOverflow = Array.from(doc.querySelectorAll('.dash .card,.dash .card *'))
      .some(function (el) {
        return !el.closest('.modal') && hasOverflow(el);
      });
    if (cardsOverflow) return true;

    return Array.from(doc.querySelectorAll('[data-fit]')).some(function (el) {
      return !el.closest('.modal') && root.getComputedStyle(el).display !== 'none' &&
        el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1;
    });
  }

  function fitText(el) {
    el.style.fontSize = '';
    const isTitle = el.classList.contains('card-title');
    if (isTitle && titleWrapQuery.matches) {
      el.style.whiteSpace = 'normal';
      return;
    }

    el.style.whiteSpace = 'nowrap';
    const availableWidth = el.clientWidth;
    if (!availableWidth) return;

    let size = Number.parseFloat(root.getComputedStyle(el).fontSize);
    if (!Number.isFinite(size) || size <= 0) return;
    const minimumSize = size * (el.classList.contains('recent-status') ? .45 : .62);
    while (el.scrollWidth > availableWidth + 1 && size > minimumSize) {
      size = Math.max(minimumSize, size * .96);
      el.style.fontSize = size + 'px';
    }
  }

  function fitAllText() {
    doc.querySelectorAll('[data-fit]').forEach(fitText);
  }

  function fitDashboard() {
    const dash = doc.querySelector('.dash');
    const body = doc.body;
    if (!desktopQuery.matches || !dash || dash.hidden) {
      body.classList.remove('fit-scroll');
      html.style.removeProperty('--fit');
      return;
    }

    body.classList.remove('fit-scroll');
    let scale = 1;
    html.style.setProperty('--fit', String(scale));
    fitAllText();
    while (overflowing() && scale > .6) {
      scale = Math.max(.6, Number((scale - .03).toFixed(2)));
      html.style.setProperty('--fit', String(scale));
      fitAllText();
    }
    if (overflowing()) {
      body.classList.add('fit-scroll');
      fitAllText();
    }
  }

  function run() {
    fitAllText();
    fitDashboard();
  }

  function schedule() {
    if (frame) root.cancelAnimationFrame(frame);
    frame = root.requestAnimationFrame(function () {
      frame = 0;
      run();
    });
  }

  root.addEventListener('resize', schedule);
  new root.ResizeObserver(schedule).observe(doc.body);
  if (doc.fonts) doc.fonts.ready.then(schedule);
  Yitran.fit = { run: schedule };
  schedule();
})(window);
