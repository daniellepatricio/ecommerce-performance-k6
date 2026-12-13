// =============================================================================
// Preparação do teste - executada UMA vez, pela função setup(), antes dos VUs.
// Autentica o administrador, cria uma categoria e produtos exclusivos para o
// teste e devolve esses dados para todos os VUs (parâmetro "data").
// =============================================================================
import { fail } from 'k6';
import { ADMIN_EMAIL, ADMIN_PASSWORD, SETUP_PRODUCTS, BASE_URL } from '../config/env.js';
import { login } from '../requests/auth.js';
import { criarCategoria, criarProduto } from '../requests/catalog.js';
import { gerarCategoria, gerarProduto } from '../lib/dataGenerator.js';
import { safeJson } from '../lib/http.js';

export function prepararMassaDeTeste() {
  const adminToken = login(ADMIN_EMAIL, ADMIN_PASSWORD);
  if (!adminToken) fail(`Não foi possível autenticar o administrador em ${BASE_URL}. A API está no ar?`);

  // O token do admin (gerado no login acima) é reaproveitado nas requests abaixo
  const categoria = safeJson(criarCategoria(adminToken, gerarCategoria()));
  if (!categoria || !categoria.id) fail('Falha ao criar a categoria do teste');

  const productIds = [];
  for (let i = 0; i < SETUP_PRODUCTS; i++) {
    const id = safeJson(criarProduto(adminToken, gerarProduto(categoria.id)), 'id');
    if (id) productIds.push(id);
  }
  if (productIds.length === 0) fail('Nenhum produto foi criado no setup');

  console.log(`[setup] categoria ${categoria.id} e produtos [${productIds.join(', ')}] criados para o teste`);
  return { categoryId: categoria.id, productIds };
}
