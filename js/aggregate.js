/* Computes subdivision-specific dashboard metrics from normalised records. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};

  function countBy(items, getKey) {
    const counts = {};
    items.forEach(function (item) {
      const key = getKey(item);
      counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }

  function percentage(value, total) {
    return (total ? value / total * 100 : 0).toFixed(1) + '%';
  }

  function mapPoints(records) {
    const latitudes = records.map(function (record) { return record.lat; }).filter(Boolean);
    const longitudes = records.map(function (record) { return record.lon; }).filter(Boolean);
    if (!latitudes.length || !longitudes.length) return [];

    const minLongitude = Math.min.apply(null, longitudes);
    const maxLongitude = Math.max.apply(null, longitudes);
    const minLatitude = Math.min.apply(null, latitudes);
    const maxLatitude = Math.max.apply(null, latitudes);
    return records.filter(function (record) { return record.lat && record.lon; }).map(function (record) {
      return {
        x: 15 + (record.lon - minLongitude) / ((maxLongitude - minLongitude) || 1) * 670,
        y: 12 + (maxLatitude - record.lat) / ((maxLatitude - minLatitude) || 1) * 136,
        status: record.status
      };
    });
  }

  function mapLinks(points) {
    const links = [];
    points.forEach(function (point, index) {
      let nearest = null;
      let distance = 1e9;
      points.forEach(function (candidate, candidateIndex) {
        const dx = point.x - candidate.x;
        const dy = point.y - candidate.y;
        const nextDistance = dx * dx + dy * dy;
        if (candidateIndex !== index && nextDistance < distance) {
          distance = nextDistance;
          nearest = candidate;
        }
      });
      if (nearest && distance < 9000) links.push({ from: point, to: nearest });
    });
    return links;
  }

  function compute(records, subDivision) {
    const selected = records.filter(function (record) { return record.sd === subDivision; });
    const nameCounts = countBy(selected, function (record) {
      return record.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    });
    const rows = selected.map(function (record) {
      const nameKey = record.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      const status = record.done ? 'I' :
        (/duplicate/i.test(record.reason + record.rem) || nameCounts[nameKey] > 1 ? 'D' : 'N');
      return Object.assign({}, record, { status: status });
    });
    const installedRecords = rows.filter(function (record) { return record.status === 'I'; });
    const notInstalledRecords = rows.filter(function (record) { return record.status === 'N'; });
    const duplicateRecords = rows.filter(function (record) { return record.status === 'D'; });
    const total = rows.length;

    function sumCapacity(items) {
      return items.reduce(function (sum, record) { return sum + (record.kva || 0); }, 0);
    }

    const totalKva = sumCapacity(rows);
    const installedKva = sumCapacity(installedRecords);
    const reasonCounts = countBy(notInstalledRecords, function (record) {
      return Yitran.config.shortenReason(record.reason);
    });
    const reasons = Object.entries(reasonCounts).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5);
    const capacityCounts = countBy(rows, function (record) {
      return record.kva == null ? 'N/A' : String(record.kva);
    });
    const capacity = Object.entries(capacityCounts).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 9);
    const capacityMaxCount = capacity.length ? capacity[0][1] : 1;
    const datedRecords = rows.filter(function (record) { return !isNaN(record.dt); });
    const lastDate = datedRecords.length
      ? new Date(Math.max.apply(null, datedRecords.map(function (record) { return record.dt; })))
      : new Date();
    const monthAdds = installedRecords.filter(function (record) {
      return !isNaN(record.dt) && record.dt.getMonth() === lastDate.getMonth() &&
        record.dt.getFullYear() === lastDate.getFullYear();
    }).length;
    const dailyAdds = {};
    installedRecords.filter(function (record) { return !isNaN(record.dt); })
      .sort(function (a, b) { return a.dt - b.dt; })
      .forEach(function (record) {
        const dateKey = record.dt.toISOString().slice(0, 10);
        dailyAdds[dateKey] = (dailyAdds[dateKey] || 0) + 1;
      });
    let cumulative = 0;
    const curve = Object.values(dailyAdds).map(function (value) { return cumulative += value; });
    if (curve.length < 2) curve.unshift(0);

    const recent = datedRecords.slice().sort(function (a, b) { return b.dt - a.dt; }).slice(0, 4);
    const dataAsOf = lastDate.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).toUpperCase();
    const monthLabel = lastDate.toLocaleDateString('en-GB', {
      month: 'long',
      year: 'numeric'
    });
    const pct = {
      installed: percentage(installedRecords.length, total),
      notInstalled: percentage(notInstalledRecords.length, total),
      duplicates: percentage(duplicateRecords.length, total)
    };
    const map = mapPoints(rows);

    return {
      subDivision: subDivision,
      shortSubDivision: subDivision.replace('-', ' ').toUpperCase(),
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
      curveMax: Math.max.apply(null, curve.concat([1])),
      monthAdds: monthAdds,
      monthLabel: monthLabel,
      lastDate: lastDate,
      dataAsOf: dataAsOf,
      records: rows,
      statusGroups: [
        { key: 'I', label: 'INSTALLED', count: installedRecords.length, description: 'Grid Capacity Active' },
        { key: 'N', label: 'NOT INSTALLED', count: notInstalledRecords.length, description: 'Pending Setup' },
        { key: 'D', label: 'DUPLICATES', count: duplicateRecords.length, description: 'Conflict Rate' }
      ],
      points: map,
      mapLinks: mapLinks(map)
    };
  }

  Yitran.aggregate = { compute: compute };
})(window);
