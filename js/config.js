/* Dashboard colours, labels, column aliases, and shared formatting helpers. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  const colors = { I: 'var(--green)', N: 'var(--red)', D: 'var(--amber)' };
  const LABELS = {
    landing: {
      uploadButton: 'Upload file',
      eyebrow: 'YITRAN • DCU INSTALLATION TELEMETRY',
      localChip: 'LOCAL ANALYSIS',
      headingLine1: 'Installation',
      headingLine2: 'performance,',
      headingAccent: 'live.',
      description: 'Turn your installation report into a clear, interactive dashboard. Explore status, capacity, reasons and location as soon as your file is loaded.',
      features: {
        trendsTitle: 'Installation trends',
        trendsDescription: 'Follow dated installations',
        statusTitle: 'Status breakdown',
        statusDescription: 'See progress at a glance',
        capacityTitle: 'Capacity overview',
        capacityDescription: 'Compare transformer ratings',
        reasonsTitle: 'Pending reasons',
        reasonsDescription: 'Find setup blockers',
        mapTitle: 'Geographical footprint',
        mapDescription: 'View available GPS points',
        recentTitle: 'Recent entries',
        recentDescription: 'Review report records'
      },
      previewKicker: 'DASHBOARD PREVIEW',
      previewReady: 'READY FOR YOUR DATA',
      previewStatus: 'STATUS',
      previewCapacity: 'CAPACITY',
      previewCoverage: 'COVERAGE',
      previewNote: 'Charts and status cards populate from your selected report.',
      uploadHeading: 'Upload your installation data',
      browserOnly: 'Browser only',
      dropHeading: 'Analyse your installation report',
      dropInstruction: 'Drop a report here or choose one from your computer',
      fileTypes: '.XLSX / .XLS / .CSV',
      browseFile: 'Browse file',
      privacyNote: 'Processed entirely in your browser. Nothing is uploaded.',
      footer: 'BETTER INSIGHTS | SMARTER DECISIONS | GREATER IMPACT'
    },
    header: {
      title: 'POWER DISTRIBUTION OVERVIEW',
      documentTitle: 'Power Distribution Overview – Yitran',
      subdivisionSuffix: 'SUB-DIVISION - AGARTALA SECTOR // DCU INSTALLATION TELEMETRY',
      dataAsOf: 'DATA AS OF:',
      footerDataAsOf: 'DATA AS OF',
      installationRate: 'INSTALLATION RATE:',
      source: 'SOURCE: DCU INSTALLATION SURVEY',
      dashboardActions: 'Dashboard actions'
    },
    kpi: {
      registered: 'TOTAL REGISTERED:',
      installed: 'INSTALLED:',
      notInstalled: 'NOT INSTALLED:',
      duplicates: 'DUPLICATES:',
      capacityKpi: 'ACTIVE CAPACITY:',
      changeSubdivision: 'CHANGE SUB-DIVISION'
    },
    panels: {
      assets: 'TOTAL ASSETS MATRIX',
      reasons: 'NOT INSTALLED REASONS',
      recent: 'RECENT ENTRIES',
      spectrum: 'FLUID SPECTRUM DISTRIBUTION',
      footprint: 'GEOGRAPHICAL FOOTPRINT - AGARTALA SECTOR',
      status: 'STATUS BREAKDOWN',
      capacity: 'CAPACITY DISTRIBUTION'
    },
    assets: {
      totalTransformers: 'Total Transformers ({subdivision})',
      monitoredCapacity: '{capacity} KVA Monitored Capacity',
      curveTitle: 'DCU Installation Curve',
      monthAdds: '+{count} Monthly Additions',
      noDateData: 'No date data',
      curveAccessibleName: 'DCU Installation Curve'
    },
    table: {
      number: 'No.',
      location: 'Location',
      capacity: 'Capacity',
      status: 'Status'
    },
    statuses: {
      I: { label: 'INSTALLED', description: 'Grid Capacity Active', recent: 'Done', map: 'Installed' },
      N: { label: 'NOT INSTALLED', description: 'Pending Setup', recent: 'Not Installed', map: 'Not installed' },
      D: { label: 'DUPLICATES', description: 'Conflict Rate', recent: 'Duplicate', map: 'Duplicate' }
    },
    hero: {
      totalDts: 'TOTAL DTs',
      totalCapacity: 'TOTAL CAPACITY',
      duplicateWarning: 'Duplicate warning',
      accessibleName: 'Transformer status bands around a capacity sphere',
      statusBandAccessibleName: '{status} status band',
      activeDetail: '{percent} • {capacity} KVA ACTIVE',
      pendingDetail: '{percent} PENDING FIELD SETUP',
      duplicateDetail: '{percent} ANOMALY DETECTED'
    },
    capacity: {
      totalMonitored: 'Total Monitored Capacity: {capacity} KVA'
    },
    map: {
      accessibleName: 'Geographical footprint of subdivision DT records',
      legend: 'Map status legend',
      noGps: 'No GPS data',
      unnamedDtr: 'Unnamed DTR',
      statusSeparator: ' • '
    },
    modal: {
      uploadDescription: 'Upload the DCU installation report (.xlsx / .xls / .csv)',
      filePrompt: 'Click or drop the Excel file here',
      parsing: 'Parsing report…',
      chooseFile: 'Choose or drop an Excel or CSV report',
      parsingReport: 'Parsing report',
      selectSubdivision: 'SELECT SUB-DIVISION',
      closeDialog: 'Close dialog',
      cancel: 'CANCEL',
      subdivisionCount: '{count} records',
      subdivisionHint: 'Choose a sub-division to continue.',
      subdivisionOption: '{name}, {count} DTs, {percent}% installed',
      subdivisionSummary: '{count} DTs · {percent}% installed',
      noSubdivisions: 'No sub-divisions were found.',
      uploadNewFile: 'UPLOAD NEW FILE'
    },
    common: {
      dts: 'DTs',
      kva: 'kVA',
      kvaUpper: 'KVA',
      notAvailable: 'N/A',
      none: 'None',
      noDateUpper: 'NO DATE DATA',
      logoAlt: 'Yitran'
    },
    columns: {
      subdivision: 'Sub-Division',
      installationStatus: 'Installation Status',
      dtrName: 'DTR Name',
      capacity: 'Capacity'
    },
    reasons: {
      singleConsumer: 'Single Consumer DT',
      nonJnjMeters: 'Non-JNJ Meters Only',
      noMeter: 'No Meter',
      removedShifted: 'DT Removed / Shifted',
      duplicateEntry: 'Duplicate Entry',
      unspecified: 'Not specified'
    },
    errors: {
      unsupportedFile: 'Unsupported file type. Please choose an .xlsx, .xls, or .csv file.',
      emptyFile: 'The selected file is empty. Upload a report with a header row and data rows.',
      noWorksheets: 'The selected workbook has no worksheets.',
      emptyWorksheet: 'The workbook contains no worksheet data.',
      unreadableWorkbook: 'Unable to read the workbook. Check that the selected file is a valid Excel or CSV report.',
      unreadableFile: 'Unable to read the selected file.',
      cancelledRead: 'Reading the selected file was cancelled.',
      unreadableWorksheet: 'The selected worksheet could not be read.',
      missingColumns: 'Missing required columns: {columns}.',
      noDataRows: 'The report has headers but no data rows.',
      noSubdivisionRows: 'No data rows with a Sub-Division value were found.'
    }
  };
  const COLUMN_ALIASES = {
    subDivision: ['subdivision', 'subdiv', 'sd'],
    name: ['dtrname', 'dtname', 'dtr', 'transformername', 'location'],
    capacity: ['dtcapacity', 'capacity', 'dtrcapacity', 'capacitykva', 'kva'],
    status: ['installationstatus', 'status'],
    reason: ['reason'],
    remarks: ['remarks', 'remark'],
    lat: ['dculatitude', 'dtrlatitude', 'latitude', 'lat'],
    lon: ['dculongitude', 'dtrlongitude', 'longitude', 'lon', 'lng', 'long'],
    date: ['installationdatetime', 'installationdate', 'datetime', 'date'],
    serial: ['slno', 'sno', 'serialno', 'srno']
  };

  function normaliseColumnName(value) {
    return String(value == null ? '' : value).toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function normaliseSubdivision(value) {
    return String(value || '').trim().replace(/\s+/g, ' ').toUpperCase();
  }

  function normaliseStatus(value) {
    const raw = String(value == null ? '' : value).trim();
    if (/duplicate/i.test(raw)) return 'duplicate';
    if (/not\s*(installed|possible)|pending|cancel/i.test(raw)) return 'notInstalled';
    if (/done|installed|complete/i.test(raw)) return 'installed';
    return 'notInstalled';
  }

  function compareSubdivisions(first, second) {
    return first.localeCompare(second, undefined, { numeric: true, sensitivity: 'base' });
  }

  function shortenReason(reason) {
    const text = String(reason || '').replace(/ ?\(.*\)/, '');
    return text
      .replace('Dedicated DT – Single Consumer Only', LABELS.reasons.singleConsumer)
      .replace('Dedicated DT - Single Consumer Only', LABELS.reasons.singleConsumer)
      .replace(/Non-?JNJ Meters Only.*/, LABELS.reasons.nonJnjMeters)
      .replace('No Meter Under Dedicated DT', LABELS.reasons.noMeter)
      .replace('DT Not Available at Site', LABELS.reasons.removedShifted)
      .replace('Duplicate Entry', LABELS.reasons.duplicateEntry) || LABELS.reasons.unspecified;
  }

  function formatNumber(value) {
    return Math.round(value).toLocaleString('en-IN');
  }

  function formatLabel(template, values) {
    return String(template).replace(/\{(\w+)\}/g, function (match, key) {
      return values && Object.prototype.hasOwnProperty.call(values, key)
        ? String(values[key])
        : match;
    });
  }

  Yitran.config = {
    LABELS: LABELS,
    colors: colors,
    COLUMN_ALIASES: COLUMN_ALIASES,
    aliases: COLUMN_ALIASES,
    shortenReason: shortenReason,
    formatNumber: formatNumber,
    formatLabel: formatLabel,
    normaliseColumnName: normaliseColumnName,
    normaliseStatus: normaliseStatus,
    normaliseSubdivision: normaliseSubdivision,
    compareSubdivisions: compareSubdivisions
  };
})(window);
