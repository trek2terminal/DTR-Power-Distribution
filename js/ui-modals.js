/* Builds accessible upload and sub-division dialogs and manages their interactions. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  const svgNamespace = 'http://www.w3.org/2000/svg';
  let handlers = {};

  function byId(id) {
    return document.getElementById(id);
  }

  function makeElement(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function makeLogo() {
    const logo = makeElement('div', 'logo upload-logo');
    const svg = document.createElementNS(svgNamespace, 'svg');
    svg.setAttribute('width', '34');
    svg.setAttribute('height', '34');
    svg.setAttribute('viewBox', '0 0 40 40');
    svg.setAttribute('aria-hidden', 'true');

    [
      { tag: 'circle', attributes: { cx: '20', cy: '20', r: '17', fill: 'none', stroke: '#ff8a2a', 'stroke-width': '3' } },
      { tag: 'circle', attributes: { cx: '20', cy: '20', r: '9', fill: 'none', stroke: '#3ad0ff', 'stroke-width': '3' } },
      { tag: 'circle', attributes: { cx: '20', cy: '20', r: '3.5', fill: '#fff' } }
    ].forEach(function (shape) {
      const circle = document.createElementNS(svgNamespace, shape.tag);
      Object.keys(shape.attributes).forEach(function (name) {
        circle.setAttribute(name, shape.attributes[name]);
      });
      svg.appendChild(circle);
    });
    logo.append(svg, document.createTextNode('YITRAN'));
    return logo;
  }

  function buildUploadDialog() {
    const dialog = makeElement('div', 'p md upload-dialog');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'upload-heading');
    dialog.append(
      makeLogo(),
      makeElement('h2', '', 'POWER DISTRIBUTION OVERVIEW')
    );
    dialog.lastChild.id = 'upload-heading';
    dialog.appendChild(makeElement('div', 'm upload-description',
      'Upload the DCU installation report (.xlsx / .xls / .csv)'));

    const dropZone = makeElement('div', 'dz');
    dropZone.id = 'dz';
    dropZone.tabIndex = 0;
    dropZone.setAttribute('role', 'button');
    dropZone.setAttribute('aria-label', 'Choose or drop an Excel or CSV report');
    dropZone.appendChild(makeElement('span', 'dz-prompt', 'Click or drop the Excel file here'));

    const fileInfo = makeElement('div', 'upload-file-info');
    const fileName = makeElement('span', 'file-name');
    fileName.id = 'file-name';
    fileName.hidden = true;
    const spinner = makeElement('span', 'spinner');
    spinner.id = 'parse-spinner';
    spinner.hidden = true;
    spinner.setAttribute('role', 'status');
    spinner.setAttribute('aria-label', 'Parsing report');
    fileInfo.append(fileName, spinner);

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.id = 'fi';
    fileInput.accept = '.xlsx,.xls,.csv';
    fileInput.hidden = true;

    const error = makeElement('div', 'er');
    error.id = 'er';
    error.hidden = true;
    error.setAttribute('role', 'alert');
    error.setAttribute('aria-live', 'assertive');
    dialog.append(dropZone, fileInfo, fileInput, error);
    return dialog;
  }

  function setUploadStatus(fileName, busy) {
    const name = byId('file-name');
    const spinner = byId('parse-spinner');
    const dropZone = byId('dz');
    const prompt = dropZone && dropZone.querySelector('.dz-prompt');
    if (name) {
      name.textContent = fileName || '';
      name.hidden = !fileName;
    }
    if (spinner) spinner.hidden = !busy;
    if (dropZone) {
      dropZone.classList.toggle('loading', busy);
      if (prompt) prompt.textContent = busy ? 'Parsing report…' : 'Click or drop the Excel file here';
    }
  }

  function submitFile(file) {
    if (!file || !handlers.onFile) return;
    setUploadStatus(file.name, true);
    handlers.onFile(file);
  }

  function bindUpload() {
    const dropZone = byId('dz');
    const fileInput = byId('fi');
    if (!dropZone || !fileInput) return;

    dropZone.addEventListener('click', function () { fileInput.click(); });
    dropZone.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        fileInput.click();
      }
    });
    fileInput.addEventListener('change', function () {
      const file = fileInput.files[0];
      fileInput.value = '';
      submitFile(file);
    });
    dropZone.addEventListener('dragover', function (event) {
      event.preventDefault();
      dropZone.classList.add('on');
    });
    dropZone.addEventListener('dragleave', function () {
      dropZone.classList.remove('on');
    });
    dropZone.addEventListener('drop', function (event) {
      event.preventDefault();
      dropZone.classList.remove('on');
      submitFile(event.dataTransfer.files[0]);
    });
  }

  function showUpload() {
    const overlay = byId('ov');
    overlay.replaceChildren(buildUploadDialog());
    overlay.style.display = 'flex';
    bindUpload();
    byId('dz').focus();
  }

  function showError(message) {
    const error = byId('er');
    if (!error) return;
    error.textContent = message;
    error.hidden = !message;
    if (message) setUploadStatus(byId('file-name') && byId('file-name').textContent, false);
  }

  function subdivisionCounts(records) {
    const groups = new Map();
    records.forEach(function (record) {
      const subdivision = Yitran.config.normaliseSubdivision(record.sd);
      if (!subdivision) return;
      let group = groups.get(subdivision);
      if (!group) {
        group = { name: subdivision, count: 0, installed: 0 };
        groups.set(subdivision, group);
      }
      group.count++;
      if (record.done) group.installed++;
    });
    return Array.from(groups.values()).sort(function (first, second) {
      return Yitran.config.compareSubdivisions(first.name, second.name);
    });
  }

  function makeSubdivisionButton(group, onChoose) {
    const button = makeElement('button', 'sd-option');
    button.type = 'button';
    button.setAttribute('aria-label', group.name + ', ' + group.count + ' DTs, ' +
      (group.count ? (group.installed / group.count * 100).toFixed(1) : '0.0') + '% installed');
    button.appendChild(makeElement('span', 'sd-name', group.name));
    button.appendChild(makeElement('small', 'sd-summary',
      group.count + ' DTs · ' + (group.count ? (group.installed / group.count * 100).toFixed(1) : '0.0') +
      '% installed'));

    const progress = makeElement('span', 'sd-progress');
    progress.setAttribute('role', 'progressbar');
    progress.setAttribute('aria-valuemin', '0');
    progress.setAttribute('aria-valuemax', '100');
    progress.setAttribute('aria-valuenow',
      String(group.count ? group.installed / group.count * 100 : 0));
    const fill = makeElement('span', 'sd-progress-fill');
    fill.style.width = (group.count ? group.installed / group.count * 100 : 0) + '%';
    progress.appendChild(fill);
    button.appendChild(progress);
    button.addEventListener('click', function () { onChoose(group.name); });
    return button;
  }

  function showSubdivision(records, onChoose) {
    const overlay = byId('ov');
    const dialog = makeElement('div', 'p md subdivision-dialog');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'subdivision-heading');
    const heading = makeElement('h2', '', 'SELECT SUB-DIVISION');
    heading.id = 'subdivision-heading';
    dialog.append(
      heading,
      makeElement('div', 'm subdivision-count',
        records.length + ' records found. Choose a sub-division to continue.')
    );

    const groups = subdivisionCounts(records);
    const grid = makeElement('div', 'sd');
    groups.forEach(function (group) {
      grid.appendChild(makeSubdivisionButton(group, function (subdivision) {
        overlay.style.display = 'none';
        onChoose(subdivision);
      }));
    });
    if (!groups.length) {
      grid.appendChild(makeElement('div', 'm sd-empty', 'No sub-divisions were found.'));
    }

    const footer = makeElement('div', 'modal-footer');
    const uploadLink = makeElement('a', 'modal-link', 'UPLOAD NEW FILE');
    uploadLink.href = '#';
    uploadLink.addEventListener('click', function (event) {
      event.preventDefault();
      showUpload();
    });
    footer.appendChild(uploadLink);
    dialog.append(grid, footer);
    overlay.replaceChildren(dialog);
    overlay.style.display = 'flex';
    const firstButton = grid.querySelector('button');
    if (firstButton) firstButton.focus();
  }

  function bindKeyboard() {
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      const overlay = byId('ov');
      const dashboard = byId('dashboard');
      if (!overlay || !dashboard || dashboard.hidden || !overlay.querySelector('.sd')) return;
      overlay.style.display = 'none';
      const trigger = document.querySelector('[data-action="change-subdivision"]');
      if (trigger) trigger.focus();
    });
  }

  function init(options) {
    handlers = options || {};
    bindKeyboard();
    showUpload();
  }

  function hide() {
    const overlay = byId('ov');
    if (overlay) overlay.style.display = 'none';
  }

  Yitran.uiModals = {
    init: init,
    showError: showError,
    showSubdivision: showSubdivision,
    showUpload: showUpload,
    hide: hide
  };
})(window);
