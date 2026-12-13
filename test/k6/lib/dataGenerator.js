// =============================================================================
// Geração dinâmica de dados únicos
// -----------------------------------------------------------------------------
// O endpoint POST /auth/register rejeita e-mails repetidos (HTTP 409). Para que
// cada cadastro seja único mesmo com vários VUs em paralelo e em execuções
// diferentes, o e-mail combina:
//   - timestamp da execução (Date.now())
//   - ID do VU no teste (exec.vu.idInTest)       -> único entre VUs
//   - iteração do VU (exec.vu.iterationInScenario) -> único dentro do VU
//   - sufixo aleatório                            -> segurança extra
// =============================================================================
import exec from 'k6/execution';
import { DEFAULT_USER_PASSWORD } from '../config/env.js';

const FIRST_NAMES = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elisa', 'Fabio', 'Gabriela', 'Heitor', 'Isabela', 'João', 'Larissa', 'Marcos'];
const LAST_NAMES = ['Silva', 'Souza', 'Oliveira', 'Pereira', 'Costa', 'Rodrigues', 'Almeida', 'Nascimento', 'Lima', 'Araújo'];

export function randomString(length = 6) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < length; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
  return out;
}

export function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function randomItem(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function uniqueSuffix() {
  let vu = 0;
  let iter = 0;
  try {
    vu = exec.vu.idInTest;
    iter = exec.vu.iterationInScenario;
  } catch (_) {
    // setup() roda fora de um VU de cenário: usa 0
  }
  return `${Date.now()}-${vu}-${iter}-${randomString(5)}`;
}

export function gerarUsuario() {
  const first = randomItem(FIRST_NAMES);
  const last = randomItem(LAST_NAMES);
  return {
    name: `${first} ${last}`,
    email: `k6.${first.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')}.${uniqueSuffix()}@perf.test`,
    password: DEFAULT_USER_PASSWORD,
  };
}

export function gerarCategoria() {
  return { name: `Categoria Perf ${uniqueSuffix()}` };
}

export function gerarProduto(categoryId) {
  return {
    name: `Produto Perf ${uniqueSuffix()}`,
    description: 'Produto criado dinamicamente pelo setup() do teste de carga',
    categoryId,
    price: Number((randomInt(1000, 500000) / 100).toFixed(2)),
    // Estoque alto para que o teste não gere erros 409 (estoque insuficiente)
    // que seriam causados pelo próprio teste e não pela aplicação.
    stock: 1000000,
  };
}
