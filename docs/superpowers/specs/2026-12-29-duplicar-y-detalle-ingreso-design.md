# Duplicar gastos e ingresos, y el detalle del ingreso

Sólo frontend: la copia se guarda con los mismos endpoints de alta.

## Detalle del ingreso
- Mismo armado que el del gasto (piezas compartidas en `components/ui/DetailSheet.tsx`): cifra en
  el bloque oscuro, tarjeta con mes, si se repite y, en dólares, su valor en pesos.
- No muestra el día: un ingreso se guarda por mes.
- Las filas de "Entró" en `/personal` abren el detalle (`/personal/incomes?…&income=:id`).

## Duplicar
- Abre el alta completa con los datos del original; nada se guarda hasta confirmar.
- Un gasto se copia con **fecha de hoy**; un ingreso, al **mes actual**, que se puede cambiar ahí.
- Una cuota copia la compra entera (total, cantidad de cuotas, sin el "(2/6)").
- Se ofrece también en un mes saldado: la copia no lo toca. No en un evento ya cerrado.
- No se ofrece en lo que ya se repite solo ni en préstamos o saldados.
- Si el pagador ya no está en el grupo pasa a ser quien duplica; si el reparto nombra a alguien
  que no está, vuelve a partes iguales.
- El aviso de "gasto similar" ignora al original y sigue avisando por cualquier otro.

## Arreglos que salieron al probarlo
- El alta de grupo pisaba la categoría con la primera de la lista si se editaba (o duplicaba) antes
  de haber abierto la hoja: el efecto que elige una por defecto miraba el estado viejo.
- `?expense=` y `?recurring=` se sacan de la URL al abrir el detalle: si quedaban, guardar
  recargaba la lista y lo volvía a abrir.

## Pendiente (backend)
`_to_domain_monthly_share` no copia `parent_expense_id`, así que las listas del mes devuelven las
cuotas sin su padre. Por eso `samePurchase` compara por datos, e "ir a la cuota 1" abre el mes
correcto pero no el detalle.
