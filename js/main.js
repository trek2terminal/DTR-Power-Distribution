/* Connects upload, subdivision selection, aggregation, and dashboard rendering. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  Yitran.ui = Yitran.ui || {};
  let records = [];
  let parsedReport = null;
  let currentMetrics = null;
  let entriesRendererLoad = null;
  let isDemoSession = false;

  function openEntries(metrics, trigger) {
    if (Yitran.ui.openEntries !== openEntries) {
      Yitran.ui.openEntries(metrics, trigger);
      return;
    }

    if (!entriesRendererLoad) {
      entriesRendererLoad = new Promise(function (resolve, reject) {
        const script = document.createElement('script');
        script.src = 'js/render-entries.js?v=3';
        script.onload = function () {
          if (Yitran.ui.openEntries !== openEntries) {
            resolve();
          } else {
            entriesRendererLoad = null;
            reject(new Error('The All Entries renderer did not initialize.'));
          }
        };
        script.onerror = function () {
          entriesRendererLoad = null;
          reject(new Error('Unable to load the All Entries renderer.'));
        };
        document.head.appendChild(script);
      });
    }

    entriesRendererLoad.then(function () {
      Yitran.ui.openEntries(metrics, trigger);
    }).catch(function (error) {
      Yitran.uiModals.showToast(
        'Unable to open All Entries: ' + String(error.message || error),
        'red'
      );
    });
  }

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
    isDemoSession = false;
    document.getElementById('dashboard-back-landing').hidden = true;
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

  function startDemo(button) {
    if (button.disabled) return;
    const originalLabel = button.textContent;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.querySelector('span').textContent = Yitran.config.LABELS.landing.demoLoading;
    Yitran.motion.setEnabled(false, false);
    isDemoSession = true;

    fetch('assets/demo-report.csv?v=1', { cache: 'no-store' })
      .then(function (response) {
        if (!response.ok) throw new Error(Yitran.config.LABELS.landing.demoLoadError);
        return response.text();
      })
      .then(function (text) {
        const file = new File([text], 'Yitran-Demo-Report.csv', {
          type: 'text/csv',
          lastModified: Date.now()
        });
        return Yitran.parser.parseFile(file);
      })
      .then(function (parsed) {
        parsedReport = parsed;
        records = parsed.records;
        const preferred = 'AGARTALA SECTOR';
        const subdivision = parsed.subDivisions.indexOf(preferred) !== -1
          ? preferred
          : parsed.subDivisions[0];
        if (!subdivision) throw new Error(Yitran.config.LABELS.landing.demoLoadError);
        document.getElementById('dashboard-back-landing').hidden = false;
        chooseSubdivision(subdivision);
      })
      .catch(function (error) {
        Yitran.uiModals.showToast(
          String(error.message || Yitran.config.LABELS.landing.demoLoadError),
          'red'
        );
        button.disabled = false;
        button.removeAttribute('aria-busy');
        button.querySelector('span').textContent = originalLabel;
        Yitran.motion.setEnabled(true, false);
        isDemoSession = false;
      });
  }

  function goBackToLanding() {
    Yitran.uiModals.hide();
    Yitran.motion.setEnabled(true, false);
    isDemoSession = false;
    document.getElementById('dashboard-back-landing').hidden = true;
    document.getElementById('dashboard').hidden = true;
    document.getElementById('landing').hidden = false;
    setScreen('landing');
    records = [];
    parsedReport = null;
    currentMetrics = null;

    const demoButton = document.querySelector('[data-action="view-demo"]');
    if (demoButton) {
      demoButton.disabled = false;
      demoButton.removeAttribute('aria-busy');
      demoButton.querySelector('span').textContent =
        Yitran.config.LABELS.landing.viewDemo;
    }
    Yitran.fit.run();
  }

  function bindDashboardActions() {
    document.addEventListener('click', function (event) {
      const button = event.target.closest('[data-action]');
      if (!button || !button.closest('#dashboard')) return;
      if (button.dataset.action === 'change-subdivision') {
        openSubdivisionPicker();
      } else if (button.dataset.action === 'upload-file') {
        document.getElementById('landing-file-input').click();
      } else if (button.dataset.action === 'back-to-landing') {
        goBackToLanding();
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

    const browseButton = landing.querySelector('[data-action="browse-file"]');
    if (browseButton) {
      browseButton.addEventListener('click', function (event) {
        event.stopPropagation();
        openFilePicker();
      });
    }

    const demoButton = landing.querySelector('[data-action="view-demo"]');
    if (demoButton) {
      demoButton.addEventListener('click', function (event) {
        event.stopPropagation();
        startDemo(demoButton);
      });
    }

    fileInput.addEventListener('change', function () {
      const file = fileInput.files[0];
      fileInput.value = '';
      if (file) Yitran.uiModals.showUpload(file);
    });

    dropZone.addEventListener('click', function () {
      openFilePicker();
    });
    dropZone.addEventListener('keydown', function (event) {
      if (event.target !== dropZone) return;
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
  Yitran.ui.openEntries = openEntries;
  applyStaticLabels();
  Yitran.uiModals.init({ onFile: handleFile, showUploadOnInit: false });
  bindLandingActions();
  bindDashboardActions();
})(window);
