// ============================================
// VYNK — Lead Inbox (Mini-CRM de Contactos Capturados)
// Zero-dependency, DOM-safe (textContent only), synced with analytics.js
// ============================================
(function () {
  var STRICT_EMAIL_RE = /^[^\s@?&#<>",;]+@[^\s@?&#<>",;]+\.[^\s@?&#<>",;]+$/;
  var STRICT_ID_RE = /^[1-9]\d*$/;

  var activeProfileId = null;
  var loadSeq = 0;
  var leadsData = [];
  var isDemoMode = false;

  function csvCell(val) {
    if (typeof window.vynkCsvCell === 'function') {
      return window.vynkCsvCell(val);
    }
    var s = String(val == null ? '' : val).replace(/\r?\n/g, ' ').trim();
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function formatLeadDate(raw) {
    if (!raw) return '';
    var d = new Date(raw);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function notify(msg, type) {
    if (typeof window.showToast === 'function') {
      window.showToast(msg, type || 'info');
    }
  }

  function updateBadge(count) {
    var badge = document.getElementById('leads-count-badge');
    if (badge) badge.textContent = String(count);
  }

  function renderEmpty(message) {
    var list = document.getElementById('leads-list');
    if (!list) return;
    list.textContent = '';
    var li = document.createElement('li');
    li.className = 'activity-item';
    var msg = document.createElement('div');
    msg.className = 'activity-date';
    msg.textContent = message;
    li.appendChild(msg);
    list.appendChild(li);
  }

  function getFilteredLeads() {
    var input = document.getElementById('leads-search-input');
    var q = input ? String(input.value || '').trim().toLowerCase() : '';
    if (!q) return leadsData;
    return leadsData.filter(function (lead) {
      var nombre = String(lead.nombre || '').toLowerCase();
      var email = String(lead.email || '').toLowerCase();
      return nombre.indexOf(q) !== -1 || email.indexOf(q) !== -1;
    });
  }

  function renderLeads() {
    var list = document.getElementById('leads-list');
    if (!list) return;

    updateBadge(leadsData.length);

    if (isDemoMode) {
      renderEmpty('Modo demo: cuando alguien use "Intercambiar contacto" en tu tarjeta, aparecerá aquí.');
      return;
    }

    var filtered = getFilteredLeads();
    if (leadsData.length === 0) {
      renderEmpty('Aún no hay contactos capturados en esta tarjeta. Activa "Intercambiar contacto" al compartirla.');
      return;
    }
    if (filtered.length === 0) {
      renderEmpty('No se encontraron contactos que coincidan con tu búsqueda.');
      return;
    }

    list.textContent = '';
    filtered.forEach(function (lead) {
      var li = document.createElement('li');
      li.className = 'lead-item';
      li.setAttribute('data-lead-id', String(lead.id));

      var main = document.createElement('div');
      main.className = 'lead-main';

      var nameEl = document.createElement('div');
      nameEl.className = 'lead-name';
      nameEl.textContent = lead.nombre || 'Contacto sin nombre';

      var emailEl = document.createElement('div');
      emailEl.className = 'lead-email';
      emailEl.textContent = lead.email || '';

      var metaEl = document.createElement('div');
      metaEl.className = 'lead-meta';
      var dateStr = formatLeadDate(lead.fecha);
      metaEl.textContent = dateStr ? ('Capturado el ' + dateStr) : 'Capturado recientemente';

      main.appendChild(nameEl);
      main.appendChild(emailEl);
      main.appendChild(metaEl);

      var actions = document.createElement('div');
      actions.className = 'lead-actions';

      var cleanEmail = String(lead.email || '').trim();
      if (STRICT_EMAIL_RE.test(cleanEmail)) {
        var mailLink = document.createElement('a');
        mailLink.className = 'ms-pill';
        mailLink.href = 'mailto:' + cleanEmail.split('@').map(encodeURIComponent).join('@');
        mailLink.textContent = 'Enviar correo';
        mailLink.style.textDecoration = 'none';
        actions.appendChild(mailLink);
      }

      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'ms-pill lead-btn-delete';
      delBtn.style.cursor = 'pointer';
      delBtn.textContent = 'Eliminar';
      delBtn.setAttribute('data-lead-delete-id', String(lead.id));
      actions.appendChild(delBtn);

      li.appendChild(main);
      li.appendChild(actions);
      list.appendChild(li);
    });
  }

  function loadLeads(perfilId) {
    var idStr = String(perfilId || '').trim();
    if (!idStr) return;

    if (idStr === 'demo' || !STRICT_ID_RE.test(idStr)) {
      ++loadSeq;
      activeProfileId = 'demo';
      isDemoMode = true;
      leadsData = [];
      renderLeads();
      return;
    }

    if (idStr === activeProfileId && !isDemoMode) return;
    activeProfileId = idStr;
    isDemoMode = false;

    var seq = ++loadSeq;
    renderEmpty('Cargando contactos...');

    if (typeof window.api !== 'function') {
      renderEmpty('No se pudo inicializar el cliente de API.');
      return;
    }

    window.api('/perfiles/' + encodeURIComponent(idStr) + '/suscriptores')
      .then(function (data) {
        if (seq !== loadSeq) return; // Respuesta obsoleta tras cambiar de perfil
        if (!Array.isArray(data)) {
          leadsData = [];
          renderEmpty((data && data.error) ? data.error : 'No se pudieron cargar los contactos.');
          updateBadge(0);
          return;
        }
        leadsData = data;
        renderLeads();
      })
      .catch(function (err) {
        if (seq !== loadSeq) return;
        leadsData = [];
        renderEmpty((err && err.error) ? err.error : 'Error de conexión al cargar contactos.');
        updateBadge(0);
      });
  }

  function handleDeleteClick(btn) {
    var leadId = btn.getAttribute('data-lead-delete-id');
    if (!leadId || !STRICT_ID_RE.test(leadId)) return;

    if (btn.getAttribute('data-armed') !== 'true') {
      btn.setAttribute('data-armed', 'true');
      btn.classList.add('is-confirming');
      btn.textContent = '¿Confirmar?';
      setTimeout(function () {
        if (btn && btn.isConnected && btn.getAttribute('data-armed') === 'true' && !btn.disabled) {
          btn.removeAttribute('data-armed');
          btn.classList.remove('is-confirming');
          btn.textContent = 'Eliminar';
        }
      }, 3500);
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Eliminando...';

    window.api('/suscriptores/' + encodeURIComponent(leadId), { method: 'DELETE' })
      .then(function (res) {
        if (res && res.ok) {
          leadsData = leadsData.filter(function (l) { return String(l.id) !== String(leadId); });
          renderLeads();
          notify('Contacto eliminado', 'success');
        } else {
          btn.disabled = false;
          btn.removeAttribute('data-armed');
          btn.classList.remove('is-confirming');
          btn.textContent = 'Eliminar';
          notify((res && res.error) ? res.error : 'No se pudo eliminar el contacto', 'error');
        }
      })
      .catch(function (err) {
        btn.disabled = false;
        btn.removeAttribute('data-armed');
        btn.classList.remove('is-confirming');
        btn.textContent = 'Eliminar';
        notify((err && err.error) ? err.error : 'Error de red al eliminar contacto', 'error');
      });
  }

  function exportLeadsCsv() {
    var rows = getFilteredLeads();
    if (!rows.length) {
      notify('No hay contactos para exportar', 'info');
      return;
    }

    var lines = [
      [csvCell('Nombre'), csvCell('Email'), csvCell('Fecha')].join(',')
    ];
    rows.forEach(function (l) {
      lines.push([
        csvCell(l.nombre || ''),
        csvCell(l.email || ''),
        csvCell(l.fecha || '')
      ].join(','));
    });

    var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'vynk-leads-' + (activeProfileId || 'perfil') + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    notify('CSV de contactos descargado', 'success');
  }

  function syncFromSelect() {
    var sel = document.getElementById('profile-select');
    if (!sel || !sel.value) return;
    loadLeads(sel.value);
  }

  function initLeadInbox() {
    var section = document.getElementById('vynk-lead-inbox');
    if (!section) return;

    var searchInput = document.getElementById('leads-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', renderLeads);
    }

    var exportBtn = document.getElementById('btn-export-leads-csv');
    if (exportBtn) {
      exportBtn.addEventListener('click', exportLeadsCsv);
    }

    var list = document.getElementById('leads-list');
    if (list) {
      list.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-lead-delete-id]');
        if (btn && !btn.disabled) handleDeleteClick(btn);
      });
    }

    // 1. Custom event desde analytics.js
    window.addEventListener('vynk:profile-change', function (e) {
      if (e && e.detail && e.detail.perfilId) {
        loadLeads(e.detail.perfilId);
      }
    });

    // 2. Cambio manual y observer sobre #profile-select (fallback cero carreras)
    var sel = document.getElementById('profile-select');
    if (sel) {
      sel.addEventListener('change', syncFromSelect);
      if (typeof MutationObserver !== 'undefined') {
        new MutationObserver(syncFromSelect).observe(sel, { childList: true });
      }
      syncFromSelect();
    }

    // 3. Si ?id= viene en URL y select aún está vacío, iniciar de inmediato
    if (!activeProfileId) {
      var urlId = new URLSearchParams(window.location.search).get('id');
      if (urlId && STRICT_ID_RE.test(urlId)) {
        loadLeads(urlId);
      }
    }
  }

  window.exportVynkLeadsCsv = exportLeadsCsv;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLeadInbox);
  } else {
    initLeadInbox();
  }
})();
