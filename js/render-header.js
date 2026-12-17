/* Updates the static dashboard header and KPI values. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};

  function setText(id, value) {
    document.getElementById(id).textContent = String(value);
  }

  function renderHeader(metrics) {
    setText('header-subdivision', metrics.shortSubDivision);
    setText('header-subdivision-suffix',
      metrics.shortSubDivision + ' ' + Yitran.config.LABELS.header.subdivisionSuffix);
    setText('header-date-label', metrics.dateLabel);
    setText('footer-date-label', metrics.footerDateLabel);
    setText('header-date', metrics.dataAsOf);
    setText('footer-date', metrics.dataAsOf);
    setText('header-installation-rate', metrics.pct.installed);
    setText('kpi-total', metrics.total);
    setText('kpi-installed', metrics.installed);
    setText('kpi-installed-pct', metrics.pct.installed);
    setText('kpi-not-installed', metrics.notInstalled);
    setText('kpi-not-installed-pct', metrics.pct.notInstalled);
    setText('kpi-duplicates', metrics.duplicates);
    setText('kpi-duplicates-pct', metrics.pct.duplicates);
    setText('kpi-capacity', Yitran.config.formatNumber(metrics.installedKva));

    const warningChip = document.getElementById('quality-warning-chip');
    const warnings = metrics.warnings;
    if (!warnings.messages.length) {
      warningChip.hidden = true;
      warningChip.removeAttribute('data-motion-tooltip');
      warningChip.removeAttribute('title');
      return;
    }

    warningChip.hidden = false;
    warningChip.textContent = 'DATA QUALITY • ' + warnings.messages.length;
    warningChip.dataset.motionTooltip = warnings.messages.concat(warnings.details).join('\n');
    warningChip.setAttribute('aria-label', warnings.messages.join('. '));
    warningChip.setAttribute('aria-describedby', 'motion-tooltip');
    if (!warningChip.dataset.clickTooltipBound) {
      warningChip.addEventListener('click', function (event) {
        warningChip.dispatchEvent(new root.PointerEvent('pointerover', {
          bubbles: true,
          clientX: event.clientX,
          clientY: event.clientY,
          pointerType: 'mouse'
        }));
      });
      warningChip.dataset.clickTooltipBound = 'true';
    }
  }

  Yitran.render = Yitran.render || {};
  Yitran.render.header = renderHeader;
})(window);
