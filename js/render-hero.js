/* Renders the centre sphere, segmented status bands, and callouts. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  const svgNamespace = 'http://www.w3.org/2000/svg';

  function svgElement(tag, attributes, text) {
    const node = document.createElementNS(svgNamespace, tag);
    Object.keys(attributes || {}).forEach(function (name) {
      node.setAttribute(name, attributes[name]);
    });
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function createDefinitions(svg) {
    const definitions = svgElement('defs');
    const gradient = svgElement('radialGradient', { id: 'sg', cx: '50%', cy: '35%' });
    gradient.append(
      svgElement('stop', { offset: '0', 'stop-color': '#7fe6ff', 'stop-opacity': '.5' }),
      svgElement('stop', { offset: '.6', 'stop-color': '#0c4466', 'stop-opacity': '.55' }),
      svgElement('stop', { offset: '1', 'stop-color': '#04182a', 'stop-opacity': '.9' })
    );
    const filter = svgElement('filter', { id: 'gl' });
    filter.appendChild(svgElement('feGaussianBlur', { stdDeviation: '4', result: 'b' }));
    const merge = svgElement('feMerge');
    merge.append(
      svgElement('feMergeNode', { in: 'b' }),
      svgElement('feMergeNode', { in: 'SourceGraphic' })
    );
    filter.appendChild(merge);
    definitions.append(gradient, filter);
    svg.appendChild(definitions);
  }

  function renderHero(metrics) {
    const colors = Yitran.config.colors;
    const groups = metrics.statusGroups;
    const total = metrics.total;
    const centerX = 350;
    const centerY = 250;
    const radiusX = 300;
    const radiusY = 175;
    const thickness = 52;
    const gap = 8;
    const span = 300;
    let segments = groups.map(function (group) {
      return group.count ? Math.max(group.count / (total || 1) * span, 34) : 0;
    });
    const scale = span / (segments.reduce(function (sum, value) { return sum + value; }, 0) || 1);
    segments = segments.map(function (value) { return value * scale; });
    const svg = svgElement('svg', { viewBox: '0 0 700 500' });
    createDefinitions(svg);

    function point(degrees, scaleX, scaleY) {
      const radians = degrees * Math.PI / 180;
      return [centerX + Math.cos(radians) * radiusX * scaleX,
        centerY + Math.sin(radians) * radiusY * scaleY];
    }

    function band(startAngle, endAngle) {
      const atRadius = function (radius, degrees) { return point(degrees, radius, radius); };
      const innerRadius = 1 - thickness / radiusX;
      const points = [atRadius(1, startAngle), atRadius(1, endAngle),
        atRadius(innerRadius, endAngle), atRadius(innerRadius, startAngle)];
      const largeArc = endAngle - startAngle > 180 ? 1 : 0;
      const pair = function (value) {
        return value.map(function (coordinate) { return coordinate.toFixed(1); }).join(' ');
      };
      return 'M' + pair(points[0]) + ' A' + radiusX + ' ' + radiusY + ' 0 ' + largeArc + ' 1 ' +
        pair(points[1]) + ' L' + pair(points[2]) + ' A' + radiusX * innerRadius + ' ' +
        radiusY * innerRadius + ' 0 ' + largeArc + ' 0 ' + pair(points[3]) + 'Z';
    }

    let angle = -195;
    let seed = 7;
    function random() {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    }

    groups.forEach(function (group, index) {
      if (!segments[index]) return;
      const startAngle = angle + gap / 2;
      const endAngle = angle + segments[index] - gap / 2;
      angle += segments[index];
      const color = colors[group.key];
      const path = band(startAngle, endAngle);
      const shadowBand = svgElement('g', { transform: 'translate(0,16)' });
      shadowBand.appendChild(svgElement('path', {
        d: path,
        fill: color,
        opacity: '.22'
      }));
      svg.append(shadowBand, svgElement('path', {
        d: path,
        fill: color,
        'fill-opacity': '.2',
        stroke: color,
        'stroke-width': '2.5',
        filter: 'url(#gl)'
      }));

      const nodeCount = Math.max(4, Math.round(segments[index] / 14));
      const nodes = [];
      for (let node = 0; node < nodeCount; node++) {
        const degrees = startAngle + (endAngle - startAngle) * (node + .5) / nodeCount;
        const radius = 1 - thickness / radiusX * (.25 + random() * .5);
        nodes.push(point(degrees, radius, radius));
      }

      nodes.forEach(function (node, nodeIndex) {
        if (nodeIndex) {
          const previous = nodes[nodeIndex - 1];
          svg.appendChild(svgElement('line', {
            x1: previous[0], y1: previous[1], x2: node[0], y2: node[1],
            stroke: color, 'stroke-opacity': '.7'
          }));
        }
        if (nodeIndex > 1 && nodeIndex % 2) {
          const previous = nodes[nodeIndex - 2];
          svg.appendChild(svgElement('line', {
            x1: previous[0], y1: previous[1], x2: node[0], y2: node[1],
            stroke: color, 'stroke-opacity': '.35'
          }));
        }
      });
      nodes.forEach(function (node) {
        svg.append(
          svgElement('circle', {
            cx: node[0], cy: node[1], r: '5', fill: color, filter: 'url(#gl)'
          }),
          svgElement('circle', { cx: node[0], cy: node[1], r: '2', fill: '#fff' })
        );
      });
    });

    svg.appendChild(svgElement('ellipse', {
      cx: '350', cy: '262', rx: '150', ry: '32',
      fill: 'none', stroke: '#3ad0ff', 'stroke-opacity': '.6'
    }));
    svg.appendChild(svgElement('circle', {
      cx: '350', cy: '235', r: '135', fill: 'url(#sg)', stroke: '#6fe3ff',
      'stroke-width': '2', filter: 'url(#gl)'
    }));

    const transformer = svgElement('g', {
      transform: 'translate(350,150)', stroke: '#a8ecff', fill: '#0a3a58', 'stroke-width': '2'
    });
    transformer.append(
      svgElement('rect', { x: '-44', y: '0', width: '88', height: '48', rx: '4' }),
      svgElement('rect', { x: '-30', y: '-26', width: '12', height: '26' }),
      svgElement('rect', { x: '-6', y: '-26', width: '12', height: '26' }),
      svgElement('rect', { x: '18', y: '-26', width: '12', height: '26' }),
      svgElement('path', { d: 'M-44 14H44M-44 28H44M-44 40H44', fill: 'none' })
    );
    svg.appendChild(transformer);
    svg.append(
      svgElement('text', {
        x: '350', y: '268', 'text-anchor': 'middle', fill: '#fff', 'font-size': '84',
        'font-weight': '700', filter: 'url(#gl)'
      }, total),
      svgElement('text', {
        x: '350', y: '298', 'text-anchor': 'middle', fill: '#fff', 'font-size': '22',
        'font-weight': '700', 'letter-spacing': '1'
      }, 'TOTAL DTs'),
      svgElement('text', {
        x: '350', y: '322', 'text-anchor': 'middle', fill: '#bfe3f5', 'font-size': '17'
      }, Yitran.config.formatNumber(metrics.totalKva) + ' kVA'),
      svgElement('text', {
        x: '350', y: '342', 'text-anchor': 'middle', fill: '#8db4cf', 'font-size': '12'
      }, 'TOTAL CAPACITY')
    );

    function addLabel(x, y, alignment, color, first, second) {
      svg.append(
        svgElement('text', {
          x: x, y: y, 'text-anchor': alignment, fill: color, 'font-size': '22',
          'font-weight': '700', 'letter-spacing': '1'
        }, first),
        svgElement('text', {
          x: x, y: y + 20, 'text-anchor': alignment, fill: color, 'font-size': '14'
        }, second)
      );
    }

    addLabel(20, 34, 'start', colors.I, metrics.installed + ' INSTALLED',
      metrics.pct.installed + ' • ' + Yitran.config.formatNumber(metrics.installedKva) + ' KVA ACTIVE');
    addLabel(680, 34, 'end', colors.N, metrics.notInstalled + ' NOT INSTALLED',
      metrics.pct.notInstalled + ' PENDING FIELD SETUP');
    if (metrics.duplicates) {
      addLabel(680, 440, 'end', colors.D, metrics.duplicates + ' DUPLICATES',
        metrics.pct.duplicates + ' ANOMALY DETECTED');
    }

    document.getElementById('hero-body').replaceChildren(svg);
  }

  Yitran.render = Yitran.render || {};
  Yitran.render.hero = renderHero;
})(window);
