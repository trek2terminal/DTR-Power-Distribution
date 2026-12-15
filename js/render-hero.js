/* Builds the data-driven centre SVG with arc bands, network details, and callouts. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  const svgNamespace = 'http://www.w3.org/2000/svg';
  const centerX = 350;
  const centerY = 250;
  const outerRx = 300;
  const outerRy = 175;
  const thickness = 52;
  const innerRx = outerRx - thickness;
  const innerRy = outerRy - thickness * outerRy / outerRx;
  const centerRx = (outerRx + innerRx) / 2;
  const centerRy = (outerRy + innerRy) / 2;
  const extrusionY = 17;
  const tilt = -5;

  function svgElement(tag, attributes, text) {
    const node = document.createElementNS(svgNamespace, tag);
    Object.keys(attributes || {}).forEach(function (name) {
      node.setAttribute(name, attributes[name]);
    });
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function mulberry32(initialSeed) {
    let seed = initialSeed >>> 0;
    return function () {
      let value = seed += 0x6D2B79F5;
      value = Math.imul(value ^ value >>> 15, value | 1);
      value ^= value + Math.imul(value ^ value >>> 7, value | 61);
      return ((value ^ value >>> 14) >>> 0) / 4294967296;
    };
  }

  function ellipsePoint(degrees, radiusX, radiusY) {
    const radians = degrees * Math.PI / 180;
    return {
      x: centerX + Math.cos(radians) * radiusX,
      y: centerY + Math.sin(radians) * radiusY
    };
  }

  function rotatePoint(point, degrees) {
    const radians = degrees * Math.PI / 180;
    const dx = point.x - centerX;
    const dy = point.y - centerY;
    return {
      x: centerX + dx * Math.cos(radians) - dy * Math.sin(radians),
      y: centerY + dx * Math.sin(radians) + dy * Math.cos(radians)
    };
  }

  function coordinate(point) {
    return point.x.toFixed(1) + ' ' + point.y.toFixed(1);
  }

  function ellipseArc(startAngle, endAngle, radiusX, radiusY) {
    const start = ellipsePoint(startAngle, radiusX, radiusY);
    const end = ellipsePoint(endAngle, radiusX, radiusY);
    const largeArc = endAngle - startAngle > 180 ? 1 : 0;
    return {
      start: start,
      end: end,
      d: 'M' + coordinate(start) + ' A' + radiusX + ' ' + radiusY + ' 0 ' +
        largeArc + ' 1 ' + coordinate(end)
    };
  }

  function ringSegment(startAngle, endAngle) {
    const outer = ellipseArc(startAngle, endAngle, outerRx, outerRy);
    const inner = ellipseArc(endAngle, startAngle, innerRx, innerRy);
    return {
      d: outer.d + ' L' + coordinate(inner.start) + ' A' + innerRx + ' ' +
        innerRy + ' 0 ' + (endAngle - startAngle > 180 ? 1 : 0) + ' 0 ' +
        coordinate(ellipsePoint(startAngle, innerRx, innerRy)) + ' Z',
      outerStart: outer.start,
      outerEnd: outer.end,
      innerStart: ellipsePoint(startAngle, innerRx, innerRy),
      innerEnd: ellipsePoint(endAngle, innerRx, innerRy)
    };
  }

  function createDefinitions(svg, groups) {
    const definitions = svgElement('defs');
    const sphereGradient = svgElement('radialGradient', {
      id: 'hero-sphere',
      cx: '34%',
      cy: '26%',
      r: '78%'
    });
    sphereGradient.append(
      svgElement('stop', { offset: '0%', 'stop-color': '#c2f7ff', 'stop-opacity': '.72' }),
      svgElement('stop', { offset: '24%', 'stop-color': '#42b7d5', 'stop-opacity': '.54' }),
      svgElement('stop', { offset: '58%', 'stop-color': '#0b3d5d', 'stop-opacity': '.78' }),
      svgElement('stop', { offset: '100%', 'stop-color': '#020d1b', 'stop-opacity': '.96' })
    );
    definitions.appendChild(sphereGradient);

    groups.forEach(function (group) {
      const gradient = svgElement('linearGradient', {
        id: 'hero-band-' + group.key,
        x1: '0%',
        y1: '0%',
        x2: '0%',
        y2: '100%'
      });
      gradient.append(
        svgElement('stop', { offset: '0%', 'stop-color': '#06182a', 'stop-opacity': '.62' }),
        svgElement('stop', { offset: '35%', 'stop-color': group.color, 'stop-opacity': '.78' }),
        svgElement('stop', { offset: '100%', 'stop-color': group.color, 'stop-opacity': '.1' })
      );
      definitions.appendChild(gradient);
    });

    const strongGlow = svgElement('filter', {
      id: 'hero-glow',
      x: '-35%',
      y: '-35%',
      width: '170%',
      height: '170%'
    });
    strongGlow.appendChild(svgElement('feGaussianBlur', { stdDeviation: '4', result: 'blur' }));
    const strongMerge = svgElement('feMerge');
    strongMerge.append(
      svgElement('feMergeNode', { in: 'blur' }),
      svgElement('feMergeNode', { in: 'SourceGraphic' })
    );
    strongGlow.appendChild(strongMerge);
    definitions.appendChild(strongGlow);

    const softGlow = svgElement('filter', {
      id: 'hero-soft-glow',
      x: '-25%',
      y: '-25%',
      width: '150%',
      height: '150%'
    });
    softGlow.appendChild(svgElement('feGaussianBlur', { stdDeviation: '1.8', result: 'blur' }));
    const softMerge = svgElement('feMerge');
    softMerge.append(
      svgElement('feMergeNode', { in: 'blur' }),
      svgElement('feMergeNode', { in: 'SourceGraphic' })
    );
    softGlow.appendChild(softMerge);
    definitions.appendChild(softGlow);

    groups.forEach(function (group) {
      const marker = svgElement('marker', {
        id: 'hero-arrow-' + group.key,
        markerWidth: '8',
        markerHeight: '8',
        refX: '6',
        refY: '3.5',
        orient: 'auto',
        markerUnits: 'userSpaceOnUse'
      });
      marker.appendChild(svgElement('path', {
        d: 'M0 0 L7 3.5 L0 7 Z',
        fill: group.color
      }));
      definitions.appendChild(marker);
    });
    svg.appendChild(definitions);
  }

  function addSideWall(group, points, isStart, color) {
    const outer = isStart ? points.outerStart : points.outerEnd;
    const inner = isStart ? points.innerStart : points.innerEnd;
    const wall = svgElement('path', {
      d: 'M' + coordinate(outer) +
        ' L' + coordinate({ x: outer.x, y: outer.y + extrusionY }) +
        ' L' + coordinate({ x: inner.x, y: inner.y + extrusionY }) +
        ' L' + coordinate(inner) + ' Z',
      fill: color,
      'fill-opacity': '.42',
      stroke: color,
      'stroke-opacity': '.65',
      'stroke-width': '1'
    });
    group.appendChild(wall);
  }

  function createNodeIcon(kind, point, color) {
    const icon = svgElement('g', {
      class: 'hero-node-icon',
      transform: 'translate(' + point.x.toFixed(1) + ' ' + (point.y - 12).toFixed(1) + ')',
      stroke: color,
      fill: 'none',
      'stroke-width': '1.2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true'
    });
    if (kind === 'tower') {
      icon.appendChild(svgElement('path', {
        d: 'M0 -10 L-6 10 M0 -10 L6 10 M-4 -5 H4 M-5 0 H5 M-6 5 H6 M-4 -5 L5 0 M4 -5 L-5 0 M-5 0 L6 5 M5 0 L-6 5'
      }));
    } else {
      icon.append(
        svgElement('rect', { x: '-7', y: '-7', width: '14', height: '10', rx: '1', fill: '#06223a' }),
        svgElement('path', { d: 'M-4 -7 V-11 M0 -7 V-11 M4 -7 V-11 M-7 -2 H7 M-6 5 V8 M-2 5 V8 M2 5 V8 M6 5 V8' })
      );
    }
    return icon;
  }

  function addNodeMesh(group, nodes, color) {
    nodes.forEach(function (node, index) {
      [index - 1, index - 2].forEach(function (previousIndex) {
        if (previousIndex < 0 || (previousIndex === index - 2 && index % 2 !== 0)) return;
        const previous = nodes[previousIndex];
        group.appendChild(svgElement('line', {
          x1: previous.x.toFixed(1),
          y1: previous.y.toFixed(1),
          x2: node.x.toFixed(1),
          y2: node.y.toFixed(1),
          stroke: color,
          'stroke-opacity': previousIndex === index - 1 ? '.68' : '.38',
          'stroke-width': '1'
        }));
      });
    });
  }

  function addFlowArrows(group, status, startAngle, endAngle, color, reducedMotion) {
    if (status !== 'I' && status !== 'N') return;
    const arrowCount = status === 'I' ? 3 : 2;
    const duration = status === 'I' ? 10 : 9;
    const motionPath = ellipseArc(startAngle, endAngle, centerRx, centerRy).d;

    for (let index = 0; index < arrowCount; index++) {
      const arrow = svgElement('path', {
        class: 'hero-flow',
        d: 'M-7 0 L0 0',
        fill: 'none',
        stroke: 'none',
        'marker-end': 'url(#hero-arrow-' + status + ')'
      });
      if (reducedMotion) {
        const degrees = startAngle + (endAngle - startAngle) * (index + .5) / arrowCount;
        const position = ellipsePoint(degrees, centerRx, centerRy);
        const radians = degrees * Math.PI / 180;
        const tangent = Math.atan2(centerRy * Math.cos(radians), -centerRx * Math.sin(radians)) * 180 / Math.PI;
        arrow.setAttribute('transform',
          'translate(' + position.x.toFixed(1) + ' ' + position.y.toFixed(1) + ') rotate(' + tangent.toFixed(1) + ')');
      } else {
        arrow.appendChild(svgElement('animateMotion', {
          path: motionPath,
          dur: duration + 's',
          begin: '-' + (duration * index / arrowCount).toFixed(2) + 's',
          repeatCount: 'indefinite',
          rotate: 'auto'
        }));
      }
      group.appendChild(arrow);
    }
  }

  function buildBand(svg, group, startAngle, endAngle, random, reducedMotion) {
    const color = group.color;
    const segment = ringSegment(startAngle, endAngle);
    const band = svgElement('g', {
      class: 'hero-band hero-band-' + group.key.toLowerCase(),
      transform: 'rotate(' + tilt + ' ' + centerX + ' ' + centerY + ')',
      color: color,
      'aria-label': group.label + ' status band'
    });

    const extrusion = svgElement('g', { transform: 'translate(0 ' + extrusionY + ')' });
    extrusion.appendChild(svgElement('path', {
      d: segment.d,
      fill: color,
      'fill-opacity': '.22',
      stroke: color,
      'stroke-opacity': '.35',
      'stroke-width': '1'
    }));
    band.appendChild(extrusion);
    addSideWall(band, segment, true, color);
    addSideWall(band, segment, false, color);

    band.appendChild(svgElement('path', {
      class: 'hero-band-face',
      d: segment.d,
      fill: 'url(#hero-band-' + group.key + ')',
      stroke: color,
      'stroke-width': '2.5',
      filter: 'url(#hero-glow)'
    }));
    const innerEdge = ellipseArc(startAngle, endAngle, innerRx, innerRy);
    band.appendChild(svgElement('path', {
      d: innerEdge.d,
      fill: 'none',
      stroke: '#d8f8ff',
      'stroke-opacity': '.52',
      'stroke-width': '1'
    }));

    const nodeCount = Math.max(4, Math.min(12, Math.round((endAngle - startAngle) / 18)));
    const nodes = [];
    for (let index = 0; index < nodeCount; index++) {
      const fraction = (index + .5) / nodeCount;
      const jitter = (random() - .5) * Math.min(3.2, (endAngle - startAngle) / nodeCount * .18);
      const angle = startAngle + (endAngle - startAngle) * fraction + jitter;
      const radialJitter = (random() - .5) * .035;
      nodes.push(ellipsePoint(angle, centerRx * (1 + radialJitter), centerRy * (1 + radialJitter)));
    }

    addNodeMesh(band, nodes, color);
    nodes.forEach(function (node, index) {
      if (index % 3 === 1) {
        band.appendChild(createNodeIcon(index % 2 ? 'tower' : 'transformer', node, color));
      }
      const outerNode = svgElement('circle', {
        class: 'hero-node',
        cx: node.x.toFixed(1),
        cy: node.y.toFixed(1),
        r: '5',
        fill: color,
        filter: 'url(#hero-glow)'
      });
      outerNode.setAttribute('style', 'animation-delay:' + (random() * 2.5).toFixed(2) + 's');
      band.append(
        outerNode,
        svgElement('circle', {
          cx: node.x.toFixed(1),
          cy: node.y.toFixed(1),
          r: '2',
          fill: '#fff'
        })
      );
    });

    addFlowArrows(band, group.key, startAngle + 3, endAngle - 3, color, reducedMotion);
    if (group.key === 'D') addWarning(band, startAngle, endAngle, color);
    svg.appendChild(band);

    const anchor = rotatePoint(ellipsePoint((startAngle + endAngle) / 2, centerRx, centerRy), tilt);
    return { group: group, anchor: anchor };
  }

  function addWarning(group, startAngle, endAngle, color) {
    const point = ellipsePoint((startAngle + endAngle) / 2, centerRx, centerRy);
    const warning = svgElement('g', {
      class: 'hero-warning',
      transform: 'translate(' + point.x.toFixed(1) + ' ' + (point.y - 11).toFixed(1) + ')',
      filter: 'url(#hero-soft-glow)'
    });
    warning.appendChild(svgElement('path', {
      d: 'M0 -10 L9 7 H-9 Z',
      fill: '#241807',
      stroke: color,
      'stroke-width': '1.8'
    }));
    warning.appendChild(svgElement('text', {
      x: '0',
      y: '4',
      'text-anchor': 'middle',
      fill: color,
      'font-size': '12',
      'font-weight': '700'
    }, '!'));
    group.appendChild(warning);
  }

  function addSphere(svg, metrics) {
    svg.appendChild(svgElement('ellipse', {
      cx: '350',
      cy: '262',
      rx: '150',
      ry: '32',
      fill: 'none',
      stroke: '#3ad0ff',
      'stroke-opacity': '.6',
      'stroke-width': '1.2'
    }));
    svg.appendChild(svgElement('circle', {
      cx: '350',
      cy: '235',
      r: '142',
      fill: 'none',
      stroke: '#86eaff',
      'stroke-opacity': '.3',
      'stroke-width': '1'
    }));
    svg.appendChild(svgElement('circle', {
      cx: '350',
      cy: '235',
      r: '135',
      fill: 'url(#hero-sphere)',
      stroke: '#9beeff',
      'stroke-width': '2',
      filter: 'url(#hero-glow)'
    }));
    svg.appendChild(svgElement('path', {
      d: 'M246 192 C266 137 309 107 365 103',
      fill: 'none',
      stroke: '#e3fbff',
      'stroke-opacity': '.42',
      'stroke-width': '2',
      filter: 'url(#hero-soft-glow)'
    }));

    const transformer = svgElement('g', {
      transform: 'translate(350 150)',
      stroke: '#a8ecff',
      fill: '#0a3a58',
      'stroke-width': '2',
      'stroke-linejoin': 'round'
    });
    transformer.append(
      svgElement('rect', { x: '-44', y: '0', width: '88', height: '48', rx: '4' }),
      svgElement('rect', { x: '-30', y: '-26', width: '12', height: '26' }),
      svgElement('rect', { x: '-6', y: '-26', width: '12', height: '26' }),
      svgElement('rect', { x: '18', y: '-26', width: '12', height: '26' }),
      svgElement('path', {
        d: 'M-44 14H44 M-44 28H44 M-44 40H44 M-52 10H-44 M44 10H52',
        fill: 'none'
      })
    );
    svg.appendChild(transformer);
    svg.append(
      svgElement('text', {
        x: '350',
        y: '268',
        'text-anchor': 'middle',
        fill: '#fff',
        'font-size': '84',
        'font-weight': '700',
        filter: 'url(#hero-soft-glow)'
      }, metrics.total),
      svgElement('text', {
        x: '350',
        y: '298',
        'text-anchor': 'middle',
        fill: '#fff',
        'font-size': '22',
        'font-weight': '700',
        'letter-spacing': '1'
      }, 'TOTAL DTs'),
      svgElement('text', {
        x: '350',
        y: '322',
        'text-anchor': 'middle',
        fill: '#bfe3f5',
        'font-size': '17'
      }, Yitran.config.formatNumber(metrics.totalKva) + ' kVA'),
      svgElement('text', {
        x: '350',
        y: '342',
        'text-anchor': 'middle',
        fill: '#8db4cf',
        'font-size': '12'
      }, 'TOTAL CAPACITY')
    );
  }

  function calloutAnchor(status, anchor) {
    const starts = {
      I: { x: 24, y: 82 },
      N: { x: 676, y: 82 },
      D: { x: 676, y: 448 }
    };
    const start = starts[status];
    return svgElement('path', {
      d: 'M' + coordinate(start) + ' L' + coordinate(anchor),
      fill: 'none',
      stroke: Yitran.config.colors[status],
      'stroke-opacity': '.72',
      'stroke-width': '1.2',
      filter: 'url(#hero-soft-glow)'
    });
  }

  function addCallout(svg, group, anchor) {
    const color = group.color;
    const isRight = group.key !== 'I';
    const isBottom = group.key === 'D';
    const x = isRight ? 680 : 20;
    const alignment = isRight ? 'end' : 'start';
    const titleY = isBottom ? 468 : 40;
    const subline = {
      I: group.count + ' INSTALLED',
      N: group.count + ' NOT INSTALLED',
      D: group.count + ' DUPLICATES'
    }[group.key];
    const detail = {
      I: group.percent + ' • ' + Yitran.config.formatNumber(group.capacity) + ' KVA ACTIVE',
      N: group.percent + ' PENDING FIELD SETUP',
      D: group.percent + ' ANOMALY DETECTED'
    }[group.key];
    svg.appendChild(calloutAnchor(group.key, anchor));
    svg.appendChild(svgElement('circle', {
      cx: anchor.x.toFixed(1),
      cy: anchor.y.toFixed(1),
      r: '3',
      fill: color,
      stroke: '#fff',
      'stroke-width': '1',
      filter: 'url(#hero-glow)'
    }));
    svg.append(
      svgElement('text', {
        x: x,
        y: titleY,
        'text-anchor': alignment,
        fill: color,
        'font-size': '22',
        'font-weight': '700',
        'letter-spacing': '1',
        filter: 'url(#hero-soft-glow)'
      }, subline),
      svgElement('text', {
        x: x,
        y: titleY + 20,
        'text-anchor': alignment,
        fill: color,
        'font-size': '14',
        filter: 'url(#hero-soft-glow)'
      }, detail)
    );
  }

  function renderHero(metrics) {
    const colors = Yitran.config.colors;
    const groups = metrics.statusGroups.map(function (group) {
      const percentKey = { I: 'installed', N: 'notInstalled', D: 'duplicates' }[group.key];
      return {
        key: group.key,
        label: group.label,
        count: group.count,
        color: colors[group.key],
        percent: metrics.pct[percentKey],
        capacity: group.key === 'I' ? metrics.installedKva : 0
      };
    });
    const activeGroups = groups.filter(function (group) { return group.count > 0; });
    const minimumSpan = 34;
    const totalArcSpan = 300;
    const remainingSpan = Math.max(0, totalArcSpan - minimumSpan * activeGroups.length);
    const activeCount = activeGroups.reduce(function (sum, group) { return sum + group.count; }, 0);
    const random = mulberry32(0x6d2b79f5);
    const reducedMotion = root.matchMedia &&
      root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const svg = svgElement('svg', {
      viewBox: '0 0 700 520',
      width: '100%',
      role: 'img',
      'aria-label': 'Transformer status bands around a capacity sphere'
    });
    createDefinitions(svg, groups);

    let angle = -195;
    const anchors = [];
    activeGroups.forEach(function (group) {
      const groupSpan = minimumSpan + remainingSpan * group.count / activeCount;
      const startAngle = angle;
      const endAngle = angle + groupSpan;
      angle = endAngle + 8;
      anchors.push(buildBand(svg, group, startAngle, endAngle, random, reducedMotion));
    });

    addSphere(svg, metrics);
    anchors.forEach(function (item) {
      addCallout(svg, item.group, item.anchor);
    });
    document.getElementById('hero-body').replaceChildren(svg);
  }

  Yitran.render = Yitran.render || {};
  Yitran.render.hero = renderHero;
})(window);
