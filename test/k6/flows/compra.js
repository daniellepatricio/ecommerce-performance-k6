// =============================================================================
// Jornada de compra (executada no cenário de MODELO FECHADO - usuários virtuais)
//   1. Autenticação: cadastra um usuário único e faz login (1ª iteração do VU)
//   2. Catálogo: lista produtos com filtros da massa de dados e consulta um produto
//   3. Checkout: adiciona ao carrinho, consulta o carrinho e cria o pedido
//   4. Pós-compra: consulta o pedido, marca como pago e lista os pedidos
// =============================================================================
import { group } from 'k6';
import { thinkTime } from '../lib/thinkTime.js';
import { gerarUsuario, randomItem, randomInt } from '../lib/dataGenerator.js';
import { proximaBusca } from '../lib/testData.js';
import { safeJson } from '../lib/http.js';
import {
  duracaoCheckout,
  sucessoCheckout,
  pedidosCriados,
  usuariosCadastrados,
  valorUltimoPedido,
} from '../lib/metrics.js';
import { registrarUsuario, login, consultarUsuarioAutenticado } from '../requests/auth.js';
import { listarProdutos, consultarProduto, consultarEstoque } from '../requests/catalog.js';
import { adicionarItemCarrinho, consultarCarrinho } from '../requests/cart.js';
import { criarPedido, consultarPedido, atualizarStatusPedido, listarPedidos } from '../requests/orders.js';

// Variável no escopo do módulo = estado próprio de cada VU (cada VU tem sua
// própria instância do script). O token obtido no login fica guardado aqui e é
// reaproveitado em todas as iterações seguintes do mesmo VU.
let sessao = null;

function autenticar() {
  const usuario = gerarUsuario(); // dados únicos gerados dinamicamente
  const cadastro = registrarUsuario(usuario);
  if (cadastro.status !== 201) return null;
  usuariosCadastrados.add(1);

  const token = login(usuario.email, usuario.password);
  if (!token) return null;

  // Primeira reutilização do token: confirma que ele identifica o usuário criado
  consultarUsuarioAutenticado(token, usuario.email);
  return { token, email: usuario.email };
}

export function jornadaDeCompra(data) {
  group('01 - Autenticação', () => {
    if (!sessao) sessao = autenticar();
  });
  if (!sessao) return; // sem token não há como seguir; tenta na próxima iteração

  const { token } = sessao;
  thinkTime();

  // Produto escolhido entre os criados no setup() (dados vindos de outra etapa)
  const productId = randomItem(data.productIds);

  group('02 - Catálogo', () => {
    const filtro = proximaBusca(); // linha da massa de dados (SharedArray)
    listarProdutos({ categoria: filtro.categoria, precoMin: filtro.precoMin, precoMax: filtro.precoMax });
    thinkTime();
    consultarProduto(productId);
    consultarEstoque(productId);
  });

  thinkTime();

  group('03 - Checkout', () => {
    const add = adicionarItemCarrinho(token, productId, randomInt(1, 3));
    const cart = consultarCarrinho(token);
    const order = criarPedido(token);

    // Métrica customizada: soma do tempo das 3 requests do checkout
    duracaoCheckout.add(add.timings.duration + cart.timings.duration + order.timings.duration);

    const criado = order.status === 201;
    sucessoCheckout.add(criado);
    if (!criado) return;

    pedidosCriados.add(1);
    valorUltimoPedido.add(safeJson(order, 'total') || 0);

    // Reaproveitamento: o ID do pedido criado é usado nas próximas requests
    const orderId = safeJson(order, 'id');
    thinkTime(0.5, 1);
    consultarPedido(token, orderId);
    atualizarStatusPedido(token, orderId, 'PAID');
  });

  thinkTime();

  group('04 - Meus pedidos', () => {
    listarPedidos(token);
  });

  thinkTime();
}
