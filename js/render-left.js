/* Renders Total Assets, Not Installed Reasons, and Recent Entries. */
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

  function svgElement(tag) {
    return document.createElementNS(svgNamespace, tag);
  }

  function curvePath(points) {
    if (!points.length) return '';
    let path = 'M' + points[0].x.toFixed(1) + ' ' + points[0].y.toFixed(1);
    for (let index = 0; index < points.length - 1; index++) {
      const previous = points[Math.max(0, index - 1)];
      const start = points[index];
      const end = points[index + 1];
      const next = points[Math.min(points.length - 1, index + 2)];
      const control1 = {
        x: start.x + (end.x - previous.x) / 6,
        y: start.y + (end.y - previous.y) / 6
      };
      const control2 = {
        x: end.x - (next.x - start.x) / 6,
        y: end.y - (next.y - start.y) / 6
      };
      path += ' C' + control1.x.toFixed(1) + ' ' + control1.y.toFixed(1) +
        ' ' + control2.x.toFixed(1) + ' ' + control2.y.toFixed(1) +
        ' ' + end.x.toFixed(1) + ' ' + end.y.toFixed(1);
    }
    return path;
  }

  function renderCurve(metrics) {
    const svg = svgElement('svg');
    svg.setAttribute('viewBox', '0 0 200 50');
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '100%');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', metrics.curveMode === 'serial'
      ? labels().assets.serialCurveTitle
      : labels().assets.curveAccessibleName);

    const values = metrics.curve.length
      ? metrics.curve
      : [{ x: 0, y: 0 }, { x: 1, y: 0 }];
    const yValues = values.map(function (point) { return point.y; });
    const minimum = Math.min.apply(null, yValues);
    const maximum = Math.max.apply(null, yValues);
    const range = maximum - minimum || Math.max(Math.abs(maximum), 1);
    const padding = range * .1;
    const lower = minimum - padding;
    const upper = maximum + padding;
    const minimumX = values[0].x;
    const maximumX = values[values.length - 1].x;
    const rangeX = maximumX - minimumX;
    const points = values.map(function (point) {
      return {
        x: rangeX ? (point.x - minimumX) / rangeX * 200 : 100,
        y: 44 - (point.y - lower) / (upper - lower) * 38
      };
    });
    const line = curvePath(points);
    const first = points[0];
    const last = points[points.length - 1];

    const definitions = svgElement('defs');
    const gradient = svgElement('linearGradient');
    gradient.setAttribute('id', 'curve-fill');
    gradient.setAttribute('x1', '0');
    gradient.setAttribute('y1', '0');
    gradient.setAttribute('x2', '0');
    gradient.setAttribute('y2', '1');
    const gradientStart = svgElement('stop');
    gradientStart.setAttribute('offset', '0%');
    gradientStart.setAttribute('stop-color', 'var(--cyan)');
    gradientStart.setAttribute('stop-opacity', '.32');
    const gradientEnd = svgElement('stop');
    gradientEnd.setAttribute('offset', '100%');
    gradientEnd.setAttribute('stop-color', 'var(--cyan)');
    gradientEnd.setAttribute('stop-opacity', '0');
    gradient.append(gradientStart, gradientEnd);

    const grid = svgElement('g');
    grid.setAttribute('class', 'assets-curve-grid');
    [12, 25, 38].forEach(function (y) {
      const line = svgElement('path');
      line.setAttribute('d', 'M0 ' + y + ' H200');
      line.setAttribute('vector-effect', 'non-scaling-stroke');
      grid.appendChild(line);
    });

    const filter = svgElement('filter');
    filter.setAttribute('id', 'curve-glow');
    filter.setAttribute('x', '-20%');
    filter.setAttribute('y', '-50%');
    filter.setAttribute('width', '140%');
    filter.setAttribute('height', '200%');
    const blur = svgElement('feGaussianBlur');
    blur.setAttribute('stdDeviation', '1.6');
    blur.setAttribute('result', 'glow');
    const merge = svgElement('feMerge');
    const mergeBlur = svgElement('feMergeNode');
    mergeBlur.setAttribute('in', 'glow');
    const mergeLine = svgElement('feMergeNode');
    mergeLine.setAttribute('in', 'SourceGraphic');
    merge.append(mergeBlur, mergeLine);
    filter.append(blur, merge);
    definitions.append(gradient, filter);
    svg.appendChild(definitions);
    const area = svgElement('path');
    area.setAttribute('class', 'assets-curve-area');
    area.setAttribute('d', line + ' L' + last.x.toFixed(1) + ' 47 L' +
      first.x.toFixed(1) + ' 47 Z');
    area.setAttribute('fill', 'url(#curve-fill)');
    svg.appendChild(area);
    svg.appendChild(grid);

    const curve = svgElement('path');
    curve.setAttribute('class', 'assets-curve-line');
    curve.setAttribute('d', line);
    curve.setAttribute('fill', 'none');
    curve.setAttribute('stroke', 'var(--cyan)');
    curve.setAttribute('stroke-width', '2');
    curve.setAttribute('pathLength', '1');
    curve.setAttribute('stroke-dasharray', '1');
    curve.setAttribute('stroke-dashoffset', '1');
    curve.setAttribute('vector-effect', 'non-scaling-stroke');
    curve.setAttribute('filter', 'url(#curve-glow)');
    svg.appendChild(curve);

    const endpoint = svgElement('circle');
    endpoint.setAttribute('class', 'assets-curve-endpoint');
    endpoint.setAttribute('cx', last.x.toFixed(1));
    endpoint.setAttribute('cy', last.y.toFixed(1));
    endpoint.setAttribute('r', '2.5');
    endpoint.setAttribute('fill', 'var(--text)');
    endpoint.setAttribute('stroke', 'var(--cyan)');
    endpoint.setAttribute('stroke-width', '1.5');
    endpoint.setAttribute('filter', 'url(#curve-glow)');
    svg.appendChild(endpoint);
    return svg;
  }

  function renderAssets(metrics) {
    const body = document.getElementById('assets-body');
    const subdivision = metrics.shortSubDivision.replace(' ', '-');
    const subtitle = element('div', 'assets-subtitle',
      Yitran.config.formatLabel(labels().assets.totalTransformers, { subdivision: subdivision }));
    subtitle.setAttribute('data-fit', '');

    const capacity = element('div', 'm',
      Yitran.config.formatLabel(labels().assets.monitoredCapacity, {
        capacity: Yitran.config.formatNumber(metrics.totalKva)
      }));
    capacity.setAttribute('data-fit', '');
    const curveTitle = element('div', 'm assets-curve-title',
      metrics.curveMode === 'serial'
        ? labels().assets.serialCurveTitle
        : labels().assets.curveTitle);
    curveTitle.setAttribute('data-fit', '');

    const total = element('div', 'big', metrics.total);
    total.setAttribute('data-count', metrics.total);
    const contents = [
      total,
      subtitle,
      capacity
    ];
    if (metrics.hasDateData) {
      const monthAddition = element('div', 'm assets-month-addition',
        Yitran.config.formatLabel(labels().assets.monthAdds, {
          count: metrics.monthAdds
        }));
      monthAddition.setAttribute('data-fit', '');
      const curveChart = element('div', 'assets-curve-chart');
      curveChart.appendChild(renderCurve(metrics));
      contents.push(
        curveTitle,
        curveChart,
        monthAddition
      );
    } else if (metrics.curveMode === 'serial') {
      const curveChart = element('div', 'assets-curve-chart');
      curveChart.appendChild(renderCurve(metrics));
      const serialAddition = element('div', 'm assets-month-addition',
        Yitran.config.formatLabel(labels().assets.serialAdds, {
          installed: metrics.installed,
          total: metrics.total,
          percent: metrics.pct.installed
        }));
      serialAddition.setAttribute('data-fit', '');
      contents.push(curveTitle, curveChart, serialAddition);
    } else {
      const progressPercent = metrics.totalKva
        ? metrics.installedKva / metrics.totalKva * 100
        : 0;
      const progressLabel = element('div', 'm assets-empty',
        Yitran.config.formatLabel(labels().assets.installedCapacity, {
          installed: Yitran.config.formatNumber(metrics.installedKva),
          total: Yitran.config.formatNumber(metrics.totalKva),
          percent: progressPercent.toFixed(1) + '%'
        }));
      progressLabel.setAttribute('data-fit', '');
      const progress = element('div', 'bar assets-capacity-progress');
      progress.setAttribute('role', 'progressbar');
      progress.setAttribute('aria-valuemin', '0');
      progress.setAttribute('aria-valuemax', '100');
      progress.setAttribute('aria-valuenow', String(progressPercent));
      const fill = element('i');
      fill.style.width = progressPercent + '%';
      progress.appendChild(fill);
      contents.push(progressLabel, progress);
    }
    body.replaceChildren.apply(body, contents);
  }

  function renderReasons(metrics) {
    const body = document.getElementById('reasons-body');
    document.getElementById('reasons-count').textContent = String(metrics.notInstalled);
    body.replaceChildren();

    if (!metrics.reasons.length) {
      body.appendChild(element('div', 'm', labels().common.none));
      return;
    }

    const maximum = metrics.reasons.reduce(function (current, entry) {
      return Math.max(current, entry[1]);
    }, 0);

    metrics.reasons.forEach(function (entry) {
      const item = element('div', 'reason-item');
      const row = element('div', 'r');
      row.setAttribute('data-reason', entry[0]);
      row.setAttribute('data-count', entry[1]);
      const reasonName = element('span', '', entry[0] + ':');
      const reasonCount = element('b', '', entry[1]);
      row.append(reasonName, reasonCount);
      const bar = element('div', 'bar reason-bar');
      bar.setAttribute('data-reason', entry[0]);
      bar.setAttribute('data-count', entry[1]);
      bar.setAttribute('data-motion-tooltip',
        entry[0] + ' • ' + entry[1] + ' (' +
        (metrics.notInstalled ? (entry[1] / metrics.notInstalled * 100).toFixed(1) : '0.0') + '%)');
      const fill = element('i', 'reason-fill');
      const ratio = maximum ? entry[1] / maximum : 0;
      fill.style.setProperty('--fill-scale', ratio);
      bar.appendChild(fill);
      item.append(row, bar);
      body.appendChild(item);
    });
  }

  function renderRecent(metrics) {
    const body = document.getElementById('recent-body');
    const variants = { I: 'chip-green', N: 'chip-red', D: 'chip-amber' };
    document.getElementById('recent-subdivision').textContent =
      metrics.shortSubDivision.replace(' ', '-');

    const viewMoreButton = document.getElementById('recent-view-more');
    const viewMoreCount = document.getElementById('recent-view-more-count');
    viewMoreButton.hidden = metrics.total <= 4;
    viewMoreCount.textContent = String(metrics.total);
    viewMoreButton.onclick = function () {
      if (Yitran.ui && typeof Yitran.ui.openEntries === 'function') {
        Yitran.ui.openEntries();
        return;
      }
      openEmptyEntriesModal(metrics, viewMoreButton);
    };

    const table = element('table');
    const columns = element('colgroup');
    ['9%', '43%', '22%', '26%'].forEach(function (width) {
      const column = element('col');
      column.style.width = width;
      columns.appendChild(column);
    });
    const head = element('thead');
    const headerRow = element('tr');
    [
      labels().table.number,
      labels().table.location,
      labels().table.capacity,
      labels().table.status
    ].forEach(function (label) {
      headerRow.appendChild(element('th', '', label));
    });
    head.appendChild(headerRow);

    const rows = element('tbody');
    metrics.recent.forEach(function (record, index) {
      const row = element('tr');
      row.appendChild(element('td', '', index + 1));
      const nameCell = element('td', '', record.name);
      nameCell.title = record.name;
      nameCell.setAttribute('aria-label', record.name);
      row.appendChild(nameCell);
      const hasCapacity = record.kva != null;
      const capacityCell = element('td', hasCapacity ? '' : 'recent-capacity-na',
        hasCapacity ? record.kva + ' ' + labels().common.kva : labels().common.notAvailable);
      row.appendChild(capacityCell);
      const status = element('span', 'chip ' + variants[record.status],
        labels().statuses[record.status].recent);
      status.classList.add('recent-status');
      status.setAttribute('data-fit', '');
      const statusCell = element('td');
      statusCell.appendChild(status);
      row.appendChild(statusCell);
      rows.appendChild(row);
    });

    for (let index = metrics.recent.length; index < 4; index++) {
      const emptyRow = element('tr', 'recent-empty-row');
      emptyRow.setAttribute('aria-hidden', 'true');
      for (let column = 0; column < 4; column++) {
        emptyRow.appendChild(element('td'));
      }
      rows.appendChild(emptyRow);
    }

    table.append(columns, head, rows);
    body.replaceChildren(table);
  }

  function openEmptyEntriesModal(metrics, trigger) {
    const overlay = document.getElementById('ov');
    if (!overlay) throw new Error('Modal overlay is missing.');

    const dialog = element('section', 'modal card card-live');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'all-entries-heading');
    const border = element('span', 'card-live-border');
    border.setAttribute('aria-hidden', 'true');
    dialog.appendChild(border);

    const header = element('header', 'modal-header');
    const heading = element('h2', 'card-title',
      'ALL ENTRIES (' + metrics.subDivision + ')');
    heading.id = 'all-entries-heading';
    heading.setAttribute('data-fit', '');
    const closeButton = element('button', 'btn btn-icon btn-ghost modal-close', '×');
    closeButton.type = 'button';
    closeButton.setAttribute('aria-label', 'Close dialog');
    header.append(heading, closeButton);
    dialog.append(header, element('div', 'modal-body'));

    function close() {
      overlay.removeEventListener('click', closeOnBackdrop);
      dialog.removeEventListener('keydown', closeOnEscape);
      Yitran.uiModals.hide();
      trigger.focus();
    }

    function closeOnBackdrop(event) {
      if (event.target === overlay) close();
    }

    function closeOnEscape(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    }

    closeButton.addEventListener('click', close);
    overlay.addEventListener('click', closeOnBackdrop);
    dialog.addEventListener('keydown', closeOnEscape);
    overlay.classList.remove('is-closing');
    overlay.replaceChildren(dialog);
    overlay.hidden = false;
    closeButton.focus();
    Yitran.fit.run();
  }

  function renderLeft(metrics) {
    metrics.rows = metrics.records.slice();
    renderAssets(metrics);
    renderReasons(metrics);
    renderRecent(metrics);
  }

  Yitran.render = Yitran.render || {};
  Yitran.render.left = renderLeft;
})(window);
