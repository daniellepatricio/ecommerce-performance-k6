// =============================================================================
// Wrapper HTTP: centraliza URL base, headers, tag "name" e o registro da
// métrica customizada de erros da aplicação.
// =============================================================================
import http from 'k6/http';
import { BASE_URL } from '../config/env.js';
import { errosAplicacao } from './metrics.js';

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

export function get(path, name, token) {
  return track(http.get(`${BASE_URL}${path}`, buildParams(name, token)), name);
}

export function post(path, body, name, token) {
  const payload = body === undefined ? null : JSON.stringify(body);
  return track(http.post(`${BASE_URL}${path}`, payload, buildParams(name, token)), name);
}

export function patch(path, body, name, token) {
  return track(http.patch(`${BASE_URL}${path}`, JSON.stringify(body), buildParams(name, token)), name);
}

export function del(path, name, token) {
  return track(http.del(`${BASE_URL}${path}`, null, buildParams(name, token)), name);
}

// Faz o parse do JSON sem quebrar a iteração caso a resposta não seja JSON
export function safeJson(res, selector) {
  try {
    return selector === undefined ? res.json() : res.json(selector);
  } catch (_) {
    return undefined;
  }
}

// Monta query string a partir de um objeto
export function qs(params) {
  return Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== '')
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`)
    .join('&');
}
