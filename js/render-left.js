/* Renders Total Assets, Not Installed Reasons, and Recent Entries. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  const svgNamespace = 'http://www.w3.org/2000/svg';

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function svgElement(tag) {
    return document.createElementNS(svgNamespace, tag);
  }

  function renderCurve(metrics) {
    const svg = svgElement('svg');
    svg.setAttribute('viewBox', '0 0 200 50');
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '64');
    svg.setAttribute('preserveAspectRatio', 'none');

    const polyline = svgElement('polyline');
    const points = metrics.curve.map(function (value, index) {
      return (index / (metrics.curve.length - 1) * 200).toFixed(1) + ',' +
        (46 - value / metrics.curveMax * 42).toFixed(1);
    }).join(' ');
    polyline.setAttribute('points', points);
    polyline.setAttribute('fill', 'none');
    polyline.setAttribute('stroke', '#3ad0ff');
    polyline.setAttribute('stroke-width', '2');
    polyline.setAttribute('vector-effect', 'non-scaling-stroke');
    svg.appendChild(polyline);
    return svg;
  }

  function renderAssets(metrics) {
    const body = document.getElementById('assets-body');
    const subtitle = element('div', '', 'Total Transformers (' +
      metrics.shortSubDivision.replace(' ', '-') + ')');
    subtitle.style.color = '#3ad0ff';
    subtitle.style.fontSize = '20px';
    subtitle.style.margin = '4px 0';

    const capacity = element('div', 'm',
      Yitran.config.formatNumber(metrics.totalKva) + ' kVA Registered Capacity');
    const curveTitle = element('div', 'm', 'DCU Installation Curve');
    curveTitle.style.marginTop = '8px';

    body.replaceChildren(
      element('div', 'big', metrics.total),
      subtitle,
      capacity,
      curveTitle,
      renderCurve(metrics),
      element('div', 'm', '+' + metrics.monthAdds + ' Installed in ' + metrics.monthLabel)
    );
  }

  function renderReasons(metrics) {
    const body = document.getElementById('reasons-body');
    document.getElementById('reasons-count').textContent = String(metrics.notInstalled);
    body.replaceChildren();

    if (!metrics.reasons.length) {
      body.appendChild(element('div', 'm', 'None'));
      return;
    }

    metrics.reasons.forEach(function (entry) {
      const row = element('div', 'r');
      row.append(element('span', '', entry[0] + ':'), element('b', '', entry[1]));
      const bar = element('div', 'bar');
      const fill = element('i');
      fill.style.width = entry[1] / metrics.notInstalled * 100 + '%';
      bar.appendChild(fill);
      body.append(row, bar);
    });
  }

  function renderRecent(metrics) {
    const body = document.getElementById('recent-body');
    const colors = Yitran.config.colors;
    const labels = { I: 'Done', N: 'Not Installed', D: 'Duplicate' };
    document.getElementById('recent-subdivision').textContent =
      metrics.shortSubDivision.replace(' ', '-');

    const table = element('table');
    const head = element('thead');
    const headerRow = element('tr');
    ['No.', 'Location', 'Capacity', 'Status'].forEach(function (label) {
      headerRow.appendChild(element('th', '', label));
    });
    head.appendChild(headerRow);

    const rows = element('tbody');
    metrics.recent.forEach(function (record, index) {
      const row = element('tr');
      row.appendChild(element('td', '', index + 1));
      row.appendChild(element('td', '', record.name.slice(0, 22)));
      row.appendChild(element('td', '', record.kva == null ? 'N/A' : record.kva + ' kVA'));
      const status = element('span', 'tag', labels[record.status]);
      status.style.color = colors[record.status];
      const statusCell = element('td');
      statusCell.appendChild(status);
      row.appendChild(statusCell);
      rows.appendChild(row);
    });

    table.append(head, rows);
    body.replaceChildren(table);
  }

  function renderLeft(metrics) {
    renderAssets(metrics);
    renderReasons(metrics);
    renderRecent(metrics);
  }

  Yitran.render = Yitran.render || {};
  Yitran.render.left = renderLeft;
})(window);
