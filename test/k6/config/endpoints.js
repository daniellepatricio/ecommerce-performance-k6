// =============================================================================
// Catálogo de endpoints exercitados pelo teste.
// Cada request recebe a tag "name" com um destes valores. Assim, URLs com IDs
// diferentes (/products/1, /products/2...) são agrupadas numa única série e é
// possível criar thresholds e relatórios POR ENDPOINT.
// =============================================================================

export const ENDPOINTS = {
  LOGIN: 'POST /auth/login',
  REGISTER: 'POST /auth/register',
  AUTH_ME: 'GET /auth/me',
  LIST_CATEGORIES: 'GET /categories',
  CREATE_CATEGORY: 'POST /categories',
  LIST_PRODUCTS: 'GET /products',
  CREATE_PRODUCT: 'POST /products',
  GET_PRODUCT: 'GET /products/:id',
  GET_STOCK: 'GET /products/:id/stock',
  SEARCH_PRODUCTS: 'GET /search/products',
  ADD_CART_ITEM: 'POST /cart/items',
  GET_CART: 'GET /cart',
  CREATE_ORDER: 'POST /orders',
  LIST_ORDERS: 'GET /orders',
  GET_ORDER: 'GET /orders/:id',
  UPDATE_ORDER_STATUS: 'PATCH /orders/:id/status',
};

// Endpoints avaliados contra o SLO durante a carga (os de setup são chamados
// poucas vezes, sem concorrência, e por isso ficam de fora desta lista).
export const SLO_ENDPOINTS = [
  ENDPOINTS.REGISTER,
  ENDPOINTS.LOGIN,
  ENDPOINTS.AUTH_ME,
  ENDPOINTS.LIST_CATEGORIES,
  ENDPOINTS.LIST_PRODUCTS,
  ENDPOINTS.GET_PRODUCT,
  ENDPOINTS.GET_STOCK,
  ENDPOINTS.SEARCH_PRODUCTS,
  ENDPOINTS.ADD_CART_ITEM,
  ENDPOINTS.GET_CART,
  ENDPOINTS.CREATE_ORDER,
  ENDPOINTS.LIST_ORDERS,
  ENDPOINTS.GET_ORDER,
  ENDPOINTS.UPDATE_ORDER_STATUS,
];
