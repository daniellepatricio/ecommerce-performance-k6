// =============================================================================
// Data Driven Test - massa de dados externa com SharedArray
// -----------------------------------------------------------------------------
// O SharedArray lê o arquivo UMA única vez (no init context) e compartilha a
// mesma cópia em memória entre todos os VUs, em modo somente leitura. Sem ele,
// cada VU carregaria sua própria cópia do arquivo.
// =============================================================================
import { SharedArray } from 'k6/data';
import exec from 'k6/execution';

export const buscas = new SharedArray('massa-buscas-produtos', function () {
  return JSON.parse(open('../data/buscas.json'));
});

// Seleciona um registro da massa de forma distribuída: cada iteração do
// cenário pega a próxima linha (round-robin), garantindo que todas as linhas
// do arquivo sejam utilizadas ao longo do teste.
export function proximaBusca() {
  const idx = exec.scenario.iterationInTest % buscas.length;
  return buscas[idx];
}

export function buscaAleatoria() {
  return buscas[Math.floor(Math.random() * buscas.length)];
}
