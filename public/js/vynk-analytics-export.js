// ============================================================
// VYNK Analytics — Exportador CSV + Resumen Ejecutivo
// Sanitiza celdas contra CSV formula injection (=, +, -, @).
// ============================================================
(function () {
  if (typeof document === 'undefined') return;

  function csvCell(val) {
    var s = String(val == null ? '' : val).replace(/\r?\n/g, ' ').trim();
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    if (/[",]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function readCurrentMetrics() {
    var select = document.getElementById('profile-select');
    var profileName = (select && select.selectedOptions && select.selectedOptions[0])
      ? select.selectedOptions[0].textContent.trim()
      : 'Perfil VYNK';

    var visits = (document.getElementById('stat-visits') || {}).textContent || '0';
    var interactions = (document.getElementById('stat-interactions') || {}).textContent || '0';
    var conversion = (document.getElementById('stat-conversion') || {}).textContent || '0%';
    var topEvent = (document.getElementById('stat-top-event') || {}).textContent || '-';

    var rows = [];
    document.querySelectorAll('#activity-list li').forEach(function (li) {
      var text = (li.textContent || '').replace(/\s+/g, ' ').trim();
      if (text) rows.push(text);
    });

    return {
      profileName: profileName,
      visits: visits.trim(),
      interactions: interactions.trim(),
      conversion: conversion.trim(),
      topEvent: topEvent.trim(),
      activity: rows
    };
  }

  function buildCsv() {
    var m = readCurrentMetrics();
    var dateIso = new Date().toISOString().slice(0, 10);
    var lines = [
      ['Seccion', 'Metrica', 'Valor', 'Fecha'].map(csvCell).join(','),
      ['Resumen', 'Perfil', m.profileName, dateIso].map(csvCell).join(','),
      ['KPI', 'Visitas Totales', m.visits, dateIso].map(csvCell).join(','),
      ['KPI', 'Interacciones', m.interactions, dateIso].map(csvCell).join(','),
      ['KPI', 'Tasa de Conversion', m.conversion, dateIso].map(csvCell).join(','),
      ['KPI', 'Canal Principal', m.topEvent, dateIso].map(csvCell).join(',')
    ];
    m.activity.forEach(function (entry, idx) {
      lines.push(['Actividad', 'Evento #' + (idx + 1), entry, dateIso].map(csvCell).join(','));
    });
    return '\uFEFF' + lines.join('\r\n');
  }

  function buildExecutiveSummary() {
    var m = readCurrentMetrics();
    return [
      'Reporte Ejecutivo VYNK — ' + m.profileName,
      '• Visitas Totales: ' + m.visits,
      '• Interacciones: ' + m.interactions,
      '• Tasa de Conversión: ' + m.conversion,
      '• Canal más efectivo: ' + m.topEvent
    ].join('\n');
  }

  window.vynkCsvCell = csvCell;
  window.buildVynkAnalyticsCsv = buildCsv;
  window.buildVynkExecutiveSummary = buildExecutiveSummary;

  window.exportVynkAnalyticsCsv = function () {
    var csv = buildCsv();
    var dateIso = new Date().toISOString().slice(0, 10);
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'vynk-analiticas-' + dateIso + '.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    if (typeof showToast === 'function') showToast('Reporte CSV descargado', 'success');
  };

  window.copyVynkExecutiveSummary = function () {
    var summary = buildExecutiveSummary();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(summary).then(function () {
        if (typeof showToast === 'function') showToast('Resumen ejecutivo copiado', 'success');
      }).catch(function () {
        if (typeof showToast === 'function') showToast('Resumen listo para compartir', 'info');
      });
    } else if (typeof showToast === 'function') {
      showToast('Resumen ejecutivo generado', 'info');
    }
    return summary;
  };
})();
