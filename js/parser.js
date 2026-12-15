/* Reads an Excel workbook and normalises its first worksheet into records. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  const aliases = Yitran.config.aliases;

  function key(row, field) {
    const names = aliases[field] || [field];
    for (const column in row) {
      const normalised = column.toLowerCase().replace(/[^a-z]/g, '');
      if (names.some(function (name) { return normalised.includes(name); })) {
        return row[column];
      }
    }
    return '';
  }

  function parseDate(value) {
    const match = String(value).match(/(\d+)-(\d+)-(\d+)\s+(\d+):(\d+):?(\d+)?\s*([AP]M)?/i);
    if (!match) return new Date(value);
    let hours = +match[4];
    if (match[7]) {
      hours %= 12;
      if (/p/i.test(match[7])) hours += 12;
    }
    return new Date(+match[3], +match[2] - 1, +match[1], hours, +match[5], +(match[6] || 0));
  }

  function readWorkbook(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function (event) {
        try {
          const workbook = XLSX.read(event.target.result, { type: 'array' });
          const sheet = workbook.Sheets[workbook.SheetNames[0]];
          resolve(XLSX.utils.sheet_to_json(sheet, { defval: '' }));
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = function () {
        reject(reader.error || new Error('Unable to read the selected file.'));
      };
      reader.readAsArrayBuffer(file);
    });
  }

  function normaliseRows(rows) {
    if (!rows.length || !key(rows[0], 'subdivision') &&
        !Object.keys(rows[0] || {}).some(function (column) { return /sub.?div/i.test(column); })) {
      throw new Error('Columns not found. Expected the DCU installation report (Sub-Division, Installation Status, DTR Name, Capacity...).');
    }

    return rows.map(function (row) {
      const capacity = String(key(row, 'capacity')).match(/(\d+(\.\d+)?)/);
      const status = String(key(row, 'installationstatus'));
      return {
        sd: String(key(row, 'subdivision')).trim(),
        done: /done/i.test(status),
        name: String(key(row, 'dtrname')).trim(),
        kva: capacity ? +capacity[1] : null,
        reason: String(key(row, 'reason')).trim(),
        rem: String(key(row, 'remarks')).trim(),
        lat: +key(row, 'dculatitude'),
        lon: +key(row, 'dculongitude'),
        dt: parseDate(key(row, 'installationdate'))
      };
    }).filter(function (record) { return record.sd; });
  }

  function parseFile(file) {
    return readWorkbook(file).then(normaliseRows);
  }

  Yitran.parser = {
    key: key,
    parseDate: parseDate,
    readWorkbook: readWorkbook,
    normaliseRows: normaliseRows,
    parseFile: parseFile
  };
})(window);
