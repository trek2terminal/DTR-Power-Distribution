/* Connects upload, subdivision selection, aggregation, and dashboard rendering. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  let records = [];

  function renderAll(metrics) {
    Yitran.render.header(metrics);
    Yitran.render.left(metrics);
    Yitran.render.hero(metrics);
    Yitran.render.right(metrics);
    Yitran.render.bottom(metrics);
  }

  function chooseSubdivision(subdivision) {
    const metrics = Yitran.aggregate.compute(records, subdivision);
    renderAll(metrics);
    document.getElementById('dashboard').hidden = false;
  }

  function openSubdivisionPicker() {
    Yitran.uiModals.showSubdivision(records, chooseSubdivision);
  }

  function handleFile(file) {
    Yitran.uiModals.showError('');
    Yitran.parser.parseFile(file).then(function (parsedRecords) {
      records = parsedRecords;
      openSubdivisionPicker();
    }).catch(function (error) {
      Yitran.uiModals.showError(String(error.message || error));
    });
  }

  function bindDashboardActions() {
    document.addEventListener('click', function (event) {
      const button = event.target.closest('[data-action="change-subdivision"]');
      if (button) openSubdivisionPicker();
    });
  }

  function applyStaticLabels() {
    const labels = Yitran.config.LABELS;
    document.querySelectorAll('[data-label],[data-label-alt]').forEach(function (element) {
      const attribute = element.hasAttribute('data-label-alt') ? 'alt' : null;
      const path = element.getAttribute(attribute ? 'data-label-alt' : 'data-label');
      const label = path.split('.').reduce(function (value, key) {
        return value && value[key];
      }, labels);
      if (typeof label !== 'string') {
        throw new Error('Unknown dashboard label: ' + path);
      }
      if (attribute) element.setAttribute(attribute, label);
      else element.textContent = label;
    });
  }

  applyStaticLabels();
  Yitran.uiModals.init({ onFile: handleFile });
  bindDashboardActions();
})(window);
