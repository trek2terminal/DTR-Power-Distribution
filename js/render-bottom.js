/* Renders the status spectrum and aspect-correct subdivision footprint map. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  const svgNamespace = 'http://www.w3.org/2000/svg';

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

  function renderSpectrum(metrics) {
    const colors = Yitran.config.colors;
    const body = document.getElementById('spectrum-body');
    const spectrum = element('div', 'sp');
    const legend = element('div', 'spectrum-legend');
    const shares = statusShares(metrics);
    const gridColumns = { I: '1', N: '2', D: '3' };

    metrics.statusGroups.forEach(function (group) {
      if (!group.count) return;
      const segment = element('div', 'sp-segment');
      segment.style.flex = group.count + ' 1 0%';
      segment.style.backgroundColor = colors[group.key];
      segment.style.color = colors[group.key];
      spectrum.appendChild(segment);

      const label = element('div', 'spectrum-item');
      label.style.gridColumn = gridColumns[group.key];
      label.style.textAlign = { I: 'left', N: 'center', D: 'right' }[group.key];
      label.append(
        element('strong', 'spectrum-percent', formatPercent(shares[group.key])),
        element('span', 'spectrum-caption',
          group.label.toLowerCase().replace(/^./, function (letter) { return letter.toUpperCase(); }))
      );
      legend.appendChild(label);
    });

    body.replaceChildren(spectrum, legend);
  }

  function mapRecords(records) {
    const valid = records.filter(function (record) {
      return Number.isFinite(record.lat) && Number.isFinite(record.lon) &&
        record.lat >= -90 && record.lat <= 90 &&
        record.lon >= -180 && record.lon <= 180;
    });
    if (!valid.length) return [];

    const meanLatitude = valid.reduce(function (sum, record) {
      return sum + record.lat;
    }, 0) / valid.length;
    const longitudeScale = Math.cos(meanLatitude * Math.PI / 180);
    const projected = valid.map(function (record) {
      return { record: record, east: record.lon * longitudeScale, north: record.lat };
    });
    const minEast = Math.min.apply(null, projected.map(function (point) { return point.east; }));
    const maxEast = Math.max.apply(null, projected.map(function (point) { return point.east; }));
    const minNorth = Math.min.apply(null, projected.map(function (point) { return point.north; }));
    const maxNorth = Math.max.apply(null, projected.map(function (point) { return point.north; }));
    const rangeEast = maxEast - minEast;
    const rangeNorth = maxNorth - minNorth;
    const padX = 42;
    const padY = 9.6;
    const availableWidth = 700 - padX * 2;
    const availableHeight = 160 - padY * 2;
    const scale = Math.min(
      rangeEast ? availableWidth / rangeEast : Infinity,
      rangeNorth ? availableHeight / rangeNorth : Infinity
    );
    const mapScale = Number.isFinite(scale) ? scale : 1;
    const drawnWidth = rangeEast * mapScale;
    const drawnHeight = rangeNorth * mapScale;
    const offsetX = padX + (availableWidth - drawnWidth) / 2;
    const offsetY = padY + (availableHeight - drawnHeight) / 2;

    return projected.map(function (point) {
      return {
        record: point.record,
        status: point.record.status,
        x: offsetX + (point.east - minEast) * mapScale,
        y: offsetY + (maxNorth - point.north) * mapScale
      };
    });
  }

  function nearestRoads(points) {
    const roads = [];
    const linkedPairs = {};
    const sampleLimit = 36;
    const stride = Math.max(1, Math.ceil(points.length / sampleLimit));
    const maximumDistance = 48 * 48;

    for (let index = 0; index < points.length; index += stride) {
      const point = points[index];
      let nearestIndex = -1;
      let nearestDistance = maximumDistance;
      points.forEach(function (candidate, candidateIndex) {
        if (candidateIndex === index) return;
        const dx = candidate.x - point.x;
        const dy = candidate.y - point.y;
        const distance = dx * dx + dy * dy;
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestIndex = candidateIndex;
        }
      });
      if (nearestIndex < 0) continue;

      const pairKey = Math.min(index, nearestIndex) + ':' + Math.max(index, nearestIndex);
      if (linkedPairs[pairKey]) continue;
      linkedPairs[pairKey] = true;
      const nearest = points[nearestIndex];
      const dx = nearest.x - point.x;
      const dy = nearest.y - point.y;
      const distance = Math.sqrt(nearestDistance);
      const curve = (index % 2 ? 1 : -1) * Math.min(7, distance * .12);
      const controlX = distance ? (point.x + nearest.x) / 2 - dy / distance * curve :
        (point.x + nearest.x) / 2;
      const controlY = distance ? (point.y + nearest.y) / 2 + dx / distance * curve :
        (point.y + nearest.y) / 2;
      roads.push('M' + point.x.toFixed(1) + ' ' + point.y.toFixed(1) +
        ' Q' + controlX.toFixed(1) + ' ' + controlY.toFixed(1) +
        ' ' + nearest.x.toFixed(1) + ' ' + nearest.y.toFixed(1));
    }
    return roads;
  }

  function addMapTexture(svg) {
    const texture = svgElement('g', {
      fill: 'none',
      stroke: '#3ad0ff',
      'stroke-opacity': '.055',
      'stroke-width': '.6',
      'aria-hidden': 'true'
    });
    for (let x = 0; x <= 700; x += 35) {
      texture.appendChild(svgElement('path', { d: 'M' + x + ' 0 V160' }));
    }
    for (let y = 0; y <= 160; y += 20) {
      texture.appendChild(svgElement('path', { d: 'M0 ' + y + ' H700' }));
    }
    svg.appendChild(texture);
  }

  function addMapLegend(svg, colors) {
    const legend = svgElement('g', { 'aria-label': 'Map status legend' });
    legend.appendChild(svgElement('rect', {
      x: '488',
      y: '5',
      width: '206',
      height: '20',
      rx: '2',
      fill: '#04101c',
      'fill-opacity': '.82',
      stroke: '#1b6a94',
      'stroke-opacity': '.5',
      'stroke-width': '.6'
    }));
    [
      { key: 'I', text: 'Installed', x: 497, width: 43 },
      { key: 'N', text: 'Not installed', x: 548, width: 61 },
      { key: 'D', text: 'Duplicate', x: 617, width: 48 }
    ].forEach(function (item) {
      legend.append(
        svgElement('circle', {
          cx: item.x,
          cy: '15',
          r: '2.4',
          fill: colors[item.key]
        }),
        svgElement('text', {
          x: item.x + 5,
          y: '18',
          fill: '#c7e3f5',
          'font-size': '8'
        }, item.text)
      );
    });
    svg.appendChild(legend);
  }

  function addMapPoints(svg, points, colors) {
    const statusLabels = { I: 'Installed', N: 'Not installed', D: 'Duplicate' };
    points.forEach(function (point) {
      const isAnomaly = point.status !== 'I';
      if (isAnomaly) {
        svg.appendChild(svgElement('circle', {
          cx: point.x.toFixed(1),
          cy: point.y.toFixed(1),
          r: '5.4',
          fill: colors[point.status],
          'fill-opacity': '.28',
          filter: 'url(#map-glow)'
        }));
      }
      const dot = svgElement('circle', {
        cx: point.x.toFixed(1),
        cy: point.y.toFixed(1),
        r: '2.6',
        fill: colors[point.status],
        filter: 'url(#map-glow)'
      });
      const record = point.record;
      const capacity = record.kva == null ? 'N/A' : record.kva + ' kVA';
      dot.appendChild(svgElement('title', {},
        (record.name || 'Unnamed DTR') + ' • ' + capacity + ' • ' + statusLabels[point.status]));
      svg.appendChild(dot);
    });
  }

  function renderFootprint(metrics) {
    const colors = Yitran.config.colors;
    document.getElementById('footprint-subdivision').textContent =
      metrics.shortSubDivision.replace(' ', '-');

    const svg = svgElement('svg', {
      viewBox: '0 0 700 160',
      width: '100%',
      role: 'img',
      'aria-label': 'Geographical footprint of subdivision DT records'
    });
    svg.style.display = 'block';
    const definitions = svgElement('defs');
    const filter = svgElement('filter', {
      id: 'map-glow',
      x: '-100%',
      y: '-100%',
      width: '300%',
      height: '300%'
    });
    filter.appendChild(svgElement('feGaussianBlur', { stdDeviation: '1.6', result: 'blur' }));
    const merge = svgElement('feMerge');
    merge.append(
      svgElement('feMergeNode', { in: 'blur' }),
      svgElement('feMergeNode', { in: 'SourceGraphic' })
    );
    filter.appendChild(merge);
    definitions.appendChild(filter);
    svg.appendChild(definitions);
    svg.appendChild(svgElement('rect', { width: '700', height: '160', fill: '#06223a' }));
    addMapTexture(svg);

    const points = mapRecords(metrics.records);
    if (!points.length) {
      const noGpsMessage = element('div', 'm', 'No GPS data');
      noGpsMessage.style.padding = '28px 8px';
      noGpsMessage.style.textAlign = 'center';
      noGpsMessage.setAttribute('role', 'status');
      document.getElementById('footprint-body').replaceChildren(noGpsMessage);
      return;
    }
    nearestRoads(points).forEach(function (road) {
      svg.appendChild(svgElement('path', {
        d: road,
        fill: 'none',
        stroke: '#3ad0ff',
        'stroke-opacity': '.24',
        'stroke-width': '.8'
      }));
    });
    addMapPoints(svg, points, colors);
    addMapLegend(svg, colors);
    document.getElementById('footprint-body').replaceChildren(svg);
  }

  function renderBottom(metrics) {
    renderSpectrum(metrics);
    renderFootprint(metrics);
  }

  Yitran.render = Yitran.render || {};
  Yitran.render.bottom = renderBottom;
})(window);
