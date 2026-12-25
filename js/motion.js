/* Coordinates dashboard motion, number transitions, and pointer interactions. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  const doc = root.document;
  const html = doc.documentElement;
  const counterJobs = new Map();
  const backgroundArt = Array.from(doc.querySelectorAll('.bg-art-left,.bg-art-right'));
  const numberFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
  const percentFormat = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  });
  const reducedQuery = root.matchMedia('(prefers-reduced-motion: reduce)');
  let pointerFrame = 0;
  let pointerPosition = null;
  let spotlightCard = null;
  let magneticButton = null;
  let tooltipTarget = null;
  let tooltip = null;
  let pausedAt = 0;
  let dataAnimationVersion = 0;

  function token(name) {
    const value = root.getComputedStyle(html).getPropertyValue(name).trim();
    if (!value) throw new Error('Missing motion token: ' + name);
    return value;
  }

  function configureHeroArrows(svg) {
    svg.querySelectorAll('.hero-flow animateMotion').forEach(function (animation) {
      const network = animation.closest('.hero-network');
      const key = network && network.dataset.statusKey;
      const isInstalled = key === 'I';
      const duration = tokenMilliseconds(isInstalled ? '--d-arrow-fast' : '--d-arrow-slow');
      const index = Number(animation.dataset.arrowIndex) || 0;
      const count = Number(animation.dataset.arrowCount) || 1;
      animation.setAttribute('dur', duration / 1000 + 's');
      animation.setAttribute('begin', '-' + (duration * index / count / 1000) + 's');
    });
  }

  function tokenMilliseconds(name) {
    const value = token(name);
    const amount = Number.parseFloat(value);
    if (!Number.isFinite(amount)) throw new Error('Invalid motion duration token: ' + name);
    return value.slice(-2) === 'ms' ? amount : amount * 1000;
  }

  function motionEnabled() {
    return html.dataset.motion !== 'off' && !reducedQuery.matches;
  }

  function cubicBezier(name) {
    const match = token(name).match(/cubic-bezier\(([^)]+)\)/);
    if (!match) throw new Error('Invalid motion easing token: ' + name);
    const points = match[1].split(',').map(Number);
    if (points.length !== 4 || points.some(function (value) { return !Number.isFinite(value); })) {
      throw new Error('Invalid motion easing token: ' + name);
    }
    const curve = function (first, second, progress) {
      const inverse = 1 - progress;
      return 3 * inverse * inverse * progress * first +
        3 * inverse * progress * progress * second + progress * progress * progress;
    };
    return function (progress) {
      let low = 0;
      let high = 1;
      let parameter = progress;
      for (let index = 0; index < 12; index++) {
        const x = curve(points[0], points[2], parameter);
        if (Math.abs(x - progress) < .001) break;
        if (x < progress) low = parameter;
        else high = parameter;
        parameter = (low + high) / 2;
      }
      return curve(points[1], points[3], parameter);
    };
  }

  function formatValue(value, format) {
    if (format === 'percentage') return percentFormat.format(value) + '%';
    const formatted = numberFormat.format(Math.round(value));
    return format === 'kva' ? formatted + ' kVA' : formatted;
  }

  function cancelCountUp(element, finish) {
    const job = counterJobs.get(element);
    if (!job) return;
    if (job.frame) root.cancelAnimationFrame(job.frame);
    counterJobs.delete(element);
    if (finish) job.finish();
  }

  function countUp(element, from, to, options) {
    if (!element) return Promise.resolve();
    const settings = options || {};
    const startValue = Number(from) || 0;
    const endValue = Number(to) || 0;
    const format = settings.format || 'integer';
    const duration = Number.isFinite(settings.duration)
      ? settings.duration
      : tokenMilliseconds('--d-count-up');
    const ease = typeof settings.ease === 'function'
      ? settings.ease
      : cubicBezier('--ease-expo-out');
    cancelCountUp(element, false);

    return new Promise(function (resolve) {
      const finish = function () {
        element.textContent = formatValue(endValue, format);
        counterJobs.delete(element);
        resolve();
      };
      if (!motionEnabled() || duration <= 0 || startValue === endValue) {
        finish();
        return;
      }

      const job = { frame: 0, startTime: 0, finish: finish };
      counterJobs.set(element, job);
      element.textContent = formatValue(startValue, format);
      const tick = function (now) {
        if (!counterJobs.has(element)) return;
        if (!motionEnabled()) {
          finish();
          return;
        }
        if (doc.hidden) {
          job.frame = root.requestAnimationFrame(tick);
          return;
        }
        if (!job.startTime) job.startTime = now;
        const progress = Math.min(1, (now - job.startTime) / duration);
        const value = startValue + (endValue - startValue) * ease(progress);
        element.textContent = formatValue(value, format);
        if (progress >= 1) finish();
        else job.frame = root.requestAnimationFrame(tick);
      };
      job.frame = root.requestAnimationFrame(tick);
    });
  }

  function schedule(callback, delay) {
    return root.setTimeout(callback, delay);
  }

  function metricsPercent(metrics, key) {
    const property = { I: 'installed', N: 'notInstalled', D: 'duplicates' }[key];
    return Number.parseFloat(metrics && metrics.pct[property]) || 0;
  }

  function statusCount(metrics, key) {
    return metrics ? metrics[{ I: 'installed', N: 'notInstalled', D: 'duplicates' }[key]] || 0 : 0;
  }

  function animateCounter(element, previous, next, format) {
    if (!element) return;
    countUp(element, previous, next, { format: format });
  }

  function animateCounters(metrics, previous) {
    const prior = previous || {};
    const counters = [
      ['#kpi-total', prior.total, metrics.total, 'integer'],
      ['#kpi-installed', prior.installed, metrics.installed, 'integer'],
      ['#kpi-not-installed', prior.notInstalled, metrics.notInstalled, 'integer'],
      ['#kpi-duplicates', prior.duplicates, metrics.duplicates, 'integer'],
      ['#kpi-capacity', prior.installedKva, metrics.installedKva, 'integer'],
      ['#assets-body .big', prior.total, metrics.total, 'integer'],
      ['.hero-center-count-value', prior.total, metrics.total, 'integer']
    ];
    counters.forEach(function (entry) {
      animateCounter(doc.querySelector(entry[0]), entry[1] || 0, entry[2], entry[3]);
    });

    [
      ['#header-installation-rate', 'installed'],
      ['#kpi-installed-pct', 'installed'],
      ['#kpi-not-installed-pct', 'notInstalled'],
      ['#kpi-duplicates-pct', 'duplicates']
    ].forEach(function (entry) {
      animateCounter(
        doc.querySelector(entry[0]),
        Number.parseFloat(prior.pct && prior.pct[entry[1]]) || 0,
        Number.parseFloat(metrics.pct[entry[1]]) || 0,
        'percentage'
      );
    });

    const priorStatus = {};
    const priorPercent = {};
    ['I', 'N', 'D'].forEach(function (key) {
      priorStatus[key] = statusCount(previous, key);
      priorPercent[key] = metricsPercent(previous, key);
    });
    doc.querySelectorAll('#status .st-count').forEach(function (element) {
      const key = element.dataset.statusKey;
      animateCounter(element, priorStatus[key], statusCount(metrics, key), 'integer');
    });
    doc.querySelectorAll('.status-ring-value').forEach(function (element) {
      const key = element.closest('.st').dataset.statusKey;
      animateCounter(element, priorPercent[key], metricsPercent(metrics, key), 'percentage');
    });
    doc.querySelectorAll('.hero-callout-count').forEach(function (element) {
      const key = element.dataset.statusKey;
      animateCounter(element, priorStatus[key], statusCount(metrics, key), 'integer');
    });
    animateCounter(
      doc.querySelector('.hero-center-kva-value'),
      prior.totalKva || 0,
      metrics.totalKva,
      'integer'
    );
  }

  function reasonValues(metrics) {
    const values = Object.create(null);
    if (metrics) {
      metrics.reasons.forEach(function (entry) { values[entry[0]] = entry[1]; });
    }
    return values;
  }

  function reasonMaximum(metrics) {
    return metrics ? metrics.reasons.reduce(function (maximum, entry) {
      return Math.max(maximum, entry[1]);
    }, 0) : 0;
  }

  function capacityValues(metrics) {
    const values = Object.create(null);
    if (metrics) {
      metrics.capacity.forEach(function (entry) { values[entry[0]] = entry[1]; });
    }
    return values;
  }

  function statusValues(metrics) {
    return {
      I: metrics ? metrics.installed : 0,
      N: metrics ? metrics.notInstalled : 0,
      D: metrics ? metrics.duplicates : 0
    };
  }

  function transitionValue(element, property, from, to, delay) {
    if (!element) return;
    if (!motionEnabled()) {
      element.style[property] = to;
      return;
    }
    element.style.transition = 'none';
    element.style.willChange = property === 'strokeDashoffset' ? 'stroke-dashoffset' : 'transform';
    element.style[property] = from;
    void element.getBoundingClientRect();
    element.style.transition = property === 'strokeDashoffset'
      ? 'stroke-dashoffset var(--d-slow) var(--ease-out)'
      : 'transform var(--d-slow) var(--ease-out)';
    element.style.transitionDelay = delay || token('--d-zero');
    root.requestAnimationFrame(function () {
      element.style[property] = to;
    });
    const cleanup = function (event) {
      if (event && event.target !== element) return;
      element.removeEventListener('transitionend', cleanup);
      element.style.removeProperty('transition');
      element.style.removeProperty('transition-delay');
      element.style.removeProperty('will-change');
    };
    element.addEventListener('transitionend', cleanup);
    schedule(cleanup, tokenMilliseconds('--d-slow') + tokenMilliseconds('--d-base'));
  }

  function animateDataVisuals(metrics, previous, version) {
    const oldReasons = reasonValues(previous);
    const oldCapacity = capacityValues(previous);
    const oldStatuses = statusValues(previous);
    const oldTotal = previous ? previous.total : 0;
    const dashboard = doc.getElementById('dashboard');
    dashboard.classList.add('is-data-animating');

    doc.querySelectorAll('.reason-bar').forEach(function (bar) {
      const reason = bar.dataset.reason ||
        bar.querySelector('.r').dataset.reason;
      const target = Math.max(.02, Number(bar.dataset.count) /
        Math.max(1, reasonMaximum(metrics)));
      const previousRatio = (oldReasons[reason] || 0) /
        Math.max(1, previous ? reasonMaximum(previous) : 0);
      transitionValue(bar.querySelector('.reason-fill'), 'transform',
        'scaleX(' + previousRatio + ')', 'scaleX(' + target + ')');
    });

    doc.querySelectorAll('.st-progress-fill').forEach(function (fill) {
      const key = fill.closest('.st').dataset.statusKey;
      const start = oldTotal ? oldStatuses[key] / oldTotal : 0;
      const target = metrics.total ? statusCount(metrics, key) / metrics.total : 0;
      transitionValue(fill, 'transform', 'scaleX(' + start + ')', 'scaleX(' + target + ')');
    });

    doc.querySelectorAll('.status-ring-arc').forEach(function (arc) {
      const key = arc.closest('.st').dataset.statusKey;
      const start = 100 - metricsPercent(previous, key);
      const target = 100 - metricsPercent(metrics, key);
      transitionValue(arc, 'strokeDashoffset', String(start), String(target));
    });

    doc.querySelectorAll('.cb-column').forEach(function (column) {
      const label = column.querySelector('.cb-label').textContent;
      const startCount = oldCapacity[label] || 0;
      const targetCount = Number(column.dataset.count) || 0;
      const previousRatio = previous && previous.capacityMaxCount
        ? startCount / previous.capacityMaxCount : 0;
      const targetRatio = metrics.capacityMaxCount
        ? targetCount / metrics.capacityMaxCount : 0;
      const startScale = targetRatio ? previousRatio / targetRatio : 0;
      const bar = column.querySelector('.cb-bar');
      transitionValue(bar, 'transform', 'scaleY(' + startScale + ')',
        'scaleY(1)');
    });

    doc.querySelectorAll('.sp-segment').forEach(function (segment) {
      const key = segment.dataset.statusKey;
      const target = metrics.total ? statusCount(metrics, key) / metrics.total : 0;
      const start = target && oldTotal
        ? (oldStatuses[key] / oldTotal) / target
        : 0;
      transitionValue(segment, 'transform', 'scaleX(' + start + ')', 'scaleX(1)');
    });

    doc.querySelectorAll('.assets-curve-line').forEach(function (line) {
      line.classList.remove('is-in');
      line.setAttribute('stroke-dashoffset', '1');
      root.requestAnimationFrame(function () { line.classList.add('is-in'); });
    });
    doc.querySelectorAll('.assets-curve-area').forEach(function (area) {
      area.classList.remove('is-in');
      root.requestAnimationFrame(function () { area.classList.add('is-in'); });
    });
    animateMapDots();
    schedule(function () {
      if (version === dataAnimationVersion) {
        dashboard.classList.remove('is-data-animating');
      }
    }, tokenMilliseconds('--d-draw'));
  }

  function point(angle, radiusX, radiusY, centerX, centerY) {
    const radians = angle * Math.PI / 180;
    return {
      x: centerX + Math.cos(radians) * radiusX,
      y: centerY + Math.sin(radians) * radiusY
    };
  }

  function pointText(value) {
    return value.x.toFixed(1) + ' ' + value.y.toFixed(1);
  }

  function arcCommands(start, end, radiusX, radiusY, sweep, centerX, centerY) {
    const span = Math.abs(end - start);
    const largeArc = span > 180 ? 1 : 0;
    const endPoint = point(end, radiusX, radiusY, centerX, centerY);
    return ' A' + radiusX + ' ' + radiusY + ' 0 ' + largeArc + ' ' + sweep + ' ' +
      pointText(endPoint);
  }

  function ellipseArc(start, end, radiusX, radiusY, centerX, centerY) {
    const sweep = end >= start ? 1 : 0;
    return 'M' + pointText(point(start, radiusX, radiusY, centerX, centerY)) +
      arcCommands(start, end, radiusX, radiusY, sweep, centerX, centerY);
  }

  function bandPath(start, end) {
    const outerStart = point(start, 335, 205, 400, 285);
    const innerEnd = point(end, 245, 140, 400, 285);
    return 'M' + pointText(outerStart) +
      arcCommands(start, end, 335, 205, 1, 400, 285) +
      ' L' + pointText(innerEnd) +
      arcCommands(end, start, 245, 140, 0, 400, 285) + ' Z';
  }

  function updateBandGeometry(group, start, end) {
    const face = group.querySelector('.hero-band-face');
    const path = bandPath(start, end);
    if (face) face.setAttribute('d', path);
    const bottom = group.querySelector('.hero-band-bottom');
    if (bottom) bottom.setAttribute('d', path);

    const outerStart = point(start, 335, 205, 400, 285);
    const innerEnd = point(end, 245, 140, 400, 285);
    const shiftedOuterEnd = point(end, 335, 205, 400, 305);
    const shiftedInnerStart = point(start, 245, 140, 400, 305);
    const sides = group.querySelectorAll('.hero-band-side');
    if (sides[0]) {
      sides[0].setAttribute('d', 'M' + pointText(outerStart) +
        arcCommands(start, end, 335, 205, 1, 400, 285) +
        ' L' + pointText(shiftedOuterEnd) +
        arcCommands(end, start, 335, 205, 0, 400, 305) + ' Z');
    }
    if (sides[1]) {
      sides[1].setAttribute('d', 'M' + pointText(innerEnd) +
        arcCommands(end, start, 245, 140, 0, 400, 285) +
        ' L' + pointText(shiftedInnerStart) +
        arcCommands(start, end, 245, 140, 1, 400, 305) + ' Z');
    }
    const edge = group.querySelector('.hero-band-inner-edge');
    if (edge) edge.setAttribute('d', ellipseArc(end, start, 245, 140, 400, 285));

    const caps = group.querySelectorAll('.hero-band-cap');
    caps.forEach(function (cap) {
      const angle = cap.dataset.capType === 'start' ? start : end;
      const outer = point(angle, 335, 205, 400, 285);
      const inner = point(angle, 245, 140, 400, 285);
      cap.setAttribute('d', 'M' + pointText(outer) +
        ' L' + pointText({ x: outer.x, y: outer.y + 20 }) +
        ' L' + pointText({ x: inner.x, y: inner.y + 20 }) +
        ' L' + pointText(inner) + ' Z');
      cap.setAttribute('data-angle', angle);
    });
  }

  function captureDashboard() {
    const svg = doc.querySelector('#hero-body svg');
    if (!svg) return { networks: [], bands: [] };
    return {
      networks: Array.from(svg.querySelectorAll('.hero-network')).map(function (network) {
        return network.cloneNode(true);
      }),
      bands: Array.from(svg.querySelectorAll('.hero-band-fragment')).map(function (band) {
        return {
          key: band.dataset.statusKey,
          index: Number(band.dataset.fragmentIndex),
          start: Number(band.dataset.start),
          end: Number(band.dataset.end),
          clone: band.cloneNode(true)
        };
      })
    };
  }

  function animateBandMorph(snapshot) {
    const svg = doc.querySelector('#hero-body svg');
    if (!svg || !motionEnabled()) return;
    const duration = tokenMilliseconds('--d-band-morph');
    const easing = cubicBezier('--ease-in-out');
    const currentBands = Array.from(svg.querySelectorAll('.hero-band-fragment'));
    const usedOld = new Set();
    const startTime = root.performance.now();

    currentBands.forEach(function (band) {
      const previous = snapshot.bands.find(function (item) {
        return item.key === band.dataset.statusKey &&
          item.index === Number(band.dataset.fragmentIndex);
      });
      const targetStart = Number(band.dataset.start);
      const targetEnd = Number(band.dataset.end);
      if (!previous) {
        band.style.opacity = '0';
        band.style.transition = 'opacity var(--d-band-morph) var(--ease-out)';
        root.requestAnimationFrame(function () { band.style.opacity = '1'; });
        return;
      }
      usedOld.add(previous);
      band.classList.add('is-morphing');
      updateBandGeometry(band, previous.start, previous.end);
      const tick = function (now) {
        if (!motionEnabled()) {
          updateBandGeometry(band, targetStart, targetEnd);
          band.classList.remove('is-morphing');
          return;
        }
        const progress = Math.min(1, (now - startTime) / duration);
        const eased = easing(progress);
        updateBandGeometry(
          band,
          previous.start + (targetStart - previous.start) * eased,
          previous.end + (targetEnd - previous.end) * eased
        );
        if (progress < 1) root.requestAnimationFrame(tick);
        else {
          band.dataset.start = targetStart;
          band.dataset.end = targetEnd;
          band.classList.remove('is-morphing');
        }
      };
      root.requestAnimationFrame(tick);
    });

    snapshot.bands.forEach(function (previous) {
      const stillPresent = currentBands.some(function (band) {
        return band.dataset.statusKey === previous.key &&
          Number(band.dataset.fragmentIndex) === previous.index;
      });
      if (stillPresent || usedOld.has(previous)) return;
      const outgoing = previous.clone;
      outgoing.classList.add('hero-band-outgoing');
      outgoing.style.opacity = '1';
      outgoing.style.transition = 'opacity var(--d-band-morph) var(--ease-out)';
      const insertionPoint = svg.querySelector('.hero-network,.hero-leader') || null;
      svg.insertBefore(outgoing, insertionPoint);
      root.requestAnimationFrame(function () { outgoing.style.opacity = '0'; });
      schedule(function () { outgoing.remove(); }, duration);
    });
  }

  function animateHeroSwitch(snapshot) {
    const svg = doc.querySelector('#hero-body svg');
    if (!svg) return;
    const newNetworks = Array.from(svg.querySelectorAll('.hero-network'));
    configureHeroArrows(svg);
    if (!motionEnabled()) {
      newNetworks.forEach(function (network) {
        network.classList.remove('is-switching-in');
      });
      return;
    }
    const insertionPoint = svg.querySelector('.hero-leader,.hero-callout-title') || null;
    snapshot.networks.forEach(function (network) {
      network.classList.add('hero-network-old');
      network.querySelectorAll('.hero-flow animateMotion').forEach(function (animation) {
        animation.remove();
      });
      network.querySelectorAll('.hero-node-pulse').forEach(function (node) {
        node.classList.remove('hero-node-pulse');
      });
      svg.insertBefore(network, insertionPoint);
      root.requestAnimationFrame(function () { network.classList.add('is-out'); });
      schedule(function () { network.remove(); }, tokenMilliseconds('--d-band-morph'));
    });
    newNetworks.forEach(function (network) {
      network.classList.add('is-switching-in');
      root.requestAnimationFrame(function () { network.classList.add('is-in'); });
      schedule(function () {
        network.classList.remove('is-switching-in', 'is-in');
      }, tokenMilliseconds('--d-band-morph'));
    });
    animateBandMorph(snapshot);
  }

  function animateMapDots() {
    const points = Array.from(doc.querySelectorAll('.map-point'));
    if (!points.length || !motionEnabled()) return;
    let maxDistance = 0;
    const positions = points.map(function (pointElement) {
      const x = Number(pointElement.dataset.mapX) || 0;
      const y = Number(pointElement.dataset.mapY) || 0;
      const dx = x - 200;
      const dy = y - 100;
      const distance = Math.sqrt(dx * dx + dy * dy);
      maxDistance = Math.max(maxDistance, distance);
      return { element: pointElement, distance: distance };
    });
    positions.forEach(function (entry) {
      const delay = maxDistance
        ? entry.distance / maxDistance * tokenMilliseconds('--d-node-stagger') * 12
        : 0;
      entry.element.style.opacity = '0';
      entry.element.style.transform = 'scale(.35)';
      entry.element.style.transition = 'transform var(--d-base) var(--ease-spring),opacity var(--d-base) var(--ease-out)';
      entry.element.style.transitionDelay = delay + 'ms';
      entry.element.style.willChange = 'transform,opacity';
      root.requestAnimationFrame(function () {
        entry.element.style.opacity = '1';
        entry.element.style.transform = 'scale(1)';
      });
      const cleanup = function () {
        entry.element.style.removeProperty('transition');
        entry.element.style.removeProperty('transition-delay');
        entry.element.style.removeProperty('will-change');
      };
      entry.element.addEventListener('transitionend', cleanup, { once: true });
      schedule(cleanup, tokenMilliseconds('--d-base') + delay);
    });
  }

  function normalizeMotionElements() {
    dataAnimationVersion++;
    doc.querySelectorAll('.reveal').forEach(function (element) {
      element.classList.remove('reveal', 'in');
      element.style.removeProperty('--reveal-delay');
    });
    doc.querySelectorAll('#dashboard .is-booting,#dashboard .is-data-animating').forEach(function (element) {
      element.classList.remove('is-booting', 'is-data-animating');
    });
    const dashboard = doc.getElementById('dashboard');
    dashboard.classList.remove('is-booting', 'is-switching', 'is-mounting', 'is-mounted');
    doc.querySelectorAll('.hero-link').forEach(function (link) {
      link.classList.remove('is-drawing');
      link.classList.add('is-linked');
      link.style.removeProperty('transition-delay');
      link.style.strokeDashoffset = '0';
      link.style.strokeDasharray = '2 8';
    });
    doc.querySelectorAll('.hero-orbit').forEach(function (orbit) {
      orbit.classList.add('is-in');
      orbit.style.strokeDashoffset = '0';
    });
    doc.querySelectorAll('.assets-curve-line').forEach(function (line) {
      line.style.strokeDashoffset = '0';
    });
    doc.querySelectorAll('.hero-sphere,.hero-band-fragment,.hero-node,.hero-node-icon,.hero-warning,.hero-leader,.hero-leader-dot,.hero-callout-title,.hero-callout-detail').forEach(function (element) {
      element.classList.add('is-in');
      element.style.opacity = '1';
      element.style.transform = 'none';
    });
    doc.querySelectorAll('.cb-bar').forEach(function (bar) { bar.style.transform = 'scaleY(1)'; });
    doc.querySelectorAll('.sp-segment').forEach(function (element) {
      element.style.transform = 'scaleX(1)';
    });
    doc.querySelectorAll('.status-ring-arc').forEach(function (arc) {
      arc.style.strokeDashoffset = String(100 - (Number(arc.dataset.percent) || 0));
    });
    doc.querySelectorAll('.motion-scan,.hero-network-old,.hero-band-outgoing').forEach(function (element) {
      element.remove();
    });
    doc.querySelectorAll('.btn-ripple').forEach(function (element) { element.remove(); });
    doc.querySelectorAll('.hero-network,.hero-band-fragment').forEach(function (element) {
      element.classList.remove('is-switching-in', 'is-morphing', 'is-dimmed');
    });
    doc.querySelectorAll('.chart-bars').forEach(function (chart) {
      chart.classList.remove('has-hover');
    });
    doc.querySelectorAll('.cb-column.is-hover').forEach(function (column) {
      column.classList.remove('is-hover');
    });
    const hero = doc.getElementById('hero');
    if (hero) delete hero.dataset.activeStatus;
    clearStatusHighlight();
    hideTooltip();
  }

  function setEnabled(enabled, persist) {
    html.dataset.motion = enabled ? 'on' : 'off';
    if (!enabled) {
      counterJobs.forEach(function (job) {
        if (job.frame) root.cancelAnimationFrame(job.frame);
        job.finish();
      });
      counterJobs.clear();
      normalizeMotionElements();
      doc.querySelectorAll('.card').forEach(function (card) {
        card.style.removeProperty('--mx');
        card.style.removeProperty('--my');
      });
      doc.querySelectorAll('.btn-primary').forEach(function (button) {
        button.style.removeProperty('--mag-x');
        button.style.removeProperty('--mag-y');
      });
      doc.querySelectorAll('svg').forEach(function (svg) {
        if (typeof svg.pauseAnimations === 'function') svg.pauseAnimations();
      });
    } else {
      doc.querySelectorAll('svg').forEach(function (svg) {
        if (typeof svg.unpauseAnimations === 'function') svg.unpauseAnimations();
      });
      const heroSvg = doc.querySelector('#hero-body svg');
      if (heroSvg) configureHeroArrows(heroSvg);
    }
    if (persist !== false) {
      try {
        root.localStorage.setItem('yitran-motion', enabled ? 'on' : 'off');
      } catch (error) {
        root.console.warn('Motion preference could not be saved.', error);
      }
    }
  }

  function readPreference() {
    let preference = null;
    try {
      preference = root.localStorage.getItem('yitran-motion');
    } catch (error) {
      root.console.warn('Motion preference could not be read.', error);
    }
    html.dataset.motion = preference === 'off' ? 'off' : 'on';
  }

  function revealCards() {
    const dashboard = doc.getElementById('dashboard');
    const ordered = [
      doc.querySelector('.dashboard-appbar'),
      doc.querySelector('.dashboard-summary .kp'),
      doc.getElementById('assets'),
      doc.getElementById('reasons'),
      doc.getElementById('recent'),
      doc.getElementById('status'),
      ...Array.from(doc.querySelectorAll('#status .st')),
      doc.getElementById('capacity'),
      doc.getElementById('hero'),
      doc.getElementById('spectrum'),
      doc.getElementById('footprint')
    ].filter(Boolean);
    ordered.forEach(function (element, index) {
      if (element.matches('.dashboard-appbar,.kp')) {
        element.classList.add('is-booting');
        return;
      }
      element.classList.add('reveal');
      element.style.setProperty('--reveal-delay',
        index * tokenMilliseconds('--stagger') + 'ms');
      root.requestAnimationFrame(function () { element.classList.add('in'); });
    });
    dashboard.classList.add('is-booting');
    schedule(function () {
      dashboard.classList.remove('is-booting');
      dashboard.querySelectorAll('.reveal').forEach(function (element) {
        element.classList.remove('reveal', 'in');
        element.style.removeProperty('--reveal-delay');
      });
      doc.querySelectorAll('.is-booting').forEach(function (element) {
        element.classList.remove('is-booting');
      });
    }, tokenMilliseconds('--d-boot'));
  }

  function revealHero() {
    const hero = doc.getElementById('hero');
    const svg = hero && hero.querySelector('svg');
    if (!hero || !svg) return;
    hero.classList.add('is-booting');
    configureHeroArrows(svg);
    const addIn = function (element) { element.classList.add('is-in'); };
    root.requestAnimationFrame(function () {
      svg.querySelectorAll('.hero-sphere,.hero-orbit,.hero-band-fragment').forEach(addIn);
    });
    const links = Array.from(svg.querySelectorAll('.hero-link'));
    links.forEach(function (link, index) {
      link.style.transitionDelay = 'calc(var(--d-appbar-entrance) + ' +
        index * tokenMilliseconds('--d-link-stagger') + 'ms)';
      schedule(function () {
        link.classList.add('is-drawing');
        root.requestAnimationFrame(function () {
          link.style.strokeDashoffset = '0';
        });
      }, tokenMilliseconds('--d-appbar-entrance'));
      link.addEventListener('transitionend', function finishLink(event) {
        if (event.propertyName !== 'stroke-dashoffset') return;
        link.removeEventListener('transitionend', finishLink);
        link.classList.remove('is-drawing');
        link.classList.add('is-linked');
        link.style.removeProperty('transition-delay');
      });
    });

    const nodeDelay = tokenMilliseconds('--d-node-stagger');
    Array.from(svg.querySelectorAll('.hero-node')).forEach(function (node, index) {
      schedule(function () {
        node.classList.add('is-in');
      }, tokenMilliseconds('--d-appbar-entrance') + index * nodeDelay);
    });
    schedule(function () {
      svg.querySelectorAll('.hero-node-icon,.hero-warning').forEach(addIn);
    }, tokenMilliseconds('--d-appbar-entrance') + tokenMilliseconds('--d-icon-reveal'));
    schedule(function () {
      svg.querySelectorAll('.hero-leader,.hero-leader-dot,.hero-callout-title,.hero-callout-detail')
        .forEach(addIn);
    }, tokenMilliseconds('--d-appbar-entrance') + tokenMilliseconds('--d-callout-reveal'));
  }

  function addScanLine() {
    if (!motionEnabled()) return;
    const scan = doc.createElement('div');
    scan.className = 'motion-scan';
    scan.setAttribute('aria-hidden', 'true');
    doc.body.appendChild(scan);
    scan.addEventListener('animationend', function () { scan.remove(); }, { once: true });
    schedule(function () { scan.remove(); }, tokenMilliseconds('--d-scan') +
      tokenMilliseconds('--d-scan-delay'));
  }

  function bootDashboard(metrics) {
    if (!motionEnabled()) {
      normalizeMotionElements();
      animateCounters(metrics, null);
      return;
    }
    revealCards();
    revealHero();
    animateCounters(metrics, null);
    animateDataVisuals(metrics, null, ++dataAnimationVersion);
    addScanLine();
  }

  function updateDashboard(metrics, previous, snapshot) {
    const version = ++dataAnimationVersion;
    if (!motionEnabled()) {
      animateCounters(metrics, previous);
      animateDataVisuals(metrics, previous, version);
      return;
    }
    const dashboard = doc.getElementById('dashboard');
    dashboard.classList.add('is-switching');
    animateCounters(metrics, previous);
    animateDataVisuals(metrics, previous, version);
    animateHeroSwitch(snapshot);
    schedule(function () {
      if (version === dataAnimationVersion) dashboard.classList.remove('is-switching');
    }, tokenMilliseconds('--d-band-morph'));
  }

  function afterTransition(element, callback) {
    const duration = motionEnabled()
      ? tokenMilliseconds('--d-screen-transition')
      : (reducedQuery.matches ? tokenMilliseconds('--d-fast') : 0);
    let complete = false;
    const finish = function (event) {
      if (event && event.target !== element) return;
      if (complete) return;
      complete = true;
      element.removeEventListener('transitionend', finish);
      callback();
    };
    element.addEventListener('transitionend', finish);
    if (!duration) finish();
    else schedule(finish, duration + tokenMilliseconds('--d-fast'));
  }

  function transitionToDashboard(mount, previous, metrics) {
    const dashboard = doc.getElementById('dashboard');
    const landing = doc.getElementById('landing');
    if (!dashboard.hidden) {
      const snapshot = captureDashboard();
      mount();
      updateDashboard(metrics, previous, snapshot);
      return;
    }

    landing.classList.add('is-leaving');
    afterTransition(landing, function () {
      dashboard.classList.add('is-mounting');
      mount();
      void dashboard.offsetWidth;
      dashboard.classList.add('is-mounted');
      schedule(function () {
        dashboard.classList.remove('is-mounting', 'is-mounted');
        bootDashboard(metrics);
      }, motionEnabled() ? tokenMilliseconds('--d-screen-transition') : 0);
      landing.classList.remove('is-leaving');
    });
  }

  function createTooltip() {
    tooltip = doc.createElement('div');
    tooltip.id = 'motion-tooltip';
    tooltip.className = 'tooltip';
    tooltip.setAttribute('role', 'tooltip');
    tooltip.setAttribute('aria-hidden', 'true');
    doc.body.appendChild(tooltip);
  }

  function positionTooltip(x, y) {
    if (!tooltip || !tooltipTarget) return;
    const gap = Number.parseFloat(token('--s-2')) *
      Number.parseFloat(root.getComputedStyle(html).fontSize);
    tooltip.style.left = Math.max(0, x + gap) + 'px';
    tooltip.style.top = Math.max(0, y + gap) + 'px';
  }

  function showTooltip(target, event) {
    if (!tooltip || !target || !motionEnabled()) return;
    tooltipTarget = target;
    tooltip.textContent = target.dataset.motionTooltip;
    tooltip.setAttribute('aria-hidden', 'false');
    tooltip.classList.add('is-visible');
    positionTooltip(event.clientX, event.clientY);
  }

  function hideTooltip() {
    if (!tooltip) return;
    tooltip.classList.remove('is-visible');
    tooltip.setAttribute('aria-hidden', 'true');
    tooltipTarget = null;
  }

  function currentStatusTarget(target) {
    return target && target.closest('.hero-band-fragment[data-status-key],.hero-network[data-status-key],#status .st[data-status-key]');
  }

  function highlightStatus(key) {
    const dashboard = doc.getElementById('dashboard');
    if (!dashboard || !key) return;
    const hero = doc.getElementById('hero');
    hero.dataset.activeStatus = key;
    doc.querySelectorAll('#status .st,#spectrum .sp-segment').forEach(function (element) {
      element.classList.toggle('is-active', element.dataset.statusKey === key);
    });
    doc.querySelectorAll('#hero .hero-band-fragment,#hero .hero-network').forEach(function (element) {
      element.classList.toggle('is-dimmed', element.dataset.statusKey !== key);
    });
  }

  function clearStatusHighlight() {
    const hero = doc.getElementById('hero');
    if (hero) delete hero.dataset.activeStatus;
    doc.querySelectorAll('.is-active,.is-dimmed').forEach(function (element) {
      element.classList.remove('is-active', 'is-dimmed');
    });
  }

  function updatePointerEffects() {
    pointerFrame = 0;
    if (!pointerPosition || !motionEnabled()) return;
    const event = pointerPosition;
    const dashboard = doc.getElementById('dashboard');
    if (dashboard && !dashboard.hidden) {
      if (tooltipTarget) positionTooltip(event.clientX, event.clientY);
      return;
    }
    const target = event.target;
    const card = target && target.closest('.card');
    if (spotlightCard && spotlightCard !== card) {
      spotlightCard.style.removeProperty('--mx');
      spotlightCard.style.removeProperty('--my');
    }
    spotlightCard = card;
    if (card) {
      const bounds = card.getBoundingClientRect();
      card.style.setProperty('--mx', event.clientX - bounds.left + 'px');
      card.style.setProperty('--my', event.clientY - bounds.top + 'px');
    }

    const magnetic = target && target.closest('.btn-primary');
    if (magneticButton && magneticButton !== magnetic) {
      magneticButton.style.removeProperty('--mag-x');
      magneticButton.style.removeProperty('--mag-y');
    }
    magneticButton = magnetic;
    if (magnetic && event.pointerType !== 'touch') {
      const bounds = magnetic.getBoundingClientRect();
      const x = ((event.clientX - bounds.left) / bounds.width - .5) * 8;
      const y = ((event.clientY - bounds.top) / bounds.height - .5) * 8;
      magnetic.style.setProperty('--mag-x', x + 'px');
      magnetic.style.setProperty('--mag-y', y + 'px');
    } else if (magnetic) {
      magnetic.style.removeProperty('--mag-x');
      magnetic.style.removeProperty('--mag-y');
    }
    if (tooltipTarget) positionTooltip(event.clientX, event.clientY);

    const offsetX = (event.clientX / root.innerWidth - .5) * -16;
    const offsetY = (event.clientY / root.innerHeight - .5) * -16;
    backgroundArt.forEach(function (tower) {
      tower.style.setProperty('--pointer-x', offsetX + 'px');
      tower.style.setProperty('--pointer-y', offsetY + 'px');
    });
  }

  function bindPointerMove() {
    doc.addEventListener('pointermove', function (event) {
      pointerPosition = event;
      if (!pointerFrame) pointerFrame = root.requestAnimationFrame(updatePointerEffects);
    }, { passive: true });
  }

  function makeRipple(button, event) {
    if (!motionEnabled() || button.disabled) return;
    const bounds = button.getBoundingClientRect();
    const ripple = doc.createElement('span');
    ripple.className = 'btn-ripple';
    ripple.setAttribute('aria-hidden', 'true');
    ripple.style.setProperty('--ripple-x', event.clientX - bounds.left + 'px');
    ripple.style.setProperty('--ripple-y', event.clientY - bounds.top + 'px');
    ripple.style.setProperty('--ripple-scale', Math.max(bounds.width, bounds.height) * 2);
    ripple.style.willChange = 'transform,opacity';
    button.appendChild(ripple);
    ripple.addEventListener('animationend', function () { ripple.remove(); }, { once: true });
  }

  function setChartHover(target, active) {
    const column = target && target.closest('.cb-column');
    if (!column) return;
    const chart = column.closest('.chart-bars');
    if (active) {
      chart.classList.add('has-hover');
      column.classList.add('is-hover');
    } else {
      chart.classList.remove('has-hover');
      column.classList.remove('is-hover');
    }
  }

  function bindInteractions() {
    doc.addEventListener('pointerover', function (event) {
      const tooltipElement = event.target.closest('[data-motion-tooltip]');
      if (tooltipElement && tooltipElement !== tooltipTarget) showTooltip(tooltipElement, event);
      const statusTarget = currentStatusTarget(event.target);
      if (statusTarget) highlightStatus(statusTarget.dataset.statusKey);
      setChartHover(event.target, true);
    });
    doc.addEventListener('pointerout', function (event) {
      const tooltipElement = event.target.closest('[data-motion-tooltip]');
      if (tooltipElement && !tooltipElement.contains(event.relatedTarget)) hideTooltip();
      const statusTarget = currentStatusTarget(event.target);
      if (statusTarget && !statusTarget.contains(event.relatedTarget) &&
          !currentStatusTarget(event.relatedTarget)) clearStatusHighlight();
      if (event.target.closest('.cb-column') &&
          !event.target.closest('.cb-column').contains(event.relatedTarget)) {
        setChartHover(event.target, false);
      }
      const button = event.target.closest('.btn-primary');
      if (button && !button.contains(event.relatedTarget)) {
        button.style.removeProperty('--mag-x');
        button.style.removeProperty('--mag-y');
      }
    });
    doc.addEventListener('pointerdown', function (event) {
      const button = event.target.closest('.btn');
      if (button) makeRipple(button, event);
    }, { passive: true });
  }

  function pauseIdleAnimations() {
    html.classList.toggle('animations-paused', doc.hidden);
    doc.querySelectorAll('svg').forEach(function (svg) {
      if (doc.hidden && typeof svg.pauseAnimations === 'function') svg.pauseAnimations();
      else if (!doc.hidden && motionEnabled() && typeof svg.unpauseAnimations === 'function') {
        svg.unpauseAnimations();
      }
    });
    if (doc.hidden) pausedAt = root.performance.now();
    else if (pausedAt) {
      const pauseLength = root.performance.now() - pausedAt;
      counterJobs.forEach(function (job) {
        if (job.startTime) job.startTime += pauseLength;
      });
      pausedAt = 0;
    }
  }

  function initialize() {
    readPreference();
    createTooltip();
    bindPointerMove();
    bindInteractions();
    doc.addEventListener('visibilitychange', pauseIdleAnimations);
    if (doc.hidden) pauseIdleAnimations();
  }

  Yitran.motion = {
    countUp: countUp,
    easeOutExpo: cubicBezier('--ease-expo-out'),
    hideTooltip: hideTooltip,
    isMotionEnabled: motionEnabled,
    setEnabled: setEnabled,
    toggle: function () { setEnabled(!motionEnabled()); },
    transitionToDashboard: transitionToDashboard
  };
  initialize();
})(window);
