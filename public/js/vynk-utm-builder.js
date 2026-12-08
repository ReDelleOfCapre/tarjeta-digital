// ============================================================
// VYNK UTM Campaign Link Builder (Atribución de Canales)
// Genera enlaces rastreables para Instagram, TikTok, NFC,
// QR de mostrador y WhatsApp con campaña sanitizada.
// ============================================================
(function () {
  if (typeof document === 'undefined') return;

  var PRESETS = {
    instagram: { source: 'instagram', medium: 'bio', label: 'Instagram' },
    tiktok:    { source: 'tiktok',    medium: 'bio', label: 'TikTok' },
    nfc:       { source: 'nfc_card',  medium: 'tap', label: 'Tarjeta NFC' },
    qr_mesa:   { source: 'qr_stand',  medium: 'print', label: 'QR Mostrador' },
    whatsapp:  { source: 'whatsapp',  medium: 'chat', label: 'WhatsApp' }
  };

  var activeChannel = 'instagram';

  function sanitizeCampaign(raw) {
    return String(raw || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40);
  }

  function buildTrackedUrl(channelKey, campaignRaw) {
    var params = new URLSearchParams(location.search);
    var slug = params.get('slug') || 'vynk';
    var preset = PRESETS[channelKey] || PRESETS.instagram;
    var base = location.origin + '/u/' + encodeURIComponent(slug);
    var utm = new URLSearchParams();
    utm.set('utm_source', preset.source);
    utm.set('utm_medium', preset.medium);
    var camp = sanitizeCampaign(campaignRaw);
    if (camp) utm.set('utm_campaign', camp);
    return base + '?' + utm.toString();
  }

  function updateUtmPreview() {
    var out = document.getElementById('utm-preview-url');
    var campInput = document.getElementById('utm-campaign-input');
    if (!out) return '';
    var url = buildTrackedUrl(activeChannel, campInput ? campInput.value : '');
    out.textContent = url;
    out.setAttribute('data-utm-channel', activeChannel);
    return url;
  }

  window.vynkSanitizeCampaign = sanitizeCampaign;
  window.buildVynkTrackedUrl = buildTrackedUrl;

  window.selectUtmChannel = function (channelKey, btnEl) {
    if (!PRESETS[channelKey]) return;
    activeChannel = channelKey;
    var group = document.getElementById('utm-channel-pills');
    if (group) {
      group.querySelectorAll('button[data-channel]').forEach(function (b) {
        b.classList.toggle('active', b === btnEl || b.getAttribute('data-channel') === channelKey);
      });
    }
    updateUtmPreview();
  };

  window.copyUtmTrackedUrl = function () {
    var url = updateUtmPreview();
    if (!url) return '';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        if (typeof showToast === 'function') showToast('Enlace con UTM copiado (' + activeChannel + ')', 'success');
      }).catch(function () {
        if (typeof showToast === 'function') showToast('Enlace UTM listo para copiar', 'info');
      });
    } else if (typeof showToast === 'function') {
      showToast('Enlace con UTM generado', 'info');
    }
    return url;
  };

  function initUtmBuilder() {
    var campInput = document.getElementById('utm-campaign-input');
    if (campInput) campInput.addEventListener('input', updateUtmPreview);
    updateUtmPreview();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUtmBuilder);
  } else {
    initUtmBuilder();
  }
})();
