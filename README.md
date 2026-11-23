# TiempoU — Prototipo Web Responsivo de Priorización Académica

Prototipo funcional desarrollado para la **Fase 4 – Componente práctico (Práctica Simulada)** del curso **Proyecto de Grado (202016907)**, Programa de Ingeniería de Sistemas — ECBTI, UNAD.

**Integrantes:** Paula Andrea Corredor Higuera, Gerson Eduardo Romero Lancheros, Brayner Smith Gómez Ropero.  
**Tutor:** Wilson Hernán Pérez Correa.

## 1. Propósito del Prototipo
Demostrar de forma ejecutable y reproducible el núcleo funcional de **TiempoU**: el cálculo del **Índice de Prioridad Académica (IPA)** a partir de la disponibilidad semanal variable de un estudiante universitario que trabaja, generando un plan priorizado con explicación transparente y fragmentación automática en bloques de estudio.

## 2. Arquitectura y Estructura del Repositorio
Siguiendo la orientación de priorizar la demostración funcional sin requerir infraestructura externa paga (Render/PostgreSQL remoto) durante la práctica simulada, el prototipo se implementó como aplicación web responsiva (*Mobile-First*) en **HTML5, CSS3 y JavaScript (ES6)** con persistencia local (`localStorage`) y motor desacoplado:

```text
TiempoU_Prototipo_Fase4/
├── index.html               # Interfaz responsiva (Acceso, Plan, Horario, Registro, Pruebas)
├── css/
│   └── styles.css           # Diseño oscuro Mobile-First coherente con mockups de Figma
├── js/
│   ├── ipaEngine.js         # Módulo puro del algoritmo IPA (normalización, empates, fragmentación)
│   └── app.js               # Controlador de interfaz, eventos y persistencia localStorage
├── tests/
│   └── ipaEngine.test.js    # Suite de 8 pruebas unitarias y de rendimiento (< 2000 ms)
└── README.md
```

## 3. Especificación del Motor IPA (`js/ipaEngine.js`)
Cada actividad académica se evalúa normalizando tres variables en el rango `[0, 1]`:
- **V1 (Peso evaluativo):** `clamp(pesoNota / 100, 0, 1)`
- **V2 (Urgencia temporal):** `1 / (diasRestantes + 1)` si `diasRestantes >= 0` (evita división por cero el mismo día); `1.0` con bandera `vencida = true` si `diasRestantes < 0`.
- **V3 (Presión de esfuerzo):** `min(1, horasRequeridas / horasDisponibles)` (si `horasDisponibles == 0`, se acota a `1.0` con alerta de déficit).
- **Ecuación:** `IPA = 0.50*V1 + 0.30*V2 + 0.20*V3` *(ponderaciones iniciales de diseño, calibrables desde la interfaz para ajuste posterior con datos de validación)*.
- **Desempate determinístico:** menor días restantes → mayor peso en nota → menor esfuerzo requerido → orden alfabético.
- **Fragmentación:** las tareas cuya duración excede un bloque libre (2 h) se dividen automáticamente en sesiones secuenciales.

## 4. Qué está Funcional vs. Qué está Simulado (Transparencia de Alcance)
| Componente | Estado | Detalle |
| :--- | :--- | :--- |
| Motor de priorización IPA y desempates | **Funcional real** | Ejecutado en `js/ipaEngine.js` con pruebas automatizadas. |
| Gestión de disponibilidad variable y recálculo dinámico (RF-01, RF-04) | **Funcional real** | Cuadrícula interactiva + botón de turno imprevisto con recálculo inmediato. |
| Registro de actividades y fragmentación en bloques (RF-02, RF-03) | **Funcional real** | Formulario con cálculo en vivo y asignación en sesiones. |
| Explicabilidad en lenguaje natural | **Funcional real** | Generada dinámicamente según variables y déficit detectado. |
| Seguimiento de tareas completadas (RF-05) | **Funcional real (local)** | Guardado en `localStorage` del navegador. |
| Autenticación y cifrado (RNF-01) | **Simulado en cliente** | Aplica hash `SHA-256` mediante Web Crypto API y exige aceptación de Ley 1581, sin servidor remoto ni JWT backend. |
| Persistencia multi-dispositivo y base de datos PostgreSQL | **Fuera de alcance del MVP local** | Previsto para fase posterior con despliegue backend Node.js/PostgreSQL. |

## 5. Cómo Ejecutar el Prototipo y las Pruebas
1. **Prototipo Web:** Abrir `index.html` directamente en cualquier navegador moderno (Chrome, Edge, Firefox) o desplegar con **GitHub Pages**.
2. **Pruebas Unitarias y de Rendimiento:**
   - **En el navegador:** Ingresar a la app → pestaña **Pruebas** → clic en *"Ejecutar Suite de 8 Pruebas Automatizadas"*.
   - **En terminal (Node.js):**
     ```bash
     node tests/ipaEngine.test.js
     ```
