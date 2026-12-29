# Gasto de una sola persona Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Cargar un gasto a cargo de una sola persona con un toque, también en grupos de dos.

**Architecture:** Un helper puro decide si el reparto es de una sola persona; formulario, fila y
detalle lo usan para el texto. El selector de participantes baja su umbral a 2 miembros.

**Tech Stack:** React, TypeScript, i18next.

**Spec:** `docs/superpowers/specs/2026-12-29-gasto-de-una-persona-design.md`

## Global Constraints
- Solo `shared_expense_front`; sin dependencias nuevas ni cambios de API.
- El repo no tiene suite de tests: el helper se prueba con un script de `node --test` fuera del repo
  y el flujo, en la app local.

## Review Focus
- 100/0 ya cargado: mismo texto. Porcentaje a medio escribir (50/vacío): NO es de una sola persona.
- Préstamo o pago (`exact` con una persona): conserva su texto.
- Destildar al último: no hace nada. Volver a tildar a todos: `participantIds` vuelve a `null`.
- Editar un gasto de una sola persona: abre con esa persona tildada.
- Crédito en cuotas: cada cuota queda a cargo de esa persona, desde el mes siguiente.

### Task 1: Helper, selector y textos
**Files:** `src/utils/split.ts`, `src/components/expenses/{AddExpenseDialog,ExpenseRow,ExpenseDetailDialog}.tsx`,
`src/i18n/locales/{es,en}.json`

**Produces:** `soleParticipantId(strategy): number | null`

- [ ] Test que falla: `equal [2]` → 2; `equal [1,2]`, `equal` sin lista → null; `100/0` → el de 100;
  `50/null` y `50/50` → null; `exact {2: n}` → null.
- [ ] Implementar el helper; ver el test pasar.
- [ ] Selector con `members.length > 1`; textos `splitAllOf` / `splitAllYours` en los tres lugares.
- [ ] `npm run lint`, `npm run typecheck:ratchet`, `npm run build`; probar el flujo en la app local.
- [ ] Commit.
