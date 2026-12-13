// =============================================================================
// Opções do teste: cenários (modelos de carga), stages e thresholds
// =============================================================================
import {
  PEAK_VUS,
  PEAK_RATE,
  DURATION_FACTOR,
  SLO_AVG_DURATION_MS,
  SLO_ERROR_RATE,
} from './env.js';
import { SLO_ENDPOINTS } from './endpoints.js';

// Converte segundos para a string de duração do k6 aplicando o DURATION_FACTOR
const d = (seconds) => `${Math.max(1, Math.round(seconds * DURATION_FACTOR))}s`;

// -----------------------------------------------------------------------------
// MODELO FECHADO (closed model) - carga baseada em quantidade de usuários
// virtuais. Executor "ramping-vus": um novo ciclo do VU só começa quando o
// anterior termina; a vazão depende do tempo de resposta da API.
// Os stages implementam o RAMP-UP (subida), o patamar e o RAMP-DOWN (descida).
// -----------------------------------------------------------------------------
const closedModelScenario = {
  executor: 'ramping-vus',
  exec: 'jornadaDeCompra', // função exportada no arquivo de teste
  startVUs: 0,
  stages: [
    { duration: d(30), target: Math.ceil(PEAK_VUS / 2) }, // ramp-up gradual
    { duration: d(30), target: PEAK_VUS }, //              ramp-up até o pico
    { duration: d(120), target: PEAK_VUS }, //             patamar (carga sustentada)
    { duration: d(30), target: 0 }, //                     ramp-down
  ],
  gracefulRampDown: '30s',
  tags: { modelo: 'fechado' },
};

// -----------------------------------------------------------------------------
// MODELO ABERTO (open model) - carga baseada em throughput. Executor
// "ramping-arrival-rate": o k6 inicia N iterações por segundo
// INDEPENDENTEMENTE do tempo de resposta da API (se a API ficar lenta, mais VUs
// são alocados para manter a taxa). Também usa stages de ramp-up/ramp-down,
// mas o "target" aqui é a taxa de chegada (iterações/segundo).
// -----------------------------------------------------------------------------
const openModelScenario = {
  executor: 'ramping-arrival-rate',
  exec: 'navegacaoNoCatalogo',
  startRate: 1,
  timeUnit: '1s',
  preAllocatedVUs: Math.max(20, PEAK_RATE * 2),
  maxVUs: Math.max(100, PEAK_RATE * 12),
  stages: [
    { duration: d(30), target: Math.ceil(PEAK_RATE / 3) }, // ramp-up: carga leve
    { duration: d(45), target: Math.ceil(PEAK_RATE / 3) }, // patamar leve
    { duration: d(30), target: PEAK_RATE }, //                ramp-up até o pico
    { duration: d(75), target: PEAK_RATE }, //                patamar no pico
    { duration: d(30), target: 0 }, //                        ramp-down
  ],
  tags: { modelo: 'aberto' },
};

// -----------------------------------------------------------------------------
// THRESHOLDS - critérios de aprovação/reprovação do teste.
// Globais + um par de thresholds por endpoint que traduz o SLO do enunciado:
//   - duração média (avg) até 400 ms
//   - taxa de erros da aplicação (HTTP 5xx) até 1%
// -----------------------------------------------------------------------------
function buildThresholds() {
  const thresholds = {
    // Globais
    http_req_failed: [`rate<${SLO_ERROR_RATE}`],
    http_req_duration: [`avg<${SLO_AVG_DURATION_MS}`, 'p(95)<1500'],
    checks: ['rate>0.95'],

    // Métricas customizadas
    erros_aplicacao: [`rate<${SLO_ERROR_RATE}`],
    sucesso_checkout: ['rate>0.95'],
    duracao_checkout: ['p(95)<2000'],
    duracao_jornada_navegacao: ['p(95)<3000'],
    pedidos_criados: ['count>0'],
  };

  // Thresholds por endpoint (submétricas filtradas pela tag "name")
  for (const endpoint of SLO_ENDPOINTS) {
    thresholds[`http_req_duration{name:${endpoint}}`] = [`avg<${SLO_AVG_DURATION_MS}`];
    thresholds[`erros_aplicacao{name:${endpoint}}`] = [`rate<${SLO_ERROR_RATE}`];
  }
  return thresholds;
}

export function buildOptions() {
  return {
    scenarios: {
      compra_usuarios_virtuais: closedModelScenario,
      navegacao_throughput: openModelScenario,
    },
    thresholds: buildThresholds(),
    // Mantém as métricas de tempo das requests do setup separadas das demais
    setupTimeout: '60s',
    summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  };
}

// Opções reduzidas para um smoke test (validação rápida do script)
export function buildSmokeOptions() {
  return {
    scenarios: {
      smoke_compra: { executor: 'shared-iterations', exec: 'jornadaDeCompra', vus: 1, iterations: 2 },
      smoke_navegacao: { executor: 'shared-iterations', exec: 'navegacaoNoCatalogo', vus: 1, iterations: 2 },
    },
    thresholds: {
      checks: ['rate==1.0'],
      http_req_failed: ['rate==0'],
    },
  };
}
