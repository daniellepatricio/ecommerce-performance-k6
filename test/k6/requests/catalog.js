// Requests do domínio de catálogo (categorias e produtos)
import { check } from 'k6';
import { get, post, qs, safeJson } from '../lib/http.js';
import { ENDPOINTS } from '../config/endpoints.js';

export function listarCategorias() {
  const res = get('/categories', ENDPOINTS.LIST_CATEGORIES);
  check(res, {
    'categorias: status 200': (r) => r.status === 200,
    'categorias: lista não vazia': (r) => (safeJson(r, 'items') || []).length > 0,
  });
  return res;
}

export function criarCategoria(token, categoria) {
  const res = post('/categories', categoria, ENDPOINTS.CREATE_CATEGORY, token);
  check(res, {
    'criar categoria: status 201': (r) => r.status === 201,
    'criar categoria: nome confere': (r) => safeJson(r, 'name') === categoria.name,
  });
  return res;
}

export function criarProduto(token, produto) {
  const res = post('/products', produto, ENDPOINTS.CREATE_PRODUCT, token);
  check(res, {
    'criar produto: status 201': (r) => r.status === 201,
    'criar produto: id gerado': (r) => Number.isInteger(safeJson(r, 'id')),
  });
  return res;
}

export function listarProdutos({ categoria, precoMin, precoMax, page = 1, limit = 10 } = {}) {
  const query = qs({ category: categoria, minPrice: precoMin, maxPrice: precoMax, page, limit });
  const res = get(`/products?${query}`, ENDPOINTS.LIST_PRODUCTS);
  check(res, {
    'listar produtos: status 200': (r) => r.status === 200,
    'listar produtos: resposta paginada': (r) => Array.isArray(safeJson(r, 'items')) && safeJson(r, 'page') === page,
  });
  return res;
}

export function buscarProdutos({ termo, categoria, precoMin, precoMax, limit = 10 }) {
  const query = qs({ q: termo, category: categoria, minPrice: precoMin, maxPrice: precoMax, limit });
  const res = get(`/search/products?${query}`, ENDPOINTS.SEARCH_PRODUCTS);
  check(res, {
    'buscar produtos: status 200': (r) => r.status === 200,
    'buscar produtos: encontrou resultados': (r) => (safeJson(r, 'total') || 0) > 0,
  });
  return res;
}

export function consultarProduto(id) {
  const res = get(`/products/${id}`, ENDPOINTS.GET_PRODUCT);
  check(res, {
    'consultar produto: status 200': (r) => r.status === 200,
    'consultar produto: id confere': (r) => safeJson(r, 'id') === id,
  });
  return res;
}

export function consultarEstoque(id) {
  const res = get(`/products/${id}/stock`, ENDPOINTS.GET_STOCK);
  check(res, {
    'estoque: status 200': (r) => r.status === 200,
    'estoque: quantidade disponível > 0': (r) => (safeJson(r, 'stock') || 0) > 0,
  });
  return res;
}
