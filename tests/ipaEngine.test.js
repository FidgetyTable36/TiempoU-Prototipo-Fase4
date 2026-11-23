/**
 * Suite de Pruebas Unitarias y de Rendimiento - Motor IPA de TiempoU
 * Ejecutable en Node.js sin dependencias externas:  node tests/ipaEngine.test.js
 * También expuesta como window.TiempoUTests para ejecución interactiva en el navegador.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const engine = require('../js/ipaEngine.js');
    const runner = factory(engine);
    module.exports = runner;
    if (require.main === module) {
      const report = runner.ejecutarTodasLasPruebas();
      console.log('===============================================================');
      console.log(' TiempoU - Resultados de Pruebas Unitarias y Rendimiento (IPA) ');
      console.log('===============================================================');
      report.resultados.forEach((r, i) => {
        const icon = r.ok ? '[PASS]' : '[FAIL]';
        console.log(`${icon} ${i + 1}. ${r.nombre}`);
        console.log(`       Detalle: ${r.detalle}`);
      });
      console.log('---------------------------------------------------------------');
      console.log(`Resumen: ${report.aprobadas}/${report.total} pruebas aprobadas | Entorno: Node ${process.version}`);
      if (report.fallidas > 0) process.exit(1);
    }
  } else {
    root.TiempoUTests = factory(root.IPAEngine);
  }
}(typeof self !== 'undefined' ? self : this, function (IPAEngine) {
  'use strict';

  function assert(condicion, mensajeError) {
    if (!condicion) throw new Error(mensajeError);
  }

  function crearBloques(cantidad, duracion) {
    const dias = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const franjas = ['08:00-10:00', '10:00-12:00', '14:00-16:00', '18:00-20:00', '20:00-22:00'];
    const res = [];
    for (let i = 0; i < cantidad; i++) {
      res.push({
        id: `b-${i}`,
        dia: dias[i % dias.length],
        franja: franjas[Math.floor(i / dias.length) % franjas.length],
        duracionHoras: duracion
      });
    }
    return res;
  }

  function ejecutarTodasLasPruebas() {
    const casos = [
      {
        nombre: 'PU-01: Normalización [0, 1] y cálculo exacto del IPA estándar',
        fn: () => {
          const r = IPAEngine.calcularIPA(
            { titulo: 'Fase 4', pesoNota: 30, diasRestantes: 3, horasRequeridas: 10 },
            20
          );
          // V1 = 0.30, V2 = 1/(3+1) = 0.25, V3 = 10/20 = 0.50
          // IPA = 0.5*0.30 + 0.3*0.25 + 0.2*0.50 = 0.15 + 0.075 + 0.10 = 0.325
          assert(r.v1 === 0.3, `V1 esperado 0.3, obtenido ${r.v1}`);
          assert(r.v2 === 0.25, `V2 esperado 0.25, obtenido ${r.v2}`);
          assert(r.v3 === 0.5, `V3 esperado 0.5, obtenido ${r.v3}`);
          assert(r.ipa === 0.325, `IPA esperado 0.325, obtenido ${r.ipa}`);
          return `V1=${r.v1}, V2=${r.v2}, V3=${r.v3} => IPA=${r.ipa} (Nivel: ${r.nivel})`;
        }
      },
      {
        nombre: 'PU-02: Entrega el mismo día (diasRestantes = 0) con bajo peso en nota (sin división por cero)',
        fn: () => {
          const r = IPAEngine.calcularIPA(
            { titulo: 'Quiz rápido', pesoNota: 5, diasRestantes: 0, horasRequeridas: 1 },
            10
          );
          // V1 = 0.05, V2 = 1/(0+1) = 1.0, V3 = 0.10 -> IPA = 0.025 + 0.30 + 0.02 = 0.345
          assert(r.v2 === 1, `V2 esperado 1.0, obtenido ${r.v2}`);
          assert(r.banderas.venceHoy === true, 'Debe activar bandera venceHoy');
          assert(r.ipa === 0.345, `IPA esperado 0.345, obtenido ${r.ipa}`);
          return `Sin división por cero: V2=1.0, IPA=${r.ipa} (Nivel: ${r.nivel})`;
        }
      },
      {
        nombre: 'PU-03: Actividad vencida (diasRestantes < 0)',
        fn: () => {
          const r = IPAEngine.calcularIPA(
            { titulo: 'Taller atrasado', pesoNota: 15, diasRestantes: -2, horasRequeridas: 3 },
            10
          );
          assert(r.banderas.vencida === true, 'Debe marcarse como vencida');
          assert(r.v2 === 1, `V2 vencida debe acotarse a 1.0, obtenido ${r.v2}`);
          assert(r.nivel === 'Crítica', `Nivel esperado Crítica, obtenido ${r.nivel}`);
          return `Bandera vencida=true, V2=${r.v2}, IPA=${r.ipa}, Nivel=${r.nivel}`;
        }
      },
      {
        nombre: 'PU-04: Actividad de alto peso que excede las horas disponibles (H_req > H_disp)',
        fn: () => {
          const r = IPAEngine.calcularIPA(
            { titulo: 'Proyecto Final', pesoNota: 40, diasRestantes: 2, horasRequeridas: 16 },
            10
          );
          assert(r.v3 === 1, `V3 debe limitarse a 1.0, obtenido ${r.v3}`);
          assert(r.banderas.excedeDisponibilidad === true, 'Debe activar excedeDisponibilidad');
          assert(r.banderas.deficitHoras === 6, `Déficit esperado 6 h, obtenido ${r.banderas.deficitHoras}`);
          return `V3 acotado a 1.0, déficit detectado=${r.banderas.deficitHoras} h, IPA=${r.ipa}`;
        }
      },
      {
        nombre: 'PU-05: Empate exacto de IPA (desempate determinístico por urgencia y peso)',
        fn: () => {
          // Tarea A: peso=20 (0.10), dias=1 (V2=0.5 -> 0.15), horas=5/10 (0.10) => IPA = 0.35
          // Tarea B: peso=40 (0.20), dias=5 (V2=0.1667 -> 0.05), horas=5/10 (0.10) => IPA = 0.35
          const bloques = crearBloques(5, 2); // 10h libres
          const tareas = [
            { id: 'B', titulo: 'Ensayo largo', pesoNota: 40, diasRestantes: 5, horasRequeridas: 5 },
            { id: 'A', titulo: 'Entrega urgente', pesoNota: 20, diasRestantes: 1, horasRequeridas: 5 }
          ];
          const res = IPAEngine.generarPlanPriorizado(tareas, bloques);
          assert(res.plan[0].calculo.ipa === res.plan[1].calculo.ipa, 'Deben tener igual IPA');
          assert(res.plan[0].id === 'A', 'Debe ganar la tarea con menor días restantes');
          assert(res.plan[0].huboDesempate === true, 'Debe registrar bandera de desempate');
          return `IPA empatado en ${res.plan[0].calculo.ipa}; primero "${res.plan[0].titulo}" (vence en 1 día vs 5 días)`;
        }
      },
      {
        nombre: 'PU-06: Fragmentación de tarea larga (5 h) en bloques cortos de 2 h',
        fn: () => {
          const bloques = crearBloques(4, 2); // 4 bloques de 2h = 8h
          const tareas = [
            { id: 'T1', titulo: 'Laboratorio Spark', pesoNota: 25, diasRestantes: 2, horasRequeridas: 5 }
          ];
          const res = IPAEngine.generarPlanPriorizado(tareas, bloques);
          const item = res.plan[0];
          assert(item.fragmentada === true, 'La tarea debe marcarse como fragmentada');
          assert(item.sesionesAsignadas.length === 3, `Debe dividirse en 3 sesiones (2+2+1), obtuvo ${item.sesionesAsignadas.length}`);
          assert(item.horasSinAsignar === 0, 'No deben quedar horas sin asignar');
          const distrib = item.sesionesAsignadas.map(s => `${s.dia} ${s.franja} (${s.horas}h)`).join(' + ');
          return `Dividida en 3 sesiones: ${distrib}`;
        }
      },
      {
        nombre: 'PU-07: Cambio repentino de turno laboral (recálculo dinámico RF-04)',
        fn: () => {
          const tareas = [
            { id: 'T1', titulo: 'Informe Final', pesoNota: 25, diasRestantes: 3, horasRequeridas: 6 }
          ];
          const antes = IPAEngine.generarPlanPriorizado(tareas, crearBloques(5, 2)); // 10h libres
          const despues = IPAEngine.generarPlanPriorizado(tareas, crearBloques(2, 2)); // Turno extra -> 4h libres
          assert(despues.plan[0].calculo.ipa > antes.plan[0].calculo.ipa, 'El IPA debe aumentar al reducirse las horas libres');
          assert(despues.plan[0].calculo.banderas.excedeDisponibilidad === true, 'Debe alertar déficit tras cambio de turno');
          assert(despues.plan[0].horasSinAsignar === 2, 'Deben reportarse 2 h sin asignar');
          return `10h->4h libres: IPA subió de ${antes.plan[0].calculo.ipa} a ${despues.plan[0].calculo.ipa}; déficit=2h detectado`;
        }
      },
      {
        nombre: 'PU-08: Prueba de rendimiento RNF-03 (< 2000 ms) con 50 y 500 tareas',
        fn: () => {
          const bloques = crearBloques(15, 2); // 30h libres
          const gen = (n) => Array.from({ length: n }, (_, i) => ({
            id: `perf-${i}`,
            titulo: `Actividad académica ${i + 1}`,
            pesoNota: ((i * 7) % 35) + 5,
            diasRestantes: (i % 14) - 1,
            horasRequeridas: ((i % 6) + 1)
          }));
          const r50 = IPAEngine.generarPlanPriorizado(gen(50), bloques);
          const r500 = IPAEngine.generarPlanPriorizado(gen(500), bloques);
          assert(r50.resumen.tiempoCalculoMs < 2000, `50 tareas excedió 2000ms: ${r50.resumen.tiempoCalculoMs}ms`);
          assert(r500.resumen.tiempoCalculoMs < 2000, `500 tareas excedió 2000ms: ${r500.resumen.tiempoCalculoMs}ms`);
          return `50 tareas: ${r50.resumen.tiempoCalculoMs} ms | 500 tareas: ${r500.resumen.tiempoCalculoMs} ms (Límite RNF-03: 2000 ms)`;
        }
      }
    ];

    const resultados = casos.map(c => {
      try {
        const detalle = c.fn();
        return { nombre: c.nombre, ok: true, detalle: detalle };
      } catch (err) {
        return { nombre: c.nombre, ok: false, detalle: err.message };
      }
    });

    const aprobadas = resultados.filter(r => r.ok).length;
    return {
      total: resultados.length,
      aprobadas: aprobadas,
      fallidas: resultados.length - aprobadas,
      resultados: resultados
    };
  }

  return { ejecutarTodasLasPruebas: ejecutarTodasLasPruebas };
}));
