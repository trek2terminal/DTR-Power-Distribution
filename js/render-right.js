/* Renders Status Breakdown and Capacity Distribution panels. */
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

  function renderRing(color, percent) {
    const circumference = 2 * Math.PI * 22;
    const svg = svgElement('svg');
    svg.setAttribute('width', '58');
    svg.setAttribute('height', '58');
    svg.setAttribute('viewBox', '0 0 58 58');

    const track = svgElement('circle');
    track.setAttribute('cx', '29');
    track.setAttribute('cy', '29');
    track.setAttribute('r', '22');
    track.setAttribute('fill', 'none');
    track.setAttribute('stroke', '#12304d');
    track.setAttribute('stroke-width', '5');

    const progress = svgElement('circle');
    progress.setAttribute('cx', '29');
    progress.setAttribute('cy', '29');
    progress.setAttribute('r', '22');
    progress.setAttribute('fill', 'none');
    progress.setAttribute('stroke', color);
    progress.setAttribute('stroke-width', '5');
    progress.setAttribute('stroke-dasharray', circumference * percent / 100 + ' ' + circumference);
    progress.setAttribute('transform', 'rotate(-90 29 29)');

    const label = svgElement('text');
    label.setAttribute('x', '29');
    label.setAttribute('y', '33');
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('fill', '#fff');
    label.setAttribute('font-size', '12');
    label.textContent = percent.toFixed(1) + '%';

    svg.append(track, progress, label);
    return svg;
  }

  function renderStatus(metrics) {
    const colors = Yitran.config.colors;
    const body = document.getElementById('status-body');
    const percentKeys = { I: 'installed', N: 'notInstalled', D: 'duplicates' };
    body.replaceChildren();

    metrics.statusGroups.forEach(function (group) {
      const color = colors[group.key];
      const percent = metrics.total ? group.count / metrics.total * 100 : 0;
      const card = element('div', 'st');
      card.style.borderColor = color + '99';
      card.style.background = color + '14';

      const details = element('div');
      const title = element('div', 't', group.label + ':');
      title.style.color = color;
      const count = element('b', '', group.count);
      count.style.color = color;
      const note = element('small', '',
        metrics.pct[percentKeys[group.key]] + ' ' + group.description);
      details.append(title, count, note);
      card.append(details, renderRing(color, percent));
      body.appendChild(card);
    });
  }

  function renderCapacity(metrics) {
    const body = document.getElementById('capacity-body');
    const summary = element('div', 'm',
      'Total Monitored Capacity: ' + Yitran.config.formatNumber(metrics.totalKva) + ' KVA');
    const bars = element('div', 'cb');

    metrics.capacity.forEach(function (entry) {
      const column = element('div');
      column.appendChild(element('b', '', entry[1]));
      const bar = element('i');
      bar.style.height = entry[1] / metrics.capacityMaxCount * 140 + 'px';
      column.append(bar, document.createTextNode(entry[0]));
      bars.appendChild(column);
    });

    body.replaceChildren(summary, bars);
  }

  function renderRight(metrics) {
    renderStatus(metrics);
    renderCapacity(metrics);
  }

  Yitran.render = Yitran.render || {};
  Yitran.render.right = renderRight;
})(window);
