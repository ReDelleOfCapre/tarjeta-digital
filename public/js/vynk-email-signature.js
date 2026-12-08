// ============================================================
// VYNK Email Signature Generator (Gmail / Outlook HTML-Safe)
// Genera firmas de correo con tablas inline-CSS compatibles
// con Gmail, Apple Mail y Outlook. Escapa todo input (cero XSS).
// ============================================================
(function () {
  if (typeof document === 'undefined') return;

  var activeStyle = 'corporate';

  function escHtml(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getSignatureData() {
    var nameEl = document.getElementById('share-name');
    var slug = new URLSearchParams(location.search).get('slug') || 'vynk';
    var roleEl = document.getElementById('sig-role-input');
    var phoneEl = document.getElementById('sig-phone-input');

    var name = (nameEl && nameEl.textContent && nameEl.textContent.trim() !== 'Cargando tarjeta...')
      ? nameEl.textContent.trim()
      : 'Tu Nombre';
    var role = (roleEl && roleEl.value.trim()) || 'Director · Tarjeta Digital VYNK';
    var phone = (phoneEl && phoneEl.value.trim()) || '';
    var url = location.origin + '/u/' + encodeURIComponent(slug) + '?utm_source=email&utm_medium=signature';

    return { name: name, role: role, phone: phone, url: url };
  }

  function buildSignatureHtml(styleKey) {
    var style = styleKey || activeStyle;
    var d = getSignatureData();
    var safeName = escHtml(d.name);
    var safeRole = escHtml(d.role);
    var safePhone = escHtml(d.phone);
    var safeUrl = escHtml(d.url);

    if (style === 'minimal') {
      return (
        '<table cellpadding="0" cellspacing="0" border="0" style="font-family:Inter,Arial,sans-serif;color:#1D1D1F;line-height:1.4;">' +
        '<tr><td style="padding:8px 0;">' +
        '<div style="font-size:16px;font-weight:700;color:#1D1D1F;">' + safeName + '</div>' +
        '<div style="font-size:13px;color:#6E6E73;margin-top:2px;">' + safeRole + '</div>' +
        (safePhone ? '<div style="font-size:12px;color:#6E6E73;margin-top:4px;">Tel: ' + safePhone + '</div>' : '') +
        '<div style="margin-top:10px;">' +
        '<a href="' + safeUrl + '" target="_blank" rel="noopener" style="display:inline-block;background:#121212;color:#F5D9C4;text-decoration:none;font-size:12px;font-weight:600;padding:7px 14px;border-radius:999px;">Ver Tarjeta Digital VYNK &rarr;</a>' +
        '</div>' +
        '</td></tr></table>'
      );
    }

    // Default: corporate (left navy bar)
    return (
      '<table cellpadding="0" cellspacing="0" border="0" style="font-family:Inter,Arial,sans-serif;color:#1D1D1F;line-height:1.45;">' +
      '<tr>' +
      '<td style="width:4px;background:#173B63;border-radius:4px;">&nbsp;</td>' +
      '<td style="padding:4px 0 4px 14px;">' +
      '<div style="font-size:16px;font-weight:700;color:#1D1D1F;">' + safeName + '</div>' +
      '<div style="font-size:13px;color:#555555;margin-top:2px;">' + safeRole + '</div>' +
      (safePhone ? '<div style="font-size:12px;color:#555555;margin-top:4px;">' + safePhone + '</div>' : '') +
      '<div style="margin-top:8px;">' +
      '<a href="' + safeUrl + '" target="_blank" rel="noopener" style="color:#173B63;font-size:12.5px;font-weight:700;text-decoration:none;">Abrir mi Tarjeta Digital VYNK &nearr;</a>' +
      '</div>' +
      '</td>' +
      '</tr></table>'
    );
  }

  function renderSignaturePreview() {
    var box = document.getElementById('sig-preview-box');
    if (!box) return '';
    var html = buildSignatureHtml(activeStyle);
    box.innerHTML = html;
    box.setAttribute('data-sig-style', activeStyle);
    return html;
  }

  window.buildVynkEmailSignature = buildSignatureHtml;

  window.selectSignatureStyle = function (styleKey, btnEl) {
    if (styleKey !== 'corporate' && styleKey !== 'minimal') return;
    activeStyle = styleKey;
    var group = document.getElementById('sig-style-pills');
    if (group) {
      group.querySelectorAll('button[data-sig-style]').forEach(function (b) {
        b.classList.toggle('active', b === btnEl || b.getAttribute('data-sig-style') === styleKey);
      });
    }
    renderSignaturePreview();
  };

  window.copyVynkSignatureHtml = function () {
    var html = renderSignaturePreview();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(html).then(function () {
        if (typeof showToast === 'function') showToast('HTML de firma copiado', 'success');
      }).catch(function () {
        if (typeof showToast === 'function') showToast('Firma HTML generada', 'info');
      });
    }
    return html;
  };

  window.copyVynkSignatureRich = async function () {
    var html = renderSignaturePreview();
    var d = getSignatureData();
    var plain = d.name + '\n' + d.role + (d.phone ? '\n' + d.phone : '') + '\n' + d.url;
    try {
      if (navigator.clipboard && typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
        var item = new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([plain], { type: 'text/plain' })
        });
        await navigator.clipboard.write([item]);
        if (typeof showToast === 'function') showToast('Firma lista para pegar en Gmail/Outlook', 'success');
        return html;
      }
    } catch (_) {
      // Fallback a copiar HTML plano
    }
    return window.copyVynkSignatureHtml();
  };

  function initSignatureStudio() {
    var roleEl = document.getElementById('sig-role-input');
    var phoneEl = document.getElementById('sig-phone-input');
    var shareName = document.getElementById('share-name');
    if (roleEl) roleEl.addEventListener('input', renderSignaturePreview);
    if (phoneEl) phoneEl.addEventListener('input', renderSignaturePreview);
    if (shareName && typeof MutationObserver !== 'undefined') {
      var obs = new MutationObserver(renderSignaturePreview);
      obs.observe(shareName, { childList: true, characterData: true, subtree: true });
    }
    renderSignaturePreview();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSignatureStudio);
  } else {
    initSignatureStudio();
  }
})();
