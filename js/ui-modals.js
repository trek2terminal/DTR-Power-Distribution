/* Builds shared upload and subdivision modals and manages their focus and actions. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  let handlers = {};
  let previousFocus = null;
  let toastTimer = null;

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
    const template = byId('logo-template');
    if (!template || !template.content.firstElementChild) {
      throw new Error('Logo template is missing.');
    }
    return template.content.firstElementChild.cloneNode(true);
  }

  function mountPageLogos() {
    document.querySelectorAll('.logo-slot').forEach(function (slot) {
      slot.replaceChildren(makeLogo());
    });
  }

  function makeCloseButton() {
    const button = makeElement('button', 'btn btn-icon btn-ghost modal-close', '×');
    button.type = 'button';
    button.setAttribute('aria-label', labels().modal.closeDialog);
    return button;
  }

  function makeHeader(title, headingId, includeLogo) {
    const header = makeElement('header', 'modal-header');
    if (includeLogo) header.appendChild(makeLogo());
    const heading = makeElement('h2', 'card-title', title);
    heading.setAttribute('data-fit', '');
    heading.id = headingId;
    header.append(heading, makeCloseButton());
    return header;
  }

  function addLiveBorder(dialog) {
    const border = makeElement('span', 'card-live-border');
    border.setAttribute('aria-hidden', 'true');
    dialog.appendChild(border);
  }

  function makeUploadDialog() {
    const dialog = makeElement('section', 'modal card card-live upload-modal');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'upload-heading');
    addLiveBorder(dialog);
    dialog.appendChild(makeHeader(labels().header.title, 'upload-heading', true));

    const body = makeElement('div', 'modal-body');
    body.appendChild(makeElement('p', 'upload-description',
      labels().modal.uploadDescription));

    const dropZone = makeElement('div', 'dropzone upload-dropzone');
    dropZone.id = 'dz';
    dropZone.tabIndex = 0;
    dropZone.setAttribute('role', 'button');
    dropZone.setAttribute('aria-label', labels().modal.chooseFile);
    dropZone.append(
      makeElement('span', 'dropzone-icon', '↑'),
      makeElement('span', 'dropzone-prompt dz-prompt', labels().modal.filePrompt)
    );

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

    const progress = makeElement('div', 'upload-progress');
    progress.id = 'upload-progress';
    progress.hidden = true;
    progress.setAttribute('role', 'progressbar');
    progress.setAttribute('aria-label', labels().modal.parsingReport);
    progress.setAttribute('aria-valuemin', '0');
    progress.setAttribute('aria-valuemax', '100');
    const progressFill = makeElement('span', 'upload-progress-fill');
    progress.appendChild(progressFill);
    const success = makeElement('span', 'upload-success', '✓');
    success.id = 'upload-success';
    success.hidden = true;
    success.setAttribute('aria-hidden', 'true');

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.id = 'fi';
    fileInput.accept = '.xlsx,.xls,.csv';
    fileInput.hidden = true;

    const error = makeElement('div', 'modal-error');
    error.id = 'er';
    error.hidden = true;
    error.setAttribute('role', 'alert');
    error.setAttribute('aria-live', 'assertive');
    body.append(dropZone, fileInfo, progress, success, fileInput, error);

    const footer = makeElement('footer', 'modal-footer');
    footer.appendChild(makeElement('span', 'chip chip-green', labels().landing.browserOnly));
    const cancel = makeElement('button', 'btn btn-ghost modal-cancel', labels().modal.cancel);
    cancel.type = 'button';
    footer.appendChild(cancel);
    dialog.append(body, footer);
    return dialog;
  }

  function focusPreviousElement() {
    const focusTarget = previousFocus;
    previousFocus = null;
    if (focusTarget && focusTarget.isConnected && !focusTarget.closest('[hidden]')) {
      focusTarget.focus();
    }
  }

  function finishClose(overlay, afterClose, restoreFocus) {
    overlay.hidden = true;
    overlay.classList.remove('is-closing');
    overlay.replaceChildren();
    if (afterClose) afterClose();
    if (restoreFocus !== false) focusPreviousElement();
    else previousFocus = null;
    Yitran.fit.run();
  }

  function closeOverlay(afterClose, restoreFocus) {
    const overlay = byId('ov');
    const dialog = overlay && overlay.querySelector('.modal');
    if (!overlay || !dialog || overlay.classList.contains('is-closing')) return;

    overlay.classList.add('is-closing');
    let closed = false;
    let closeTimer = null;
    const finish = function (event) {
      if (event && (event.target !== dialog || event.animationName !== 'modal-exit')) return;
      if (closed || overlay.querySelector('.modal') !== dialog ||
          !overlay.classList.contains('is-closing')) return;
      closed = true;
      dialog.removeEventListener('animationend', finish);
      if (closeTimer !== null) root.clearTimeout(closeTimer);
      finishClose(overlay, afterClose, restoreFocus);
    };
    dialog.addEventListener('animationend', finish);
    if (root.getComputedStyle(dialog).animationName === 'none') {
      finish();
      return;
    }
    closeTimer = root.setTimeout(finish,
      tokenDurationMilliseconds('--d-modal-exit') + tokenDurationMilliseconds('--d-fast'));
  }

  function openDialog(dialog) {
    const overlay = byId('ov');
    if (overlay.hidden) previousFocus = document.activeElement;
    overlay.classList.remove('is-closing');
    overlay.replaceChildren(dialog);
    overlay.hidden = false;
    Yitran.fit.run();
    dialog.querySelector('.modal-close').addEventListener('click', function () {
      closeOverlay();
    });
    const cancel = dialog.querySelector('.modal-cancel');
    if (cancel) cancel.addEventListener('click', function () { closeOverlay(); });
    return overlay;
  }

  function setUploadStatus(fileName, busy) {
    const name = byId('file-name');
    const spinner = byId('parse-spinner');
    const dropZone = byId('dz');
    const progress = byId('upload-progress');
    const success = byId('upload-success');
    const dialog = dropZone && dropZone.closest('.upload-modal');
    const prompt = dropZone && dropZone.querySelector('.dz-prompt');
    if (name) {
      name.textContent = fileName || '';
      name.hidden = !fileName;
    }
    if (spinner) spinner.hidden = !busy;
    if (progress) progress.hidden = !busy;
    if (progress) {
      progress.setAttribute('aria-busy', busy ? 'true' : 'false');
      progress.removeAttribute('aria-valuenow');
    }
    if (success) success.hidden = true;
    if (dialog) dialog.classList.toggle('is-parsing', busy);
    if (dropZone) {
      dropZone.classList.toggle('is-loading', busy);
      dropZone.classList.remove('is-success');
      dropZone.classList.remove('is-error');
      if (prompt) prompt.textContent = busy ? labels().modal.parsing : labels().modal.filePrompt;
    }
  }

  function completeUpload() {
    const dropZone = byId('dz');
    if (!dropZone) return Promise.resolve();
    const dialog = dropZone.closest('.upload-modal');
    const progress = byId('upload-progress');
    const success = byId('upload-success');
    const spinner = byId('parse-spinner');
    if (dialog) {
      dialog.classList.remove('is-parsing');
      dialog.classList.add('is-success');
    }
    dropZone.classList.remove('is-loading');
    dropZone.classList.add('is-success');
    if (spinner) spinner.hidden = true;
    if (progress) progress.hidden = false;
    if (progress) {
      progress.setAttribute('aria-busy', 'false');
      progress.setAttribute('aria-valuenow', '100');
    }
    if (success) success.hidden = false;
    return new Promise(function (resolve) {
      const delay = Yitran.motion && Yitran.motion.isMotionEnabled()
        ? tokenDurationMilliseconds('--d-upload-success')
        : 0;
      root.setTimeout(resolve, delay);
    });
  }

  function tokenDurationMilliseconds(name) {
    const token = root.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const amount = Number.parseFloat(token);
    if (!Number.isFinite(amount)) throw new Error('Invalid duration token: ' + name);
    return token.slice(-2) === 'ms' ? amount : amount * 1000;
  }

  function showToast(message, variant) {
    const toast = byId('toast');
    if (!toast) return;
    if (toastTimer !== null) root.clearTimeout(toastTimer);
    toast.textContent = message;
    toast.hidden = false;
    toast.classList.remove('is-visible', 'is-red', 'is-green');
    toast.classList.add(variant === 'green' ? 'is-green' : 'is-red');
    void toast.offsetWidth;
    toast.classList.add('is-visible');
    toastTimer = root.setTimeout(function () {
      toast.hidden = true;
      toast.classList.remove('is-visible');
      toastTimer = null;
    }, tokenDurationMilliseconds('--d-toast') + tokenDurationMilliseconds('--d-fast'));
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
      dropZone.classList.add('on', 'is-dragging');
    });
    dropZone.addEventListener('dragleave', function (event) {
      if (!dropZone.contains(event.relatedTarget)) {
        dropZone.classList.remove('on', 'is-dragging');
      }
    });
    dropZone.addEventListener('drop', function (event) {
      event.preventDefault();
      dropZone.classList.remove('on', 'is-dragging');
      submitFile(event.dataTransfer.files[0]);
    });
  }

  function showUpload(file, openPicker) {
    const dialog = makeUploadDialog();
    openDialog(dialog);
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
    if (!message) {
      const dropZone = byId('dz');
      if (dropZone) dropZone.classList.remove('is-error');
      return;
    }
    const name = byId('file-name');
    const dropZone = byId('dz');
    setUploadStatus(name && name.textContent, false);
    if (dropZone) dropZone.classList.add('is-error');
    showToast(message, 'red');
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
      if (record.status === 'installed') group.installed++;
    });
    return Array.from(groups.values()).sort(function (first, second) {
      return Yitran.config.compareSubdivisions(first.name, second.name);
    });
  }

  function makeSubdivisionChoice(group, onChoose) {
    const choice = makeElement('button', 'card choice');
    choice.type = 'button';
    const percent = group.count ? (group.installed / group.count * 100).toFixed(1) : '0.0';
    choice.setAttribute('aria-label', Yitran.config.formatLabel(
      labels().modal.subdivisionOption,
      { name: group.name, count: group.count, percent: percent }
    ));
    choice.setAttribute('aria-pressed', 'false');

    const heading = makeElement('span', 'choice-head');
    heading.append(
      makeElement('span', 'choice-name', group.name),
      makeElement('span', 'chip chip-green choice-check', '✓')
    );
    const summary = makeElement('small', 'choice-meta',
      Yitran.config.formatLabel(labels().modal.subdivisionSummary, {
        count: group.count,
        percent: percent
      }));
    const progress = makeElement('span', 'choice-progress');
    progress.setAttribute('role', 'progressbar');
    progress.setAttribute('aria-valuemin', '0');
    progress.setAttribute('aria-valuemax', '100');
    progress.setAttribute('aria-valuenow',
      String(group.count ? group.installed / group.count * 100 : 0));
    const fill = makeElement('span', 'choice-progress-fill');
    fill.style.setProperty('--choice-progress',
      (group.count ? group.installed / group.count * 100 : 0) + '%');
    progress.appendChild(fill);
    choice.append(heading, summary, progress);
    choice.addEventListener('click', function () {
      choice.setAttribute('aria-pressed', 'true');
      closeOverlay(function () { onChoose(group.name); }, false);
    });
    return choice;
  }

  function showSubdivision(parsed, onChoose) {
    const records = parsed.records;
    const meta = parsed.meta;
    const dialog = makeElement('section', 'modal card card-live subdivision-modal');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'subdivision-heading');
    addLiveBorder(dialog);
    dialog.appendChild(makeHeader(labels().modal.selectSubdivision, 'subdivision-heading', true));

    const body = makeElement('div', 'modal-body');
    const reportSummary = meta.format === 'B'
      ? 'DT-WISE REPORT • ' + meta.sheets.length + ' SHEETS • ' +
        records.length.toLocaleString('en-IN') + ' RECORDS'
      : 'INSTALLATION DETAILS • ' + records.length.toLocaleString('en-IN') + ' RECORDS';
    body.appendChild(makeElement('span', 'chip chip-cyan modal-count', reportSummary));
    const importWarnings = Array.isArray(meta.warnings)
      ? meta.warnings
      : (meta.importWarnings || []);
    if (importWarnings.length) {
      body.appendChild(makeElement('p', 'modal-subtitle', importWarnings.join(' • ')));
    }
    body.appendChild(makeElement('div', 'chip chip-cyan modal-count',
      Yitran.config.formatLabel(labels().modal.subdivisionCount, { count: records.length })));
    body.appendChild(makeElement('p', 'modal-subtitle', labels().modal.subdivisionHint));

    const choices = makeElement('div', 'choice-grid');
    subdivisionCounts(records).forEach(function (group) {
      choices.appendChild(makeSubdivisionChoice(group, onChoose));
    });
    if (!choices.children.length) {
      choices.appendChild(makeElement('p', 'choice-empty',
        labels().modal.noSubdivisions));
    }
    body.appendChild(choices);

    const footer = makeElement('footer', 'modal-footer');
    footer.appendChild(makeElement('span', 'chip chip-green', labels().landing.browserOnly));
    const uploadButton = makeElement('button', 'btn btn-ghost modal-upload-new',
      labels().modal.uploadNewFile);
    uploadButton.type = 'button';
    uploadButton.addEventListener('click', function () { showUpload(null, true); });
    footer.appendChild(uploadButton);
    dialog.append(body, footer);

    const overlay = openDialog(dialog);
    const firstChoice = overlay.querySelector('.choice');
    if (firstChoice) firstChoice.focus();
  }

  function bindKeyboard() {
    document.addEventListener('keydown', function (event) {
      const overlay = byId('ov');
      const dashboard = byId('dashboard');
      const grid = overlay && overlay.querySelector('.choice-grid');
      if (event.key === 'Escape') {
        if (grid && dashboard && !dashboard.hidden) closeOverlay();
        return;
      }
      if (!grid) return;

      const choices = Array.from(grid.querySelectorAll('.choice'));
      if (!choices.length) return;
      const active = document.activeElement.closest('.choice');
      const index = choices.indexOf(active);
      if (event.key === 'Enter' && active) {
        event.preventDefault();
        active.click();
        return;
      }

      const columnCount = Math.max(1,
        root.getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length);
      const deltas = {
        ArrowLeft: -1,
        ArrowRight: 1,
        ArrowUp: -columnCount,
        ArrowDown: columnCount
      };
      if (!Object.prototype.hasOwnProperty.call(deltas, event.key)) return;

      event.preventDefault();
      const delta = deltas[event.key];
      const start = index < 0
        ? (delta < 0 ? choices.length - 1 : 0)
        : index;
      choices[(start + delta + choices.length) % choices.length].focus();
    });
  }

  function bindOverlay() {
    const overlay = byId('ov');
    overlay.addEventListener('click', function (event) {
      const dashboard = byId('dashboard');
      if (event.target === overlay && dashboard && !dashboard.hidden &&
          overlay.querySelector('.choice-grid')) closeOverlay();
    });
  }

  function init(options) {
    handlers = options || {};
    mountPageLogos();
    bindKeyboard();
    bindOverlay();
    if (handlers.showUploadOnInit !== false) showUpload();
  }

  function hide() {
    const overlay = byId('ov');
    if (!overlay) return;
    overlay.classList.remove('is-closing');
    overlay.hidden = true;
    overlay.replaceChildren();
    previousFocus = null;
  }

  Yitran.uiModals = {
    completeUpload: completeUpload,
    init: init,
    showError: showError,
    showToast: showToast,
    showSubdivision: showSubdivision,
    showUpload: showUpload,
    hide: hide
  };
})(window);
