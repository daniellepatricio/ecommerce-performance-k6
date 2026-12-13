// Requests do domínio de pedidos (todas exigem o token JWT)
import { check } from 'k6';
import { get, post, patch, safeJson } from '../lib/http.js';
import { ENDPOINTS } from '../config/endpoints.js';

export function criarPedido(token) {
  const res = post('/orders', undefined, ENDPOINTS.CREATE_ORDER, token);
  check(res, {
    'criar pedido: status 201': (r) => r.status === 201,
    'criar pedido: status inicial PENDING': (r) => safeJson(r, 'status') === 'PENDING',
  });
  return res;
}

export function listarPedidos(token) {
  const res = get('/orders', ENDPOINTS.LIST_ORDERS, token);
  check(res, {
    'listar pedidos: status 200': (r) => r.status === 200,
    'listar pedidos: retorna lista': (r) => Array.isArray(safeJson(r, 'items')),
  });
  return res;
}

export function consultarPedido(token, orderId) {
  const res = get(`/orders/${orderId}`, ENDPOINTS.GET_ORDER, token);
  check(res, {
    'consultar pedido: status 200': (r) => r.status === 200,
    'consultar pedido: id confere': (r) => safeJson(r, 'id') === orderId,
  });
  return res;
}

export function atualizarStatusPedido(token, orderId, status) {
  const res = patch(`/orders/${orderId}/status`, { status }, ENDPOINTS.UPDATE_ORDER_STATUS, token);
  check(res, {
    'atualizar pedido: status 200': (r) => r.status === 200,
    [`atualizar pedido: novo status ${status}`]: (r) => safeJson(r, 'status') === status,
  });
  return res;
}
