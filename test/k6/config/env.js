// =============================================================================
// Variáveis de ambiente
// -----------------------------------------------------------------------------
// Todos os parâmetros que mudam de um ambiente/execução para outro são lidos de
// __ENV (variáveis de ambiente do k6). Exemplo:
//   k6 run -e BASE_URL=http://localhost:3000 -e PEAK_VUS=30 tests/ecommerce-performance.test.js
// Os valores após "||" são os padrões usados quando a variável não é informada.
// =============================================================================

export const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

// Credenciais do administrador usadas na função setup()
export const ADMIN_EMAIL = __ENV.ADMIN_EMAIL || 'admin@ecommerce.local';
export const ADMIN_PASSWORD = __ENV.ADMIN_PASSWORD || '123456';

// Senha usada para os usuários gerados dinamicamente durante o teste
export const DEFAULT_USER_PASSWORD = __ENV.DEFAULT_USER_PASSWORD || 'Perf@123456';

// Modelo fechado: pico de usuários virtuais simultâneos
export const PEAK_VUS = Number(__ENV.PEAK_VUS || 20);

// Modelo aberto: pico de iterações (jornadas de navegação) iniciadas por segundo
export const PEAK_RATE = Number(__ENV.PEAK_RATE || 15);

// Fator multiplicador da duração dos stages (ex.: 0.5 = metade do tempo, 2 = dobro)
export const DURATION_FACTOR = Number(__ENV.DURATION_FACTOR || 1);

// Think time (segundos) - intervalo aleatório entre ações do usuário
export const THINK_TIME_MIN = Number(__ENV.THINK_TIME_MIN || 1);
export const THINK_TIME_MAX = Number(__ENV.THINK_TIME_MAX || 3);

// Quantidade de produtos criados pelo setup() para o fluxo de compra
export const SETUP_PRODUCTS = Number(__ENV.SETUP_PRODUCTS || 5);

// SLO definido no enunciado
export const SLO_AVG_DURATION_MS = Number(__ENV.SLO_AVG_DURATION_MS || 400);
export const SLO_ERROR_RATE = Number(__ENV.SLO_ERROR_RATE || 0.01);
