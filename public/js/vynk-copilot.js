// ============================================================
// VYNK Copilot — Asistente IA Flotante en Dashboard (Gemini 4)
// Conecta con POST /api/intelligence/chat (fallback determinístico).
// Renderiza mensajes con textContent (cero XSS) y accesibilidad WCAG.
// ============================================================
(function () {
  if (typeof document === 'undefined') return;
  if (document.getElementById('vynk-copilot-root')) return;

  function getAuthToken() {
    return (typeof window.getToken === 'function' ? window.getToken() : null)
      || localStorage.getItem('token')
      || localStorage.getItem('vynk_token')
      || '';
  }

  function getActiveProfileContext() {
    var nameEl = document.querySelector('.profile-card .profile-name, .profile-card h3, #user-name');
    var slugLink = document.querySelector('a[href*="/u/"]');
    var slug = '';
    if (slugLink) {
      var m = (slugLink.getAttribute('href') || '').match(/\/u\/([^/?#]+)/);
      if (m) slug = m[1];
    }
    return {
      nombre_perfil: nameEl ? nameEl.textContent.trim() : '',
      slug: slug
    };
  }

  function buildCopilotDOM() {
    var root = document.createElement('div');
    root.id = 'vynk-copilot-root';
    root.className = 'vynk-copilot-root';

    var trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.id = 'vynk-copilot-trigger';
    trigger.className = 'vynk-copilot-trigger';
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', 'vynk-copilot-panel');
    trigger.innerHTML =
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="m12 3 1.8 4.6L18.5 9.5l-4.7 1.9L12 16l-1.8-4.6L5.5 9.5l4.7-1.9z"/>' +
      '<path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/>' +
      '</svg>' +
      '<span>VYNK Copilot</span>';

    var panel = document.createElement('section');
    panel.id = 'vynk-copilot-panel';
    panel.className = 'vynk-copilot-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Asistente IA VYNK Copilot');
    panel.hidden = true;

    // Header
    var header = document.createElement('div');
    header.className = 'vynk-copilot-head';
    header.innerHTML =
      '<div class="vynk-copilot-title">' +
      '<strong>VYNK Copilot</strong>' +
      '<span class="vynk-copilot-badge">Gemini 4</span>' +
      '</div>';

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.id = 'vynk-copilot-close';
    closeBtn.className = 'vynk-copilot-close';
    closeBtn.setAttribute('aria-label', 'Cerrar VYNK Copilot');
    closeBtn.textContent = '×';
    header.appendChild(closeBtn);

    // Messages
    var messages = document.createElement('div');
    messages.id = 'vynk-copilot-messages';
    messages.className = 'vynk-copilot-messages';
    messages.setAttribute('aria-live', 'polite');

    // Quick prompts
    var quick = document.createElement('div');
    quick.className = 'vynk-copilot-quick';
    var starters = [
      '¿Cómo mejoro mi conversión?',
      '¿Cómo pido mi tarjeta NFC?',
      '¿Dónde está mi código QR?'
    ];
    starters.forEach(function (text) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'vynk-copilot-chip';
      chip.textContent = text;
      chip.addEventListener('click', function () {
        sendMessage(text);
      });
      quick.appendChild(chip);
    });

    // Form
    var form = document.createElement('form');
    form.id = 'vynk-copilot-form';
    form.className = 'vynk-copilot-form';

    var input = document.createElement('input');
    input.type = 'text';
    input.id = 'vynk-copilot-input';
    input.className = 'vynk-copilot-input';
    input.placeholder = 'Pregunta sobre tu tarjeta, QR, NFC o estrategia…';
    input.autocomplete = 'off';
    input.setAttribute('aria-label', 'Mensaje para VYNK Copilot');

    var sendBtn = document.createElement('button');
    sendBtn.type = 'submit';
    sendBtn.id = 'vynk-copilot-send';
    sendBtn.className = 'vynk-copilot-send';
    sendBtn.textContent = 'Enviar';

    form.appendChild(input);
    form.appendChild(sendBtn);

    panel.appendChild(header);
    panel.appendChild(messages);
    panel.appendChild(quick);
    panel.appendChild(form);

    root.appendChild(panel);
    root.appendChild(trigger);
    document.body.appendChild(root);

    function appendBubble(role, text, meta) {
      var bubble = document.createElement('div');
      bubble.className = 'vynk-copilot-msg vynk-copilot-msg--' + role;
      var body = document.createElement('div');
      body.textContent = text;
      bubble.appendChild(body);
      if (meta) {
        var tag = document.createElement('span');
        tag.className = 'vynk-copilot-meta';
        tag.textContent = meta;
        bubble.appendChild(tag);
      }
      messages.appendChild(bubble);
      messages.scrollTop = messages.scrollHeight;
      return bubble;
    }

    appendBubble(
      'assistant',
      'Hola, soy VYNK Copilot. Pregúntame cómo mejorar tu tarjeta digital, compartir tu QR o pedir tu tarjeta NFC.'
    );

    function setOpen(open) {
      panel.hidden = !open;
      trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
      root.classList.toggle('is-open', open);
      if (open) setTimeout(function () { input.focus(); }, 40);
    }

    trigger.addEventListener('click', function () {
      setOpen(panel.hidden);
    });
    closeBtn.addEventListener('click', function () {
      setOpen(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !panel.hidden) setOpen(false);
    });

    var busy = false;
    async function sendMessage(rawText) {
      var text = String(rawText || '').trim();
      if (!text || busy) return;
      busy = true;
      input.value = '';
      sendBtn.disabled = true;
      appendBubble('user', text);
      var thinking = appendBubble('assistant', 'Pensando…');

      try {
        var token = getAuthToken();
        var headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = 'Bearer ' + token;

        var res = await fetch('/api/intelligence/chat', {
          method: 'POST',
          headers: headers,
          body: JSON.stringify({
            message: text,
            profile: getActiveProfileContext()
          })
        });

        var reply = '';
        var meta = '';
        if (res.ok) {
          var data = await res.json();
          if (data && data.reply) {
            reply = data.reply;
            meta = data.provider === 'gemini' ? 'Gemini 4' : 'Asistente VYNK';
          }
        }
        thinking.remove();
        appendBubble(
          'assistant',
          reply || 'No pude conectar con el asistente en este momento. Intenta de nuevo en unos segundos.',
          meta
        );
      } catch (_) {
        thinking.remove();
        appendBubble('assistant', 'Sin conexión temporal. Revisa tu red e intenta de nuevo.');
      } finally {
        busy = false;
        sendBtn.disabled = false;
        input.focus();
      }
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      sendMessage(input.value);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildCopilotDOM);
  } else {
    buildCopilotDOM();
  }
})();
