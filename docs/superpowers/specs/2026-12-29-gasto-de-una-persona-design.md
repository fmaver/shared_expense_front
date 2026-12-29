# Gasto a cargo de una sola persona, también en grupos de dos

**Por qué.** Alguien compra algo para sí con la tarjeta de otro ("las zapatillas de Guadi, en cuotas
con mi tarjeta"). Hoy, en un grupo de dos, hay que elegir "Porcentaje" y escribir 100 y 0.

**Objetivo.** Abrir el reparto, destildar a una persona y listo; la app lo dice como "Todo de Guadi".

## Enfoques
- **Préstamo en cuotas** (pedido original): descartado. Da el mismo saldo, pero los préstamos no
  aparecen en las finanzas personales y la pantalla de saldar los toma por pagos ya hechos.
- **Dejarlo como está**: funciona, con una carga incómoda.
- **Elegido: mostrar los participantes desde dos miembros.** El backend ya acepta
  `equal` + `participantIds: [id]`. Sin cambios de API ni migración.

## Diseño
- Reparto en partes iguales: los botones de participantes aparecen con 2 o más miembros (antes 3).
  Sigue sin poder quedar nadie.
- "Todo de {nombre}" / "Todo tuyo" en la fila "Reparto" del formulario, en la fila del gasto (salvo
  que ya diga "a crédito" o el blue, que tienen prioridad) y en el detalle, donde reemplaza a
  "1 personas · $X cada uno".
- Vale también para los 100/0 ya cargados: es el mismo reparto.
- No vale para préstamos ni movimientos del saldado (`prestamo`, `balance`), sea cual sea su
  reparto: el saldado automático y los préstamos de WhatsApp se guardan como 0/100. Tampoco para
  montos exactos.

**Fuera de alcance.** Préstamos en cuotas, montos exactos en cuotas, totales y gráficos del grupo.
