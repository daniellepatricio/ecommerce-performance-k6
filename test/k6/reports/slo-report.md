# Relatório de SLO por endpoint

- Gerado em: 2026-12-12T21:49:23.356Z
- API: http://localhost:3000
- Total de requests: 9961 (46.58 req/s)
- SLO: duração média <= 400 ms e taxa de erros da aplicação (5xx) <= 1.00%

| Endpoint | Requests | Média | p95 | Máx | Erros 5xx | Taxa de erro | SLO |
|---|---:|---:|---:|---:|---:|---:|---|
| `POST /auth/register` | 20 | 17.9 ms | 20.3 ms | 23.2 ms | 0 | 0.00% | ✅ OK |
| `POST /auth/login` | 21 | 17.5 ms | 19.7 ms | 26.0 ms | 0 | 0.00% | ✅ OK |
| `GET /auth/me` | 20 | 0.7 ms | 1.0 ms | 1.7 ms | 0 | 0.00% | ✅ OK |
| `GET /categories` | 1902 | 0.4 ms | 0.5 ms | 16.8 ms | 0 | 0.00% | ✅ OK |
| `GET /products` | 2222 | 543.7 ms | 801.2 ms | 807.2 ms | 0 | 0.00% | ❌ latência |
| `GET /products/:id` | 2222 | 0.4 ms | 0.5 ms | 15.1 ms | 0 | 0.00% | ✅ OK |
| `GET /products/:id/stock` | 320 | 0.4 ms | 0.6 ms | 9.0 ms | 0 | 0.00% | ✅ OK |
| `GET /search/products` | 1902 | 1207.1 ms | 2001.2 ms | 2004.9 ms | 0 | 0.00% | ❌ latência |
| `POST /cart/items` | 320 | 0.9 ms | 1.1 ms | 8.1 ms | 0 | 0.00% | ✅ OK |
| `GET /cart` | 320 | 0.5 ms | 0.7 ms | 17.0 ms | 0 | 0.00% | ✅ OK |
| `POST /orders` | 320 | 50.8 ms | 51.5 ms | 59.7 ms | 297 | 92.81% | ❌ erros |
| `GET /orders` | 320 | 50.9 ms | 51.6 ms | 62.6 ms | 68 | 21.25% | ❌ erros |
| `GET /orders/:id` | 23 | 0.6 ms | 0.8 ms | 0.9 ms | 0 | 0.00% | ✅ OK |
| `PATCH /orders/:id/status` | 23 | 0.6 ms | 0.9 ms | 1.4 ms | 0 | 0.00% | ✅ OK |

## Thresholds

```
✓ checks: rate>0.95
✓ duracao_checkout: p(95)<2000
✓ duracao_jornada_navegacao: p(95)<3000
✗ erros_aplicacao: rate<0.01
✓ erros_aplicacao{name:GET /auth/me}: rate<0.01
✓ erros_aplicacao{name:GET /cart}: rate<0.01
✓ erros_aplicacao{name:GET /categories}: rate<0.01
✗ erros_aplicacao{name:GET /orders}: rate<0.01
✓ erros_aplicacao{name:GET /orders/:id}: rate<0.01
✓ erros_aplicacao{name:GET /products}: rate<0.01
✓ erros_aplicacao{name:GET /products/:id}: rate<0.01
✓ erros_aplicacao{name:GET /products/:id/stock}: rate<0.01
✓ erros_aplicacao{name:GET /search/products}: rate<0.01
✓ erros_aplicacao{name:PATCH /orders/:id/status}: rate<0.01
✓ erros_aplicacao{name:POST /auth/login}: rate<0.01
✓ erros_aplicacao{name:POST /auth/register}: rate<0.01
✓ erros_aplicacao{name:POST /cart/items}: rate<0.01
✗ erros_aplicacao{name:POST /orders}: rate<0.01
✓ http_req_duration: avg<400
✗ http_req_duration: p(95)<1500
✓ http_req_duration{name:GET /auth/me}: avg<400
✓ http_req_duration{name:GET /cart}: avg<400
✓ http_req_duration{name:GET /categories}: avg<400
✓ http_req_duration{name:GET /orders}: avg<400
✓ http_req_duration{name:GET /orders/:id}: avg<400
✗ http_req_duration{name:GET /products}: avg<400
✓ http_req_duration{name:GET /products/:id}: avg<400
✓ http_req_duration{name:GET /products/:id/stock}: avg<400
✗ http_req_duration{name:GET /search/products}: avg<400
✓ http_req_duration{name:PATCH /orders/:id/status}: avg<400
✓ http_req_duration{name:POST /auth/login}: avg<400
✓ http_req_duration{name:POST /auth/register}: avg<400
✓ http_req_duration{name:POST /cart/items}: avg<400
✓ http_req_duration{name:POST /orders}: avg<400
✗ http_req_failed: rate<0.01
✓ pedidos_criados: count>0
✗ sucesso_checkout: rate>0.95
```
