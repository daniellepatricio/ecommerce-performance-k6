// =============================================================================
// Métricas customizadas
// -----------------------------------------------------------------------------
// Além das métricas nativas (http_req_duration, http_req_failed...), o teste
// registra métricas de negócio e uma taxa de erros "da aplicação" (HTTP 5xx),
// separando falhas reais da API de respostas 4xx causadas por dados do teste.
// =============================================================================
import { Counter, Rate, Trend, Gauge } from 'k6/metrics';

// Rate: % de respostas com status >= 500 (erros da aplicação), com tag por endpoint
export const errosAplicacao = new Rate('erros_aplicacao');

// Trend: tempo total do checkout (adicionar ao carrinho -> pedido criado), em ms
export const duracaoCheckout = new Trend('duracao_checkout', true);

// Trend: tempo total da jornada de navegação no catálogo (modelo aberto), em ms
export const duracaoJornadaNavegacao = new Trend('duracao_jornada_navegacao', true);

// Rate: % de checkouts concluídos com sucesso (pedido criado)
export const sucessoCheckout = new Rate('sucesso_checkout');

// Counter: quantidade de pedidos criados
export const pedidosCriados = new Counter('pedidos_criados');

// Counter: quantidade de usuários cadastrados dinamicamente
export const usuariosCadastrados = new Counter('usuarios_cadastrados');

// Gauge: valor do último pedido criado (R$)
export const valorUltimoPedido = new Gauge('valor_ultimo_pedido');
