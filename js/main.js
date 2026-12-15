/* Connects upload, subdivision selection, aggregation, and dashboard rendering. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  let records = [];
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
  }

  function chooseSubdivision(subdivision) {
    const metrics = Yitran.aggregate.compute(records, subdivision);
    const previousMetrics = currentMetrics;
    const mountDashboard = function () {
      setScreen('dashboard');
      renderAll(metrics);
      document.getElementById('dashboard').hidden = false;
      document.getElementById('landing').hidden = true;
    };
    currentMetrics = metrics;
    Yitran.motion.transitionToDashboard(mountDashboard, previousMetrics, metrics);
  }

  function openSubdivisionPicker() {
    Yitran.uiModals.showSubdivision(records, chooseSubdivision);
  }

  function handleFile(file) {
    Yitran.uiModals.showError('');
    Yitran.parser.parseFile(file).then(function (parsedRecords) {
      return Yitran.uiModals.completeUpload().then(function () {
        records = parsedRecords;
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
      } else if (button.dataset.action === 'print') {
        root.print();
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
    document.querySelectorAll('[data-label],[data-label-alt],[data-label-aria]').forEach(function (element) {
      const attribute = element.hasAttribute('data-label-alt')
        ? 'alt'
        : element.hasAttribute('data-label-aria') ? 'aria-label' : null;
      const path = element.getAttribute(attribute === 'alt'
        ? 'data-label-alt'
        : attribute === 'aria-label' ? 'data-label-aria' : 'data-label');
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

  setScreen('landing');
  applyStaticLabels();
  Yitran.uiModals.init({ onFile: handleFile, showUploadOnInit: false });
  bindLandingActions();
  bindDashboardActions();
})(window);
