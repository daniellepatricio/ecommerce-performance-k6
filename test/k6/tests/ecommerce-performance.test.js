// =============================================================================
// TESTE DE CARGA PRINCIPAL - E-commerce Performance Lab API
// -----------------------------------------------------------------------------
// Executa dois cenários em paralelo:
//   - compra_usuarios_virtuais (modelo FECHADO, ramping-vus)    -> jornadaDeCompra
//   - navegacao_throughput    (modelo ABERTO, ramping-arrival-rate) -> navegacaoNoCatalogo
//
// Como rodar (na raiz do repositório, com a API no ar):
//   k6 run test/k6/tests/ecommerce-performance.test.js
// Com web dashboard exportado em HTML:
//   K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=test/k6/reports/dashboard.html \
//     k6 run test/k6/tests/ecommerce-performance.test.js
// =============================================================================
import { buildOptions } from '../config/options.js';
import { prepararMassaDeTeste } from '../flows/setup.js';
import { jornadaDeCompra as fluxoCompra } from '../flows/compra.js';
import { navegacaoNoCatalogo as fluxoNavegacao } from '../flows/navegacao.js';
import { gerarRelatorios } from '../lib/summary.js';

export const options = buildOptions();

// setup(): roda uma única vez antes dos cenários. O objeto retornado é
// entregue como argumento ("data") para as funções de cada VU.
export function setup() {
  return prepararMassaDeTeste();
}

// Funções referenciadas pela propriedade "exec" de cada cenário
export function jornadaDeCompra(data) {
  fluxoCompra(data);
}

export function navegacaoNoCatalogo(data) {
  fluxoNavegacao(data);
}

export function handleSummary(data) {
  return gerarRelatorios(data);
}
