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

  function normaliseName(name) {
    return String(name == null ? '' : name).toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function isValidDate(value) {
    return value instanceof Date && Number.isFinite(value.getTime());
  }

  function formattedPercentages(counts, total) {
    const keys = ['I', 'N', 'D'];
    const shares = keys.map(function (key, index) {
      const exactTenths = total ? counts[key] / total * 1000 : 0;
      const tenths = Math.floor(exactTenths);
      return {
        key: key,
        index: index,
        tenths: tenths,
        remainder: exactTenths - tenths
      };
    });
    if (total) {
      let tenthsLeft = 1000 - shares.reduce(function (sum, share) {
        return sum + share.tenths;
      }, 0);
      shares.slice().sort(function (first, second) {
        return second.remainder - first.remainder || first.index - second.index;
      }).forEach(function (share) {
        if (tenthsLeft > 0) {
          shares[share.index].tenths++;
          tenthsLeft--;
        }
      });
    }

    return {
      installed: (shares[0].tenths / 10).toFixed(1) + '%',
      notInstalled: (shares[1].tenths / 10).toFixed(1) + '%',
      duplicates: (shares[2].tenths / 10).toFixed(1) + '%'
    };
  }

  function dateKey(date) {
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0')
    ].join('-');
  }

  function compute(records, subDivision) {
    const normaliseSubdivision = Yitran.config.normaliseSubdivision;
    const selectedSubdivision = normaliseSubdivision(subDivision);
    const selected = records.filter(function (record) {
      return normaliseSubdivision(record.sd) === selectedSubdivision;
    });
    const nameCounts = countBy(selected.filter(function (record) {
      return normaliseName(record.name) !== '';
    }), function (record) {
      return normaliseName(record.name);
    });
    const rows = selected.map(function (record) {
      const nameKey = normaliseName(record.name);
      const notInstalled = !record.done;
      const isDuplicate = notInstalled && (
        /duplicate/i.test(String(record.reason || '') + ' ' + String(record.rem || '')) ||
        (nameKey !== '' && nameCounts[nameKey] > 1)
      );
      return Object.assign({}, record, {
        status: record.done ? 'I' : (isDuplicate ? 'D' : 'N')
      });
    });
    const installedRecords = rows.filter(function (record) { return record.status === 'I'; });
    const notInstalledRecords = rows.filter(function (record) { return record.status === 'N'; });
    const duplicateRecords = rows.filter(function (record) { return record.status === 'D'; });
    const total = rows.length;
    const reconciledTotal =
      installedRecords.length + notInstalledRecords.length + duplicateRecords.length;
    const totalsReconcile = reconciledTotal === total;
    console.assert(totalsReconcile, 'Installation status totals must match the selected record count.');
    if (!totalsReconcile) {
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

    const totalKva = sumCapacity(rows);
    const installedKva = sumCapacity(installedRecords);
    const reasonCounts = countBy(notInstalledRecords, function (record) {
      return Yitran.config.shortenReason(record.reason);
    });
    const reasons = Object.entries(reasonCounts)
      .sort(function (first, second) { return second[1] - first[1]; })
      .slice(0, 5);
    const capacityCounts = countBy(rows, function (record) {
      return Number.isFinite(record.kva) ? String(record.kva) : labels.common.notAvailable;
    });
    const capacity = Object.entries(capacityCounts)
      .sort(function (first, second) { return second[1] - first[1]; })
      .slice(0, 9);
    const capacityMaxCount = capacity.length ? capacity[0][1] : 1;
    const datedRecords = rows.filter(function (record) { return isValidDate(record.dt); });
    const lastDate = datedRecords.length
      ? new Date(Math.max.apply(null, datedRecords.map(function (record) { return record.dt.getTime(); })))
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
        const key = dateKey(record.dt);
        dailyAdds[key] = (dailyAdds[key] || 0) + 1;
      });
    let cumulative = 0;
    const curve = [];
    if (hasDateData) {
      curve.push(0);
      Object.keys(dailyAdds).sort().forEach(function (key) {
        cumulative += dailyAdds[key];
        curve.push(cumulative);
      });
      if (curve.length < 2) curve.push(0);
    }

    const recent = datedRecords.slice()
      .sort(function (first, second) { return second.dt - first.dt; })
      .slice(0, 4);
    const dataAsOf = lastDate
      ? lastDate.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }).toUpperCase()
      : labels.common.noDateUpper;
    const counts = {
      I: installedRecords.length,
      N: notInstalledRecords.length,
      D: duplicateRecords.length
    };
    const pct = formattedPercentages(counts, total);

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
      recent: recent,
      curve: curve,
      curveMax: curve.reduce(function (maximum, value) {
        return Math.max(maximum, value);
      }, 1),
      hasDateData: hasDateData,
      monthAdds: monthAdds,
      lastDate: lastDate,
      dataAsOf: dataAsOf,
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
