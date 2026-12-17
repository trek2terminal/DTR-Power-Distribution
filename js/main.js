/* Connects upload, subdivision selection, aggregation, and dashboard rendering. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  let records = [];
  let parsedReport = null;
  let currentMetrics = null;

  function setScreen(screen) {
    document.documentElement.dataset.screen = screen;
    document.body.dataset.screen = screen;
  }

  function renderAll(metrics) {
    Yitran.render.header(metrics);
    Yitran.render.left(metrics);
    Yitran.render.hero(metrics);
    Yitran.render.right(metrics);
    Yitran.render.bottom(metrics);
    Yitran.fit.run();
  }

  function chooseSubdivision(subdivision) {
    const metrics = Yitran.aggregate.compute(
      records,
      subdivision,
      parsedReport && parsedReport.meta
    );
    metrics.reportMeta = parsedReport && parsedReport.meta;
    const previousMetrics = currentMetrics;
    const mountDashboard = function () {
      setScreen('dashboard');
      renderAll(metrics);
      document.getElementById('dashboard').hidden = false;
      document.getElementById('landing').hidden = true;
      Yitran.fit.run();
    };
    currentMetrics = metrics;
    Yitran.motion.transitionToDashboard(mountDashboard, previousMetrics, metrics);
  }

  function openSubdivisionPicker() {
    Yitran.uiModals.showSubdivision(parsedReport, chooseSubdivision);
  }

  function handleFile(file) {
    Yitran.uiModals.showError('');
    Yitran.parser.parseFile(file).then(function (parsed) {
      return Yitran.uiModals.completeUpload().then(function () {
        parsedReport = parsed;
        records = parsed.records;
        openSubdivisionPicker();
      });
    }).catch(function (error) {
      Yitran.uiModals.showError(String(error.message || error));
    });
  }

  function bindDashboardActions() {
    document.addEventListener('click', function (event) {
      const button = event.target.closest('[data-action]');
      if (!button || !button.closest('#dashboard')) return;
      if (button.dataset.action === 'change-subdivision') {
        openSubdivisionPicker();
      } else if (button.dataset.action === 'upload-file') {
        document.getElementById('landing-file-input').click();
      }
    });
  }

  function bindLandingActions() {
    const landing = document.getElementById('landing');
    const dropZone = document.getElementById('landing-dropzone');
    const fileInput = document.getElementById('landing-file-input');
    const openFilePicker = function () { fileInput.click(); };

    landing.querySelectorAll('[data-action="upload-file"]').forEach(function (button) {
      button.addEventListener('click', openFilePicker);
    });

    fileInput.addEventListener('change', function () {
      const file = fileInput.files[0];
      fileInput.value = '';
      if (file) Yitran.uiModals.showUpload(file);
    });

    dropZone.addEventListener('click', function () {
      openFilePicker();
    });
    dropZone.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openFilePicker();
      }
    });
    dropZone.addEventListener('dragover', function (event) {
      event.preventDefault();
      dropZone.classList.add('is-dragging');
    });
    dropZone.addEventListener('dragleave', function (event) {
      if (!dropZone.contains(event.relatedTarget)) {
        dropZone.classList.remove('is-dragging');
      }
    });
    dropZone.addEventListener('drop', function (event) {
      event.preventDefault();
      dropZone.classList.remove('is-dragging');
      const file = event.dataTransfer.files[0];
      if (file) Yitran.uiModals.showUpload(file);
    });
  }

  function applyStaticLabels() {
    const labels = Yitran.config.LABELS;
    function resolveLabel(path) {
      const label = path.split('.').reduce(function (value, key) {
        return value && value[key];
      }, labels);
      if (typeof label !== 'string') {
        throw new Error('Unknown dashboard label: ' + path);
      }
      return label;
    }

    document.querySelectorAll('[data-label]').forEach(function (element) {
      element.textContent = resolveLabel(element.getAttribute('data-label'));
    });
    [
      ['data-label-alt', 'alt'],
      ['data-label-aria', 'aria-label'],
      ['data-label-title', 'title']
    ].forEach(function (attributes) {
      document.querySelectorAll('[' + attributes[0] + ']').forEach(function (element) {
        element.setAttribute(attributes[1],
          resolveLabel(element.getAttribute(attributes[0])));
      });
    });
  }

  setScreen('landing');
  applyStaticLabels();
  Yitran.uiModals.init({ onFile: handleFile, showUploadOnInit: false });
  bindLandingActions();
  bindDashboardActions();
})(window);
