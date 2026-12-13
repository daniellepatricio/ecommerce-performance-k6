// Requests do domínio de carrinho (todas exigem o token JWT)
import { check } from 'k6';
import { get, post, safeJson } from '../lib/http.js';
import { ENDPOINTS } from '../config/endpoints.js';

export function adicionarItemCarrinho(token, productId, quantity) {
  const res = post('/cart/items', { productId, quantity }, ENDPOINTS.ADD_CART_ITEM, token);
  check(res, {
    'carrinho: item adicionado (201)': (r) => r.status === 201,
    'carrinho: produto presente no carrinho': (r) => (safeJson(r, 'items') || []).some((i) => i.productId === productId),
  });
  return res;
}

export function consultarCarrinho(token) {
  const res = get('/cart', ENDPOINTS.GET_CART, token);
  check(res, {
    'consultar carrinho: status 200': (r) => r.status === 200,
    'consultar carrinho: possui itens': (r) => (safeJson(r, 'items') || []).length > 0,
  });
  return res;
}
