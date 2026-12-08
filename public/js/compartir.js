// ============================================
// TarjetaDigital — Compartir (compartir.js)
// ============================================

(function () {
  'use strict';

  if (!checkAuth()) return;

  // --- Get slug from URL ---
  const params = new URLSearchParams(window.location.search);
  const slug = params.get('slug');

  if (!slug) {
    showToast('No se encontró la tarjeta', 'error');
    setTimeout(() => location.href = 'dashboard.html', 1000);
    return;
  }

  // --- DOM refs ---
  const shareNombre = document.getElementById('share-nombre');
  const shareTipo = document.getElementById('share-tipo');
  const qrImg = document.getElementById('qr-img');
  const shareUrlEl = document.getElementById('share-url');
  const btnCopy = document.getElementById('btn-copy');
  const btnCopyLink = document.getElementById('btn-copy-link');
  const btnWa = document.getElementById('btn-wa');
  const btnDownloadQr = document.getElementById('btn-download-qr');
  const btnView = document.getElementById('btn-view');

  // --- Build URL ---
  const profileUrl = location.origin + '/u/' + slug;

  // --- Set values ---
  // Try to get info from URL params first, then fetch
  const nombre = params.get('nombre');
  const tipo = params.get('tipo');

  // Bloqueo de clics prematuros hasta que se complete la hidratación de datos
  const btnVcard = document.getElementById('btn-vcard');
  const btnQrDownload = document.getElementById('btn-qr-download') || document.getElementById('btn-download-qr');

  if (btnVcard) {
    btnVcard.style.pointerEvents = 'none';
    btnVcard.style.opacity = '0.6';
  }
  if (btnQrDownload) {
    btnQrDownload.style.pointerEvents = 'none';
    btnQrDownload.style.opacity = '0.6';
  }

  function enableButtons() {
    if (btnVcard) {
      btnVcard.href = '/api/perfiles/' + slug + '/vcard';
      btnVcard.style.pointerEvents = 'auto';
      btnVcard.style.opacity = '1';
    }
    if (btnQrDownload) {
      btnQrDownload.style.pointerEvents = 'auto';
      btnQrDownload.style.opacity = '1';
    }
  }

  if (nombre) {
    shareNombre.textContent = nombre;
  } else if (shareNombre) {
    shareNombre.textContent = slug;
  }
  if (tipo) {
    shareTipo.textContent = tipo;
  }

  // If no name/tipo in params, try fetching
  if (!nombre || !tipo) {
    loadProfileInfo();
  } else {
    enableButtons();
  }

  async function loadProfileInfo() {
    try {
      const id = params.get('id');
      const endpoint = id ? '/perfiles/' + id : null;
      if (!endpoint) {
        shareNombre.textContent = slug;
        shareTipo.textContent = 'Tarjeta';
        return;
      }
      const data = await api(endpoint, { method: 'GET' });
      if (data && !data.error) {
        shareNombre.textContent = data.nombre_perfil || slug;
        shareTipo.textContent = data.tipo || 'personal';
      } else {
        shareNombre.textContent = slug;
        shareTipo.textContent = 'Tarjeta';
      }
    } catch(e) {
      shareNombre.textContent = slug;
    } finally {
      enableButtons();
    }
  }

  // --- QR code ---
  qrImg.src = '/api/perfiles/' + slug + '/qr';
  qrImg.onload = () => {
    const skeleton = document.getElementById('qr-skeleton');
    if (skeleton) skeleton.style.display = 'none';
    qrImg.style.display = '';
  };
  qrImg.onerror = () => {
    const skeleton = document.getElementById('qr-skeleton');
    if (skeleton) {
      skeleton.textContent = 'No se pudo cargar el QR';
      skeleton.style.display = 'grid';
      skeleton.style.placeItems = 'center';
    }
    qrImg.alt = 'No se pudo cargar el QR';
  };

  // --- Share URL display ---
  shareUrlEl.textContent = profileUrl;

  // --- View link ---
  btnView.href = '/u/' + slug;

  // --- Copy URL ---
  function copyUrl() {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(profileUrl).then(() => {
        showToast('¡Enlace copiado!', 'success');
      }).catch(() => {
        fallbackCopy();
      });
    } else {
      fallbackCopy();
    }
  }

  function fallbackCopy() {
    const textarea = document.createElement('textarea');
    textarea.value = profileUrl;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      showToast('¡Enlace copiado!', 'success');
    } catch (e) {
      showToast('No se pudo copiar el enlace', 'error');
    }
    document.body.removeChild(textarea);
  }

  btnCopy.addEventListener('click', copyUrl);
  btnCopyLink.addEventListener('click', copyUrl);

  // --- WhatsApp share ---
  btnWa.addEventListener('click', () => {
    const text = encodeURIComponent('Mira mi tarjeta digital: ' + profileUrl);
    window.open('https://wa.me/?text=' + text, '_blank');
  });

  // --- Download QR ---
  btnDownloadQr.addEventListener('click', async () => {
    try {
      const res = await fetch('/api/perfiles/' + slug + '/qr');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'tarjeta-' + slug + '-qr.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('QR descargado', 'success');
    } catch (e) {
      showToast('Error al descargar el QR', 'error');
    }
  });
})();
