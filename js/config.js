/* Dashboard colours, labels, column aliases, and shared formatting helpers. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  const colors = { I: '#2cff8a', N: '#ff4a4a', D: '#ffb02e' };
  const aliases = {
    subdivision: ['subdivision', 'subdivisionname', 'subdivisioncode'],
    installationstatus: ['installationstatus'],
    dtrname: ['dtrname', 'transformername', 'distributiontransformername'],
    capacity: ['capacity', 'kva', 'ratedcapacity', 'transformercapacity'],
    reason: ['reason'],
    remarks: ['remarks', 'remark'],
    dculatitude: ['dculatitude', 'latitude', 'lat'],
    dculongitude: ['dculongitude', 'longitude', 'lon', 'lng'],
    installationdate: [
      'installationdatetime',
      'installationdateandtime',
      'installationdate',
      'dateofinstallation'
    ]
  };

  function normaliseColumnName(value) {
    return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function normaliseSubdivision(value) {
    return String(value || '').trim().replace(/\s+/g, ' ').toUpperCase();
  }

  function compareSubdivisions(first, second) {
    return first.localeCompare(second, undefined, { numeric: true, sensitivity: 'base' });
  }

  function shortenReason(reason) {
    const text = String(reason || '').replace(/ ?\(.*\)/, '');
    return text
      .replace('Dedicated DT – Single Consumer Only', 'Single Consumer DT')
      .replace('Dedicated DT - Single Consumer Only', 'Single Consumer DT')
      .replace(/Non-?JNJ Meters Only.*/, 'Non-JNJ Meters Only')
      .replace('No Meter Under Dedicated DT', 'No Meter')
      .replace('DT Not Available at Site', 'DT Removed / Shifted')
      .replace('Duplicate Entry', 'Duplicate Entry') || 'Not specified';
  }

  function formatNumber(value) {
    return Math.round(value).toLocaleString('en-IN');
  }

  Yitran.config = {
    colors: colors,
    aliases: aliases,
    shortenReason: shortenReason,
    formatNumber: formatNumber,
    normaliseColumnName: normaliseColumnName,
    normaliseSubdivision: normaliseSubdivision,
    compareSubdivisions: compareSubdivisions
  };
})(window);
