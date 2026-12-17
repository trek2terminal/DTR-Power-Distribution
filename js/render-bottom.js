/* Renders the status spectrum and aspect-correct subdivision footprint map. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  const svgNamespace = 'http://www.w3.org/2000/svg';
  let footprintObserver = null;
  let footprintResizeHandler = null;
  let highlightedMapPoint = null;
  let mapHighlightTimer = null;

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

  function tokenMilliseconds(name) {
    const value = root.getComputedStyle(document.documentElement)
      .getPropertyValue(name).trim();
    const amount = Number.parseFloat(value);
    if (!Number.isFinite(amount)) throw new Error('Invalid duration token: ' + name);
    return value.slice(-2) === 'ms' ? amount : amount * 1000;
  }

  function statusShares(metrics) {
    return {
      I: Number.parseFloat(metrics.pct.installed),
      N: Number.parseFloat(metrics.pct.notInstalled),
      D: Number.parseFloat(metrics.pct.duplicates)
    };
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
      segment.setAttribute('data-status-key', group.key);
      segment.style.flex = group.count + ' 1 0%';
      segment.style.backgroundColor = colors[group.key];
      segment.style.color = colors[group.key];
      spectrum.appendChild(segment);

      const label = element('div', 'spectrum-item');
      label.style.gridColumn = gridColumns[group.key];
      label.style.textAlign = { I: 'left', N: 'center', D: 'right' }[group.key];
      const percent = element('strong', 'spectrum-percent', formatPercent(shares[group.key]));
      percent.style.color = colors[group.key];
      label.append(
        percent,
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

    const paddingX = 400 * .08;
    const paddingY = 200 * .08;
    const availableWidth = 400 - paddingX * 2;
    const availableHeight = 200 - paddingY * 2;
    const meanLatitude = valid.reduce(function (sum, record) {
      return sum + record.lat;
    }, 0) / valid.length;
    const rawLongitudeScale = Math.cos(meanLatitude * Math.PI / 180);
    const longitudeScale = Math.abs(rawLongitudeScale) < .000001 ? 0 : rawLongitudeScale;
    const projected = valid.map(function (record) {
      return { record: record, east: record.lon * longitudeScale, north: record.lat };
    });
    const minEast = Math.min.apply(null, projected.map(function (point) { return point.east; }));
    const maxEast = Math.max.apply(null, projected.map(function (point) { return point.east; }));
    const minNorth = Math.min.apply(null, projected.map(function (point) { return point.north; }));
    const maxNorth = Math.max.apply(null, projected.map(function (point) { return point.north; }));
    const rangeEast = maxEast - minEast;
    const rangeNorth = maxNorth - minNorth;
    const scale = rangeEast || rangeNorth
      ? Math.min(
        rangeEast ? availableWidth / rangeEast : Infinity,
        rangeNorth ? availableHeight / rangeNorth : Infinity
      )
      : 1;
    const mapScale = Number.isFinite(scale) ? scale : 1;
    const drawnWidth = rangeEast * mapScale;
    const drawnHeight = rangeNorth * mapScale;
    const offsetX = paddingX + (availableWidth - drawnWidth) / 2;
    const offsetY = paddingY + (availableHeight - drawnHeight) / 2;

    return projected.map(function (point, index) {
      return {
        index: index,
        record: point.record,
        status: point.record.status,
        x: offsetX + (point.east - minEast) * mapScale,
        y: offsetY + (maxNorth - point.north) * mapScale
      };
    });
  }

  function mainRoads(points) {
    if (points.length < 2) return [];
    const centroid = points.reduce(function (center, point) {
      center.x += point.x;
      center.y += point.y;
      return center;
    }, { x: 0, y: 0 });
    centroid.x /= points.length;
    centroid.y /= points.length;
    const sorted = points.slice().sort(function (first, second) {
      return Math.atan2(first.y - centroid.y, first.x - centroid.x) -
        Math.atan2(second.y - centroid.y, second.x - centroid.x);
    });
    const roadCount = Math.min(4, Math.max(3, Math.round(sorted.length / 25) + 2));
    const roads = [];
    const seenPairs = Object.create(null);
    for (let index = 0; index < roadCount; index++) {
      const startIndex = Math.floor(index * sorted.length / roadCount);
      const offset = .32 + index % 4 * .065;
      const endIndex = (startIndex + Math.max(1, Math.floor(sorted.length * offset))) % sorted.length;
      if (startIndex === endIndex) continue;
      const pairKey = Math.min(startIndex, endIndex) + ':' + Math.max(startIndex, endIndex);
      if (seenPairs[pairKey]) continue;
      seenPairs[pairKey] = true;

      const start = sorted[startIndex];
      const end = sorted[endIndex];
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance < .1) continue;
      const curve = (index % 2 ? 1 : -1) * Math.min(70, Math.max(24, distance * .75));
      const perpendicularX = -dy / distance;
      const perpendicularY = dx / distance;
      const control1X = start.x + dx / 3 + perpendicularX * curve;
      const control1Y = start.y + dy / 3 + perpendicularY * curve;
      const control2X = end.x - dx / 3 + perpendicularX * curve;
      const control2Y = end.y - dy / 3 + perpendicularY * curve;
      const extend = function (point, direction) {
        return {
          x: Math.max(0, Math.min(400, point.x + direction.x * 320)),
          y: Math.max(0, Math.min(200, point.y + direction.y * 320))
        };
      };
      const roadStart = extend(start, { x: -dx / distance, y: -dy / distance });
      const roadEnd = extend(end, { x: dx / distance, y: dy / distance });
      roads.push('M' + roadStart.x.toFixed(1) + ' ' + roadStart.y.toFixed(1) +
        ' L' + start.x.toFixed(1) + ' ' + start.y.toFixed(1) +
        ' C' + control1X.toFixed(1) + ' ' + control1Y.toFixed(1) + ' ' +
        control2X.toFixed(1) + ' ' + control2Y.toFixed(1) + ' ' +
        end.x.toFixed(1) + ' ' + end.y.toFixed(1) +
        ' L' + roadEnd.x.toFixed(1) + ' ' + roadEnd.y.toFixed(1));
    }
    return roads;
  }

  function addMapDefinitions(svg) {
    const definitions = svgElement('defs');
    [
      { id: 'map-grid-a', size: '24', angle: '18' },
      { id: 'map-grid-b', size: '36', angle: '-24' }
    ].forEach(function (grid) {
      const pattern = svgElement('pattern', {
        id: grid.id,
        width: grid.size,
        height: grid.size,
        patternUnits: 'userSpaceOnUse',
        patternTransform: 'rotate(' + grid.angle + ')'
      });
      pattern.appendChild(svgElement('path', {
        d: 'M' + grid.size + ' 0 H0 V' + grid.size,
        fill: 'none',
        stroke: 'var(--map-grid)',
        'stroke-opacity': '.45',
        'stroke-width': '.8'
      }));
      definitions.appendChild(pattern);
    });

    const vignette = svgElement('radialGradient', {
      id: 'map-vignette',
      cx: '50%',
      cy: '46%',
      r: '76%'
    });
    vignette.append(
      svgElement('stop', { offset: '55%', 'stop-color': 'var(--bg-0)', 'stop-opacity': '0' }),
      svgElement('stop', { offset: '100%', 'stop-color': 'var(--bg-0)', 'stop-opacity': '.58' })
    );
    definitions.appendChild(vignette);

    [
      { id: 'map-glow', deviation: '1.6' },
      { id: 'map-heat-glow', deviation: '6' }
    ].forEach(function (glow) {
      const filter = svgElement('filter', {
        id: glow.id,
        x: '-35%',
        y: '-35%',
        width: '170%',
        height: '170%'
      });
      filter.appendChild(svgElement('feGaussianBlur', {
        stdDeviation: glow.deviation,
        result: 'blur'
      }));
      const merge = svgElement('feMerge');
      merge.append(
        svgElement('feMergeNode', { in: 'blur' }),
        svgElement('feMergeNode', { in: 'SourceGraphic' })
      );
      filter.appendChild(merge);
      definitions.appendChild(filter);
    });
    svg.appendChild(definitions);
    svg.append(
      svgElement('rect', { width: '400', height: '200', fill: 'var(--bg-1)' }),
      svgElement('rect', { width: '400', height: '200', fill: 'url(#map-grid-a)' }),
      svgElement('rect', {
        width: '400',
        height: '200',
        fill: 'url(#map-grid-b)',
        opacity: '.55'
      }),
      svgElement('path', {
        d: 'M-20 137 C42 103 83 92 137 108 S229 151 294 110 S365 60 422 76 L422 99 C363 83 337 131 293 147 S220 171 139 130 S51 126 -20 163 Z',
        fill: 'var(--map-water)',
        'fill-opacity': '.4'
      }),
      svgElement('path', {
        d: 'M244 20 C278 5 331 13 365 34 C386 48 382 72 355 78 C328 84 306 68 281 79 C255 89 226 70 223 51 C220 36 228 27 244 20 Z',
        fill: 'var(--map-land)',
        'fill-opacity': '.4'
      }),
      svgElement('rect', {
        width: '400',
        height: '200',
        fill: 'url(#map-vignette)',
        'pointer-events': 'none'
      })
    );
  }

  function createMapLegend() {
    const legend = element('div', 'map-legend');
    const variants = { I: 'chip-green', N: 'chip-red', D: 'chip-amber' };
    legend.setAttribute('role', 'group');
    legend.setAttribute('aria-label', labels().map.legend);
    ['I', 'N', 'D'].forEach(function (key) {
      legend.appendChild(element('span', 'chip ' + variants[key] + ' map-legend-chip',
        labels().statuses[key].map));
    });
    return legend;
  }

  function addMapHeat(svg, points, colors) {
    const heat = svgElement('g', {
      filter: 'url(#map-heat-glow)',
      opacity: '.10',
      style: 'mix-blend-mode:normal',
      'aria-hidden': 'true'
    });
    points.forEach(function (point) {
      heat.appendChild(svgElement('circle', {
        cx: point.x.toFixed(1),
        cy: point.y.toFixed(1),
        r: '12',
        fill: colors[point.status],
        'fill-opacity': '.4'
      }));
    });
    svg.appendChild(heat);
  }

  function addMapPoints(svg, points, colors, dotRadius) {
    const statusOrder = { I: 0, D: 1, N: 2 };
    const idlePingLimit = 18;
    const anomalyCount = points.filter(function (point) {
      return point.status === 'N' || point.status === 'D';
    }).length;
    const idlePingInterval = Math.max(1, Math.ceil(anomalyCount / idlePingLimit));
    let anomalyIndex = 0;
    points.slice().sort(function (first, second) {
      return statusOrder[first.status] - statusOrder[second.status];
    }).forEach(function (point) {
      const isAnomaly = point.status === 'N' || point.status === 'D';
      const currentAnomalyIndex = isAnomaly ? anomalyIndex++ : -1;
      const hasIdlePing = isAnomaly &&
        currentAnomalyIndex % idlePingInterval === 0;
      const record = point.record;
      const pointGroup = svgElement('g', {
        class: 'map-point',
        'data-status-key': point.status,
        'data-map-x': point.x.toFixed(1),
        'data-map-y': point.y.toFixed(1)
      });
      if (record.serial != null) {
        pointGroup.setAttribute('data-map-serial', String(record.serial));
      }
      if (isAnomaly) {
        const anomalyGlow = {
          cx: point.x.toFixed(1),
          cy: point.y.toFixed(1),
          r: (dotRadius * 2).toFixed(2),
          fill: colors[point.status],
          'fill-opacity': '.24'
        };
        if (hasIdlePing) anomalyGlow.filter = 'url(#map-glow)';
        pointGroup.appendChild(svgElement('circle', anomalyGlow));
      }
      const ping = svgElement('circle', {
        class: 'map-ping' + (hasIdlePing ? ' is-idle' : ''),
        cx: point.x.toFixed(1),
        cy: point.y.toFixed(1),
        r: (dotRadius * 1.8).toFixed(2),
        color: colors[point.status]
      });
      if (hasIdlePing) {
        const start = tokenMilliseconds('--d-map-idle-ping-start');
        const stagger = tokenMilliseconds('--d-map-idle-ping-stagger');
        const pulseIndex = Math.floor(currentAnomalyIndex / idlePingInterval);
        ping.style.animationDelay = start + pulseIndex % 6 * stagger + 'ms';
      }
      const dot = svgElement('circle', {
        class: 'map-point-dot',
        cx: point.x.toFixed(1),
        cy: point.y.toFixed(1),
        r: dotRadius.toFixed(2),
        fill: colors[point.status],
        stroke: 'var(--bg-0)',
        'stroke-width': '1',
        'vector-effect': 'non-scaling-stroke'
      });
      const capacity = record.kva == null
        ? labels().common.notAvailable
        : record.kva + ' ' + labels().common.kva;
      const tooltip = (record.name || labels().map.unnamedDtr) +
        labels().map.statusSeparator + capacity +
        labels().map.statusSeparator + labels().statuses[point.status].map;
      pointGroup.setAttribute('data-map-tooltip', tooltip);
      pointGroup.append(
        ping,
        dot,
        svgElement('title', {}, tooltip)
      );
      svg.appendChild(pointGroup);
    });
  }

  function drawMapData(svg, metrics, dotRadius) {
    const existing = svg.querySelector('.map-data');
    if (existing) existing.remove();
    const data = svgElement('g', { class: 'map-data' });
    const points = metrics.hasGps ? mapRecords(metrics.records) : [];
    if (!points.length) {
      data.appendChild(svgElement('text', {
        class: 'map-empty',
        x: '200',
        y: '105',
        'text-anchor': 'middle',
        fill: 'var(--text-dim)',
        role: 'status'
      }, labels().map.noGps));
      svg.appendChild(data);
      return;
    }

    mainRoads(points).forEach(function (road) {
      data.appendChild(svgElement('path', {
        d: road,
        fill: 'none',
        stroke: 'var(--map-road)',
        'stroke-opacity': '.34',
        'stroke-width': '1'
      }));
    });
    addMapHeat(data, points, Yitran.config.colors);
    addMapPoints(data, points, Yitran.config.colors, dotRadius);
    svg.appendChild(data);
  }

  function bindMapHitTesting(svg, container) {
    let activePoint = null;
    let tooltipActive = false;
    let mapPoints = [];
    let pointerFrame = 0;
    let pendingPointerEvent = null;

    function refreshPoints() {
      mapPoints = Array.from(svg.querySelectorAll('.map-point')).map(function (point) {
        return {
          element: point,
          x: Number(point.dataset.mapX),
          y: Number(point.dataset.mapY)
        };
      });
    }

    function dispatchTooltipEvent(type, event, relatedTarget) {
      svg.dispatchEvent(new root.PointerEvent(type, {
        bubbles: true,
        clientX: event.clientX,
        clientY: event.clientY,
        pointerType: event.pointerType,
        relatedTarget: relatedTarget
      }));
    }

    function clearActivePoint(event) {
      if (pointerFrame) root.cancelAnimationFrame(pointerFrame);
      pointerFrame = 0;
      pendingPointerEvent = null;
      if (activePoint) activePoint.classList.remove('is-hit');
      activePoint = null;
      if (tooltipActive) {
        dispatchTooltipEvent('pointerout', event, container);
        svg.removeAttribute('data-motion-tooltip');
        tooltipActive = false;
      }
    }

    function processPointerMove(event) {
      const matrix = svg.getScreenCTM();
      if (!matrix) return;
      const pointer = svg.createSVGPoint();
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      const local = pointer.matrixTransform(matrix.inverse());
      const scale = Math.sqrt(matrix.a * matrix.a + matrix.b * matrix.b);
      if (!scale) return;
      const maxDistance = 10 / scale;
      const nearest = mapPoints.reduce(function (result, point) {
        const dx = point.x - local.x;
        const dy = point.y - local.y;
        const distance = dx * dx + dy * dy;
        return distance <= result.distance
          ? { point: point.element, distance: distance }
          : result;
      }, { point: null, distance: maxDistance * maxDistance + 1 });
      const nextPoint = nearest.distance <= maxDistance * maxDistance ? nearest.point : null;
      if (nextPoint === activePoint) return;
      if (activePoint) activePoint.classList.remove('is-hit');
      if (tooltipActive) {
        dispatchTooltipEvent('pointerout', event, container);
        svg.removeAttribute('data-motion-tooltip');
        tooltipActive = false;
      }
      activePoint = nextPoint;
      if (!nextPoint) {
        clearActivePoint(event);
        return;
      }
      nextPoint.classList.add('is-hit');
      svg.dataset.motionTooltip = nextPoint.dataset.mapTooltip;
      dispatchTooltipEvent('pointerover', event, null);
      tooltipActive = true;
    }

    svg.addEventListener('pointermove', function (event) {
      pendingPointerEvent = event;
      if (pointerFrame) return;
      pointerFrame = root.requestAnimationFrame(function () {
        pointerFrame = 0;
        const latestEvent = pendingPointerEvent;
        pendingPointerEvent = null;
        if (latestEvent) processPointerMove(latestEvent);
      });
    }, { passive: true });
    svg.addEventListener('pointerleave', clearActivePoint);
    container.addEventListener('pointerleave', clearActivePoint);
    return refreshPoints;
  }

  function clearMapHighlight() {
    if (mapHighlightTimer) {
      root.clearTimeout(mapHighlightTimer);
      mapHighlightTimer = null;
    }
    if (!highlightedMapPoint) return;
    const point = highlightedMapPoint;
    highlightedMapPoint = null;
    point.classList.remove('is-highlighted');
    if (point.dataset.motionTooltip) {
      const bounds = point.getBoundingClientRect();
      point.dispatchEvent(new root.PointerEvent('pointerout', {
        bubbles: true,
        clientX: bounds.left + bounds.width / 2,
        clientY: bounds.top + bounds.height / 2,
        pointerType: 'mouse',
        relatedTarget: null
      }));
      delete point.dataset.motionTooltip;
    }
  }

  function highlightMapPoint(serial) {
    const points = document.querySelectorAll('#footprint-body .map-point[data-map-serial]');
    let point = null;
    for (let index = 0; index < points.length; index++) {
      if (points[index].dataset.mapSerial === String(serial)) {
        point = points[index];
        break;
      }
    }
    if (!point) return;
    clearMapHighlight();
    highlightedMapPoint = point;
    point.classList.add('is-highlighted');
    point.dataset.motionTooltip = point.dataset.mapTooltip;
    const bounds = point.getBoundingClientRect();
    point.dispatchEvent(new root.PointerEvent('pointerover', {
      bubbles: true,
      clientX: bounds.left + bounds.width / 2,
      clientY: bounds.top + bounds.height / 2,
      pointerType: 'mouse',
      relatedTarget: null
    }));
    mapHighlightTimer = root.setTimeout(clearMapHighlight, 3000);
  }

  function renderFootprint(metrics) {
    const body = document.getElementById('footprint-body');
    clearMapHighlight();
    if (footprintObserver) footprintObserver.disconnect();
    if (footprintResizeHandler) root.removeEventListener('resize', footprintResizeHandler);
    footprintObserver = null;
    footprintResizeHandler = null;
    document.getElementById('footprint-subdivision').textContent =
      metrics.shortSubDivision.replace(' ', '-');

    const container = element('div', 'map-container');
    const svg = svgElement('svg', {
      viewBox: '0 0 400 200',
      width: '100%',
      height: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      role: 'img',
      'aria-label': labels().map.accessibleName
    });
    addMapDefinitions(svg);
    container.append(svg, createMapLegend());
    body.replaceChildren(container);
    const refreshHitPoints = bindMapHitTesting(svg, container);

    const redraw = function () {
      const bounds = container.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const scale = Math.min(bounds.width / 400, bounds.height / 200);
      const renderedWidth = 400 * scale;
      const radiusPx = Math.max(1.6, Math.min(3.2, renderedWidth / 220));
      drawMapData(svg, metrics, radiusPx / scale);
      refreshHitPoints();
    };
    if (metrics.records.some(function (record) {
      return Number.isFinite(record.lat) && Number.isFinite(record.lon) &&
        record.lat >= -90 && record.lat <= 90 &&
        record.lon >= -180 && record.lon <= 180;
    })) {
      if (root.ResizeObserver) {
        footprintObserver = new root.ResizeObserver(redraw);
        footprintObserver.observe(body);
      } else {
        footprintResizeHandler = redraw;
        root.addEventListener('resize', footprintResizeHandler);
      }
    }
    redraw();
  }

  function renderBottom(metrics) {
    renderSpectrum(metrics);
    renderFootprint(metrics);
  }

  Yitran.render = Yitran.render || {};
  renderBottom.highlight = highlightMapPoint;
  Yitran.render.bottom = renderBottom;
})(window);
