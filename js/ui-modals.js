/* Handles file upload, drag-and-drop, and subdivision selection dialogs. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  let handlers = {};

  function byId(id) {
    return document.getElementById(id);
  }

  function submitFile(file) {
    if (file && handlers.onFile) handlers.onFile(file);
  }

  function bindUpload() {
    const dropZone = byId('dz');
    const fileInput = byId('fi');
    if (!dropZone || !fileInput) return;

    dropZone.addEventListener('click', function () { fileInput.click(); });
    fileInput.addEventListener('change', function () { submitFile(fileInput.files[0]); });
    dropZone.addEventListener('dragover', function (event) {
      event.preventDefault();
      dropZone.classList.add('on');
    });
    dropZone.addEventListener('dragleave', function () { dropZone.classList.remove('on'); });
    dropZone.addEventListener('drop', function (event) {
      event.preventDefault();
      dropZone.classList.remove('on');
      submitFile(event.dataTransfer.files[0]);
    });
  }

  function init(options) {
    handlers = options || {};
    bindUpload();
  }

  function showError(message) {
    const error = byId('er');
    if (error) error.textContent = message;
  }

  function showSubdivision(records, onChoose) {
    const overlay = byId('ov');
    const subdivisions = Array.from(new Set(records.map(function (record) { return record.sd; }))).sort();
    overlay.style.display = 'flex';
    overlay.innerHTML = '<div class="p md"><h2>SELECT SUB-DIVISION</h2><div class="m">' +
      records.length + ' records found. Which sub-division do you want to continue with?</div><div class="sd">' +
      subdivisions.map(function (subdivision) {
        const count = records.filter(function (record) { return record.sd === subdivision; }).length;
        return '<button type="button" data-s="' + subdivision + '">' + subdivision +
          '<small>' + count + ' DTs</small></button>';
      }).join('') + '</div></div>';

    overlay.querySelectorAll('.sd button').forEach(function (button) {
      button.addEventListener('click', function () {
        overlay.style.display = 'none';
        onChoose(button.dataset.s);
      });
    });
  }

  function hide() {
    byId('ov').style.display = 'none';
  }

  Yitran.uiModals = {
    init: init,
    showError: showError,
    showSubdivision: showSubdivision,
    hide: hide
  };
})(window);
