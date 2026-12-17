const assert = require('assert');
const fs = require('fs');
const path = require('path');

global.window = global;
global.XLSX = require(path.join(__dirname, '..', 'js', 'lib', 'xlsx.mini.min.js'));
require(path.join(__dirname, '..', 'js', 'config.js'));
require(path.join(__dirname, '..', 'js', 'parser.js'));
require(path.join(__dirname, '..', 'js', 'aggregate.js'));

global.FileReader = class {
  readAsArrayBuffer(file) {
    const bytes = file.buffer
      ? Buffer.from(file.buffer)
      : fs.readFileSync(file.path);
    const result = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    this.onload({ target: { result: result } });
  }
};

const parser = global.Yitran.parser;
const aggregate = global.Yitran.aggregate;
const failures = [];
const reportRows = [];

function logResult(label, error) {
  if (error) {
    failures.push(label + ': ' + (error.message || error));
    console.log('FAIL ' + label + ' - ' + (error.message || error));
  } else {
    console.log('PASS ' + label);
  }
}

async function check(label, callback) {
  try {
    await callback();
    logResult(label);
  } catch (error) {
    logResult(label, error);
  }
}

function inputFile(filePath) {
  const resolvedPath = path.resolve(filePath);
  const stats = fs.statSync(resolvedPath);
  return {
    name: path.basename(resolvedPath),
    path: resolvedPath,
    size: stats.size,
    lastModified: stats.mtimeMs
  };
}

function workbookFile(name, sheetRows) {
  const workbook = global.XLSX.utils.book_new();
  sheetRows.forEach(function (sheet) {
    global.XLSX.utils.book_append_sheet(
      workbook,
      global.XLSX.utils.aoa_to_sheet(sheet.rows),
      sheet.name
    );
  });
  const buffer = global.XLSX.write(workbook, { bookType: 'xlsx', type: 'buffer' });
  return {
    name: name,
    buffer: buffer,
    size: buffer.length,
    lastModified: Date.UTC(2026, 0, 1)
  };
}

function csvFile(name, contents) {
  const buffer = Buffer.from(contents, 'utf8');
  return {
    name: name,
    buffer: buffer,
    size: buffer.length,
    lastModified: Date.UTC(2026, 0, 1)
  };
}

function rowsForSubdivision(records, subdivision) {
  return records.filter(function (record) { return record.sd === subdivision; });
}

function countsFor(records, subdivision) {
  return rowsForSubdivision(records, subdivision).reduce(function (counts, record) {
    counts.total++;
    counts[record.status]++;
    return counts;
  }, { total: 0, installed: 0, notInstalled: 0, duplicate: 0 });
}

function expectCounts(metrics, expected, label) {
  assert.deepStrictEqual([
    metrics.total,
    metrics.installed,
    metrics.notInstalled,
    metrics.duplicates
  ], expected, label);
  assert.strictEqual(
    metrics.installed + metrics.notInstalled + metrics.duplicates,
    metrics.total,
    label + ' status counts should reconcile'
  );
}

function addTableRows(format, subdivision, counts, metrics) {
  reportRows.push({
    Format: format,
    'Sub-division': subdivision,
    Total: counts.total,
    Installed: counts.installed,
    'Not installed': counts.notInstalled,
    Duplicates: counts.duplicate,
    'Installed kVA': metrics ? metrics.installedKva : '-',
    'Total kVA': metrics ? metrics.totalKva : '-'
  });
}

async function verifyFormatB(filePath) {
  const parsed = await parser.parseFile(inputFile(filePath));
  const expected = {
    'ESD-I': {
      counts: [224, 118, 85, 21],
      installedKva: 26670,
      totalKva: 39193,
      reasons: {
        'Single Consumer DT': 42,
        'Non-JNJ Meters Only': 26,
        'Shifted / Shutdown': 10,
        'DT Removed': 7
      }
    },
    'ESD-II': {
      counts: [168, 82, 86, 0],
      installedKva: 24863,
      totalKva: 47719
    },
    'ESD-III': {
      counts: [184, 113, 66, 5],
      installedKva: 22894,
      totalKva: 32401,
      reasons: {
        'Single Consumer DT': 29,
        'Non-JNJ Meters Only': 22,
        'DT Removed': 8,
        'No Meter': 4,
        'Shifted / Shutdown': 3
      }
    },
    'ESD-IV': {
      counts: [241, 115, 102, 24],
      installedKva: 34154,
      totalKva: 52601
    }
  };
  const expectedSubdivisions = Object.keys(expected);
  assert.strictEqual(parsed.meta.format, 'B', 'Format B should be detected');
  assert.strictEqual(parsed.meta.hasDates, false, 'Format B should have no dates');
  assert.strictEqual(parsed.meta.hasGps, true, 'Format B should have usable GPS data');
  assert.deepStrictEqual(parsed.subDivisions, expectedSubdivisions);
  assert.strictEqual(parsed.meta.sheets.length, 4, 'Format B should use all four sheets');

  expectedSubdivisions.forEach(function (subdivision) {
    const target = expected[subdivision];
    const counts = countsFor(parsed.records, subdivision);
    const metrics = aggregate.compute(parsed.records, subdivision, parsed.meta);
    expectCounts(metrics, target.counts, 'Format B ' + subdivision + ' counts');
    assert.strictEqual(metrics.installedKva, target.installedKva,
      'Format B ' + subdivision + ' installed kVA');
    assert.strictEqual(metrics.totalKva, target.totalKva,
      'Format B ' + subdivision + ' total kVA');
    if (target.reasons) {
      const actualReasons = Object.fromEntries(metrics.reasons);
      Object.keys(target.reasons).forEach(function (reason) {
        assert.strictEqual(actualReasons[reason], target.reasons[reason],
          'Format B ' + subdivision + ' reason: ' + reason);
      });
    }
    addTableRows('B', subdivision, counts, metrics);
  });

  ['ESD-IV: 3135 kVA', 'ESD-II: 365 kVA', 'ESD-III: 350 kVA'].forEach(function (value) {
    const split = value.split(': ');
    const details = parsed.meta.warnings[split[0]].details.join('\n');
    assert(details.includes(split[1]), 'Missing unusual-capacity warning ' + value);
  });
}

async function verifyFormatA(filePath) {
  const parsed = await parser.parseFile(inputFile(filePath));
  const expectedTotals = { 'ESD-I': 200, 'ESD-II': 163, 'ESD-III': 170, 'ESD-IV': 207 };
  assert.strictEqual(parsed.meta.format, 'A', 'Format A should be detected');
  assert.strictEqual(parsed.meta.hasDates, true, 'Format A should have parseable dates');
  assert.deepStrictEqual(parsed.subDivisions, Object.keys(expectedTotals));

  Object.keys(expectedTotals).forEach(function (subdivision) {
    const counts = countsFor(parsed.records, subdivision);
    assert.strictEqual(counts.total, expectedTotals[subdivision],
      'Format A ' + subdivision + ' total');
    assert.strictEqual(counts.installed + counts.notInstalled + counts.duplicate, counts.total,
      'Format A ' + subdivision + ' status counts should reconcile');
    if (subdivision === 'ESD-III') {
      assert.deepStrictEqual([
        counts.installed,
        counts.notInstalled,
        counts.duplicate
      ], [113, 52, 5], 'Format A ESD-III status counts');
    }
    addTableRows('A', subdivision, counts);
  });
}

async function runEdgeCases() {
  const formatBHeaders = [
    'Sl.No', 'Sub-Division', 'DTR Name', 'DT Capacity', 'Status',
    'Reason', 'Remarks', 'dtr_latitude', 'dtr_longitude'
  ];
  const simpleRow = ['1', '', 'Fixture DT', '100 kVA', 'Done', '', '', '23.8', '91.2'];

  await check('Summary skipped; title row header discovered', async function () {
    const parsed = await parser.parseFile(workbookFile('title-summary.xlsx', [
      { name: 'Summary', rows: [['Report Summary'], ['Total', '4']] },
      {
        name: 'ESD-III',
        rows: [['Report generated for testing'], formatBHeaders, simpleRow]
      }
    ]));
    assert.deepStrictEqual(parsed.meta.skippedSheets, ['Summary']);
    assert.deepStrictEqual(parsed.meta.sheets, ['ESD-III']);
    assert.strictEqual(parsed.records.length, 1);
  });

  await check('Blank Sub-Division falls back to sheet name', async function () {
    const parsed = await parser.parseFile(workbookFile('blank-subdivision.xlsx', [{
      name: 'ESD-II',
      rows: [formatBHeaders, simpleRow]
    }]));
    assert.strictEqual(parsed.records[0].sd, 'ESD-II');
  });

  await check('Not Installed and Not Possible normalize as not installed', async function () {
    const parsed = await parser.parseFile(workbookFile('statuses.xlsx', [{
      name: 'ESD-I',
      rows: [
        formatBHeaders,
        ['1', 'ESD-I', 'Not Installed DT', '', 'Not Installed', '', '', '', ''],
        ['2', 'ESD-I', 'Not Possible DT', '', 'Not Possible', '', '', '', '']
      ]
    }]));
    assert.deepStrictEqual(parsed.records.map(function (record) {
      return record.status;
    }), ['notInstalled', 'notInstalled']);
  });

  await check('Empty and formatted capacities parse correctly', async function () {
    const capacities = ['', '200kVA', '100 kva', '200 kVA '];
    const parsed = await parser.parseFile(workbookFile('capacities.xlsx', [{
      name: 'ESD-I',
      rows: [formatBHeaders].concat(capacities.map(function (capacity, index) {
        return [
          String(index + 1), 'ESD-I', 'Capacity DT ' + index, capacity,
          'Done', '', '', '', ''
        ];
      }))
    }]));
    assert.deepStrictEqual(parsed.records.map(function (record) {
      return record.kva;
    }), [null, 200, 100, 200]);
  });

  await check('CSV file parses', async function () {
    const parsed = await parser.parseFile(csvFile(
      'fixture.csv',
      'Sub-Division,DTR Name,Status,DT Capacity\r\nESD-IV,CSV DT,Done,200kVA\r\n'
    ));
    assert.strictEqual(parsed.records.length, 1);
    assert.strictEqual(parsed.records[0].sd, 'ESD-IV');
    assert.strictEqual(parsed.records[0].kva, 200);
    assert.strictEqual(parsed.records[0].status, 'installed');
  });

  await check('Wrong headers show friendly missing-column error', async function () {
    let message = '';
    try {
      await parser.parseFile(workbookFile('wrong-headers.xlsx', [{
        name: 'Sheet1',
        rows: [['Sub-Division', 'Capacity'], ['ESD-I', '100']]
      }]));
    } catch (error) {
      message = error.message;
    }
    assert(message.includes('Missing required columns'));
    assert(message.includes('DTR Name'));
    assert(message.includes('Installation Status'));
  });
}

function samplePaths() {
  const samplesDirectory = path.join(__dirname, '..', 'samples');
  const formatB = path.join(
    samplesDirectory,
    'ED-I_Banamalipur_DT_Wise_DCU_Installation.xlsx'
  );
  let formatA = null;
  if (fs.existsSync(samplesDirectory)) {
    const matches = fs.readdirSync(samplesDirectory)
      .filter(function (name) {
        return /^dcu_installation_details_.*\.xlsx$/i.test(name);
      })
      .sort();
    if (matches.length === 1) {
      formatA = path.join(samplesDirectory, matches[0]);
    } else if (matches.length > 1) {
      throw new Error('Expected one dcu_installation_details_*.xlsx file in samples/.');
    }
  }
  return { formatB: formatB, formatA: formatA };
}

async function main() {
  let samples;
  try {
    samples = samplePaths();
  } catch (error) {
    logResult('Sample file discovery', error);
    samples = {};
  }

  if (samples.formatB && fs.existsSync(samples.formatB)) {
    await check('Format B sample acceptance', function () {
      return verifyFormatB(samples.formatB);
    });
  } else {
    logResult('Format B sample acceptance',
      new Error('Missing samples/ED-I_Banamalipur_DT_Wise_DCU_Installation.xlsx'));
  }

  if (samples.formatA && fs.existsSync(samples.formatA)) {
    await check('Format A sample acceptance', function () {
      return verifyFormatA(samples.formatA);
    });
  } else {
    logResult('Format A sample acceptance',
      new Error('Missing samples/dcu_installation_details_*.xlsx'));
  }

  await runEdgeCases();

  console.log('\nAcceptance results:');
  if (reportRows.length) console.table(reportRows);
  if (failures.length) {
    console.error('\n' + failures.length + ' check(s) failed.');
    process.exitCode = 1;
  } else {
    console.log('All checks passed.');
  }
}

main().catch(function (error) {
  console.error(error.stack || error.message || error);
  process.exitCode = 1;
});
