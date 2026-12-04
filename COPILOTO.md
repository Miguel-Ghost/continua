# Copiloto local de Continúa

Abre **Explorar la plataforma → Copiloto**. También puedes acceder desde una ficha mediante **Consultar al copiloto**, o desde **Acompañar → Preparar plan con el copiloto** en el recorrido de presentación.

## Funciones disponibles

- **Resumir el caso:** organiza el último corte, la señal principal, la revisión pendiente y la capacidad del equipo.
- **Plan de siete días:** propone verificación, contacto, una acción académica y seguimiento. Respeta el plazo registrado en la alerta. **Revisar propuesta y asignar** abre el formulario existente con un texto editable; el tutor debe confirmar el contexto antes de guardar.
- **Preparar contacto:** ofrece un borrador editable para copiar. No envía correos ni mensajes.
- **Revisar las señales:** señala cortes faltantes, solicitudes de corrección, restricciones de calidad y evidencia disponible.
- **Comparar cortes:** describe la variación de puntuación de los últimos cortes compatibles sin atribuir causas.
- **Consultar con palabras propias:** un clasificador local Naive Bayes identifica el tipo de consulta. Si no reconoce un propósito claro, ofrece las opciones disponibles.
- **Escuchar resumen:** utiliza una voz local en español cuando el navegador dispone de ella. El texto permanece disponible en todos los casos.

## Qué tecnología usa

El clasificador aprende frecuencias de palabras de treinta ejemplos de consultas organizados en cinco intenciones. Normaliza acentos y aplica suavizado de Laplace. No se declara una precisión evaluada en usuarios reales.

Las respuestas provienen de plantillas de protocolo y datos del expediente; no de un modelo generativo. El clasificador de consultas no utiliza ni entrena un modelo de riesgo de estudiantes. El IDRA conserva la fórmula ponderada documentada en el proyecto.

Todo el análisis se ejecuta en el backend Java. No necesita claves, servicios de IA ni pagos externos. Los permisos por facultad, la sesión y la protección CSRF siguen aplicándose. La auditoría registra el tipo de análisis y el identificador del caso; no conserva el texto libre de la consulta.

## Cómo presentarlo en 45 segundos

1. Selecciona un expediente y pulsa **«Propón un plan de siete días»**. Muestra la clasificación de la consulta y el plan.
2. Abre **Fuentes del análisis** y enseña el corte y las señales utilizados.
3. Pulsa **Revisar propuesta y asignar** para mostrar que el profesional revisa y edita antes de guardar.
4. Como alternativa, pulsa **Preparar contacto**, edita una frase y copia el borrador.

La instancia está identificada como entorno de presentación y utiliza registros sintéticos. Los escenarios continúan identificados como hipotéticos y la vista de modelo explica sus límites.
