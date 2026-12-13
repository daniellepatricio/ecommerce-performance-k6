// =============================================================================
// handleSummary: gera, ao final da execução,
//   - um resumo em texto no terminal com a análise de SLO por endpoint
//   - <REPORT_DIR>/summary.json   (dados completos do k6)
//   - <REPORT_DIR>/slo-report.md  (tabela de SLO por endpoint em Markdown)
// Não depende de bibliotecas remotas (jslib), funciona offline.
// =============================================================================
import { SLO_ENDPOINTS } from '../config/endpoints.js';
import { SLO_AVG_DURATION_MS, SLO_ERROR_RATE, BASE_URL } from '../config/env.js';

const REPORT_DIR = __ENV.REPORT_DIR || 'test/k6/reports';

const fmtMs = (v) => (v === undefined ? '-' : `${v.toFixed(1)} ms`);
const fmtPct = (v) => (v === undefined ? '-' : `${(v * 100).toFixed(2)}%`);

function endpointRows(data) {
  const rows = [];
  for (const name of SLO_ENDPOINTS) {
    const dur = data.metrics[`http_req_duration{name:${name}}`];
    const err = data.metrics[`erros_aplicacao{name:${name}}`];
    if (!dur || !err) continue;
    const count = (err.values.passes || 0) + (err.values.fails || 0);
    if (count === 0) continue;
    const avg = dur.values.avg;
    const errRate = err.values.rate;
    const latOk = avg <= SLO_AVG_DURATION_MS;
    const errOk = errRate <= SLO_ERROR_RATE;
    rows.push({
      name,
      count,
      avg,
      p95: dur.values['p(95)'],
      max: dur.values.max,
      errRate,
      errors: err.values.passes || 0,
      latOk,
      errOk,
      ok: latOk && errOk,
    });
  }
  return rows;
}

function thresholdLines(data) {
  const lines = [];
  for (const [metric, m] of Object.entries(data.metrics)) {
    if (!m.thresholds) continue;
    for (const [expr, t] of Object.entries(m.thresholds)) {
      lines.push(`${t.ok ? '✓' : '✗'} ${metric}: ${expr}`);
    }
  }
  return lines.sort((a, b) => a.slice(2).localeCompare(b.slice(2)));
}

function buildText(data, rows) {
  const g = data.metrics;
  const pad = (s, n) => String(s).padEnd(n);
  const padL = (s, n) => String(s).padStart(n);
  const out = [];
  out.push('');
  out.push('================ RESUMO DO TESTE DE PERFORMANCE ================');
  out.push(`API: ${BASE_URL}`);
  out.push(`Requests: ${g.http_reqs.values.count} (${g.http_reqs.values.rate.toFixed(2)} req/s)`);
  out.push(`Duração média global: ${fmtMs(g.http_req_duration.values.avg)} | p95: ${fmtMs(g.http_req_duration.values['p(95)'])}`);
  out.push(`http_req_failed: ${fmtPct(g.http_req_failed.values.rate)} | erros_aplicacao (5xx): ${fmtPct(g.erros_aplicacao.values.rate)}`);
  out.push(`checks: ${fmtPct(g.checks.values.rate)} | iterações: ${g.iterations.values.count}`);
  if (g.pedidos_criados) out.push(`pedidos_criados: ${g.pedidos_criados.values.count} | sucesso_checkout: ${fmtPct(g.sucesso_checkout.values.rate)}`);
  if (g.usuarios_cadastrados) out.push(`usuarios_cadastrados: ${g.usuarios_cadastrados.values.count}`);
  out.push('');
  out.push(`---- SLO por endpoint (média <= ${SLO_AVG_DURATION_MS} ms e erros 5xx <= ${fmtPct(SLO_ERROR_RATE)}) ----`);
  out.push(`${pad('Endpoint', 28)}${padL('Reqs', 7)}${padL('Média', 12)}${padL('p95', 12)}${padL('Erros 5xx', 11)}  SLO`);
  for (const r of rows) {
    const status = r.ok ? 'OK' : `VIOLADO (${[!r.latOk && 'latência', !r.errOk && 'erros'].filter(Boolean).join(' + ')})`;
    out.push(`${pad(r.name, 28)}${padL(r.count, 7)}${padL(fmtMs(r.avg), 12)}${padL(fmtMs(r.p95), 12)}${padL(fmtPct(r.errRate), 11)}  ${status}`);
  }
  out.push('');
  out.push('---- Thresholds ----');
  out.push(...thresholdLines(data));
  out.push('================================================================');
  out.push('');
  return out.join('\n');
}

function buildMarkdown(data, rows) {
  const g = data.metrics;
  const md = [];
  md.push('# Relatório de SLO por endpoint');
  md.push('');
  md.push(`- Gerado em: ${new Date().toISOString()}`);
  md.push(`- API: ${BASE_URL}`);
  md.push(`- Total de requests: ${g.http_reqs.values.count} (${g.http_reqs.values.rate.toFixed(2)} req/s)`);
  md.push(`- SLO: duração média <= ${SLO_AVG_DURATION_MS} ms e taxa de erros da aplicação (5xx) <= ${fmtPct(SLO_ERROR_RATE)}`);
  md.push('');
  md.push('| Endpoint | Requests | Média | p95 | Máx | Erros 5xx | Taxa de erro | SLO |');
  md.push('|---|---:|---:|---:|---:|---:|---:|---|');
  for (const r of rows) {
    const status = r.ok ? '✅ OK' : `❌ ${[!r.latOk && 'latência', !r.errOk && 'erros'].filter(Boolean).join(' + ')}`;
    md.push(`| \`${r.name}\` | ${r.count} | ${fmtMs(r.avg)} | ${fmtMs(r.p95)} | ${fmtMs(r.max)} | ${r.errors} | ${fmtPct(r.errRate)} | ${status} |`);
  }
  md.push('');
  md.push('## Thresholds');
  md.push('');
  md.push('```');
  md.push(...thresholdLines(data));
  md.push('```');
  md.push('');
  return md.join('\n');
}

export function gerarRelatorios(data) {
  const rows = endpointRows(data);
  return {
    stdout: buildText(data, rows),
    [`${REPORT_DIR}/summary.json`]: JSON.stringify(data, null, 2),
    [`${REPORT_DIR}/slo-report.md`]: buildMarkdown(data, rows),
  };
}
