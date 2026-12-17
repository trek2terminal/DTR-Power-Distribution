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
    const bytes = fs.readFileSync(file.path);
    const result = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    this.onload({ target: { result: result } });
  }
};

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

function statusCounts(records, subdivision) {
  return records.filter(function (record) {
    return record.sd === subdivision;
  }).reduce(function (counts, record) {
    counts.total++;
    counts[record.status]++;
    return counts;
  }, { total: 0, installed: 0, notInstalled: 0, duplicate: 0 });
}

async function main() {
  if (process.argv.length !== 4) {
    throw new Error('Usage: node tests\\import-reports.js <format-b.xlsx> <format-a.xlsx>');
  }

  const parser = global.Yitran.parser;
  const formatB = await parser.parseFile(inputFile(process.argv[2]));
  const formatA = await parser.parseFile(inputFile(process.argv[3]));
  const formatBMetrics = global.Yitran.aggregate.compute(
    formatB.records,
    'ESD-III',
    formatB.meta
  );
  const formatAMetrics = global.Yitran.aggregate.compute(
    formatA.records,
    'ESD-III',
    formatA.meta
  );
  const expectedB = {
    'ESD-I': [224, 118, 85, 21],
    'ESD-II': [168, 82, 86, 0],
    'ESD-III': [184, 113, 66, 5],
    'ESD-IV': [241, 115, 102, 24]
  };
  const expectedATotals = {
    'ESD-I': 200,
    'ESD-II': 163,
    'ESD-III': 170,
    'ESD-IV': 207
  };

  assert.strictEqual(formatB.meta.format, 'B');
  assert.strictEqual(formatA.meta.format, 'A');
  assert.deepStrictEqual(formatB.subDivisions, Object.keys(expectedB));
  assert.deepStrictEqual(formatA.subDivisions, Object.keys(expectedATotals));
  assert.strictEqual(formatB.records.length, 817);
  assert.strictEqual(formatA.records.length, 740);
  assert.strictEqual(formatB.meta.sheets.length, 4);
  Object.keys(expectedB).forEach(function (subdivision) {
    const actual = statusCounts(formatB.records, subdivision);
    assert.deepStrictEqual([
      actual.total,
      actual.installed,
      actual.notInstalled,
      actual.duplicate
    ], expectedB[subdivision], 'Unexpected Format B counts for ' + subdivision);
  });
  Object.keys(expectedATotals).forEach(function (subdivision) {
    assert.strictEqual(
      statusCounts(formatA.records, subdivision).total,
      expectedATotals[subdivision],
      'Unexpected Format A total for ' + subdivision
    );
  });
  assert.deepStrictEqual([
    statusCounts(formatA.records, 'ESD-III').installed,
    statusCounts(formatA.records, 'ESD-III').notInstalled,
    statusCounts(formatA.records, 'ESD-III').duplicate
  ], [113, 52, 5], 'Unexpected Format A status counts for ESD-III');
  assert.deepStrictEqual([
    formatBMetrics.total,
    formatBMetrics.installed,
    formatBMetrics.notInstalled,
    formatBMetrics.duplicates,
    formatBMetrics.pct.installed,
    formatBMetrics.pct.notInstalled,
    formatBMetrics.pct.duplicates,
    formatBMetrics.installedKva,
    formatBMetrics.totalKva
  ], [184, 113, 66, 5, '61.4%', '35.9%', '2.7%', 22894, 32401]);
  assert.strictEqual(formatBMetrics.capacity.find(function (entry) {
    return entry[0] === 'N/A';
  })[1], 11);
  assert.strictEqual(formatBMetrics.capacity.reduce(function (sum, entry) {
    return sum + entry[1];
  }, 0), 184);
  assert.deepStrictEqual(formatBMetrics.reasons, [
    ['Single Consumer DT', 29],
    ['Non-JNJ Meters Only', 22],
    ['DT Removed', 8],
    ['No Meter', 4],
    ['Shifted / Shutdown', 3]
  ]);
  assert.deepStrictEqual(formatBMetrics.recent.map(function (record) {
    return record.name;
  }), ['Jio Tower(Ganaraj)', 'Lake chow.-1', 'Lake Chow.-2', 'Corporation Market']);
  assert.strictEqual(formatBMetrics.curveMode, 'serial');
  assert.strictEqual(formatBMetrics.hasDateData, false);
  assert.strictEqual(formatB.meta.warnings['ESD-III'], formatBMetrics.warnings);
  assert.deepStrictEqual([
    formatAMetrics.total,
    formatAMetrics.installed,
    formatAMetrics.notInstalled,
    formatAMetrics.duplicates
  ], [170, 113, 52, 5]);

  Object.keys(expectedB).forEach(function (subdivision) {
    const count = statusCounts(formatB.records, subdivision);
    console.log('Format B ' + subdivision + ': ' + count.total + ' (' +
      count.installed + ' installed / ' + count.notInstalled +
      ' not installed / ' + count.duplicate + ' duplicate)');
  });
  Object.keys(expectedATotals).forEach(function (subdivision) {
    const count = statusCounts(formatA.records, subdivision);
    const detail = subdivision === 'ESD-III'
      ? ' (' + count.installed + ' installed / ' + count.notInstalled +
        ' not installed / ' + count.duplicate + ' duplicate)'
      : '';
    console.log('Format A ' + subdivision + ': ' + count.total + detail);
  });
}

main().catch(function (error) {
  console.error(error.message || error);
  process.exitCode = 1;
});
