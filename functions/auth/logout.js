// GET /auth/logout
import { cookie, redirect, SESSION_COOKIE } from '../_lib.js';
export const onRequestGet = () => redirect('/', { 'Set-Cookie': cookie(SESSION_COOKIE, '', 0) });
