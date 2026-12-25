/* Dashboard colours, labels, column aliases, and shared formatting helpers. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  const colors = { I: 'var(--green)', N: 'var(--red)', D: 'var(--amber)' };
  const sector = 'AGARTALA SECTOR';
  const source = 'DCU INSTALLATION SURVEY';
  const LABELS = {
    footerFootnote: 'Total capacity excludes duplicate entries. Capacity chart counts every row.',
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
      viewDemo: 'View demo',
      backToLanding: 'Back to landing',
      demoLoading: 'Loading demo...',
      demoLoadError: 'Unable to load the demo report.',
      privacyNote: 'Processed entirely in your browser. Nothing is uploaded.',
      footer: 'BETTER INSIGHTS | SMARTER DECISIONS | GREATER IMPACT'
    },
    header: {
      title: 'POWER DISTRIBUTION OVERVIEW',
      documentTitle: 'Power Distribution Overview – Yitran',
      subdivisionSuffix: 'SUB-DIVISION - ' + sector + ' // DCU INSTALLATION TELEMETRY',
      dataAsOf: 'DATA AS OF:',
      fileDate: 'FILE DATE:',
      footerDataAsOf: 'DATA AS OF',
      footerFileDate: 'FILE DATE',
      installationRate: 'INSTALLATION RATE:',
      sourcePrefix: 'SOURCE:',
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
      footprint: 'GEOGRAPHICAL FOOTPRINT - ' + sector,
      status: 'STATUS BREAKDOWN',
      capacity: 'CAPACITY DISTRIBUTION'
    },
    assets: {
      totalTransformers: 'Total Transformers ({subdivision})',
      monitoredCapacity: '{capacity} KVA Monitored Capacity',
      curveTitle: 'DCU Installation Curve',
      serialCurveTitle: 'DCU INSTALLATION CURVE (BY SERIAL NO.)',
      monthAdds: '+{count} Monthly Additions',
      serialAdds: '{installed} of {total} DTs installed ({percent})',
      installedCapacity: 'Installed capacity: {installed} of {total} kVA ({percent})',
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
      shiftedShutdown: 'Shifted / Shutdown',
      pendingDtList: 'Pending (Not in DT List)',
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
  LABELS.sector = sector;
  LABELS.source = source;
  const REASON_MAP = [
    { pattern: /single consumer/i, label: 'Single Consumer DT' },
    { pattern: /non-?jnj/i, label: 'Non-JNJ Meters Only' },
    { pattern: /removed|cancelled/i, label: 'DT Removed' },
    { pattern: /no meter/i, label: 'No Meter' },
    { pattern: /shutdown|moved|shifted|not available at site/i, label: 'Shifted / Shutdown' },
    { pattern: /not in dt status list|pending/i, label: 'Pending (Not in DT List)' }
  ];
  const STANDARD_KVA = [25, 63, 100, 125, 160, 200, 250, 315, 400, 500, 630, 750,
    1000, 1250, 1600, 2000];
  const CURVE_FALLBACK = 'serial';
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
    const raw = String(reason || '');
    const match = REASON_MAP.find(function (entry) {
      return entry.pattern.test(raw);
    });
    if (match) return match.label;
    const text = raw.split(' (')[0].trim();
    if (!text) return LABELS.reasons.unspecified;
    return text.length > 28 ? text.slice(0, 27) + '…' : text;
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
    REASON_MAP: REASON_MAP,
    STANDARD_KVA: STANDARD_KVA,
    CURVE_FALLBACK: CURVE_FALLBACK,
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
