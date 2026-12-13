// =============================================================================
// SMOKE TEST - valida rapidamente o script e a API (1 VU, poucas iterações),
// reaproveitando os mesmos módulos do teste de carga.
//   k6 run test/k6/tests/smoke.test.js
// =============================================================================
import { buildSmokeOptions } from '../config/options.js';
import { prepararMassaDeTeste } from '../flows/setup.js';
import { jornadaDeCompra as fluxoCompra } from '../flows/compra.js';
import { navegacaoNoCatalogo as fluxoNavegacao } from '../flows/navegacao.js';

export const options = buildSmokeOptions();

export function setup() {
  return prepararMassaDeTeste();
}

export function jornadaDeCompra(data) {
  fluxoCompra(data);
}

export function navegacaoNoCatalogo(data) {
  fluxoNavegacao(data);
}
