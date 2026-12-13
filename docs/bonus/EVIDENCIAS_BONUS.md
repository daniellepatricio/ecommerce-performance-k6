# Evidências: endpoints da API de eCommerce fora do SLO

**Projeto:** E-commerce Performance Lab API, teste de carga com k6
**Data da execução:** 12/12/2026, 18:45 a 18:49 (UTC-3)
**Ferramenta:** k6 v1.4.2, script `test/k6/tests/ecommerce-performance.test.js`
**Ambiente:** API rodando localmente (`npm start`, Node.js 22), reiniciada antes do teste

## 1. Resumo

O SLO definido para **todos** os endpoints é:
- **duração média das requests ≤ 400 ms**
- **erros da aplicação ≤ 1%** (só respostas HTTP 5xx contam, não erros causados por requisições inválidas do teste)

Num teste de carga de 3m30s, com média de **46,6 req/s** e pico de **~74 req/s**, **4 endpoints** violaram o SLO:

| # | Endpoint | Violação | Valor medido | SLO |
|---|---|---|---:|---:|
| 1 | `GET /search/products` | Latência | **média 1207,1 ms** (p95 2001 ms) | ≤ 400 ms |
| 2 | `GET /products` | Latência | **média 543,7 ms** (p95 801 ms) | ≤ 400 ms |
| 3 | `POST /orders` | Erros | **92,81%** de HTTP 503 (297 de 320) | ≤ 1% |
| 4 | `GET /orders` | Erros | **21,25%** de HTTP 503 (68 de 320) | ≤ 1% |

Os outros 10 endpoints testados ficaram com média ≤ 18 ms e 0% de erros. Isso mostra que o problema é **específico desses endpoints**, e não do ambiente ou do gerador de carga.

## 2. Como o problema foi medido

### 2.1 Carga aplicada
Dois cenários simultâneos (definidos em `test/k6/config/options.js`):

| Cenário | Modelo | Carga | Endpoints exercitados |
|---|---|---|---|
| `compra_usuarios_virtuais` | Fechado (`ramping-vus`) | 0 → 10 → 20 VUs, patamar de 2 min, ramp-down | register, login, auth/me, products, products/:id, stock, cart/items, cart, **POST /orders**, orders/:id, orders/:id/status, **GET /orders** |
| `navegacao_throughput` | Aberto (`ramping-arrival-rate`) | 1 → 5 → 15 iterações/s, ramp-down | categories, **search/products**, **products**, products/:id |

### 2.2 Instrumentação por endpoint
Cada request recebe a tag `name` com o endpoint (`lib/http.js`). Além do `http_req_duration` nativo, a métrica customizada `erros_aplicacao` registra se a resposta foi **5xx**:

```js
// test/k6/lib/http.js
function buildParams(name, token, extraTags = {}) {
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return { headers, tags: { name, ...extraTags } };
}

function track(res, name) {
  // status 0 = falha de rede/timeout; >= 500 = erro do servidor
  errosAplicacao.add(res.status === 0 || res.status >= 500, { name });
  return res;
}
```

O SLO virou **thresholds por endpoint** (`config/options.js`):

```js
for (const endpoint of SLO_ENDPOINTS) {
  thresholds[`http_req_duration{name:${endpoint}}`] = [`avg<${SLO_AVG_DURATION_MS}`]; // 400 ms
  thresholds[`erros_aplicacao{name:${endpoint}}`]  = [`rate<${SLO_ERROR_RATE}`];     // 1%
}
```

### 2.3 Por que esses erros são da aplicação e não do teste
- Os produtos usados no checkout são criados no `setup()` com **estoque de 1.000.000**, o que descarta erros 409 de estoque insuficiente.
- Cada VU usa **seu próprio usuário** (e-mail único), então não há disputa de carrinho entre VUs.
- Todos os erros registrados foram **HTTP 503** com a mensagem `"Falha temporária ao processar a solicitação"`. Nenhum 4xx foi registrado.
- **Com a API ociosa, as mesmas requests funcionam** (seção 5).

## 3. Resultado do k6 (saída do terminal)

Trecho de `test/k6/reports/k6-console-output.txt`:

```
================ RESUMO DO TESTE DE PERFORMANCE ================
API: http://localhost:3000
Requests: 9961 (46.58 req/s)
Duração média global: 355.3 ms | p95: 2000.6 ms
http_req_failed: 3.66% | erros_aplicacao (5xx): 3.66%
checks: 96.34% | iterações: 2222
pedidos_criados: 23 | sucesso_checkout: 7.19%
usuarios_cadastrados: 20

---- SLO por endpoint (média <= 400 ms e erros 5xx <= 1.00%) ----
Endpoint                       Reqs       Média         p95  Erros 5xx  SLO
POST /auth/register              20     17.9 ms     20.3 ms      0.00%  OK
POST /auth/login                 21     17.5 ms     19.7 ms      0.00%  OK
GET /auth/me                     20      0.7 ms      1.0 ms      0.00%  OK
GET /categories                1902      0.4 ms      0.5 ms      0.00%  OK
GET /products                  2222    543.7 ms    801.2 ms      0.00%  VIOLADO (latência)
GET /products/:id              2222      0.4 ms      0.5 ms      0.00%  OK
GET /products/:id/stock         320      0.4 ms      0.6 ms      0.00%  OK
GET /search/products           1902   1207.1 ms   2001.2 ms      0.00%  VIOLADO (latência)
POST /cart/items                320      0.9 ms      1.1 ms      0.00%  OK
GET /cart                       320      0.5 ms      0.7 ms      0.00%  OK
POST /orders                    320     50.8 ms     51.5 ms     92.81%  VIOLADO (erros)
GET /orders                     320     50.9 ms     51.6 ms     21.25%  VIOLADO (erros)
GET /orders/:id                  23      0.6 ms      0.8 ms      0.00%  OK
PATCH /orders/:id/status         23      0.6 ms      0.9 ms      0.00%  OK

---- Thresholds ----
✗ erros_aplicacao{name:GET /orders}: rate<0.01
✗ erros_aplicacao{name:POST /orders}: rate<0.01
✗ http_req_duration{name:GET /products}: avg<400
✗ http_req_duration{name:GET /search/products}: avg<400
...
level=error msg="thresholds on metrics 'erros_aplicacao, erros_aplicacao{name:GET /orders},
erros_aplicacao{name:POST /orders}, http_req_duration, http_req_duration{name:GET /products},
http_req_duration{name:GET /search/products}, http_req_failed, sucesso_checkout' have been crossed"
```

Os 4 thresholds **por endpoint** que reprovaram são exatamente os 4 endpoints problemáticos. Todos os outros endpoints passaram nos seus thresholds.

Distribuição dos status HTTP (extraída da saída CSV do k6):

| Endpoint | 200 | 201 | 503 |
|---|---:|---:|---:|
| `GET /products` | 2222 | 0 | 0 |
| `GET /search/products` | 1902 | 0 | 0 |
| `POST /orders` | 0 | 23 | **297** |
| `GET /orders` | 252 | 0 | **68** |

## 4. Endpoint por endpoint

Os gráficos abaixo foram gerados a partir da saída bruta do k6 (`--out csv`), em janelas de 10 s. A área cinza é a **vazão total** recebida pela API (req/s).

![Latência x vazão](img/latencia_x_vazao.png)

![Erros x vazão](img/erros_x_vazao.png)

Médias agrupadas pela vazão total da API em cada janela de 10 s:

**Duração média (ms)**

| Vazão total da API | `GET /products` | `GET /search/products` | `POST /orders` | `GET /orders` |
|---|---:|---:|---:|---:|
| até 10 req/s | 50,6 | 50,9 | 51,2 | 51,0 |
| 10 a 30 req/s | 86,3 | 51,1 | 50,9 | 51,4 |
| 30 a 60 req/s | 227,3 | 195,3 | 50,8 | 51,0 |
| 60 a 100 req/s | **738,5** | **1732,8** | 50,8 | 50,7 |

**Erros 5xx (%)**

| Vazão total da API | `GET /products` | `GET /search/products` | `POST /orders` | `GET /orders` |
|---|---:|---:|---:|---:|
| até 10 req/s | 0 | 0 | **100,0*** | 0 |
| 10 a 30 req/s | 0 | 0 | **90,0** | **3,7** |
| 30 a 60 req/s | 0 | 0 | **95,1** | **13,5** |
| 60 a 100 req/s | 0 | 0 | **91,6** | **30,1** |

\* Poucas amostras: a API mede a vazão numa janela de **1 segundo**, então rajadas curtas acima de 10 req/s já disparam o erro, mesmo quando a média da janela de 10 s fica abaixo disso.

### 4.1 `GET /search/products`: latência (degradação abrupta)

**Request realizada** (`requests/catalog.js`, chamada na jornada de navegação com dados de `data/buscas.json`):
```js
const query = qs({ q: termo, category: categoria, minPrice: precoMin, maxPrice: precoMax, limit });
const res = get(`/search/products?${query}`, ENDPOINTS.SEARCH_PRODUCTS);
```
Exemplo: `GET http://localhost:3000/search/products?q=notebook&category=Electronics&minPrice=100&maxPrice=6000&limit=10`

**Métricas:** média **1207,1 ms** (3× o SLO), p95 2001,2 ms, máx 2004,9 ms em 1902 requests.
**Comportamento:** fica estável em ~50 ms até ~60 req/s e então **salta para ~2000 ms** (passo vertical na linha laranja do gráfico, a partir de 90 s de teste). É uma degradação abrupta, típica de esgotamento de um recurso (pool de conexões, fila, etc.).

### 4.2 `GET /products`: latência (degradação gradual)

**Request realizada** (`requests/catalog.js`, usada nas duas jornadas):
```js
const query = qs({ category: categoria, minPrice: precoMin, maxPrice: precoMax, page, limit });
const res = get(`/products?${query}`, ENDPOINTS.LIST_PRODUCTS);
```
Exemplo: `GET http://localhost:3000/products?category=Computers&minPrice=50&maxPrice=6000&page=1&limit=10`

**Métricas:** média **543,7 ms**, p95 801,2 ms, máx 807,2 ms em 2222 requests.
**Comportamento:** o tempo cresce **em degraus**, acompanhando a vazão: ~50 ms (≤ 30 req/s) → ~200 ms (30 a 60 req/s) → ~800 ms (> 60 req/s). Passa do SLO a partir de ~60 req/s. Em comparação, `GET /products/:id`, que lê os mesmos dados, ficou em **0,4 ms** o teste inteiro.

### 4.3 `POST /orders`: erros (falha abrupta)

**Request realizada** (`requests/orders.js`, no checkout, logo após adicionar um item válido ao carrinho):
```js
// POST /cart/items {productId, quantity}  -> 201 (sempre OK)
// GET  /cart                              -> 200 (sempre OK)
const res = post('/orders', undefined, ENDPOINTS.CREATE_ORDER, token); // Authorization: Bearer <token do VU>
```

**Métricas:** **92,81%** de erros (297 respostas **HTTP 503** em 320). Com isso, `sucesso_checkout` ficou em **7,19%**: só 23 pedidos foram criados. A latência está OK (~51 ms); o problema é a disponibilidade.
**Comportamento:** a partir de ~10 req/s na API, quase todo pedido falha. É o **endpoint mais crítico** encontrado, porque bloqueia a conversão da loja. As requests anteriores do mesmo fluxo (`POST /cart/items` e `GET /cart`) tiveram **0% de erro**.

Resposta recebida:
```
HTTP/1.1 503 Service Unavailable
{"error":"Falha temporária ao processar a solicitação"}
```

### 4.4 `GET /orders`: erros (degradação gradual)

**Request realizada** (`requests/orders.js`, etapa "Meus pedidos"):
```js
const res = get('/orders', ENDPOINTS.LIST_ORDERS, token);
```

**Métricas:** **21,25%** de erros (68 respostas HTTP 503 em 320).
**Comportamento:** a taxa de erros **cresce com a carga**: 0% (≤ 10 req/s) → 3,7% (10 a 30) → 13,5% (30 a 60) → **30,1%** (60 a 100 req/s). O endpoint irmão `GET /orders/:id` teve **0%** de erros.

## 5. Contraprova: as mesmas requests com a API ociosa

Depois do teste, com a API sem carga, uma request isolada (com 1,2 s de intervalo entre elas) responde rápido e sem erro:

```
GET /products?category=Computers&minPrice=500&maxPrice=5000&page=1&limit=10 -> 200 em 0.050822s
GET /search/products?q=notebook&category=Electronics&limit=10              -> 200 em 0.051441s
GET /orders                                                                -> 200 em 0.051245s
POST /orders -> 201 em 0.051637s
{"id":25,"userId":1,"items":[{"productId":10,"name":"Running Shoes 1","quantity":1,"unitPrice":386.77}],"total":386.77,"status":"PENDING",...}
```

Ou seja, as requests do teste são **válidas**. Os problemas **só aparecem sob carga concorrente**.

Outro indício: o teste unitário original da API (`npm test`) **falha às vezes** em `adiciona item ao carrinho, cria pedido e atualiza estoque`, com `Expected: 201, Received: 503`. Os testes Jest disparam várias requests em milissegundos, passam de 10 req/s e acionam o mesmo defeito de `POST /orders`.

## 6. Evidência do lado do servidor (log da API)

Durante o teste, o log da API registrou **365** stack traces, exatamente 297 (`POST /orders`) + 68 (`GET /orders`) = 365:

```
[2026-12-12T21:45:58.407Z] Error: Falha temporária ao processar a solicitação
    at applyProfile (src/utils/performance.js:10:52)
    at async src/app.js:51:51
[2026-12-12T21:46:02.507Z] Error: Falha temporária ao processar a solicitação
    at applyProfile (src/utils/performance.js:10:52)
    at async src/app.js:51:51
```

## 7. Causa raiz no código-fonte da API

O stack trace aponta para `src/utils/performance.js`. A função `applyProfile` aplica atraso e erros aleatórios conforme as requests/s medidas no último segundo (`src/services/requestRateMonitor.js`):

```js
// src/utils/performance.js
async function applyProfile(profile) {
  const rate = getRequestsPerSecond(); let delay = 50, errorChance = 0;
  if (profile === 'gradual-latency') delay = rate <= 30 ? 50 : rate <= 60 ? 200 : rate <= 100 ? 800 : 2500;
  if (profile === 'abrupt-latency')  delay = rate <= 60 ? 50 : 2000;
  if (profile === 'gradual-errors') { delay = 50; errorChance = rate <= 30 ? 0 : rate <= 60 ? .15 : rate <= 100 ? .30 : .80; }
  if (profile === 'abrupt-errors')  { delay = 50; errorChance = rate <= 10 ? 0 : .90; }
  await wait(delay);
  if (Math.random() < errorChance) { const error = new Error('Falha temporária ao processar a solicitação'); error.status = 503; throw error; }
}
```

Perfis aplicados em `src/app.js`:

| Endpoint | Perfil | Efeito previsto pelo código | Medido pelo k6 |
|---|---|---|---|
| `GET /products` | `gradual-latency` | 50 → 200 → 800 → 2500 ms | 50 → 86 → 227 → 738 ms (médias por faixa) ✅ |
| `GET /search/products` | `abrupt-latency` | 50 ms até 60 req/s, depois 2000 ms | 51 → 195 → 1733 ms, p95 2001 ms ✅ |
| `POST /orders` | `abrupt-errors` | 90% de erro acima de 10 req/s | 90 a 95% ✅ |
| `GET /orders` | `gradual-errors` | 0 → 15 → 30 → 80% | 0 → 3,7 → 13,5 → 30,1% ✅ |

Os números medidos pelo k6 batem com o comportamento programado. Isso confirma que o teste encontrou os 4 endpoints degradados e mostra em que nível de carga cada um quebra. As médias das faixas de `GET /orders` ficam um pouco abaixo dos degraus do código porque a vazão é medida pela API a cada 1 s e o k6 agrupa em janelas de 10 s.

## 8. Web dashboard do k6

O HTML completo está em `test/k6/reports/dashboard.html`. Na visão geral, a curva de *Request Duration* p95 sobe para ~2 s quando a vazão passa de ~60 req/s (efeito de `GET /search/products`), e a *Request Failed* fica entre 2% e 8% durante todo o teste (efeito de `POST /orders` e `GET /orders`):

![Dashboard - visão geral](img/dashboard_overview.png)

Resumo do dashboard: `http_req_duration` média 355 ms e p95 2 s, `http_req_failed` 3,7%, `erros_aplicacao` 3,7%, `sucesso_checkout` 7,2%:

![Dashboard - resumo](img/dashboard_summary.png)

## 9. Recomendações

1. **`POST /orders` (prioridade máxima):** 92,8% de falhas no checkout bloqueiam a venda. Investigar o limite de ~10 req/s (dependência externa, lock, pool) e adicionar retry/fila.
2. **`GET /orders`:** a taxa de erros cresce com a carga. Investigar a mesma causa e monitorar a taxa de 5xx.
3. **`GET /search/products`:** latência salta para 2 s acima de ~60 req/s. Avaliar cache de resultados, índice de busca e limites de concorrência.
4. **`GET /products`:** a listagem com filtros degrada aos poucos. Avaliar paginação e filtro mais eficientes (hoje a lista inteira é filtrada a cada request) e cache por combinação de filtros.
5. Repetir este teste depois das correções, usando os mesmos thresholds por endpoint como critério de aceite.
