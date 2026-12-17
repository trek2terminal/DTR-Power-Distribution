/* Computes subdivision-specific dashboard metrics from normalised records. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  const labels = Yitran.config.LABELS;

  function countBy(items, getKey) {
    const counts = Object.create(null);
    items.forEach(function (item) {
      const key = getKey(item);
      counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }

  function isValidDate(value) {
    return value instanceof Date && Number.isFinite(value.getTime());
  }

  function formatDate(value) {
    if (!isValidDate(value)) return 'N/A';
    return value.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).toUpperCase();
  }

  function serialValue(record, index) {
    const serial = Number(record.serial);
    return Number.isFinite(serial) ? serial : index + 1;
  }

  function bySurveyOrder(rows) {
    return rows.map(function (record, index) {
      return { record: record, index: index, serial: serialValue(record, index) };
    }).sort(function (first, second) {
      return first.serial - second.serial || first.index - second.index;
    });
  }

  function countPercent(count, total) {
    return (total ? count / total * 100 : 0).toFixed(1) + '%';
  }

  function topCapacityBuckets(rows) {
    const counts = countBy(rows, function (record) {
      return Number.isFinite(record.kva) ? String(record.kva) : labels.common.notAvailable;
    });
    const sorted = Object.entries(counts).sort(function (first, second) {
      return second[1] - first[1] || first[0].localeCompare(second[0], undefined, {
        numeric: true,
        sensitivity: 'base'
      });
    });
    if (sorted.length <= 9) return sorted;

    let visible = sorted.slice(0, 9);
    const notAvailable = sorted.find(function (entry) {
      return entry[0] === labels.common.notAvailable;
    });
    if (notAvailable && !visible.some(function (entry) {
      return entry[0] === labels.common.notAvailable;
    })) {
      visible = sorted.slice(0, 8).concat([notAvailable]);
    }
    const visibleNames = new Set(visible.map(function (entry) { return entry[0]; }));
    const otherCount = sorted.reduce(function (sum, entry) {
      return sum + (visibleNames.has(entry[0]) ? 0 : entry[1]);
    }, 0);
    visible.push(['Other', otherCount]);
    return visible.sort(function (first, second) {
      return second[1] - first[1] || first[0].localeCompare(second[0], undefined, {
        numeric: true,
        sensitivity: 'base'
      });
    });
  }

  function topReasonBuckets(records) {
    const counts = countBy(records, function (record) {
      return Yitran.config.shortenReason(record.reason);
    });
    const sorted = Object.entries(counts).sort(function (first, second) {
      return second[1] - first[1] || first[0].localeCompare(second[0]);
    });
    if (sorted.length <= 5) return sorted;
    const top = sorted.slice(0, 5);
    const otherCount = sorted.slice(5).reduce(function (sum, entry) {
      return sum + entry[1];
    }, 0);
    top.push(['Other', otherCount]);
    return top;
  }

  function duplicateReasonSummary(records) {
    const counts = countBy(records, function (record) {
      const reason = String(record.reason || '') + ' ' + String(record.remarks || '') +
        ' ' + String(record.rawStatus || '');
      if (/renamed/i.test(reason)) return 'Renamed';
      if (/on esd|on another sub-division|listed on another/i.test(reason)) {
        return 'On another sub-division';
      }
      if (/duplicate/i.test(reason)) return 'Duplicate entry';
      return 'Other';
    });
    return Object.entries(counts).map(function (entry) {
      return entry[0] + ': ' + entry[1];
    }).join(', ');
  }

  function qualityWarnings(rows, meta) {
    const messages = [];
    const details = [];
    const standardCapacity = new Set(Yitran.config.STANDARD_KVA);
    const unusualCapacity = rows.filter(function (record) {
      return Number.isFinite(record.kva) && !standardCapacity.has(record.kva);
    });
    if (unusualCapacity.length) {
      messages.push(unusualCapacity.length + ' unusual capacity ' +
        (unusualCapacity.length === 1 ? 'value' : 'values') + ' - check source');
      details.push('Unusual capacities:');
      unusualCapacity.forEach(function (record) {
        details.push('Sl.No ' + record.serial + ' • ' + (record.name || labels.map.unnamedDtr) +
          ' • ' + record.kva + ' kVA');
      });
    }

    const installedWithoutCapacity = rows.filter(function (record) {
      return record.status === 'I' && !Number.isFinite(record.kva);
    });
    if (installedWithoutCapacity.length) {
      messages.push(installedWithoutCapacity.length + ' installed DT' +
        (installedWithoutCapacity.length === 1 ? ' has' : 's have') + ' no capacity');
    }

    const unknownStatuses = new Set((meta && meta.unknownStatuses || []).map(function (value) {
      return String(value).trim();
    }).filter(Boolean));
    const unknownRows = rows.filter(function (record) {
      return unknownStatuses.has(String(record.rawStatus || '').trim());
    });
    if (unknownRows.length) {
      messages.push(unknownRows.length + ' row' +
        (unknownRows.length === 1 ? ' has' : 's have') + ' unknown status text');
      details.push('Unknown statuses:');
      Array.from(new Set(unknownRows.map(function (record) {
        return String(record.rawStatus || '').trim();
      }))).forEach(function (status) {
        details.push(status);
      });
    }

    const missingCoordinates = rows.filter(function (record) {
      return !Number.isFinite(record.lat) || !Number.isFinite(record.lon);
    });
    if (missingCoordinates.length) {
      messages.push(missingCoordinates.length + ' row' +
        (missingCoordinates.length === 1 ? ' has' : 's have') + ' no usable coordinates');
    }

    return { messages: messages, details: details };
  }

  function compute(records, subDivision, meta) {
    const normaliseSubdivision = Yitran.config.normaliseSubdivision;
    const selectedSubdivision = normaliseSubdivision(subDivision);
    const selected = records.filter(function (record) {
      return normaliseSubdivision(record.sd) === selectedSubdivision;
    });
    const rows = selected.map(function (record) {
      const status = record.status === 'installed' || record.status === 'I'
        ? 'I'
        : (record.status === 'duplicate' || record.status === 'D' ? 'D' : 'N');
      return Object.assign({}, record, { status: status });
    });
    const installedRecords = rows.filter(function (record) { return record.status === 'I'; });
    const notInstalledRecords = rows.filter(function (record) { return record.status === 'N'; });
    const duplicateRecords = rows.filter(function (record) { return record.status === 'D'; });
    const total = rows.length;
    const reconciledTotal =
      installedRecords.length + notInstalledRecords.length + duplicateRecords.length;
    if (reconciledTotal !== total) {
      console.warn('Installation status totals do not reconcile.', {
        total: total,
        installed: installedRecords.length,
        notInstalled: notInstalledRecords.length,
        duplicates: duplicateRecords.length
      });
    }

    function sumCapacity(items) {
      return items.reduce(function (sum, record) {
        return sum + (Number.isFinite(record.kva) ? record.kva : 0);
      }, 0);
    }

    const totalKva = sumCapacity(rows.filter(function (record) {
      return record.status !== 'D';
    }));
    const installedKva = sumCapacity(installedRecords);
    const reasons = topReasonBuckets(notInstalledRecords);
    const capacity = topCapacityBuckets(rows);
    const capacityMaxCount = capacity.reduce(function (maximum, entry) {
      return Math.max(maximum, entry[1]);
    }, 1);
    const datedRecords = rows.filter(function (record) { return isValidDate(record.dt); });
    const lastDate = datedRecords.length
      ? new Date(Math.max.apply(null, datedRecords.map(function (record) {
        return record.dt.getTime();
      })))
      : null;
    const hasDateData = datedRecords.length > 0;
    const monthAdds = lastDate
      ? installedRecords.filter(function (record) {
        return isValidDate(record.dt) &&
          record.dt.getMonth() === lastDate.getMonth() &&
          record.dt.getFullYear() === lastDate.getFullYear();
      }).length
      : 0;
    const dailyAdds = Object.create(null);
    installedRecords.filter(function (record) { return isValidDate(record.dt); })
      .sort(function (first, second) { return first.dt - second.dt; })
      .forEach(function (record) {
        const key = [
          record.dt.getFullYear(),
          String(record.dt.getMonth() + 1).padStart(2, '0'),
          String(record.dt.getDate()).padStart(2, '0')
        ].join('-');
        dailyAdds[key] = (dailyAdds[key] || 0) + 1;
      });

    let curve = [];
    const curveMode = hasDateData ? 'date' : Yitran.config.CURVE_FALLBACK;
    if (hasDateData) {
      let cumulative = 0;
      curve = [{ x: 0, y: 0 }];
      Object.keys(dailyAdds).sort().forEach(function (key, index) {
        cumulative += dailyAdds[key];
        curve.push({ x: index + 1, y: cumulative });
      });
      if (curve.length < 2) curve.push({ x: 1, y: 0 });
    } else if (curveMode === 'serial') {
      const survey = bySurveyOrder(rows);
      let cumulative = 0;
      const firstSerial = survey.length ? survey[0].serial : 1;
      curve = [{ x: firstSerial - 1, y: 0 }];
      survey.forEach(function (entry) {
        if (entry.record.status === 'I') cumulative++;
        curve.push({ x: entry.serial, y: cumulative });
      });
      if (curve.length < 2) curve.push({ x: firstSerial, y: 0 });
    }

    const recent = hasDateData
      ? datedRecords.slice()
        .sort(function (first, second) { return second.dt - first.dt; })
        .slice(0, 4)
      : bySurveyOrder(rows).slice(0, 4).map(function (entry) { return entry.record; });
    const counts = {
      I: installedRecords.length,
      N: notInstalledRecords.length,
      D: duplicateRecords.length
    };
    const pct = {
      installed: countPercent(counts.I, total),
      notInstalled: countPercent(counts.N, total),
      duplicates: countPercent(counts.D, total)
    };
    const hasGps = meta && typeof meta.hasGps === 'boolean'
      ? meta.hasGps
      : rows.filter(function (record) {
        return Number.isFinite(record.lat) && Number.isFinite(record.lon);
      }).length >= 3;
    const warnings = qualityWarnings(rows, meta);
    if (meta) {
      if (Array.isArray(meta.warnings)) {
        meta.importWarnings = meta.warnings.slice();
        meta.warnings = Object.create(null);
      } else if (!meta.warnings || typeof meta.warnings !== 'object') {
        meta.warnings = Object.create(null);
      }
      meta.warnings[selectedSubdivision] = warnings;
    }

    return {
      subDivision: selectedSubdivision,
      shortSubDivision: selectedSubdivision.replace('-', ' ').toUpperCase(),
      total: total,
      installed: installedRecords.length,
      notInstalled: notInstalledRecords.length,
      duplicates: duplicateRecords.length,
      totalKva: totalKva,
      installedKva: installedKva,
      pct: pct,
      reasons: reasons,
      capacity: capacity,
      capacityMaxCount: capacityMaxCount,
      duplicateReasonSummary: duplicateReasonSummary(duplicateRecords),
      recent: recent,
      curve: curve,
      curveMax: curve.reduce(function (maximum, point) {
        return Math.max(maximum, point.y);
      }, 1),
      curveMode: curveMode,
      hasDateData: hasDateData,
      hasGps: hasGps,
      hasCapacity: Boolean(meta && meta.hasCapacity),
      monthAdds: monthAdds,
      lastDate: lastDate,
      dataAsOf: hasDateData ? formatDate(lastDate) : formatDate(meta && meta.fileDate),
      dateLabel: hasDateData ? labels.header.dataAsOf : labels.header.fileDate,
      footerDateLabel: hasDateData ? labels.header.footerDataAsOf : labels.header.footerFileDate,
      warnings: warnings,
      records: rows,
      statusGroups: [
        {
          key: 'I',
          label: labels.statuses.I.label,
          count: installedRecords.length,
          description: labels.statuses.I.description
        },
        {
          key: 'N',
          label: labels.statuses.N.label,
          count: notInstalledRecords.length,
          description: labels.statuses.N.description
        },
        {
          key: 'D',
          label: labels.statuses.D.label,
          count: duplicateRecords.length,
          description: labels.statuses.D.description
        }
      ]
    };
  }

  Yitran.aggregate = { compute: compute };
})(window);
