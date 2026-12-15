/* Builds accessible upload and sub-division dialogs and manages their interactions. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  let handlers = {};

  function labels() {
    return Yitran.config.LABELS;
  }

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
    const image = document.createElement('img');
    image.src = 'assets/yitran-dark.png';
    image.alt = labels().common.logoAlt;
    logo.appendChild(image);
    return logo;
  }

  function buildUploadDialog() {
    const dialog = makeElement('div', 'p md');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'upload-heading');
    dialog.append(
      makeLogo(),
      makeElement('h2', '', labels().header.title)
    );
    dialog.lastChild.id = 'upload-heading';
    dialog.appendChild(makeElement('div', 'm upload-description',
      labels().modal.uploadDescription));

    const dropZone = makeElement('div', 'dz');
    dropZone.id = 'dz';
    dropZone.tabIndex = 0;
    dropZone.setAttribute('role', 'button');
    dropZone.setAttribute('aria-label', labels().modal.chooseFile);
    dropZone.appendChild(makeElement('span', 'dz-prompt', labels().modal.filePrompt));

    const fileInfo = makeElement('div', 'upload-file-info');
    const fileName = makeElement('span', 'file-name');
    fileName.id = 'file-name';
    fileName.hidden = true;
    const spinner = makeElement('span', 'spinner');
    spinner.id = 'parse-spinner';
    spinner.hidden = true;
    spinner.setAttribute('role', 'status');
    spinner.setAttribute('aria-label', labels().modal.parsingReport);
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
      if (prompt) {
        prompt.textContent = busy ? labels().modal.parsing : labels().modal.filePrompt;
      }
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

  function showUpload(file, openPicker) {
    const overlay = byId('ov');
    overlay.replaceChildren(buildUploadDialog());
    overlay.hidden = false;
    overlay.style.display = 'flex';
    bindUpload();
    if (file) submitFile(file);
    else {
      byId('dz').focus();
      if (openPicker) byId('fi').click();
    }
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
    const percent = group.count ? (group.installed / group.count * 100).toFixed(1) : '0.0';
    button.setAttribute('aria-label', Yitran.config.formatLabel(
      labels().modal.subdivisionOption,
      { name: group.name, count: group.count, percent: percent }
    ));
    button.appendChild(makeElement('span', 'sd-name', group.name));
    button.appendChild(makeElement('small', 'sd-summary',
      Yitran.config.formatLabel(labels().modal.subdivisionSummary, {
        count: group.count,
        percent: percent
      })));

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
    const heading = makeElement('h2', '', labels().modal.selectSubdivision);
    heading.id = 'subdivision-heading';
    dialog.append(
      heading,
      makeElement('div', 'm subdivision-count',
        Yitran.config.formatLabel(labels().modal.subdivisionCount, { count: records.length }))
    );

    const groups = subdivisionCounts(records);
    const grid = makeElement('div', 'sd');
    groups.forEach(function (group) {
      grid.appendChild(makeSubdivisionButton(group, function (subdivision) {
        overlay.style.display = 'none';
        overlay.hidden = true;
        onChoose(subdivision);
      }));
    });
    if (!groups.length) {
      grid.appendChild(makeElement('div', 'm sd-empty', labels().modal.noSubdivisions));
    }

    const footer = makeElement('div', 'modal-footer');
    const uploadLink = makeElement('a', 'modal-link', labels().modal.uploadNewFile);
    uploadLink.href = '#';
    uploadLink.addEventListener('click', function (event) {
      event.preventDefault();
      showUpload(null, true);
    });
    footer.appendChild(uploadLink);
    dialog.append(grid, footer);
    overlay.replaceChildren(dialog);
    overlay.hidden = false;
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
      overlay.hidden = true;
      const trigger = document.querySelector('[data-action="change-subdivision"]');
      if (trigger) trigger.focus();
    });
  }

  function init(options) {
    handlers = options || {};
    bindKeyboard();
    if (handlers.showUploadOnInit !== false) showUpload();
  }

  function hide() {
    const overlay = byId('ov');
    if (overlay) {
      overlay.style.display = 'none';
      overlay.hidden = true;
    }
  }

  Yitran.uiModals = {
    init: init,
    showError: showError,
    showSubdivision: showSubdivision,
    showUpload: showUpload,
    hide: hide
  };
})(window);
