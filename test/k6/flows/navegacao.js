// =============================================================================
// Jornada de navegação anônima no catálogo (executada no cenário de MODELO
// ABERTO - taxa de chegada). Representa visitantes que entram na loja, buscam
// produtos e abrem um item, sem fazer login.
// =============================================================================
import { group } from 'k6';
import { thinkTime } from '../lib/thinkTime.js';
import { proximaBusca } from '../lib/testData.js';
import { randomInt } from '../lib/dataGenerator.js';
import { safeJson } from '../lib/http.js';
import { duracaoJornadaNavegacao } from '../lib/metrics.js';
import { listarCategorias, buscarProdutos, listarProdutos, consultarProduto } from '../requests/catalog.js';

export function navegacaoNoCatalogo() {
  let total = 0;

  group('Navegação no catálogo', () => {
    const busca = proximaBusca(); // massa de dados externa (SharedArray)

    total += listarCategorias().timings.duration;
    thinkTime(0.5, 1.5);

    const resultado = buscarProdutos(busca);
    total += resultado.timings.duration;
    thinkTime(0.5, 1.5);

    total += listarProdutos({ categoria: busca.categoria, page: randomInt(1, 5) }).timings.duration;

    // Reaproveitamento de dados: o ID do produto aberto vem da resposta da busca
    const itens = safeJson(resultado, 'items') || [];
    const productId = itens.length ? itens[randomInt(0, itens.length - 1)].id : randomInt(1, 5000);
    thinkTime(0.5, 1.5);
    total += consultarProduto(productId).timings.duration;
  });

  // Métrica customizada: tempo somado das requests da jornada (sem think time)
  duracaoJornadaNavegacao.add(total);
}
