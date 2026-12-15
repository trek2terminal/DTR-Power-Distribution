/* Builds the floating sphere, status slabs, network mesh, and callouts. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  const svgNamespace = 'http://www.w3.org/2000/svg';

  function labels() {
    return Yitran.config.LABELS;
  }
  const centerX = 430;
  const ringCenterY = 270;
  const sphereCenterY = 235;
  const outerRx = 340;
  const outerRy = 170;
  const innerRx = 250;
  const innerRy = 118;
  const sphereRadius = 118;
  const centerRx = (outerRx + innerRx) / 2;
  const centerRy = (outerRy + innerRy) / 2;
  const extrusionY = 20;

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

  function pointAt(angle, radiusX, radiusY, x, y) {
    const radians = angle * Math.PI / 180;
    return {
      x: (x === undefined ? centerX : x) + Math.cos(radians) * radiusX,
      y: (y === undefined ? ringCenterY : y) + Math.sin(radians) * radiusY
    };
  }

  function coordinate(point) {
    return point.x.toFixed(1) + ' ' + point.y.toFixed(1);
  }

  function arcCommands(startAngle, endAngle, radiusX, radiusY, sweep, x, y) {
    const span = Math.abs(endAngle - startAngle);
    const largeArc = span > 180 ? 1 : 0;
    if (span >= 359.99) {
      const middleAngle = (startAngle + endAngle) / 2;
      return ' A' + radiusX + ' ' + radiusY + ' 0 0 ' + sweep + ' ' +
        coordinate(pointAt(middleAngle, radiusX, radiusY, x, y)) +
        ' A' + radiusX + ' ' + radiusY + ' 0 0 ' + sweep + ' ' +
        coordinate(pointAt(endAngle, radiusX, radiusY, x, y));
    }
    return ' A' + radiusX + ' ' + radiusY + ' 0 ' + largeArc + ' ' + sweep + ' ' +
      coordinate(pointAt(endAngle, radiusX, radiusY, x, y));
  }

  function ellipseArc(startAngle, endAngle, radiusX, radiusY, x, y) {
    const sweep = endAngle >= startAngle ? 1 : 0;
    return 'M' + coordinate(pointAt(startAngle, radiusX, radiusY, x, y)) +
      arcCommands(startAngle, endAngle, radiusX, radiusY, sweep, x, y);
  }

  function ringSegmentPath(startAngle, endAngle) {
    return 'M' + coordinate(pointAt(startAngle, outerRx, outerRy)) +
      arcCommands(startAngle, endAngle, outerRx, outerRy, 1) +
      ' L' + coordinate(pointAt(endAngle, innerRx, innerRy)) +
      arcCommands(endAngle, startAngle, innerRx, innerRy, 0) + ' Z';
  }

  function splitBand(group) {
    const boundaries = [group.start];
    let boundary = (Math.floor(group.start / 180) + 1) * 180;
    while (boundary < group.end) {
      boundaries.push(boundary);
      boundary += 180;
    }
    boundaries.push(group.end);
    return boundaries.slice(0, -1).map(function (start, index) {
      const end = boundaries[index + 1];
      return {
        start: start,
        end: end,
        index: index,
        isBack: Math.sin((start + end) / 2 * Math.PI / 180) < 0,
        capStart: index === 0,
        capEnd: index === boundaries.length - 2
      };
    });
  }

  function createDefinitions(svg, groups) {
    const definitions = svgElement('defs');
    const sphereGradient = svgElement('radialGradient', {
      id: 'hero-sphere',
      cx: '34%',
      cy: '25%',
      r: '82%'
    });
    sphereGradient.append(
      svgElement('stop', { offset: '0%', 'stop-color': 'var(--text)', 'stop-opacity': '.9' }),
      svgElement('stop', { offset: '24%', 'stop-color': 'var(--cyan-soft)', 'stop-opacity': '.76' }),
      svgElement('stop', { offset: '62%', 'stop-color': 'var(--bg-2)', 'stop-opacity': '.9' }),
      svgElement('stop', { offset: '100%', 'stop-color': 'var(--bg-0)', 'stop-opacity': '.98' })
    );
    definitions.appendChild(sphereGradient);

    groups.forEach(function (group) {
      const gradient = svgElement('radialGradient', {
        id: 'hero-band-' + group.key,
        gradientUnits: 'userSpaceOnUse',
        cx: centerX,
        cy: ringCenterY,
        r: outerRx,
        gradientTransform: 'translate(0 ' + ringCenterY + ') scale(1 ' +
          (outerRx / outerRy).toFixed(3) + ') translate(0 -' + ringCenterY + ')'
      });
      gradient.append(
        svgElement('stop', { offset: '0%', 'stop-color': group.color, 'stop-opacity': '.1' }),
        svgElement('stop', { offset: '75%', 'stop-color': group.color, 'stop-opacity': '.1' }),
        svgElement('stop', { offset: '100%', 'stop-color': group.color, 'stop-opacity': '.38' })
      );
      definitions.appendChild(gradient);
    });

    const glow = svgElement('filter', {
      id: 'hero-glow',
      x: '-45%',
      y: '-45%',
      width: '190%',
      height: '190%'
    });
    glow.appendChild(svgElement('feGaussianBlur', { stdDeviation: '4', result: 'blur' }));
    const glowMerge = svgElement('feMerge');
    glowMerge.append(
      svgElement('feMergeNode', { in: 'blur' }),
      svgElement('feMergeNode', { in: 'SourceGraphic' })
    );
    glow.appendChild(glowMerge);
    definitions.appendChild(glow);

    const softGlow = svgElement('filter', {
      id: 'hero-soft-glow',
      x: '-35%',
      y: '-35%',
      width: '170%',
      height: '170%'
    });
    softGlow.appendChild(svgElement('feGaussianBlur', { stdDeviation: '2', result: 'blur' }));
    const softMerge = svgElement('feMerge');
    softMerge.append(
      svgElement('feMergeNode', { in: 'blur' }),
      svgElement('feMergeNode', { in: 'SourceGraphic' })
    );
    softGlow.appendChild(softMerge);
    definitions.appendChild(softGlow);

    const tower = svgElement('symbol', { id: 'hero-icon-tower', viewBox: '0 0 48 48' });
    tower.append(
      svgElement('path', {
        d: 'M24 2 L7 46 M24 2 L41 46 M13 30 H35 M16 22 H32 M19 14 H29 M9 38 H39 M13 30 L35 38 M35 30 L13 38 M16 22 L32 30 M32 22 L16 30',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '1.8',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      }),
      svgElement('path', {
        d: 'M5 10 H43 M9 15 H39 M15 20 H33',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '1.5'
      })
    );
    definitions.appendChild(tower);

    const transformer = svgElement('symbol', { id: 'hero-icon-transformer', viewBox: '0 0 36 32' });
    transformer.append(
      svgElement('rect', {
        x: '3',
        y: '11',
        width: '30',
        height: '17',
        rx: '2',
        fill: 'var(--bg-1)',
        stroke: 'currentColor',
        'stroke-width': '1.8'
      }),
      svgElement('path', {
        d: 'M9 11 V4 H13 V11 M16 11 V2 H20 V11 M23 11 V4 H27 V11 M6 16 H30 M6 21 H30 M7 28 V31 M14 28 V31 M22 28 V31 M29 28 V31',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '1.6',
        'stroke-linecap': 'round'
      })
    );
    definitions.appendChild(transformer);

    groups.forEach(function (group) {
      const marker = svgElement('marker', {
        id: 'hero-arrow-' + group.key,
        markerWidth: '12',
        markerHeight: '12',
        refX: '10',
        refY: '6',
        orient: 'auto',
        markerUnits: 'userSpaceOnUse'
      });
      marker.appendChild(svgElement('path', {
        d: 'M0 0 L12 6 L0 12 L3 6 Z',
        fill: group.color
      }));
      definitions.appendChild(marker);
    });
    svg.appendChild(definitions);
  }

  function addOrbit(svg, startAngle, endAngle, className) {
    svg.appendChild(svgElement('path', {
      class: className,
      d: ellipseArc(startAngle, endAngle, 150, 36, centerX, sphereCenterY),
      pathLength: '1',
      'stroke-dasharray': '1',
      'stroke-dashoffset': '0',
      fill: 'none',
      stroke: 'var(--cyan-soft)',
      'stroke-opacity': '.62',
      'stroke-width': '1.5',
      filter: 'url(#hero-soft-glow)'
    }));
  }

  function addSideFaces(layer, fragment, color) {
    const start = fragment.start;
    const end = fragment.end;
    const shiftedY = ringCenterY + extrusionY;
    const outerSide = 'M' + coordinate(pointAt(start, outerRx, outerRy)) +
      arcCommands(start, end, outerRx, outerRy, 1) +
      ' L' + coordinate(pointAt(end, outerRx, outerRy, centerX, shiftedY)) +
      arcCommands(end, start, outerRx, outerRy, 0, centerX, shiftedY) + ' Z';
    const innerSide = 'M' + coordinate(pointAt(end, innerRx, innerRy)) +
      arcCommands(end, start, innerRx, innerRy, 0) +
      ' L' + coordinate(pointAt(start, innerRx, innerRy, centerX, shiftedY)) +
      arcCommands(start, end, innerRx, innerRy, 1, centerX, shiftedY) + ' Z';

    [outerSide, innerSide].forEach(function (path, index) {
      layer.appendChild(svgElement('path', {
        class: 'hero-band-side',
        'data-side': index === 0 ? 'outer' : 'inner',
        d: path,
        fill: color,
        'fill-opacity': '.34',
        stroke: color,
        'stroke-opacity': '.7',
        'stroke-width': '1'
      }));
    });

    if (fragment.capStart) addEndCap(layer, start, color, 'start');
    if (fragment.capEnd) addEndCap(layer, end, color, 'end');
  }

  function addEndCap(layer, angle, color, capType) {
    const outer = pointAt(angle, outerRx, outerRy);
    const inner = pointAt(angle, innerRx, innerRy);
    layer.appendChild(svgElement('path', {
      class: 'hero-band-cap',
      'data-cap-type': capType,
      'data-angle': angle,
      d: 'M' + coordinate(outer) +
        ' L' + coordinate({ x: outer.x, y: outer.y + extrusionY }) +
        ' L' + coordinate({ x: inner.x, y: inner.y + extrusionY }) +
        ' L' + coordinate(inner) + ' Z',
      fill: color,
      'fill-opacity': '.36',
      stroke: color,
      'stroke-opacity': '.72',
      'stroke-width': '1'
    }));
  }

  function addBandFragment(svg, group, fragment) {
    const band = svgElement('g', {
      class: 'hero-band hero-band-fragment hero-band-' + group.key.toLowerCase(),
      'data-status-key': group.key,
      'data-fragment-index': fragment.index,
      'data-start': fragment.start,
      'data-end': fragment.end,
      'data-cap-start': fragment.capStart,
      'data-cap-end': fragment.capEnd,
      color: group.color,
      'aria-label': Yitran.config.formatLabel(
        labels().hero.statusBandAccessibleName,
        { status: group.label }
      )
    });
    const path = ringSegmentPath(fragment.start, fragment.end);
    const bottom = svgElement('g', { transform: 'translate(0 ' + extrusionY + ')' });
    bottom.appendChild(svgElement('path', {
      class: 'hero-band-bottom',
      d: path,
      fill: 'var(--bg-0)',
      'fill-opacity': '.45',
      stroke: group.color,
      'stroke-opacity': '.45',
      'stroke-width': '1'
    }));
    band.appendChild(bottom);
    addSideFaces(band, fragment, group.color);
    band.appendChild(svgElement('path', {
      class: 'hero-band-face',
      d: path,
      fill: 'url(#hero-band-' + group.key + ')',
      stroke: group.color,
      'stroke-width': '2.5',
      filter: 'url(#hero-glow)'
    }));
    band.appendChild(svgElement('path', {
      class: 'hero-band-inner-edge',
      d: ellipseArc(fragment.end, fragment.start, innerRx, innerRy),
      fill: 'none',
      stroke: 'var(--text)',
      'stroke-opacity': '.7',
      'stroke-width': '1.2'
    }));
    svg.appendChild(band);
  }

  function nearestBandAngle(group, preferredAngle) {
    const candidates = [];
    for (let turn = -2; turn <= 2; turn++) {
      const candidate = preferredAngle + turn * 360;
      if (candidate >= group.start && candidate <= group.end) candidates.push(candidate);
    }
    if (candidates.length) return candidates[0];
    return Math.max(group.start + 2, Math.min(group.end - 2, preferredAngle));
  }

  function makeNodes(group, random) {
    const span = group.end - group.start;
    const count = Math.max(5, Math.round(span / 7));
    const step = span / count;
    const nodes = [];
    for (let index = 0; index < count; index++) {
      const angle = group.start + step * (index + .5) + (random() - .5) * step * .5;
      const radiusOffset = (random() - .5) * .16;
      const point = pointAt(angle, centerRx * (1 + radiusOffset), centerRy * (1 + radiusOffset));
      nodes.push({ x: point.x, y: point.y, angle: angle, index: index });
    }
    return nodes;
  }

  function addNodeLinks(layer, group, nodes) {
    const links = Object.create(null);
    nodes.forEach(function (node, index) {
      const nearest = nodes.map(function (candidate, candidateIndex) {
        const dx = candidate.x - node.x;
        const dy = candidate.y - node.y;
        return { index: candidateIndex, distance: dx * dx + dy * dy };
      }).filter(function (candidate) {
        return candidate.index !== index;
      }).sort(function (first, second) {
        return first.distance - second.distance;
      }).slice(0, 3);

      nearest.forEach(function (candidate) {
        const first = Math.min(index, candidate.index);
        const second = Math.max(index, candidate.index);
        const key = first + ':' + second;
        if (links[key]) return;
        links[key] = true;
        layer.appendChild(svgElement('line', {
          class: 'hero-link',
          x1: nodes[first].x.toFixed(1),
          y1: nodes[first].y.toFixed(1),
          x2: nodes[second].x.toFixed(1),
          y2: nodes[second].y.toFixed(1),
          pathLength: '1',
          stroke: group.color,
          'stroke-opacity': '.55',
          'stroke-width': '1'
        }));
      });
    });
  }

  function iconKind(group, index) {
    const icons = {
      I: { tower: [2, 7, 12, 17, 22], transformer: [5, 15] },
      N: { tower: [2, 7, 12], transformer: [] },
      D: { tower: [1], transformer: [4] }
    }[group.key];
    if (icons.tower.indexOf(index) !== -1) return 'tower';
    if (icons.transformer.indexOf(index) !== -1) return 'transformer';
    return '';
  }

  function addNodeIcon(layer, group, node, kind) {
    const icon = svgElement('g', {
      class: 'hero-node-icon',
      color: group.color,
      transform: 'translate(' + node.x.toFixed(1) + ' ' + node.y.toFixed(1) + ') rotate(' +
        Math.max(-18, Math.min(18, tangentAngle(node.angle) * .22)).toFixed(1) + ')',
      filter: 'url(#hero-soft-glow)',
      'aria-hidden': 'true'
    });
    const isTower = kind === 'tower';
    icon.appendChild(svgElement('use', {
      href: isTower ? '#hero-icon-tower' : '#hero-icon-transformer',
      x: isTower ? '-19' : '-13',
      y: isTower ? '-38' : '-29',
      width: isTower ? '38' : '26',
      height: isTower ? '38' : '26'
    }));
    layer.appendChild(icon);
  }

  function tangentAngle(angle) {
    const radians = angle * Math.PI / 180;
    return Math.atan2(centerRy * Math.cos(radians), -centerRx * Math.sin(radians)) * 180 / Math.PI;
  }

  function addNodes(layer, group, nodes, random, pulseState) {
    const pulseDuration = Number.parseFloat(
      root.getComputedStyle(root.document.documentElement).getPropertyValue('--d-node-pulse')
    );
    if (!Number.isFinite(pulseDuration)) throw new Error('Invalid motion token: --d-node-pulse');
    nodes.forEach(function (node, index) {
      const delay = (random() * pulseDuration).toFixed(2) + 's';
      const icon = iconKind(group, index);
      if (icon) addNodeIcon(layer, group, node, icon);

      if (index % 4 === 0) {
        const ringPulse = pulseState.remaining > 0;
        if (ringPulse) pulseState.remaining--;
        layer.appendChild(svgElement('circle', {
          class: 'hero-node-ring' + (ringPulse ? ' hero-node-pulse' : ''),
          cx: node.x.toFixed(1),
          cy: node.y.toFixed(1),
          r: '8',
          stroke: group.color,
          'stroke-width': '1.5',
          fill: 'none',
          style: 'animation-delay:' + delay
        }));
      }
      const pulseNode = pulseState.remaining > 0;
      if (pulseNode) pulseState.remaining--;
      layer.append(
        svgElement('circle', {
          class: 'hero-node' + (pulseNode ? ' hero-node-pulse' : ''),
          cx: node.x.toFixed(1),
          cy: node.y.toFixed(1),
          r: '5',
          fill: group.color,
          filter: 'url(#hero-glow)',
          style: 'animation-delay:' + delay
        }),
        svgElement('circle', {
          cx: node.x.toFixed(1),
          cy: node.y.toFixed(1),
          r: '2',
          fill: 'var(--text)'
        })
      );
    });
  }

  function addArrowAt(layer, group, angle, size) {
    const point = pointAt(angle, centerRx, centerRy);
    const arrow = svgElement('path', {
      class: 'hero-static-arrow',
      d: 'M-' + size + ' -' + (size * .55) + ' L' + (size * .65) + ' 0 L-' + size + ' ' +
        (size * .55) + ' L-' + (size * .55) + ' 0 Z',
      transform: 'translate(' + point.x.toFixed(1) + ' ' + point.y.toFixed(1) + ') rotate(' +
        tangentAngle(angle).toFixed(1) + ')',
      fill: group.color,
      filter: 'url(#hero-soft-glow)',
      'aria-hidden': 'true'
    });
    layer.appendChild(arrow);
  }

  function addFlowArrows(layer, group) {
    const span = group.end - group.start;
    if (group.key === 'I') {
      [0.2, 0.39, 0.57].forEach(function (fraction) {
        addArrowAt(layer, group, group.start + span * fraction, 10);
      });
    } else if (group.key === 'N') {
      addArrowAt(layer, group, group.end - 7, 15);
    }
    if (group.key !== 'I' && group.key !== 'N') return;

    const arrowCount = group.key === 'I' ? 3 : 1;
    const start = group.start + 4;
    const end = group.end - 4;
    const path = ellipseArc(start, end, centerRx, centerRy);
    for (let index = 0; index < arrowCount; index++) {
      const arrow = svgElement('path', {
        class: 'hero-flow',
        d: 'M-10 0 L0 0',
        fill: 'none',
        stroke: 'none',
        'marker-end': 'url(#hero-arrow-' + group.key + ')'
      });
      arrow.appendChild(svgElement('animateMotion', {
        path: path,
        'data-arrow-index': index,
        'data-arrow-count': arrowCount,
        repeatCount: 'indefinite',
        rotate: 'auto'
      }));
      layer.appendChild(arrow);
    }
  }

  function addWarning(layer, group) {
    const angle = nearestBandAngle(group, 45);
    const point = pointAt(angle, centerRx, centerRy);
    const warning = svgElement('g', {
      class: 'hero-warning',
      transform: 'translate(' + point.x.toFixed(1) + ' ' + (point.y - 7).toFixed(1) + ')',
      filter: 'url(#hero-soft-glow)',
      'aria-label': labels().hero.duplicateWarning
    });
    warning.append(
      svgElement('path', {
        d: 'M0 -21 L19 12 H-19 Z',
        fill: 'var(--amber-dark)',
        'fill-opacity': '.9',
        stroke: group.color,
        'stroke-width': '2.5'
      }),
      svgElement('text', {
        x: '0',
        y: '6',
        'text-anchor': 'middle',
        fill: group.color,
        'font-size': '20',
        'font-weight': '700'
      }, '!')
    );
    layer.appendChild(warning);
  }

  function addNetwork(svg, group, pulseState) {
    const seed = 0x6d2b79f5 ^ group.key.charCodeAt(0);
    const random = mulberry32(seed);
    const nodes = makeNodes(group, random);
    const network = svgElement('g', {
      class: 'hero-network hero-band hero-band-' + group.key.toLowerCase(),
      'data-status-key': group.key,
      color: group.color,
      'aria-hidden': 'true'
    });
    addNodeLinks(network, group, nodes);
    addNodes(network, group, nodes, random, pulseState);
    addFlowArrows(network, group);
    if (group.key === 'D') addWarning(network, group);
    svg.appendChild(network);
  }

  function addSphere(svg, metrics) {
    const sphere = svgElement('g', { class: 'hero-sphere' });
    sphere.appendChild(svgElement('circle', {
      cx: centerX,
      cy: sphereCenterY,
      r: '126',
      fill: 'none',
      stroke: 'var(--cyan-soft)',
      'stroke-opacity': '.3',
      'stroke-width': '1.2'
    }));
    sphere.appendChild(svgElement('circle', {
      cx: centerX,
      cy: sphereCenterY,
      r: '118',
      fill: 'url(#hero-sphere)',
      stroke: 'var(--cyan-soft)',
      'stroke-width': '2',
      filter: 'url(#hero-glow)'
    }));
    sphere.appendChild(svgElement('path', {
      class: 'hero-sphere-highlight',
      d: 'M348 194 C363 145 398 120 441 119',
      fill: 'none',
      stroke: 'var(--text)',
      'stroke-opacity': '.45',
      'stroke-width': '2',
      filter: 'url(#hero-soft-glow)'
    }));

    const transformer = svgElement('g', {
      transform: 'translate(' + centerX + ' 148)',
      stroke: 'var(--cyan-soft)',
      fill: 'var(--bg-2)',
      'stroke-width': '2',
      'stroke-linejoin': 'round',
      filter: 'url(#hero-soft-glow)'
    });
    transformer.append(
      svgElement('rect', { x: '-43', y: '0', width: '86', height: '42', rx: '3' }),
      svgElement('rect', { x: '-31', y: '-22', width: '10', height: '22' }),
      svgElement('rect', { x: '-5', y: '-27', width: '10', height: '27' }),
      svgElement('rect', { x: '21', y: '-22', width: '10', height: '22' }),
      svgElement('path', {
        d: 'M-43 13 H43 M-43 26 H43 M-43 37 H43 M-51 9 H-43 M43 9 H51',
        fill: 'none'
      })
    );
    sphere.appendChild(transformer);

    const count = svgElement('text', {
        class: 'hero-center-count',
        x: centerX,
        y: '262',
        'text-anchor': 'middle',
        fill: 'var(--text)',
        'font-size': (sphereRadius * .78).toFixed(1),
        'font-weight': '700',
        filter: 'url(#hero-soft-glow)'
      });
    const maxTextWidth = sphereRadius * 1.56;
    if (Yitran.config.formatNumber(metrics.total).length * sphereRadius * .78 * .62 > maxTextWidth) {
      count.setAttribute('textLength', maxTextWidth.toFixed(1));
      count.setAttribute('lengthAdjust', 'spacingAndGlyphs');
    }
    count.appendChild(svgElement('tspan', {
      class: 'hero-center-count-value',
      'data-count': metrics.total
    }, metrics.total));
    const capacity = svgElement('text', {
        class: 'hero-center-kva',
        x: centerX,
        y: '320',
        'text-anchor': 'middle',
        fill: 'var(--text-dim)',
        'font-size': (sphereRadius * .16).toFixed(1)
      });
    const formattedCapacity = Yitran.config.formatNumber(metrics.totalKva);
    if ((formattedCapacity.length + labels().common.kva.length + 1) *
        sphereRadius * .16 * .7 > maxTextWidth) {
      capacity.setAttribute('textLength', maxTextWidth.toFixed(1));
      capacity.setAttribute('lengthAdjust', 'spacingAndGlyphs');
    }
    capacity.append(
      svgElement('tspan', {
        class: 'hero-center-kva-value',
        'data-count': metrics.totalKva
      }, formattedCapacity),
      svgElement('tspan', {}, ' ' + labels().common.kva)
    );
    sphere.append(
      count,
      svgElement('text', {
        class: 'hero-center-title',
        x: centerX,
        y: '294',
        'text-anchor': 'middle',
        fill: 'var(--text)',
        'font-size': (sphereRadius * .2).toFixed(1),
        'font-weight': '700',
        'letter-spacing': '1'
      }, labels().hero.totalDts),
      capacity,
      svgElement('text', {
        class: 'hero-center-capacity',
        x: centerX,
        y: '338',
        'text-anchor': 'middle',
        fill: 'var(--text-dim)',
        'font-size': (sphereRadius * .1).toFixed(1)
      }, labels().hero.totalCapacity)
    );
    svg.appendChild(sphere);
  }

  function calloutAnchor(group) {
    const preferred = { I: 245, N: -35, D: 45 }[group.key];
    return pointAt(nearestBandAngle(group, preferred), centerRx, centerRy);
  }

  function leaderPath(group, anchor) {
    const routes = {
      I: { start: { x: 206, y: 56 }, elbow: { x: 248, y: 56 } },
      N: { start: { x: 654, y: 56 }, elbow: { x: 614, y: 56 } },
      D: { start: { x: 654, y: 450 }, elbow: { x: 620, y: 450 } }
    };
    const route = routes[group.key];
    return 'M' + coordinate(route.start) + ' L' + coordinate(route.elbow) +
      ' L' + coordinate(anchor);
  }

  function addCallout(layer, group) {
    const anchor = calloutAnchor(group);
    const isInstalled = group.key === 'I';
    const isDuplicate = group.key === 'D';
    const x = isInstalled ? 20 : 840;
    const titleY = isDuplicate ? 502 : 24;
    const alignment = isInstalled ? 'start' : 'end';
    const title = svgElement('text', {
      class: 'hero-callout-title hero-callout-' + group.key.toLowerCase(),
      'data-status-key': group.key,
      x: x,
      y: titleY,
      'text-anchor': alignment,
      fill: group.color,
      'font-size': '24',
      'font-weight': '700',
      filter: 'url(#hero-soft-glow)'
    });
    title.append(
      svgElement('tspan', {
        class: 'hero-callout-count',
        'data-status-key': group.key,
        'data-count': group.count
      }, group.count),
      svgElement('tspan', { class: 'hero-callout-label' }, ' ' + group.label)
    );
    const detailTemplate = isInstalled
      ? labels().hero.activeDetail
      : isDuplicate ? labels().hero.duplicateDetail : labels().hero.pendingDetail;
    const detail = Yitran.config.formatLabel(detailTemplate, {
      percent: group.percent,
      capacity: Yitran.config.formatNumber(group.capacity)
    });

    layer.appendChild(svgElement('path', {
      class: 'hero-leader hero-leader-' + group.key.toLowerCase(),
      'data-status-key': group.key,
      d: leaderPath(group, anchor),
      pathLength: '1',
      fill: 'none',
      stroke: group.color,
      'stroke-opacity': '.82',
      'stroke-width': '1.5',
      filter: 'url(#hero-soft-glow)'
    }));
    layer.appendChild(svgElement('circle', {
      class: 'hero-leader-dot',
      'data-status-key': group.key,
      cx: anchor.x.toFixed(1),
      cy: anchor.y.toFixed(1),
      r: '4',
      fill: group.color,
      stroke: 'var(--text)',
      'stroke-width': '1',
      filter: 'url(#hero-glow)'
    }));
    layer.append(
      title,
      svgElement('text', {
        class: 'hero-callout-detail',
        'data-status-key': group.key,
        x: x,
        y: titleY + 20,
        'text-anchor': alignment,
        fill: group.color,
        'font-size': '14',
        filter: 'url(#hero-soft-glow)'
      }, detail)
    );
  }

  function heroSummary(metrics) {
    const statuses = metrics.statusGroups.map(function (group) {
      return group.label + ' ' + Yitran.config.formatNumber(group.count);
    }).join('; ');
    return labels().hero.accessibleName + '. ' +
      labels().hero.totalDts + ': ' + Yitran.config.formatNumber(metrics.total) + '. ' +
      statuses + '. ' + labels().hero.totalCapacity + ': ' +
      Yitran.config.formatNumber(metrics.totalKva) + ' ' + labels().common.kva + '.';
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
    const order = { N: 0, D: 1, I: 2 };
    const activeGroups = groups.filter(function (group) {
      return group.count > 0;
    }).sort(function (first, second) {
      return order[first.key] - order[second.key];
    });
    const gap = activeGroups.length > 1 ? 7 : 0;
    const availableSpan = Math.max(0, 360 - gap * activeGroups.length);
    const minimumSpan = 34;
    const remainingSpan = Math.max(0, availableSpan - minimumSpan * activeGroups.length);
    const activeCount = activeGroups.reduce(function (sum, group) {
      return sum + group.count;
    }, 0);
    let angle = -90;
    activeGroups.forEach(function (group) {
      group.span = minimumSpan + remainingSpan * group.count / activeCount;
      group.start = angle;
      group.end = angle + group.span;
      group.fragments = splitBand(group);
      angle = group.end + gap;
    });

    const svg = svgElement('svg', {
      viewBox: '0 0 860 540',
      width: '100%',
      height: '100%',
      preserveAspectRatio: 'xMidYMid meet',
      role: 'img',
      'aria-label': heroSummary(metrics)
    });
    createDefinitions(svg, activeGroups);
    addOrbit(svg, 180, 360, 'hero-orbit hero-orbit-back');

    activeGroups.forEach(function (group) {
      group.fragments.filter(function (fragment) {
        return fragment.isBack;
      }).forEach(function (fragment) {
        addBandFragment(svg, group, fragment);
      });
    });
    addSphere(svg, metrics);
    activeGroups.forEach(function (group) {
      group.fragments.filter(function (fragment) {
        return !fragment.isBack;
      }).forEach(function (fragment) {
        addBandFragment(svg, group, fragment);
      });
    });
    addOrbit(svg, 0, 180, 'hero-orbit hero-orbit-front');
    const pulseState = { remaining: 40 };
    activeGroups.forEach(function (group) {
      addNetwork(svg, group, pulseState);
    });
    activeGroups.forEach(function (group) {
      addCallout(svg, group);
    });
    document.getElementById('hero-body').replaceChildren(svg);
  }

  Yitran.render = Yitran.render || {};
  Yitran.render.hero = renderHero;
})(window);
