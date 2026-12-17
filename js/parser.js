/* Reads every usable report sheet and normalises its rows for the dashboard. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  const labels = Yitran.config.LABELS;
  const requiredFields = [
    { field: 'name', label: labels.columns.dtrName },
    { field: 'status', label: labels.columns.installationStatus }
  ];
  let spreadsheetLoad = null;

  function normaliseColumnName(value) {
    return Yitran.config.normaliseColumnName(value);
  }

  function aliasesFor(field) {
    const aliases = Yitran.config.COLUMN_ALIASES[field] || [];
    return aliases.map(normaliseColumnName);
  }

  function findColumn(headers, field) {
    const aliases = aliasesFor(field);
    let result;
    aliases.some(function (alias) {
      result = headers.find(function (header) {
        return normaliseColumnName(header) === alias;
      });
      return result !== undefined;
    });
    if (result !== undefined) return headers.indexOf(result);
    aliases.some(function (alias) {
      result = headers.find(function (header) {
        return normaliseColumnName(header).startsWith(alias);
      });
      return result !== undefined;
    });
    return result === undefined ? undefined : headers.indexOf(result);
  }

  function cell(row, column) {
    return column === undefined || row[column] == null ? '' : row[column];
  }

  function parseDate(value) {
    if (value instanceof Date) {
      return Number.isNaN(value.getTime()) ? null : new Date(value.getTime());
    }

    const text = String(value == null ? '' : value).trim();
    const match = text.match(
      /^(\d{2})-(\d{2})-(\d{4})\s+(\d{1,2}):(\d{2}):(\d{2})\s*(AM|PM)$/i
    );
    if (match) {
      const day = Number(match[1]);
      const month = Number(match[2]);
      const year = Number(match[3]);
      const hour = Number(match[4]);
      const minute = Number(match[5]);
      const second = Number(match[6]);
      if (month < 1 || month > 12 || day < 1 || hour < 1 || hour > 12 ||
          minute > 59 || second > 59 || day > new Date(year, month, 0).getDate()) {
        return null;
      }
      const hour24 = (hour % 12) + (/pm/i.test(match[7]) ? 12 : 0);
      return new Date(year, month - 1, day, hour24, minute, second);
    }

    if (!/^\d{4}-\d{2}-\d{2}(?:[Tt ][\s\S]*)?$/.test(text)) return null;
    const isoDate = text.slice(0, 10).split('-').map(Number);
    if (isoDate[1] < 1 || isoDate[1] > 12 || isoDate[2] < 1 ||
        isoDate[2] > new Date(isoDate[0], isoDate[1], 0).getDate()) return null;
    const parsed = new Date(text);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  function validateFile(file) {
    if (!file || !/\.(xlsx|xls|csv)$/i.test(file.name || '')) {
      throw new Error(labels.errors.unsupportedFile);
    }
    if (file.size === 0) throw new Error(labels.errors.emptyFile);
  }

  function loadSpreadsheetLibrary() {
    if (root.XLSX) return Promise.resolve();
    if (spreadsheetLoad) return spreadsheetLoad;

    spreadsheetLoad = new Promise(function (resolve, reject) {
      const script = root.document.createElement('script');
      script.src = 'js/lib/xlsx.mini.min.js';
      script.onload = function () {
        if (root.XLSX) {
          resolve();
        } else {
          spreadsheetLoad = null;
          reject(new Error('The local spreadsheet library did not initialize.'));
        }
      };
      script.onerror = function () {
        spreadsheetLoad = null;
        reject(new Error('Unable to load the local spreadsheet library.'));
      };
      root.document.head.appendChild(script);
    });
    return spreadsheetLoad;
  }

  function readWorkbook(file) {
    try {
      validateFile(file);
    } catch (error) {
      return Promise.reject(error);
    }

    return loadSpreadsheetLibrary().then(function () {
      return new Promise(function (resolve, reject) {
        const reader = new FileReader();
        reader.onload = function (event) {
          try {
            const workbook = XLSX.read(event.target.result, {
              type: 'array',
              dense: true,
              cellDates: true
            });
            if (!workbook.SheetNames || !workbook.SheetNames.length) {
              reject(new Error(labels.errors.noWorksheets));
              return;
            }
            const sheets = workbook.SheetNames.map(function (name) {
              const worksheet = workbook.Sheets[name];
              if (!worksheet) {
                return { name: name, rows: [] };
              }
              return {
                name: name,
                rows: XLSX.utils.sheet_to_json(worksheet, {
                  header: 1,
                  defval: '',
                  raw: true
                })
              };
            });
            resolve({
              sheets: sheets,
              fileDate: new Date(file.lastModified),
              fileName: file.name
            });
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
    });
  }

  function emptyRow(row) {
    return !row.some(function (value) {
      return value != null && String(value).trim() !== '';
    });
  }

  function discoverHeader(rows) {
    for (let index = 0; index < Math.min(rows.length, 15); index++) {
      const headers = rows[index].map(function (value) {
        return String(value == null ? '' : value).trim();
      });
      if (findColumn(headers, 'name') !== undefined &&
          findColumn(headers, 'status') !== undefined) {
        return { index: index, headers: headers };
      }
    }
    return null;
  }

  function missingRequiredColumns(sheets) {
    const present = Object.create(null);
    sheets.forEach(function (sheet) {
      sheet.rows.slice(0, 15).forEach(function (row) {
        const headers = row.map(function (value) {
          return String(value == null ? '' : value).trim();
        });
        requiredFields.forEach(function (required) {
          if (findColumn(headers, required.field) !== undefined) present[required.field] = true;
        });
      });
    });
    return requiredFields.filter(function (field) {
      return !present[field.field];
    }).map(function (field) { return field.label; });
  }

  function validCoordinates(latValue, lonValue) {
    const latitudeText = String(latValue == null ? '' : latValue).trim();
    const longitudeText = String(lonValue == null ? '' : lonValue).trim();
    if (!latitudeText || !longitudeText) return null;
    const latitude = Number(latitudeText);
    const longitude = Number(longitudeText);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180 ||
        (latitude === 0 && longitude === 0)) {
      return null;
    }
    return { lat: latitude, lon: longitude };
  }

  function normaliseRows(input) {
    let sheets = input && input.sheets;
    if (Array.isArray(input)) {
      if (input.length && !Array.isArray(input[0]) &&
          input[0] && typeof input[0] === 'object') {
        const headers = Object.keys(input[0]);
        sheets = [{
          name: '',
          rows: [headers].concat(input.map(function (row) {
            return headers.map(function (header) { return row[header]; });
          }))
        }];
      } else {
        sheets = [{ name: '', rows: input }];
      }
    } else if (!sheets && input && Array.isArray(input.rows)) {
      const headers = input.headers || Object.keys(input.rows[0] || {});
      sheets = [{
        name: '',
        rows: [headers].concat(input.rows.map(function (row) {
          return headers.map(function (header) { return row[header]; });
        }))
      }];
    }
    sheets = sheets || [];
    if (!sheets.length) throw new Error(labels.errors.unreadableWorksheet);

    const usable = [];
    const skippedSheets = [];
    sheets.forEach(function (sheet) {
      const rows = Array.isArray(sheet.rows) ? sheet.rows : [];
      const header = discoverHeader(rows);
      if (header) usable.push({ name: sheet.name, rows: rows, header: header });
      else skippedSheets.push(sheet.name);
    });

    if (!usable.length) {
      const missing = missingRequiredColumns(sheets);
      throw new Error(Yitran.config.formatLabel(labels.errors.missingColumns, {
        columns: missing.join(', ') || requiredFields.map(function (field) {
          return field.label;
        }).join(', ')
      }));
    }

    const records = [];
    const unknownStatuses = [];
    let format = 'B';
    let hasCapacity = false;
    usable.forEach(function (sheet, usableIndex) {
      const headers = sheet.header.headers;
      const columns = {};
      Object.keys(Yitran.config.COLUMN_ALIASES).forEach(function (field) {
        columns[field] = findColumn(headers, field);
      });
      const sheetFormat = normaliseColumnName(headers[columns.status]) === 'installationstatus'
        ? 'A' : 'B';
      if (usableIndex === 0) {
        format = sheetFormat;
      }
      if (columns.capacity !== undefined) hasCapacity = true;

      sheet.rows.slice(sheet.header.index + 1).forEach(function (row, rowOffset) {
        if (emptyRow(row)) return;
        const rawStatus = String(cell(row, columns.status)).trim();
        const status = Yitran.config.normaliseStatus(rawStatus);
        if (!/duplicate|not\s*(installed|possible)|pending|cancel|done|installed|complete/i
          .test(rawStatus) && unknownStatuses.indexOf(rawStatus) === -1) {
          unknownStatuses.push(rawStatus);
        }
        const rawCapacity = String(cell(row, columns.capacity)).trim();
        const capacityMatch = rawCapacity.match(/\d+(?:\.\d+)?/);
        const coordinates = validCoordinates(
          cell(row, columns.lat),
          cell(row, columns.lon)
        );
        const subdivisionValue = String(cell(row, columns.subDivision)).trim() || sheet.name;
        const serialValue = cell(row, columns.serial);
        records.push({
          sheet: sheet.name,
          sd: Yitran.config.normaliseSubdivision(subdivisionValue),
          name: String(cell(row, columns.name)).trim(),
          kva: capacityMatch ? Number(capacityMatch[0]) : null,
          status: status,
          rawStatus: rawStatus,
          _format: sheetFormat,
          reason: String(cell(row, columns.reason)).trim(),
          remarks: String(cell(row, columns.remarks)).trim(),
          lat: coordinates ? coordinates.lat : null,
          lon: coordinates ? coordinates.lon : null,
          dt: columns.date === undefined ? null : parseDate(cell(row, columns.date)),
          serial: columns.serial === undefined || String(serialValue).trim() === ''
            ? sheet.header.index + rowOffset + 2
            : typeof serialValue === 'string' ? serialValue.trim() : serialValue
        });
      });
    });

    if (!records.length) throw new Error(labels.errors.noDataRows);

    const duplicateNames = Object.create(null);
    records.forEach(function (record) {
      if (record._format !== 'A') return;
      const key = record.sd + '|' + record.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (record.name) duplicateNames[key] = (duplicateNames[key] || 0) + 1;
    });
    records.forEach(function (record) {
      if (record._format !== 'A') {
        delete record._format;
        return;
      }
      const key = record.sd + '|' + record.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (record.status === 'notInstalled' &&
          (/duplicate/i.test(record.reason + ' ' + record.remarks) ||
           (record.name && duplicateNames[key] > 1))) {
        record.status = 'duplicate';
      }
      delete record._format;
    });

    const subDivisions = Array.from(new Set(records.map(function (record) {
      return record.sd;
    }).filter(Boolean))).sort(Yitran.config.compareSubdivisions);
    const parseableDates = records.filter(function (record) { return record.dt; });
    const gpsPairs = records.filter(function (record) {
      return record.lat !== null && record.lon !== null;
    });
    const warnings = [];
    if (unknownStatuses.length) {
      warnings.push('Unrecognised statuses: ' + unknownStatuses.join(', '));
    }
    if (skippedSheets.length) {
      warnings.push('Skipped sheets: ' + skippedSheets.join(', '));
    }

    return {
      records: records,
      subDivisions: subDivisions,
      meta: {
        format: format,
        sheets: usable.map(function (sheet) { return sheet.name; }),
        skippedSheets: skippedSheets,
        hasDates: parseableDates.length > 0,
        hasGps: gpsPairs.length >= 3,
        hasCapacity: hasCapacity,
        fileDate: input && input.fileDate instanceof Date
          ? input.fileDate
          : new Date(input && input.fileDate),
        fileName: input && input.fileName || '',
        unknownStatuses: unknownStatuses,
        warnings: warnings
      }
    };
  }

  function parseFile(file) {
    return readWorkbook(file).then(normaliseRows);
  }

  Yitran.parser = {
    parseDate: parseDate,
    readWorkbook: readWorkbook,
    normaliseRows: normaliseRows,
    parseFile: parseFile
  };
})(window);
