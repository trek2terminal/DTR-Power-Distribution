/* Dashboard colours, labels, column aliases, and shared formatting helpers. */
(function (root) {
  const Yitran = root.Yitran = root.Yitran || {};
  const colors = { I: '#2cff8a', N: '#ff4a4a', D: '#ffb02e' };
  const aliases = {
    subdivision: ['subdivision'],
    installationstatus: ['installationstatus'],
    dtrname: ['dtrname'],
    capacity: ['capacity'],
    reason: ['reason'],
    remarks: ['remarks'],
    dculatitude: ['dculatitude'],
    dculongitude: ['dculongitude'],
    installationdate: ['installationdate']
  };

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
    formatNumber: formatNumber
  };
})(window);
