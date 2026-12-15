/* Renders the status spectrum and data-driven geographical footprint. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  const svgNamespace = 'http://www.w3.org/2000/svg';

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function svgElement(tag, attributes) {
    const node = document.createElementNS(svgNamespace, tag);
    Object.keys(attributes || {}).forEach(function (name) {
      node.setAttribute(name, attributes[name]);
    });
    return node;
  }

  function renderSpectrum(metrics) {
    const colors = Yitran.config.colors;
    const body = document.getElementById('spectrum-body');
    const spectrum = element('div', 'sp');
    const legend = element('div', 'r');
    legend.style.justifyContent = 'space-between';

    metrics.statusGroups.forEach(function (group) {
      const percent = metrics.total ? group.count / metrics.total * 100 : 0;
      const segment = element('div');
      segment.style.width = percent + '%';
      segment.style.background = colors[group.key];
      segment.style.color = colors[group.key];
      spectrum.appendChild(segment);

      const legendEntry = element('span', '', metrics.pct[
        { I: 'installed', N: 'notInstalled', D: 'duplicates' }[group.key]
      ]);
      legendEntry.style.color = colors[group.key];
      legendEntry.appendChild(document.createElement('br'));
      legendEntry.appendChild(element('span', 'm',
        group.label.toLowerCase().replace(/^./, function (letter) { return letter.toUpperCase(); })));
      legend.appendChild(legendEntry);
    });

    body.replaceChildren(spectrum, legend);
  }

  function renderFootprint(metrics) {
    const colors = Yitran.config.colors;
    document.getElementById('footprint-subdivision').textContent =
      metrics.shortSubDivision.replace(' ', '-');

    const svg = svgElement('svg', { viewBox: '0 0 700 160', width: '100%' });
    svg.style.display = 'block';
    const definitions = svgElement('defs');
    const filter = svgElement('filter', { id: 'gl' });
    filter.appendChild(svgElement('feGaussianBlur', { stdDeviation: '1.6', result: 'b' }));
    const merge = svgElement('feMerge');
    merge.append(
      svgElement('feMergeNode', { in: 'b' }),
      svgElement('feMergeNode', { in: 'SourceGraphic' })
    );
    filter.appendChild(merge);
    definitions.appendChild(filter);
    svg.appendChild(definitions);
    svg.appendChild(svgElement('rect', { width: '700', height: '160', fill: '#06223a' }));

    metrics.mapLinks.forEach(function (link) {
      svg.appendChild(svgElement('line', {
        x1: link.from.x,
        y1: link.from.y,
        x2: link.to.x,
        y2: link.to.y,
        stroke: '#3ad0ff',
        'stroke-opacity': '.3'
      }));
    });
    metrics.points.forEach(function (point) {
      svg.appendChild(svgElement('circle', {
        cx: point.x.toFixed(1),
        cy: point.y.toFixed(1),
        r: '2.6',
        fill: colors[point.status],
        filter: 'url(#gl)'
      }));
    });

    document.getElementById('footprint-body').replaceChildren(svg);
  }

  function renderBottom(metrics) {
    renderSpectrum(metrics);
    renderFootprint(metrics);
  }

  Yitran.render = Yitran.render || {};
  Yitran.render.bottom = renderBottom;
})(window);
