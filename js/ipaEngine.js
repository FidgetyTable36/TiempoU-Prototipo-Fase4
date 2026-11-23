/**
 * TiempoU - Motor Heurístico de Priorización Académica (IPA)
 * Módulo desacoplado de la interfaz de usuario para facilitar pruebas unitarias y mantenimiento.
 * Compatible con navegador (window.IPAEngine) y Node.js (module.exports).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.IPAEngine = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEFAULT_WEIGHTS = {
    w1: 0.50, // Peso evaluativo en la nota (decisión inicial de diseño)
    w2: 0.30, // Urgencia temporal (decisión inicial de diseño)
    w3: 0.20  // Presión/viabilidad de esfuerzo frente a disponibilidad real
  };

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function round4(num) {
    return Math.round(num * 10000) / 10000;
  }

  /**
   * Normaliza las ponderaciones para asegurar que sumen 1.0
   */
  function normalizeWeights(weights) {
    const w = Object.assign({}, DEFAULT_WEIGHTS, weights || {});
    const sum = Number(w.w1) + Number(w.w2) + Number(w.w3);
    if (!Number.isFinite(sum) || sum <= 0) {
      return Object.assign({}, DEFAULT_WEIGHTS);
    }
    return {
      w1: w.w1 / sum,
      w2: w.w2 / sum,
      w3: w.w3 / sum
    };
  }

  /**
   * Calcula las variables normalizadas [0, 1] y el Índice de Prioridad Académica (IPA)
   * para una tarea dada la disponibilidad real semanal del estudiante.
   *
   * Fórmulas:
   * - V1 (Peso académico): clamp(pesoNota / 100, 0, 1)
   * - V2 (Urgencia temporal):
   *     Si diasRestantes < 0 (vencida): V2 = 1.0 y bandera vencida = true
   *     Si diasRestantes >= 0: V2 = 1 / (diasRestantes + 1)  [evita división por cero cuando diasRestantes = 0]
   * - V3 (Presión de esfuerzo respecto a disponibilidad real):
   *     Si horasDisponibles <= 0: V3 = 1.0 y bandera sinDisponibilidad = true
   *     En otro caso: V3 = min(1, horasRequeridas / horasDisponibles)
   * - IPA = w1 * V1 + w2 * V2 + w3 * V3
   */
  function calcularIPA(tarea, horasDisponibles, weights) {
    const w = normalizeWeights(weights);
    const pesoNota = clamp(Number(tarea.pesoNota) || 0, 0, 100);
    const diasRestantes = Math.trunc(Number(tarea.diasRestantes));
    const horasRequeridas = Math.max(0.5, Number(tarea.horasRequeridas) || 0.5);
    const horasDisp = Math.max(0, Number(horasDisponibles) || 0);

    const v1 = clamp(pesoNota / 100, 0, 1);

    const vencida = diasRestantes < 0;
    const venceHoy = diasRestantes === 0;
    const v2 = vencida ? 1.0 : 1 / (diasRestantes + 1);

    const sinDisponibilidad = horasDisp <= 0;
    const excedeDisponibilidad = horasRequeridas > horasDisp;
    const v3 = sinDisponibilidad ? 1.0 : Math.min(1, horasRequeridas / horasDisp);

    const ipa = round4(w.w1 * v1 + w.w2 * v2 + w.w3 * v3);

    let nivel = 'Baja';
    if (vencida || ipa >= 0.50 || (venceHoy && ipa >= 0.30)) {
      nivel = 'Crítica';
    } else if (ipa >= 0.32) {
      nivel = 'Alta';
    } else if (ipa >= 0.20) {
      nivel = 'Media';
    }

    const porcentajeTiempo = horasDisp > 0 ? Math.round((horasRequeridas / horasDisp) * 100) : 100;

    return {
      v1: round4(v1),
      v2: round4(v2),
      v3: round4(v3),
      ipa: ipa,
      nivel: nivel,
      banderas: {
        vencida: vencida,
        venceHoy: venceHoy,
        excedeDisponibilidad: excedeDisponibilidad,
        sinDisponibilidad: sinDisponibilidad,
        deficitHoras: excedeDisponibilidad ? round4(horasRequeridas - horasDisp) : 0,
        porcentajeTiempo: porcentajeTiempo
      },
      pesosUsados: {
        w1: round4(w.w1),
        w2: round4(w.w2),
        w3: round4(w.w3)
      }
    };
  }

  /**
   * Comparador determinístico con reglas explícitas de desempate:
   * 1. Mayor IPA
   * 2. Tareas vencidas o con menor número de días restantes (mayor urgencia real)
   * 3. Mayor peso en la nota (V1)
   * 4. Menor esfuerzo requerido (favorece cierre rápido para reducir acumulación)
   * 5. Orden alfabético por título (garantiza reproducibilidad)
   */
  function compararTareas(a, b) {
    const diffIPA = b.calculo.ipa - a.calculo.ipa;
    if (Math.abs(diffIPA) >= 0.0001) {
      return diffIPA;
    }
    if (a.diasRestantes !== b.diasRestantes) {
      return a.diasRestantes - b.diasRestantes;
    }
    if (b.pesoNota !== a.pesoNota) {
      return b.pesoNota - a.pesoNota;
    }
    if (a.horasRequeridas !== b.horasRequeridas) {
      return a.horasRequeridas - b.horasRequeridas;
    }
    return String(a.titulo || '').localeCompare(String(b.titulo || ''), 'es');
  }

  /**
   * Genera una explicación clara en lenguaje natural sobre por qué una tarea ocupa su posición
   * y si se recomienda dividirla en múltiples bloques de estudio.
   */
  function generarExplicacion(tarea, calculo, sesionesAsignadas, horasPendientes, huboDesempate) {
    const partes = [];
    const { vencida, venceHoy, excedeDisponibilidad, deficitHoras, porcentajeTiempo } = calculo.banderas;

    if (vencida) {
      partes.push(`está vencida hace ${Math.abs(tarea.diasRestantes)} día(s)`);
    } else if (venceHoy) {
      partes.push('vence hoy (máxima urgencia temporal)');
    } else if (tarea.diasRestantes === 1) {
      partes.push('vence mañana');
    } else {
      partes.push(`vence en ${tarea.diasRestantes} días`);
    }

    partes.push(`representa el ${tarea.pesoNota}% de la nota`);

    if (excedeDisponibilidad) {
      partes.push(`requiere ${tarea.horasRequeridas} h y supera tu disponibilidad actual por ${deficitHoras} h (se sugiere replanificar bloques o priorizar entregables clave)`);
    } else {
      partes.push(`requiere ${tarea.horasRequeridas} h (${porcentajeTiempo}% de tu tiempo libre semanal)`);
    }

    let texto = `Prioridad ${calculo.nivel.toLowerCase()} porque ${partes.join(', ')}.`;

    if (sesionesAsignadas.length > 1) {
      texto += ` Como tus bloques libres son cortos, el motor recomienda dividirla en ${sesionesAsignadas.length} sesiones de estudio.`;
    } else if (sesionesAsignadas.length === 1 && horasPendientes === 0) {
      texto += ' Cabe completa en un solo bloque libre disponible.';
    }

    if (horasPendientes > 0 && !excedeDisponibilidad) {
      texto += ` Quedan ${round4(horasPendientes)} h sin asignar esta semana por competencia con tareas de mayor prioridad.`;
    }

    if (huboDesempate) {
      texto += ' Posición resuelta por criterio de desempate (urgencia/peso).';
    }

    return texto;
  }

  /**
   * Planificador completo: calcula IPA, ordena de forma determinística y asigna/fragmenta
   * tareas en los bloques libres reales de la semana.
   *
   * @param {Array} tareas - Lista de actividades académicas
   * @param {Array} bloquesLibres - Lista de bloques { id, dia, franja, duracionHoras }
   * @param {Object} weights - Opcional { w1, w2, w3 }
   */
  function generarPlanPriorizado(tareas, bloquesLibres, weights) {
    const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();

    const bloques = (bloquesLibres || []).map(b => ({
      id: b.id,
      dia: b.dia,
      franja: b.franja,
      duracionHoras: Number(b.duracionHoras) || 2,
      restante: Number(b.duracionHoras) || 2
    }));

    const horasDisponiblesTotales = bloques.reduce((acc, b) => acc + b.duracionHoras, 0);

    const activas = (tareas || []).filter(t => !t.completada);
    const completadas = (tareas || []).filter(t => t.completada);

    const evaluadas = activas.map(t => ({
      ...t,
      calculo: calcularIPA(t, horasDisponiblesTotales, weights)
    }));

    evaluadas.sort(compararTareas);

    // Detectar empates en IPA para transparencia
    const empateFlags = evaluadas.map((item, idx) => {
      const prev = idx > 0 && Math.abs(evaluadas[idx - 1].calculo.ipa - item.calculo.ipa) < 0.0001;
      const next = idx < evaluadas.length - 1 && Math.abs(evaluadas[idx + 1].calculo.ipa - item.calculo.ipa) < 0.0001;
      return prev || next;
    });

    // Asignación con fragmentación automática en bloques disponibles
    let horasAsignadasTotales = 0;
    const plan = evaluadas.map((item, idx) => {
      let horasPorAsignar = Math.max(0.5, Number(item.horasRequeridas) || 0.5);
      const sesiones = [];

      for (let i = 0; i < bloques.length && horasPorAsignar > 0; i++) {
        if (bloques[i].restante > 0) {
          const asignadas = Math.min(bloques[i].restante, horasPorAsignar);
          sesiones.push({
            bloqueId: bloques[i].id,
            dia: bloques[i].dia,
            franja: bloques[i].franja,
            horas: round4(asignadas)
          });
          bloques[i].restante = round4(bloques[i].restante - asignadas);
          horasPorAsignar = round4(horasPorAsignar - asignadas);
          horasAsignadasTotales = round4(horasAsignadasTotales + asignadas);
        }
      }

      const fragmentada = sesiones.length > 1;
      const explicacion = generarExplicacion(item, item.calculo, sesiones, horasPorAsignar, empateFlags[idx]);

      return {
        ...item,
        posicion: idx + 1,
        huboDesempate: empateFlags[idx],
        fragmentada: fragmentada,
        sesionesAsignadas: sesiones,
        horasSinAsignar: horasPorAsignar,
        explicacion: explicacion
      };
    });

    const t1 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();

    return {
      plan: plan,
      completadas: completadas,
      resumen: {
        horasDisponiblesTotales: round4(horasDisponiblesTotales),
        horasAsignadasTotales: round4(horasAsignadasTotales),
        horasLibresRestantes: round4(Math.max(0, horasDisponiblesTotales - horasAsignadasTotales)),
        totalTareasActivas: plan.length,
        totalTareasCompletadas: completadas.length,
        tiempoCalculoMs: round4(t1 - t0)
      }
    };
  }

  return {
    DEFAULT_WEIGHTS: DEFAULT_WEIGHTS,
    calcularIPA: calcularIPA,
    compararTareas: compararTareas,
    generarPlanPriorizado: generarPlanPriorizado
  };
}));
