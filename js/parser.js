/* Validates the report columns and normalises worksheet rows into dashboard records. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  const labels = Yitran.config.LABELS;
  const requiredColumns = [
    { field: 'subdivision', label: labels.columns.subdivision },
    { field: 'installationstatus', label: labels.columns.installationStatus },
    { field: 'dtrname', label: labels.columns.dtrName },
    { field: 'capacity', label: labels.columns.capacity }
  ];

  function normaliseColumnName(value) {
    return Yitran.config.normaliseColumnName(value);
  }

  function aliasesFor(field) {
    const aliases = Yitran.config.aliases[field] || [field];
    return aliases.map(normaliseColumnName);
  }

  function textValue(value) {
    return value == null ? '' : String(value);
  }

  function matchesColumn(column, aliases) {
    const normalised = normaliseColumnName(column);
    return aliases.indexOf(normalised) !== -1 ||
      aliases.some(function (alias) {
        return alias.length >= 5 && normalised.indexOf(alias) !== -1;
      });
  }

  function key(row, field) {
    if (!row || typeof row !== 'object') return '';
    const aliases = aliasesFor(field);
    const columns = Object.keys(row);
    let column;
    aliases.some(function (alias) {
      column = columns.find(function (name) {
        return normaliseColumnName(name) === alias;
      });
      return column !== undefined;
    });
    if (column === undefined) {
      aliases.some(function (alias) {
        if (alias.length < 5) return false;
        column = columns.find(function (name) {
          return normaliseColumnName(name).indexOf(alias) !== -1;
        });
        return column !== undefined;
      });
    }
    return column === undefined ? '' : row[column];
  }

  function parseDate(value) {
    if (value instanceof Date) {
      return Number.isNaN(value.getTime()) ? null : new Date(value.getTime());
    }

    const match = String(value == null ? '' : value).trim().match(
      /^(\d{2})-(\d{2})-(\d{4})\s+(\d{2}):(\d{2}):(\d{2})\s*(AM|PM)$/i
    );
    if (!match) return null;

    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const second = Number(match[6]);
    if (month < 1 || month > 12 || day < 1 || hour < 1 || hour > 12 ||
        minute > 59 || second > 59) return null;

    const daysInMonth = new Date(year, month, 0).getDate();
    if (day > daysInMonth) return null;
    const hour24 = (hour % 12) + (/pm/i.test(match[7]) ? 12 : 0);
    return new Date(year, month - 1, day, hour24, minute, second);
  }

  function validateFile(file) {
    if (!file || !/\.(xlsx|xls|csv)$/i.test(file.name || '')) {
      throw new Error(labels.errors.unsupportedFile);
    }
    if (file.size === 0) {
      throw new Error(labels.errors.emptyFile);
    }
  }

  function readWorkbook(file) {
    try {
      validateFile(file);
    } catch (error) {
      return Promise.reject(error);
    }

    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function (event) {
        try {
          const workbook = XLSX.read(event.target.result, { type: 'array', dense: true });
          const sheetName = workbook.SheetNames[0];
          if (!sheetName || !workbook.Sheets[sheetName]) {
            reject(new Error(labels.errors.noWorksheets));
            return;
          }

          const worksheetRows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
            header: 1,
            defval: '',
            raw: false
          });
          if (!worksheetRows.length) {
            reject(new Error(labels.errors.emptyWorksheet));
            return;
          }

          const headers = worksheetRows[0].map(function (header) {
            return String(header == null ? '' : header).trim();
          });
          if (!headers.some(function (header) { return header; })) {
            reject(new Error(labels.errors.emptyWorksheet));
            return;
          }

          const rows = worksheetRows.slice(1).map(function (values) {
            const row = Object.create(null);
            headers.forEach(function (header, index) {
              if (header) row[header] = values[index] == null ? '' : values[index];
            });
            return row;
          });
          resolve({ headers: headers, rows: rows });
        } catch (error) {
          reject(new Error(labels.errors.unreadableWorkbook));
        }
      };
      reader.onerror = function () {
        reject(reader.error || new Error(labels.errors.unreadableFile));
      };
      reader.onabort = function () {
        reject(new Error(labels.errors.cancelledRead));
      };
      reader.readAsArrayBuffer(file);
    });
  }

  function normaliseRows(input) {
    const rows = Array.isArray(input) ? input : input && input.rows;
    const headers = input && input.headers
      ? input.headers
      : Object.keys(rows && rows[0] || {});
    if (!Array.isArray(rows)) {
      throw new Error(labels.errors.unreadableWorksheet);
    }
    if (!rows.length && !headers.length) {
      throw new Error(labels.errors.emptyWorksheet);
    }

    const missingColumns = requiredColumns.filter(function (column) {
      const aliases = aliasesFor(column.field);
      return !headers.some(function (header) { return matchesColumn(header, aliases); });
    }).map(function (column) { return column.label; });
    if (missingColumns.length) {
      throw new Error(Yitran.config.formatLabel(labels.errors.missingColumns, {
        columns: missingColumns.join(', ')
      }));
    }
    if (!rows.length) {
      throw new Error(labels.errors.noDataRows);
    }

    const records = rows.map(function (row) {
      const capacityValue = key(row, 'capacity');
      const latitudeValue = key(row, 'dculatitude');
      const longitudeValue = key(row, 'dculongitude');
      const capacityText = String(capacityValue == null ? '' : capacityValue);
      const capacityMatch = capacityText.match(/\d+(?:\.\d+)?/);
      const latitude = parseFloat(String(latitudeValue == null ? '' : latitudeValue).replace(/,/g, ''));
      const longitude = parseFloat(String(longitudeValue == null ? '' : longitudeValue).replace(/,/g, ''));
      const subdivision = Yitran.config.normaliseSubdivision(key(row, 'subdivision'));

      return {
        sd: subdivision,
        done: /done/i.test(textValue(key(row, 'installationstatus'))),
        name: textValue(key(row, 'dtrname')).trim(),
        kva: capacityMatch ? Number(capacityMatch[0]) : null,
        reason: textValue(key(row, 'reason')).trim(),
        rem: textValue(key(row, 'remarks')).trim(),
        lat: Number.isFinite(latitude) ? latitude : null,
        lon: Number.isFinite(longitude) ? longitude : null,
        dt: parseDate(key(row, 'installationdate'))
      };
    }).filter(function (record) {
      return record.sd;
    });

    if (!records.length) {
      throw new Error(labels.errors.noSubdivisionRows);
    }
    return records;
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
