# E-commerce Performance Lab — Testes de performance com k6

Autora: Danielle Patrício
Disciplina: Automação de Testes de Performance

Neste trabalho, utilizei a API de e-commerce disponibilizada na disciplina para implementar testes de performance com k6. A API foi desenvolvida em Node.js com Express e armazena os dados em memória. Os scripts de teste estão na pasta [`test/k6`](test/k6).

O objetivo é avaliar o comportamento da API sob carga, identificar os endpoints que não atendem ao SLO e colocar em prática os conceitos estudados na disciplina.

Os resultados da execução estão disponíveis nos arquivos abaixo:

- Dashboard HTML: [`test/k6/reports/dashboard.html`](test/k6/reports/dashboard.html)
- Relatório de SLO por endpoint: [`test/k6/reports/slo-report.md`](test/k6/reports/slo-report.md)
- Log da execução no terminal: [`test/k6/reports/k6-console-output.txt`](test/k6/reports/k6-console-output.txt)
- Evidências dos endpoints fora do SLO (bônus): [`docs/bonus/EVIDENCIAS_BONUS.md`](docs/bonus/EVIDENCIAS_BONUS.md)

---

## 1. Como executar

### Pré-requisitos
- Node.js 18+ e npm
- k6 v0.49+ (testado com k6 v1.4.2). Instalação: https://grafana.com/docs/k6/latest/set-up/install-k6/

### Executando os testes

Abra dois terminais na raiz do repositório. No primeiro, instale as dependências e inicie a API. No segundo, execute os testes conforme os comandos abaixo.

```bash
# 1) Instalar dependências e subir a API (terminal 1)
npm install
npm start                       # API em http://localhost:3000

# 2) Smoke test: valida o script com 1 VU (terminal 2)
k6 run test/k6/tests/smoke.test.js

# 3) Teste de carga completo (~3m40s)
k6 run test/k6/tests/ecommerce-performance.test.js

# 4) Teste de carga gerando o web dashboard em HTML
k6 run --out web-dashboard=export=test/k6/reports/dashboard.html test/k6/tests/ecommerce-performance.test.js
```

Se preferir, os mesmos testes podem ser executados pelos scripts do npm: `npm run k6:smoke`, `npm run k6:load` e `npm run k6:load:dashboard`.

> Antes de cada teste de carga, encerre e inicie novamente a API com `npm start`. Isso evita reaproveitar os dados da execução anterior, já que o armazenamento é em memória. O comportamento da API também depende da vazão do último segundo.
>
> O código de saída 99 é esperado na execução apresentada neste trabalho, pois alguns endpoints não atendem aos thresholds definidos. Isso não significa que o script esteja com erro. Os resultados estão na seção 4.

### Variáveis de ambiente aceitas

| Variável | Padrão | Descrição |
|---|---|---|
| `BASE_URL` | `http://localhost:3000` | URL da API |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | `admin@ecommerce.local` / `123456` | Credenciais usadas no `setup()` |
| `DEFAULT_USER_PASSWORD` | `Perf@123456` | Senha dos usuários criados dinamicamente |
| `PEAK_VUS` | `20` | Pico de VUs do cenário de modelo fechado |
| `PEAK_RATE` | `15` | Pico de iterações/s do cenário de modelo aberto |
| `DURATION_FACTOR` | `1` | Multiplica a duração de todos os stages (ex.: `0.5`, `2`) |
| `THINK_TIME_MIN` / `THINK_TIME_MAX` | `1` / `3` | Intervalo do think time (segundos) |
| `SETUP_PRODUCTS` | `5` | Quantidade de produtos criados no `setup()` |
| `SLO_AVG_DURATION_MS` / `SLO_ERROR_RATE` | `400` / `0.01` | Valores do SLO usados nos thresholds |
| `REPORT_DIR` | `test/k6/reports` | Pasta onde o `handleSummary` grava os relatórios |

Exemplo: `k6 run -e BASE_URL=http://localhost:3000 -e PEAK_VUS=30 -e PEAK_RATE=20 test/k6/tests/ecommerce-performance.test.js`

---

## 2. Estrutura do projeto de testes

```
test/k6/
├── config/
│   ├── env.js            # leitura das variáveis de ambiente (__ENV)
│   ├── endpoints.js      # nomes (tags) dos endpoints e lista avaliada no SLO
│   └── options.js        # cenários (modelo aberto/fechado), stages e thresholds
├── data/
│   └── buscas.json       # massa de dados externa (termos, categorias e faixas de preço)
├── lib/
│   ├── http.js           # wrapper HTTP: URL base, headers, token, tags, métrica de erros
│   ├── dataGenerator.js  # geração dinâmica de dados únicos (usuário, categoria, produto)
│   ├── testData.js       # SharedArray (Data Driven Test)
│   ├── metrics.js        # métricas customizadas (Trend, Rate, Counter, Gauge)
│   ├── thinkTime.js      # think time com sleep() aleatório
│   └── summary.js        # handleSummary: relatório de SLO por endpoint (terminal, .md e .json)
├── requests/             # uma função por endpoint, já com os checks
│   ├── auth.js  catalog.js  cart.js  orders.js
├── flows/                # jornadas de usuário que combinam as requests
│   ├── setup.js          # preparação executada pela função setup()
│   ├── compra.js         # jornada de compra (modelo fechado)
│   └── navegacao.js      # jornada de navegação no catálogo (modelo aberto)
├── tests/
│   ├── ecommerce-performance.test.js   # teste de carga principal
│   └── smoke.test.js                   # smoke test (1 VU)
└── reports/              # dashboard.html, slo-report.md, summary.json, saída do terminal
```

### Cenários de teste

Para simular tanto clientes que realizam compras quanto visitantes que apenas consultam o catálogo, configurei dois cenários que são executados em paralelo durante 3 minutos e 30 segundos:

| Cenário | Modelo | Executor | Jornada |
|---|---|---|---|
| `compra_usuarios_virtuais` | Fechado (VUs) | `ramping-vus` | Cadastro de usuário único → login → listar produtos (com filtro da massa) → consultar produto e estoque → adicionar ao carrinho → ver carrinho → criar pedido → consultar pedido → marcar como `PAID` → listar pedidos |
| `navegacao_throughput` | Aberto (throughput) | `ramping-arrival-rate` | Visitante anônimo: listar categorias → buscar produtos (termo da massa) → listar produtos → abrir um produto que veio no resultado da busca |

---

## 3. Conceitos aplicados no projeto

### 3.1 Ramp-up e ramp-down (stages)
Arquivo: [`test/k6/config/options.js`](test/k6/config/options.js)

Utilizei `stages` nos dois cenários para aumentar e reduzir a carga gradualmente, em vez de iniciar o teste diretamente com a carga máxima:
- Modelo fechado (`closedModelScenario`): sobe de 0 para `PEAK_VUS/2` VUs em 30s e para `PEAK_VUS` nos 30s seguintes (ramp-up), mantém o patamar por 2 min e desce para 0 em 30s (ramp-down). `gracefulRampDown: '30s'` deixa os VUs terminarem a iteração em andamento durante a descida.
- Modelo aberto (`openModelScenario`): a taxa de chegada sobe em degraus (1 → `PEAK_RATE/3` → `PEAK_RATE` iterações/s) e desce para 0 no último stage.

```js
stages: [
  { duration: d(30),  target: Math.ceil(PEAK_VUS / 2) }, // ramp-up gradual
  { duration: d(30),  target: PEAK_VUS },                // ramp-up até o pico
  { duration: d(120), target: PEAK_VUS },                // patamar
  { duration: d(30),  target: 0 },                       // ramp-down
],
```
A função `d()` permite ajustar a duração dos estágios pela variável de ambiente `DURATION_FACTOR`, sem precisar alterar o script.

### 3.2 Think time (sleep)
Arquivos: [`lib/thinkTime.js`](test/k6/lib/thinkTime.js), usado em [`flows/compra.js`](test/k6/flows/compra.js) e [`flows/navegacao.js`](test/k6/flows/navegacao.js)

Para que as requisições não sejam feitas imediatamente uma após a outra, criei a função `thinkTime(min, max)`, que utiliza `sleep()` com um intervalo aleatório. Por padrão, o intervalo é de 1 a 3 segundos, definido por `THINK_TIME_MIN` e `THINK_TIME_MAX`. Na compra, as pausas ocorrem entre as etapas de catálogo, checkout e pós-compra. Na navegação, o intervalo é menor, de 0,5 a 1,5 segundo.

### 3.3 Checks
Arquivos: [`test/k6/requests/*.js`](test/k6/requests)

Além de verificar o status HTTP, utilizei `check()` para validar o conteúdo das respostas. Algumas das validações implementadas são:
- `login: token JWT retornado`: o token existe e tem 3 partes separadas por ponto;
- `cadastro: e-mail retornado igual ao enviado`;
- `auth/me: token pertence ao usuário cadastrado`;
- `consultar produto: id confere`, `carrinho: produto presente no carrinho`;
- `criar pedido: status inicial PENDING`, `atualizar pedido: novo status PAID`.

Também defini um threshold para a taxa de checks aprovados (`checks: rate>0.95`).

### 3.4 Thresholds
Arquivo: [`test/k6/config/options.js`](test/k6/config/options.js), função `buildThresholds()`

- Globais: `http_req_failed: rate<0.01`, `http_req_duration: avg<400` e `p(95)<1500`, `checks: rate>0.95`.
- Sobre métricas customizadas: `erros_aplicacao: rate<0.01`, `sucesso_checkout: rate>0.95`, `duracao_checkout: p(95)<2000`, `duracao_jornada_navegacao: p(95)<3000`, `pedidos_criados: count>0`.
- Por endpoint (o SLO do enunciado): para cada endpoint da lista `SLO_ENDPOINTS` são criados thresholds em submétricas filtradas pela tag `name`:
  ```js
  thresholds[`http_req_duration{name:${endpoint}}`] = ['avg<400'];
  thresholds[`erros_aplicacao{name:${endpoint}}`]  = ['rate<0.01'];
  ```
  Dessa forma, é possível identificar individualmente os endpoints que não atendem ao SLO. Para isso, todas as requisições recebem a tag `name` (ex.: `GET /products/:id`), atribuída em [`lib/http.js`](test/k6/lib/http.js) com os nomes de [`config/endpoints.js`](test/k6/config/endpoints.js).

### 3.5 Geração dinâmica de dados únicos
Arquivo: [`test/k6/lib/dataGenerator.js`](test/k6/lib/dataGenerator.js)

Como a API retorna HTTP 409 quando tento cadastrar um e-mail já existente, implementei a função `gerarUsuario()` para gerar endereços únicos durante os testes:
```
k6.<nome>.<Date.now()>-<exec.vu.idInTest>-<exec.vu.iterationInScenario>-<aleatório>@perf.test
```
- `Date.now()` diferencia execuções diferentes;
- `exec.vu.idInTest` diferencia VUs que rodam ao mesmo tempo;
- `exec.vu.iterationInScenario` diferencia iterações do mesmo VU;
- o sufixo aleatório reduz ainda mais a possibilidade de duplicidade.

O nome do usuário também é escolhido aleatoriamente. A mesma abordagem é utilizada no `setup()` para criar uma categoria (`gerarCategoria()`) e produtos (`gerarProduto()`) com nomes únicos. Configurei um estoque alto para evitar que a falta de produtos gere erros 409 e interfira na análise de performance.

### 3.6 Reaproveitamento de dados de outra request
Arquivos: [`flows/compra.js`](test/k6/flows/compra.js), [`flows/navegacao.js`](test/k6/flows/navegacao.js), [`flows/setup.js`](test/k6/flows/setup.js)

1. Token JWT: na 1ª iteração de cada VU, `autenticar()` cadastra o usuário, faz `POST /auth/login` e guarda o `token` retornado na variável `sessao`, no escopo do módulo, que é exclusivo de cada VU. Esse token é reaproveitado no header `Authorization: Bearer` de todas as requests autenticadas (`/auth/me`, `/cart`, `/cart/items`, `/orders`...) em todas as iterações seguintes, sem novo login.
2. Token do administrador: no `setup()`, o token do login do admin é usado para criar a categoria e os produtos.
3. ID da categoria → criação de produto: o `id` retornado por `POST /categories` vai no corpo de `POST /products`.
4. IDs de produtos do setup → VUs: os IDs criados no `setup()` são devolvidos em `data.productIds` e usados pelos VUs para adicionar itens ao carrinho.
5. ID do pedido: o `id` retornado por `POST /orders` é usado em `GET /orders/:id` e `PATCH /orders/:id/status`.
6. Resultado da busca: na navegação, o produto aberto em `GET /products/:id` é sorteado entre os `items` retornados por `GET /search/products`.

### 3.7 Variáveis de ambiente
Arquivo: [`test/k6/config/env.js`](test/k6/config/env.js) (e `REPORT_DIR` em [`lib/summary.js`](test/k6/lib/summary.js))

Centralizei as configurações em variáveis de ambiente, acessadas por `__ENV`, com valores padrão (`__ENV.BASE_URL || 'http://localhost:3000'`): URL da API, credenciais, intensidade da carga (`PEAK_VUS`, `PEAK_RATE`), duração (`DURATION_FACTOR`), think time e valores do SLO. A tabela completa está na seção 1. Basta passar `-e NOME=valor` no `k6 run`.

### 3.8 Data Driven Test com SharedArray
Arquivos: [`test/k6/data/buscas.json`](test/k6/data/buscas.json) e [`test/k6/lib/testData.js`](test/k6/lib/testData.js)

Para variar os dados utilizados nas consultas, criei o arquivo `buscas.json` com 15 combinações de termo de busca, categoria e faixa de preço. Utilizei `SharedArray` para carregar essa massa uma única vez e compartilhá-la entre os VUs em modo somente leitura:

```js
export const buscas = new SharedArray('massa-buscas-produtos', function () {
  return JSON.parse(open('../data/buscas.json'));
});
```

`proximaBusca()` percorre a massa em round-robin (`exec.scenario.iterationInTest % buscas.length`), então todas as linhas são usadas. Esses dados alimentam:
- `GET /search/products?q=<termo>&category=<categoria>&minPrice=..&maxPrice=..` (navegação);
- `GET /products?category=<categoria>&minPrice=..&maxPrice=..` (compra e navegação).

### 3.9 Função `setup()`
Arquivos: [`tests/ecommerce-performance.test.js`](test/k6/tests/ecommerce-performance.test.js) e [`flows/setup.js`](test/k6/flows/setup.js)

A preparação dos dados acontece antes do início da carga. A função `setup()` é executada uma única vez e chama `prepararMassaDeTeste()`, responsável pelas seguintes etapas:
1. faz login como administrador (aborta o teste com `fail()` se a API não estiver no ar);
2. cria uma categoria exclusiva do teste;
3. cria `SETUP_PRODUCTS` produtos nessa categoria;
4. retorna `{ categoryId, productIds }`. O k6 entrega esse objeto como parâmetro `data` para as funções `jornadaDeCompra(data)` e `navegacaoNoCatalogo(data)`.

### 3.10 Métricas customizadas
Arquivo: [`test/k6/lib/metrics.js`](test/k6/lib/metrics.js), alimentadas em [`lib/http.js`](test/k6/lib/http.js), [`flows/compra.js`](test/k6/flows/compra.js) e [`flows/navegacao.js`](test/k6/flows/navegacao.js)

| Métrica | Tipo | O que mede |
|---|---|---|
| `erros_aplicacao` | Rate | % de respostas 5xx (ou falha de rede), com a tag `name` do endpoint. Separa erros da aplicação de respostas 4xx causadas por dados do teste, como o enunciado pede. |
| `duracao_checkout` | Trend | Soma do tempo das 3 requests do checkout (adicionar item + ver carrinho + criar pedido) |
| `duracao_jornada_navegacao` | Trend | Soma do tempo das requests da jornada de navegação, sem o think time |
| `sucesso_checkout` | Rate | % de checkouts que geraram pedido |
| `pedidos_criados` | Counter | Quantidade de pedidos criados |
| `usuarios_cadastrados` | Counter | Quantidade de usuários cadastrados dinamicamente |
| `valor_ultimo_pedido` | Gauge | Valor (R$) do último pedido criado |

Para facilitar a análise dos resultados, o [`lib/summary.js`](test/k6/lib/summary.js) implementa `handleSummary()`. Ao fim do teste ele imprime e salva (`slo-report.md`, `summary.json`) uma tabela de SLO por endpoint, sem depender de bibliotecas remotas.

### 3.11 Carga com modelo fechado (usuários virtuais)
Arquivo: [`test/k6/config/options.js`](test/k6/config/options.js), cenário `compra_usuarios_virtuais`

Usa o executor `ramping-vus`. A carga é definida pela quantidade de VUs simultâneos (até `PEAK_VUS`). Cada VU só começa uma nova iteração quando a anterior termina, então a vazão gerada depende do tempo de resposta da API: se a API fica lenta, chegam menos requests. Esse cenário executa a jornada de compra autenticada.

### 3.12 Carga com modelo aberto (throughput)
Arquivo: [`test/k6/config/options.js`](test/k6/config/options.js), cenário `navegacao_throughput`

Usa o executor `ramping-arrival-rate`. A carga é definida pela taxa de chegada (`timeUnit: '1s'`, até `PEAK_RATE` iterações/s), independente do tempo de resposta. Se a API ficar lenta, o k6 aloca mais VUs (de `preAllocatedVUs` até `maxVUs`) para manter a taxa. Quando nem isso basta, as iterações não iniciadas aparecem na métrica `dropped_iterations`. Esse cenário representa visitantes anônimos chegando à loja.

### 3.13 Modularização
Pasta: [`test/k6`](test/k6) (estrutura na seção 2)

Organizei os scripts em módulos para facilitar a manutenção e evitar duplicação de código:
- `config/`: configurações de ambiente, endpoints, cenários e thresholds;
- `lib/`: funções auxiliares (HTTP, dados, métricas, think time, relatório);
- `requests/`: uma função por endpoint, com seus checks;
- `flows/`: jornadas de negócio que combinam as requests;
- `tests/`: arquivos executáveis, só com `options`, `setup`, as funções dos cenários e `handleSummary`.

Com essa organização, o smoke test e o teste de carga conseguem reutilizar os mesmos módulos, alterando apenas as `options`.

---

## 4. Resultados dos testes e análise do SLO (bônus)

O SLO definido no enunciado estabelece uma duração média de até 400 ms e uma taxa de erros da aplicação de até 1% por endpoint. Na execução registrada em `test/k6/reports`, a API recebeu aproximadamente 46 requisições por segundo, com pico de 74 requisições por segundo. Os resultados foram os seguintes:

| Endpoint | Média | Erros 5xx | Situação |
|---|---:|---:|---|
| `GET /products` | 543.7 ms | 0.00% | ❌ latência acima do SLO |
| `GET /search/products` | 1207.1 ms | 0.00% | ❌ latência acima do SLO |
| `POST /orders` | 50.8 ms | 92.81% (HTTP 503) | ❌ erros acima do SLO |
| `GET /orders` | 50.9 ms | 21.25% (HTTP 503) | ❌ erros acima do SLO |
| Demais 10 endpoints | ≤ 18 ms | 0.00% | ✅ OK |

Os resultados mostram problemas de latência nas consultas de produtos e uma taxa elevada de erros nas operações de pedidos. Os demais endpoints avaliados ficaram dentro do SLO.

A análise completa, com gráficos, requisições, trechos de código e logs, está disponível em: [`docs/bonus/EVIDENCIAS_BONUS.md`](docs/bonus/EVIDENCIAS_BONUS.md).

---

## 5. Referência da API

A API requer Node.js 18 ou superior. Após executar `npm install && npm start`, o serviço fica disponível em `http://localhost:3000`. A documentação Swagger pode ser acessada em `http://localhost:3000/api-docs`.

Usuário de demonstração: `admin@ecommerce.local` / `123456`. Envie o token como `Authorization: Bearer <token>` nas rotas protegidas. A API usa armazenamento em memória: os dados iniciais são recriados a cada inicialização.

| Método | Rota | Acesso |
|---|---|---|
| GET | `/status` | Público |
| POST | `/auth/register` | Público |
| POST | `/auth/login` | Público |
| GET | `/auth/me` | JWT |
| GET, POST | `/categories` | POST exige JWT |
| GET | `/categories/:id` | Público |
| GET, POST | `/products` | POST exige JWT |
| GET, PATCH, DELETE | `/products/:id` | PATCH/DELETE exigem JWT |
| GET | `/products/:id/stock` | Público |
| GET | `/search/products` | Público |
| GET, DELETE | `/cart` | JWT |
| POST | `/cart/items` | JWT |
| PATCH, DELETE | `/cart/items/:productId` | JWT |
| GET, POST | `/orders` | JWT |
| GET | `/orders/:id` | JWT |
| PATCH | `/orders/:id/status` | JWT |
| GET, PATCH | `/users/me` | JWT |

Testes unitários da API: `npm test` (Jest + Supertest; a pasta `test/k6` é ignorada pelo Jest).