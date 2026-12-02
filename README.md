# TiempoU — Prototipo Web Responsivo de Priorización Académica

Prototipo funcional desarrollado para las **Fases 4 y 5 (Práctica Simulada y Sustentación Final)** del curso **Proyecto de Grado (202016907)**, Programa de Ingeniería de Sistemas — ECBTI, Universidad Nacional Abierta y a Distancia (UNAD).

- **Autores activos del proyecto:** Paula Andrea Corredor Higuera y Gerson Eduardo Romero Lancheros.
- **Tutor:** Ing. Wilson Hernán Pérez Correa.
- **Demo en línea (GitHub Pages):** https://fidgetytable36.github.io/TiempoU-Prototipo-Fase4/

> **Nota sobre autoría y conformación del equipo:** A partir de la Fase 4 el equipo quedó conformado formalmente por Paula Andrea Corredor Higuera y Gerson Eduardo Romero Lancheros tras el retiro de Brayner Smith Gómez Ropero, quien presentó una entrega independiente. Este repositorio consolida exclusivamente los aportes técnicos verificables de los dos autores activos.

## 1. Propósito del Prototipo
Demostrar de forma ejecutable, determinística y reproducible el núcleo funcional de **TiempoU**: el cálculo del **Índice de Prioridad Académica (IPA)** a partir de la disponibilidad semanal variable de un estudiante universitario que trabaja, generando un plan priorizado con explicabilidad en lenguaje natural y fragmentación automática en bloques de estudio de 2 horas.

## 2. Arquitectura y Estructura del Repositorio
```text
TiempoU-Prototipo-Fase4/
├── index.html               # Interfaz responsiva Mobile-First (Acceso Demo, Plan, Horario, Registro, Pruebas)
├── css/
│   └── styles.css           # Diseño oscuro responsivo coherente con mockups de Figma
├── js/
│   ├── ipaEngine.js         # Módulo puro UMD del algoritmo IPA (normalización, empates, fragmentación)
│   └── app.js               # Controlador de interfaz, eventos y persistencia localStorage
├── tests/
│   └── ipaEngine.test.js    # Suite automatizada de 8 pruebas unitarias y de rendimiento (< 2000 ms)
└── README.md
```

## 3. Especificación del Motor IPA (`js/ipaEngine.js`)
Cada actividad académica se evalúa normalizando tres variables estrictamente en el intervalo `[0, 1]`:
- **V1 (Peso evaluativo):** `clamp(pesoNota / 100, 0, 1)`
- **V2 (Urgencia temporal):** `1 / (diasRestantes + 1)` si `diasRestantes >= 0` (elimina división por cero el día de entrega); `1.0` con bandera `vencida = true` si `diasRestantes < 0`.
- **V3 (Presión de esfuerzo):** `min(1, horasRequeridas / horasDisponibles)` (si excede las horas libres o `horasDisponibles == 0`, se acota a `1.0` y se reporta el déficit exacto en horas).
- **Ecuación:** `IPA = w1*V1 + w2*V2 + w3*V3` con ponderaciones iniciales de diseño `50 % / 30 % / 20 %`, configurables desde la interfaz para calibración empírica posterior con datos de validación.
- **Desempate determinístico:** menor días restantes → mayor peso en nota → menor esfuerzo requerido → orden alfabético.
- **Fragmentación y explicabilidad:** divide tareas largas en sesiones de 2 horas y genera una explicación en lenguaje natural (*«¿Por qué esta posición?»*).

## 4. Transparencia de Alcance, Seguridad (RNF-01) y Madurez (TRL)
Atendiendo la retroalimentación de la Fase 4 sobre seguridad en el cliente, se **eliminó la captura y el almacenamiento de contraseñas con SHA-256 en el navegador**, ya que el hashing simple en cliente sin sal ni verificación en servidor no constituye autenticación segura.

| Componente | Estado actual | Detalle técnico y limitación |
| :--- | :--- | :--- |
| Motor IPA, normalización, desempates y fragmentación | **Funcional real** | Módulo desacoplado `js/ipaEngine.js`; 8/8 pruebas unitarias aprobadas. |
| Disponibilidad variable y simulador de turno extra (RF-01, RF-04) | **Funcional real** | Recálculo inmediato (< 1 ms) y detección de déficit horario. |
| Explicabilidad y seguimiento local (RF-03, RF-05) | **Funcional real (local)** | Generación dinámica de explicaciones e historial en `localStorage`. |
| Control de acceso, +18 y Ley 1581 (RNF-01) | **Modo demostración sin credenciales** | Valida consentimiento informado sin guardar contraseñas en cliente. En producción requiere backend con `Argon2id`/`bcrypt` (con sal), `HTTPS` y cookies `HttpOnly`/JWT. |
| Backend Node.js/Express, PostgreSQL y validación empírica SUS | **Etapa posterior** | Madurez actual verificada: **TRL 4 con preparación operativa hacia TRL 5**. |

## 5. Ejecución y Pruebas Automatizadas
1. **En línea (GitHub Pages):** Abrir https://fidgetytable36.github.io/TiempoU-Prototipo-Fase4/
2. **Local:** Abrir `index.html` en cualquier navegador moderno → ingresar → pestaña **Pruebas** → **Ejecutar Suite de 8 Pruebas Automatizadas**.
3. **Consola (Node.js):**
   ```bash
   node tests/ipaEngine.test.js
   ```
   **Resultados verificados (Windows x64 / Chromium):** 8/8 pruebas aprobadas (`PU-08`: `0.1 ms` con 50 tareas y `0.6 ms` con 500 tareas; límite RNF-03: `2000 ms`).
