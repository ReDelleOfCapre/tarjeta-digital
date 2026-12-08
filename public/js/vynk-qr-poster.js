// ============================================================
// VYNK QR Print Poster Studio (1080x1520 PNG Ready-to-Print)
// Renderiza un póster de mostrador / mesa en alta resolución
// usando HTML5 Canvas (cero costo de servidor, funciona offline).
// ============================================================
(function () {
  if (typeof document === 'undefined') return;

  var THEMES = {
    obsidian: {
      bgTop: '#16161B',
      bgBottom: '#09090B',
      glow: 'rgba(26, 64, 255, 0.22)',
      accent: '#F5D9C4',
      title: '#FFFFFF',
      muted: '#A1A1A6',
      pillBg: 'rgba(255, 255, 255, 0.08)',
      pillBorder: 'rgba(255, 255, 255, 0.16)',
      pillText: '#F5D9C4'
    },
    ivory: {
      bgTop: '#FFFFFF',
      bgBottom: '#F2F3F7',
      glow: 'rgba(23, 59, 99, 0.10)',
      accent: '#173B63',
      title: '#1D1D1F',
      muted: '#5E626B',
      pillBg: 'rgba(23, 59, 99, 0.08)',
      pillBorder: 'rgba(23, 59, 99, 0.18)',
      pillText: '#173B63'
    },
    wine: {
      bgTop: '#24141B',
      bgBottom: '#110A0D',
      glow: 'rgba(114, 47, 67, 0.34)',
      accent: '#EDD4A9',
      title: '#FAF5EE',
      muted: '#C6B4BC',
      pillBg: 'rgba(237, 212, 169, 0.10)',
      pillBorder: 'rgba(237, 212, 169, 0.28)',
      pillText: '#EDD4A9'
    }
  };

  var currentTheme = 'obsidian';

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    var words = String(text || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    var lines = [];
    var current = words[0];
    for (var i = 1; i < words.length; i++) {
      var test = current + ' ' + words[i];
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        lines.push(current);
        current = words[i];
        if (lines.length === maxLines - 1) break;
      }
    }
    lines.push(current);
    return lines.slice(0, maxLines);
  }

  function renderPoster() {
    var canvas = document.getElementById('qr-poster-canvas');
    if (!canvas) return null;
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;

    var W = 1080;
    var H = 1520;
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;

    var theme = THEMES[currentTheme] || THEMES.obsidian;
    var nameEl = document.getElementById('share-name');
    var urlEl = document.getElementById('share-url');
    var ctaInput = document.getElementById('qr-poster-cta');
    var qrImg = document.getElementById('qr-img');

    var profileName = (nameEl && nameEl.textContent && nameEl.textContent.trim() !== 'Cargando tarjeta...')
      ? nameEl.textContent.trim()
      : 'Tu Identidad VYNK';
    var ctaText = (ctaInput && ctaInput.value.trim()) || 'Escanea para conectar al instante';
    var urlText = (urlEl && urlEl.textContent.trim()) || (location.origin + '/u/' + (new URLSearchParams(location.search).get('slug') || 'vynk'));

    // 1. Background gradient
    var grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, theme.bgTop);
    grad.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 2. Subtle radial studio spotlight
    var rad = ctx.createRadialGradient(W * 0.5, H * 0.24, 40, W * 0.5, H * 0.24, 620);
    rad.addColorStop(0, theme.glow);
    rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, W, H);

    // 3. Outer subtle editorial frame
    roundRectPath(ctx, 42, 42, W - 84, H - 84, 48);
    ctx.strokeStyle = theme.pillBorder;
    ctx.lineWidth = 2;
    ctx.stroke();

    // 4. Top brand pill
    var pillW = 290;
    var pillH = 56;
    var pillX = (W - pillW) / 2;
    var pillY = 112;
    roundRectPath(ctx, pillX, pillY, pillW, pillH, 28);
    ctx.fillStyle = theme.pillBg;
    ctx.fill();
    ctx.strokeStyle = theme.pillBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = theme.pillText;
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VYNK · PASE DIGITAL', W / 2, pillY + pillH / 2);

    // 5. Profile Name (Level 1 Hierarchy)
    ctx.fillStyle = theme.title;
    ctx.font = '700 66px "Space Grotesk", "Inter", system-ui, sans-serif';
    var nameLines = wrapLines(ctx, profileName, W - 160, 2);
    var nameStartY = 250;
    nameLines.forEach(function (line, idx) {
      ctx.fillText(line, W / 2, nameStartY + idx * 78);
    });

    // 6. Crisp white QR Card container
    var cardSize = 650;
    var cardX = (W - cardSize) / 2;
    var cardY = nameLines.length > 1 ? 430 : 395;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 20;
    roundRectPath(ctx, cardX, cardY, cardSize, cardSize, 48);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();

    var qrPad = 52;
    if (qrImg && qrImg.complete && qrImg.naturalWidth > 0) {
      ctx.drawImage(qrImg, cardX + qrPad, cardY + qrPad, cardSize - qrPad * 2, cardSize - qrPad * 2);
    } else {
      ctx.fillStyle = '#E5E7EB';
      roundRectPath(ctx, cardX + qrPad, cardY + qrPad, cardSize - qrPad * 2, cardSize - qrPad * 2, 20);
      ctx.fill();
      ctx.fillStyle = '#6B7280';
      ctx.font = '600 28px "Inter", system-ui, sans-serif';
      ctx.fillText('QR VYNK', W / 2, cardY + cardSize / 2);
    }

    // 7. CTA Caption (Level 2 Hierarchy)
    ctx.fillStyle = theme.accent;
    ctx.font = '600 36px "Inter", system-ui, sans-serif';
    var ctaLines = wrapLines(ctx, ctaText, W - 180, 2);
    var ctaY = cardY + cardSize + 108;
    ctaLines.forEach(function (line, idx) {
      ctx.fillText(line, W / 2, ctaY + idx * 48);
    });

    // 8. Clean URL Footer (Level 3 Hierarchy)
    ctx.fillStyle = theme.muted;
    ctx.font = '500 24px "JetBrains Mono", monospace';
    ctx.fillText(urlText.replace(/^https?:\/\//, ''), W / 2, H - 115);

    canvas.setAttribute('data-poster-theme', currentTheme);
    canvas.setAttribute('data-poster-rendered', 'true');
    return canvas;
  }

  window.setQrPosterTheme = function (themeId, btnEl) {
    if (!THEMES[themeId]) return;
    currentTheme = themeId;
    var group = document.getElementById('qr-poster-themes');
    if (group) {
      group.querySelectorAll('button[data-theme-id]').forEach(function (b) {
        b.classList.toggle('active', b === btnEl || b.getAttribute('data-theme-id') === themeId);
      });
    }
    renderPoster();
  };

  window.renderVynkQrPoster = renderPoster;

  window.downloadQrPoster = function () {
    var canvas = renderPoster();
    if (!canvas) return;
    var slug = new URLSearchParams(location.search).get('slug') || 'tarjeta';
    var dataUrl = canvas.toDataURL('image/png');
    var a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'vynk-poster-' + slug + '.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (typeof showToast === 'function') {
      showToast('Póster QR PNG (1080×1520) descargado', 'success');
    }
  };

  function initPosterStudio() {
    var ctaInput = document.getElementById('qr-poster-cta');
    var qrImg = document.getElementById('qr-img');
    var shareName = document.getElementById('share-name');

    if (ctaInput) {
      ctaInput.addEventListener('input', renderPoster);
    }
    if (qrImg) {
      qrImg.addEventListener('load', renderPoster);
    }
    if (shareName && typeof MutationObserver !== 'undefined') {
      var obs = new MutationObserver(renderPoster);
      obs.observe(shareName, { childList: true, characterData: true, subtree: true });
    }
    setTimeout(renderPoster, 150);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPosterStudio);
  } else {
    initPosterStudio();
  }
})();
