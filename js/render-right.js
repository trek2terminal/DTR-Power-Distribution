/* Renders status cards, ring gauges, and the capacity distribution chart. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  const svgNamespace = 'http://www.w3.org/2000/svg';

  function labels() {
    return Yitran.config.LABELS;
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function svgElement(tag, attributes, text) {
    const node = document.createElementNS(svgNamespace, tag);
    Object.keys(attributes || {}).forEach(function (name) {
      node.setAttribute(name, attributes[name]);
    });
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function statusShares(metrics) {
    const statuses = [
      { key: 'I', count: metrics.installed },
      { key: 'N', count: metrics.notInstalled },
      { key: 'D', count: metrics.duplicates }
    ];
    const shares = statuses.map(function (status, index) {
      const exactTenths = metrics.total ? status.count / metrics.total * 1000 : 0;
      const tenths = Math.floor(exactTenths);
      return { key: status.key, tenths: tenths, remainder: exactTenths - tenths, index: index };
    });
    if (metrics.total) {
      let tenthsLeft = 1000 - shares.reduce(function (sum, share) { return sum + share.tenths; }, 0);
      shares.slice().sort(function (a, b) {
        return b.remainder - a.remainder || a.index - b.index;
      }).forEach(function (share) {
        if (tenthsLeft > 0) {
          shares[share.index].tenths++;
          tenthsLeft--;
        }
      });
    }
    return shares.reduce(function (result, share) {
      result[share.key] = share.tenths / 10;
      return result;
    }, {});
  }

  function formatPercent(percent) {
    return percent.toFixed(1) + '%';
  }

  function renderRing(color, percent) {
    const circumference = 2 * Math.PI * 22;
    const svg = svgElement('svg', {
      class: 'status-ring',
      width: '58',
      height: '58',
      viewBox: '0 0 58 58',
      'aria-hidden': 'true'
    });
    svg.appendChild(svgElement('circle', {
      cx: '29',
      cy: '29',
      r: '22',
      fill: 'none',
      stroke: '#12304d',
      'stroke-width': '5'
    }));
    const arc = svgElement('circle', {
      class: 'status-ring-arc',
      cx: '29',
      cy: '29',
      r: '22',
      fill: 'none',
      stroke: color,
      'stroke-width': '5',
      'stroke-linecap': 'round',
      'pathLength': '100',
      'stroke-dasharray': '100',
      'stroke-dashoffset': 100 - percent,
      'data-percent': percent,
      transform: 'rotate(-90 29 29)'
    });
    arc.style.filter = 'drop-shadow(0 0 3px ' + color + ')';
    svg.append(
      arc,
      svgElement('text', {
        class: 'status-ring-value',
        x: '29',
        y: '33',
        'text-anchor': 'middle',
        fill: '#fff',
        'font-size': '12',
        'data-percent': percent
      }, formatPercent(percent))
    );
    return svg;
  }

  function renderWarning(color) {
    const svg = svgElement('svg', {
      class: 'status-warning',
      width: '58',
      height: '58',
      viewBox: '0 0 58 58',
      'aria-hidden': 'true'
    });
    const triangle = svgElement('path', {
      d: 'M29 5 L54 50 H4 Z',
      fill: color + '18',
      stroke: color,
      'stroke-width': '2',
      'stroke-linejoin': 'round'
    });
    triangle.style.filter = 'drop-shadow(0 0 4px ' + color + ')';
    svg.append(
      triangle,
      svgElement('path', {
        d: 'M29 19 V34',
        stroke: color,
        'stroke-width': '3',
        'stroke-linecap': 'round'
      }),
      svgElement('circle', { cx: '29', cy: '41', r: '1.8', fill: color })
    );
    return svg;
  }

  function renderStatus(metrics, shares) {
    const colors = Yitran.config.colors;
    const body = document.getElementById('status-body');
    const symbols = { I: '✓', N: '⊗', D: '⚠' };
    const variants = { I: 'is-green', N: 'is-red', D: 'is-amber' };
    body.replaceChildren();

    metrics.statusGroups.forEach(function (group) {
      const color = colors[group.key];
      const percent = shares[group.key];
      const card = element('div', 'card stat-card st ' + variants[group.key]);
      card.setAttribute('data-status-key', group.key);

      const details = element('div', 'st-copy');
      const title = element('div', 't st-title');
      title.append(
        element('span', 'st-symbol', symbols[group.key]),
        document.createTextNode(' ' + group.label + ':')
      );
      const count = element('b', 'st-count', group.count);
      count.setAttribute('data-count', group.count);
      count.setAttribute('data-status-key', group.key);
      details.append(title, count);

      if (group.key !== 'D') {
        const progress = element('div', 'st-progress');
        const fill = element('span', 'st-progress-fill');
        const ratio = metrics.total ? group.count / metrics.total : 0;
        fill.style.setProperty('--fill-scale', ratio);
        fill.style.transform = 'scaleX(' + ratio + ')';
        progress.appendChild(fill);
        details.appendChild(progress);
      }

      details.appendChild(element('small', '',
        formatPercent(percent) + ' ' + group.description));
      card.append(details, group.key === 'D'
        ? renderWarning(color)
        : renderRing(color, percent));
      body.appendChild(card);
    });
  }

  function renderSparkle() {
    const svg = svgElement('svg', {
      class: 'cb-sparkle',
      viewBox: '0 0 16 16',
      'aria-hidden': 'true'
    });
    svg.append(
      svgElement('path', {
        d: 'M8 0 L10 6 L16 8 L10 10 L8 16 L6 10 L0 8 L6 6 Z',
        fill: '#a8ecff'
      }),
      svgElement('circle', { cx: '8', cy: '8', r: '1.5', fill: '#fff' })
    );
    return svg;
  }

  function renderCapacity(metrics) {
    const body = document.getElementById('capacity-body');
    const summary = element('div', 'm', Yitran.config.formatLabel(
      labels().capacity.totalMonitored,
      { capacity: Yitran.config.formatNumber(metrics.totalKva) }
    ));
    const bars = element('div', 'cb chart-bars');
    const axisTitle = element('span', 'cb-axis-title', labels().common.kva);
    axisTitle.setAttribute('aria-hidden', 'true');
    bars.appendChild(axisTitle);

    const gridlines = element('div', 'cb-gridlines');
    gridlines.setAttribute('aria-hidden', 'true');
    [0, 25, 50, 75, 100].forEach(function (position) {
      const line = element('span', position === 0 ? 'cb-gridline is-baseline' : 'cb-gridline');
      line.style.bottom = position + '%';
      gridlines.appendChild(line);
    });
    bars.appendChild(gridlines);

    metrics.capacity.forEach(function (entry) {
      const column = element('div', 'cb-column');
      const percent = metrics.total ? entry[1] / metrics.total * 100 : 0;
      const barScale = metrics.capacityMaxCount ? entry[1] / metrics.capacityMaxCount : 0;
      const barHeight = (barScale * 100).toFixed(2) + '%';
      column.setAttribute('data-count', entry[1]);
      column.setAttribute('data-percent', percent);
      column.style.setProperty('--bar-height', barHeight);
      column.setAttribute('data-motion-tooltip',
        entry[0] + ' • ' + entry[1] + ' (' + percent.toFixed(1) + '%)');
      const plot = element('div', 'cb-plot');
      const barArea = element('div', 'cb-bar-area');
      barArea.appendChild(element('b', 'cb-value', entry[1]));
      const bar = element('i', 'cb-bar');
      bar.style.height = barHeight;
      barArea.appendChild(bar);
      plot.appendChild(barArea);
      column.append(plot, element('span', 'cb-label', entry[0]));
      bars.appendChild(column);
    });
    bars.appendChild(renderSparkle());
    body.replaceChildren(summary, bars);
  }

  function renderRight(metrics) {
    const shares = statusShares(metrics);
    renderStatus(metrics, shares);
    renderCapacity(metrics);
  }

  Yitran.render = Yitran.render || {};
  Yitran.render.right = renderRight;
})(window);
