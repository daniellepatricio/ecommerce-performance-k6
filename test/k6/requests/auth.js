// Requests do domínio de autenticação/usuários
import { check } from 'k6';
import { get, post, safeJson } from '../lib/http.js';
import { ENDPOINTS } from '../config/endpoints.js';

export function registrarUsuario(usuario) {
  const res = post('/auth/register', usuario, ENDPOINTS.REGISTER);
  check(res, {
    'cadastro: status 201': (r) => r.status === 201,
    'cadastro: retorna id do usuário': (r) => Number.isInteger(safeJson(r, 'user.id')),
    'cadastro: e-mail retornado igual ao enviado': (r) => safeJson(r, 'user.email') === usuario.email.toLowerCase(),
  });
  return res;
}

// Retorna o token JWT gerado pela API (reaproveitado nas próximas requests)
export function login(email, password) {
  const res = post('/auth/login', { email, password }, ENDPOINTS.LOGIN);
  const ok = check(res, {
    'login: status 200': (r) => r.status === 200,
    'login: token JWT retornado': (r) => typeof safeJson(r, 'token') === 'string' && safeJson(r, 'token').split('.').length === 3,
  });
  return ok ? safeJson(res, 'token') : null;
}

export function consultarUsuarioAutenticado(token, emailEsperado) {
  const res = get('/auth/me', ENDPOINTS.AUTH_ME, token);
  check(res, {
    'auth/me: status 200': (r) => r.status === 200,
    'auth/me: token pertence ao usuário cadastrado': (r) => safeJson(r, 'user.email') === emailEsperado.toLowerCase(),
  });
  return res;
}
