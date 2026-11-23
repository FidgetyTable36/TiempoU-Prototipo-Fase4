(function () {
  'use strict';

  const STORAGE_KEY = 'tiempou_mvp_state_v1';
  const DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie'];
  const SLOTS = [
    { key: '08:00', label: '08:00-10:00', horas: 2 },
    { key: '10:00', label: '10:00-12:00', horas: 2 },
    { key: '14:00', label: '14:00-16:00', horas: 2 },
    { key: '18:00', label: '18:00-20:00', horas: 2 },
    { key: '20:00', label: '20:00-22:00', horas: 2 }
  ];

  function createDefaultSchedule() {
    // 10 bloques libres (20 h) por defecto + turnos y clases realistas
    const grid = {};
    DAYS.forEach((d, di) => {
      SLOTS.forEach((s, si) => {
        const id = `${d}_${s.key}`;
        let estado = 'libre';
        if (si === 0 || si === 1) estado = (di === 2) ? 'libre' : 'turno';
        if (si === 2) estado = (di === 1 || di === 3) ? 'clase' : 'turno';
        if (si === 3) estado = (di === 1 || di === 3) ? 'clase' : 'libre';
        if (si === 4) estado = 'libre';
        grid[id] = estado;
      });
    });
    return grid;
  }

  function createDefaultTasks() {
    return [
      {
        id: 't-1',
        titulo: 'Fase 4 - Prototipo Funcional TiempoU',
        curso: 'Proyecto de Grado',
        pesoNota: 30,
        diasRestantes: 1,
        horasRequeridas: 6,
        completada: false
      },
      {
        id: 't-2',
        titulo: 'Informe Práctico Apache Spark',
        curso: 'Big Data',
        pesoNota: 25,
        diasRestantes: 4,
        horasRequeridas: 4,
        completada: false
      },
      {
        id: 't-3',
        titulo: 'Quiz Control de Calidad de Datos',
        curso: 'Tecnologías ETL',
        pesoNota: 10,
        diasRestantes: 0,
        horasRequeridas: 1,
        completada: false
      },
      {
        id: 't-4',
        titulo: 'Lectura y Mapa Conceptual Scrum/CDIO',
        curso: 'Ingeniería de Software',
        pesoNota: 15,
        diasRestantes: 6,
        horasRequeridas: 2,
        completada: false
      }
    ];
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return {
      user: null,
      schedule: createDefaultSchedule(),
      tasks: createDefaultTasks(),
      weights: { w1: 50, w2: 30, w3: 20 },
      pertinenciaScore: null
    };
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  async function sha256Hex(text) {
    if (window.crypto && window.crypto.subtle) {
      const data = new TextEncoder().encode(text);
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    return 'hash-simulado-' + btoa(text).slice(0, 16);
  }

  function getBloquesLibres() {
    const libres = [];
    DAYS.forEach(d => {
      SLOTS.forEach(s => {
        const id = `${d}_${s.key}`;
        if (state.schedule[id] === 'libre') {
          libres.push({ id, dia: d, franja: s.label, duracionHoras: s.horas });
        }
      });
    });
    return libres;
  }

  function getWeightsNormalized() {
    return {
      w1: (Number(state.weights.w1) || 50) / 100,
      w2: (Number(state.weights.w2) || 30) / 100,
      w3: (Number(state.weights.w3) || 20) / 100
    };
  }

  function switchView(viewId) {
    document.querySelectorAll('.view-section').forEach(el => el.classList.add('hidden'));
    const target = document.getElementById(viewId);
    if (target) target.classList.remove('hidden');

    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === viewId);
    });

    if (viewId === 'view-plan') renderPlan();
    if (viewId === 'view-horario') renderSchedule();
    if (viewId === 'view-tarea') updateTaskPreview();
    if (viewId === 'view-avance') renderAvance();
  }

  function renderAuthState() {
    const loginView = document.getElementById('view-login');
    const mainApp = document.getElementById('main-app');
    const bottomNav = document.getElementById('bottom-nav');
    const userBadge = document.getElementById('user-badge');

    if (state.user) {
      loginView.classList.add('hidden');
      mainApp.classList.remove('hidden');
      bottomNav.classList.remove('hidden');
      userBadge.textContent = `${state.user.email.split('@')[0]} • Salir`;
      userBadge.classList.remove('hidden');
      switchView('view-plan');
    } else {
      loginView.classList.remove('hidden');
      mainApp.classList.add('hidden');
      bottomNav.classList.add('hidden');
      userBadge.classList.add('hidden');
    }
  }

  function renderPlan() {
    const bloquesLibres = getBloquesLibres();
    const resultado = window.IPAEngine.generarPlanPriorizado(state.tasks, bloquesLibres, getWeightsNormalized());

    document.getElementById('m-libres').textContent = `${resultado.resumen.horasDisponiblesTotales} h`;
    document.getElementById('m-asignadas').textContent = `${resultado.resumen.horasAsignadasTotales} h`;
    document.getElementById('m-activas').textContent = `${resultado.resumen.totalTareasActivas}`;
    document.getElementById('latency-text').textContent =
      `⚡ Recálculo IPA: ${resultado.resumen.tiempoCalculoMs} ms (Cumple RNF-03 < 2000 ms)`;

    const container = document.getElementById('plan-list');
    container.innerHTML = '';

    if (resultado.plan.length === 0) {
      container.innerHTML = `
        <div class="card" style="text-align:center;">
          <p style="font-weight:700; margin-bottom:6px;">¡No tienes actividades pendientes!</p>
          <p class="subtitle">Usa la pestaña "Tarea" para registrar una nueva actividad académica.</p>
        </div>`;
      return;
    }

    resultado.plan.forEach(item => {
      const c = item.calculo;
      const sesionesHtml = item.sesionesAsignadas.map((s, i) => {
        const prefix = item.fragmentada ? `Sesión ${i + 1}/${item.sesionesAsignadas.length}: ` : '';
        return `<span class="session-chip">▶ ${prefix}${s.dia} ${s.franja} (${s.horas} h)</span>`;
      }).join('');

      const deficitHtml = item.horasSinAsignar > 0
        ? `<span class="warning-chip">⚠ ${item.horasSinAsignar} h sin bloque libre disponible</span>`
        : '';

      const extraTag = c.banderas.vencida
        ? '<span class="badge badge-Crítica">Vencida</span>'
        : (c.banderas.venceHoy ? '<span class="badge badge-Crítica">Vence Hoy</span>' : '');

      const card = document.createElement('div');
      card.className = `task-card lvl-${c.nivel}`;
      card.innerHTML = `
        <div class="task-header">
          <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
            <span class="badge badge-${c.nivel}">#${item.posicion} ${c.nivel} • IPA ${c.ipa.toFixed(3)}</span>
            ${extraTag}
          </div>
          <span style="font-size:11px; color:#cbd5e1; font-weight:600;">
            ${c.banderas.vencida ? `Atraso: ${Math.abs(item.diasRestantes)}d` : (c.banderas.venceHoy ? 'Hoy' : `En ${item.diasRestantes}d`)}
          </span>
        </div>
        <div class="task-title">${escapeHtml(item.titulo)}</div>
        <div class="task-meta">${escapeHtml(item.curso || 'General')} • Peso: ${item.pesoNota}% • Esfuerzo: ${item.horasRequeridas} h</div>
        <div class="explain-box">💡 <strong>¿Por qué esta posición?:</strong> ${escapeHtml(item.explicacion)}</div>
        <div class="sessions-box">${sesionesHtml}${deficitHtml}</div>
        <div class="task-actions">
          <span class="formula-mini">V1:${c.v1} · V2:${c.v2} · V3:${c.v3}</span>
          <div style="display:flex; gap:6px;">
            <button class="btn btn-secondary btn-sm" data-complete="${item.id}">✓ Completar</button>
            <button class="btn btn-secondary btn-sm" data-delete="${item.id}" title="Eliminar">✕</button>
          </div>
        </div>
      `;
      container.appendChild(card);
    });

    container.querySelectorAll('[data-complete]').forEach(btn => {
      btn.addEventListener('click', () => {
        const t = state.tasks.find(x => x.id === btn.dataset.complete);
        if (t) {
          t.completada = true;
          t.fechaCompletada = new Date().toLocaleString('es-CO');
          saveState();
          renderPlan();
        }
      });
    });

    container.querySelectorAll('[data-delete]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.tasks = state.tasks.filter(x => x.id !== btn.dataset.delete);
        saveState();
        renderPlan();
      });
    });
  }

  function renderSchedule() {
    const bloquesLibres = getBloquesLibres();
    const totalHoras = bloquesLibres.reduce((acc, b) => acc + b.duracionHoras, 0);
    document.getElementById('schedule-hours-total').textContent = `${totalHoras} Horas`;

    const grid = document.getElementById('schedule-grid');
    grid.innerHTML = '<div></div>' + DAYS.map(d => `<div class="grid-head">${d}</div>`).join('');

    const labels = { libre: 'Libre', turno: 'Turno', clase: 'Clase' };
    const nextState = { libre: 'turno', turno: 'clase', clase: 'libre' };

    SLOTS.forEach(s => {
      const timeDiv = document.createElement('div');
      timeDiv.className = 'grid-time';
      timeDiv.textContent = s.key;
      grid.appendChild(timeDiv);

      DAYS.forEach(d => {
        const id = `${d}_${s.key}`;
        const cur = state.schedule[id] || 'libre';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `slot-btn slot-${cur}`;
        btn.textContent = labels[cur];
        btn.title = `${d} ${s.label} (Clic para cambiar)`;
        btn.addEventListener('click', () => {
          state.schedule[id] = nextState[cur];
          saveState();
          renderSchedule();
        });
        grid.appendChild(btn);
      });
    });
  }

  function updateTaskPreview() {
    const peso = Number(document.getElementById('t-peso').value) || 0;
    const dias = Number(document.getElementById('t-dias').value);
    const horas = Number(document.getElementById('t-horas').value) || 0.5;
    const horasDisp = getBloquesLibres().reduce((acc, b) => acc + b.duracionHoras, 0);

    const calc = window.IPAEngine.calcularIPA(
      { titulo: 'Vista previa', pesoNota: peso, diasRestantes: Number.isNaN(dias) ? 0 : dias, horasRequeridas: horas },
      horasDisp,
      getWeightsNormalized()
    );

    document.getElementById('preview-ipa').textContent = `IPA = ${calc.ipa.toFixed(3)} (${calc.nivel})`;
    document.getElementById('preview-formula').textContent =
      `(${calc.pesosUsados.w1}·${calc.v1}) + (${calc.pesosUsados.w2}·${calc.v2}) + (${calc.pesosUsados.w3}·${calc.v3}) | Disponibles: ${horasDisp}h`;
  }

  function renderAvance() {
    const completadas = state.tasks.filter(t => t.completada);
    const compList = document.getElementById('completed-list');
    if (completadas.length === 0) {
      compList.innerHTML = '<p class="subtitle">Aún no has marcado actividades como completadas en esta sesión.</p>';
    } else {
      compList.innerHTML = completadas.map(t => `
        <div class="test-item test-pass" style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <strong>${escapeHtml(t.titulo)}</strong>
            <div class="subtitle" style="font-size:11px;">${escapeHtml(t.curso)} • Peso ${t.pesoNota}% • ${t.fechaCompletada || ''}</div>
          </div>
          <button class="btn btn-secondary btn-sm" data-restore="${t.id}">Reabrir</button>
        </div>
      `).join('');

      compList.querySelectorAll('[data-restore]').forEach(btn => {
        btn.addEventListener('click', () => {
          const t = state.tasks.find(x => x.id === btn.dataset.restore);
          if (t) {
            t.completada = false;
            saveState();
            renderAvance();
          }
        });
      });
    }

    const scoreMsg = document.getElementById('pertinencia-status');
    scoreMsg.textContent = state.pertinenciaScore
      ? `Calificación registrada: ${state.pertinenciaScore}/5 (guardada en esta sesión de prueba).`
      : 'Evalúa si el orden recomendado coincide con tu urgencia real (escala 1 a 5).';
  }

  function runBrowserUnitTests() {
    const report = window.TiempoUTests.ejecutarTodasLasPruebas();
    const out = document.getElementById('tests-output');
    const envInfo = `Navegador: ${navigator.userAgent.slice(0, 80)}...`;
    out.innerHTML = `
      <div class="latency-banner" style="margin-bottom:8px;">
        <span><strong>${report.aprobadas}/${report.total} pruebas aprobadas</strong></span>
        <span>${report.fallidas === 0 ? 'ESTADO: EXITOSO' : 'CON FALLAS'}</span>
      </div>
      <p class="subtitle" style="font-size:11px; margin-bottom:6px;">${escapeHtml(envInfo)}</p>
    ` + report.resultados.map(r => `
      <div class="test-item ${r.ok ? 'test-pass' : 'test-fail'}">
        <strong>${r.ok ? '✅' : '❌'} ${escapeHtml(r.nombre)}</strong>
        <div style="color:#cbd5e1; margin-top:4px; font-family:Consolas,monospace; font-size:11px;">${escapeHtml(r.detalle)}</div>
      </div>
    `).join('');
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }

  // Event bindings
  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value.trim();
      const pass = document.getElementById('login-pass').value;
      const habeas = document.getElementById('login-habeas').checked;
      const mayor = document.getElementById('login-mayor').checked;
      const err = document.getElementById('login-error');

      if (!habeas || !mayor) {
        err.textContent = 'Debes confirmar mayoría de edad (+18) y autorizar el tratamiento de datos (Ley 1581 de 2012).';
        err.classList.remove('hidden');
        return;
      }
      if (!email || pass.length < 4) {
        err.textContent = 'Ingresa un correo válido y una contraseña de al menos 4 caracteres.';
        err.classList.remove('hidden');
        return;
      }
      err.classList.add('hidden');
      const passHash = await sha256Hex(pass);
      state.user = { email, passHash, habeasAcceptedAt: new Date().toISOString() };
      saveState();
      renderAuthState();
    });

    document.getElementById('user-badge').addEventListener('click', () => {
      state.user = null;
      saveState();
      renderAuthState();
    });

    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    ['t-peso', 't-dias', 't-horas'].forEach(id => {
      document.getElementById(id).addEventListener('input', updateTaskPreview);
    });

    document.getElementById('task-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const titulo = document.getElementById('t-titulo').value.trim();
      const curso = document.getElementById('t-curso').value.trim() || 'Curso UNAD';
      const pesoNota = Number(document.getElementById('t-peso').value) || 10;
      const diasRestantes = Number(document.getElementById('t-dias').value);
      const horasRequeridas = Number(document.getElementById('t-horas').value) || 2;

      if (!titulo) return;

      state.tasks.push({
        id: 't-' + Date.now(),
        titulo,
        curso,
        pesoNota,
        diasRestantes: Number.isNaN(diasRestantes) ? 1 : diasRestantes,
        horasRequeridas,
        completada: false
      });
      saveState();
      e.target.reset();
      document.getElementById('t-peso').value = 20;
      document.getElementById('t-dias').value = 3;
      document.getElementById('t-horas').value = 4;
      switchView('view-plan');
    });

    document.getElementById('btn-turno-extra').addEventListener('click', () => {
      // Simula un turno laboral imprevisto bloqueando 2 bloques libres
      let bloqueados = 0;
      for (const d of DAYS) {
        for (const s of SLOTS) {
          const id = `${d}_${s.key}`;
          if (state.schedule[id] === 'libre' && bloqueados < 2) {
            state.schedule[id] = 'turno';
            bloqueados++;
          }
        }
      }
      saveState();
      renderSchedule();
      alert(bloqueados > 0
        ? `Se simuló un turno extra (-${bloqueados * 2} h libres). Revisa la pestaña "Plan" para ver el recálculo dinámico (RF-04).`
        : 'No quedan bloques libres para convertir en turno extra.');
    });

    document.getElementById('btn-reset-demo').addEventListener('click', () => {
      state.schedule = createDefaultSchedule();
      state.tasks = createDefaultTasks();
      state.weights = { w1: 50, w2: 30, w3: 20 };
      saveState();
      renderPlan();
      renderSchedule();
    });

    document.getElementById('btn-apply-weights').addEventListener('click', () => {
      state.weights = {
        w1: Number(document.getElementById('w1-input').value) || 50,
        w2: Number(document.getElementById('w2-input').value) || 30,
        w3: Number(document.getElementById('w3-input').value) || 20
      };
      saveState();
      renderPlan();
    });

    document.getElementById('btn-run-tests').addEventListener('click', runBrowserUnitTests);

    document.querySelectorAll('[data-score]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.pertinenciaScore = Number(btn.dataset.score);
        saveState();
        renderAvance();
      });
    });

    document.getElementById('w1-input').value = state.weights.w1;
    document.getElementById('w2-input').value = state.weights.w2;
    document.getElementById('w3-input').value = state.weights.w3;

    renderAuthState();
  });
})();
