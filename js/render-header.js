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
  }

  Yitran.render = Yitran.render || {};
  Yitran.render.header = renderHeader;
})(window);
