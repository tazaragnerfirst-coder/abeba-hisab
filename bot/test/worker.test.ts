// The whole bot against a pretend Telegram and a pretend Firebase (the real services were not used).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.ts';
import { webhookSecret } from '../src/telegram.ts';

const TOKEN = '123:TEST';
const kvStore = new Map<string, string>();
const STATE: any = { get: async (k: string) => kvStore.get(k) ?? null, put: async (k: string, v: string) => void kvStore.set(k, v), delete: async (k: string) => void kvStore.delete(k) };
const env: any = { BOT_TOKEN: TOKEN, STATE };
const sent: any[] = [];
const doc = (name: string, j: object, u = 1) => ({ document: { name: `projects/p/databases/(default)/documents/${name}`, fields: { j: { stringValue: JSON.stringify(j) }, u: { integerValue: String(u) } } } });
const now = Date.now();

globalThis.fetch = (async (url: string, init?: RequestInit) => {
  const u = String(url);
  const body = init?.body ? String(init.body) : '';
  const ok = (x: unknown) => new Response(JSON.stringify(x), { status: 200 });
  if (u.includes('api.telegram.org')) { sent.push({ method: u.split('/').pop(), ...JSON.parse(body) }); return ok({ ok: true }); }
  if (u.includes('accounts:signUp')) return ok({ idToken: 'ID', refreshToken: 'RT', expiresIn: '3600' });
  if (u.endsWith('/shops/ABC123')) return ok({ fields: { branches: { stringValue: JSON.stringify([{ id: 'b1', name: 'Bole' }]) } } });
  if (u.includes('/shops/NOPE00')) return new Response('{}', { status: 404 });
  if (u.endsWith('/shops/ABC123:runQuery')) return ok([doc('shops/ABC123/catalog/catalog__rose', { id: 'rose', kind: 'flower', name: 'Rose', price: 100 }), doc('shops/ABC123/catalog/settings__main', { id: 'main', markup: 25, lowAt: 3 })]);
  if (u.endsWith('/branches/b1:runQuery')) {
    const q = JSON.parse(body).structuredQuery;
    const f = JSON.stringify(q.where);
    if (f.includes('stock__')) return ok([doc('shops/ABC123/branches/b1/docs/stock__rose', { id: 'rose', qty: 1, sold: 0 })]);
    if (f.includes('given__')) return ok([{ readTime: 'x' }]);
    return ok([doc('shops/ABC123/branches/b1/docs/sales__s1', { id: 's1', at: now - 60000, lines: [{ itemId: 'rose', name: 'Rose', qty: 2, ask: 100, min: 100 }], agreed: 200, received: 200, change: 'left', method: 'cash' }, now - 60000), doc('shops/ABC123/branches/b1/docs/moves__m1', { id: 'm1' }, now)]);
  }
  throw new Error(`unexpected request ${u}`);
}) as any;

const hit = async (update: object, secret?: string) => worker.fetch(new Request('https://x/', { method: 'POST', headers: { 'X-Telegram-Bot-Api-Secret-Token': secret ?? (await webhookSecret(TOKEN)) }, body: JSON.stringify(update) }), env);
const msg = (chat: number, text: string) => ({ message: { chat: { id: chat, type: 'private' }, text } });

test('a wrong secret is refused', async () => { assert.equal((await hit(msg(1, '/start'), 'bad')).status, 403); });

test('an unknown code does not connect', async () => {
  sent.length = 0;
  await hit(msg(1, '/start NOPE00'));
  assert.match(sent[0].text, /not found/);
  assert.equal(kvStore.has('owner'), false);
});

test('the first chat with a good code becomes the owner; others are turned away', async () => {
  sent.length = 0;
  await hit(msg(1, '/start ABC123'));
  assert.match(sent.find((x) => x.method === 'sendMessage').text, /Connected\. 1 branch found/);
  assert.deepEqual(JSON.parse(kvStore.get('owner')!), { chat: 1, shop: 'ABC123' });
  const btn = sent.find((x) => x.method === 'setChatMenuButton'); // this chat's own menu button, with the code
  assert.equal(btn.menu_button.web_app.url.endsWith('?shop=ABC123'), true);
  sent.length = 0;
  await hit(msg(2, '/start ABC123'));
  assert.match(sent[0].text, /private/);
  assert.equal(JSON.parse(kvStore.get('owner')!).chat, 1);
});

test('the owner reads today, stock and branches from the data', async () => {
  sent.length = 0;
  await hit(msg(1, '/today'));
  assert.match(sent[0].text, /Sales 200 \(1\)/);
  assert.equal(sent[0].reply_markup.inline_keyboard[1][1].web_app.url, 'https://tazaragnerfirst-coder.github.io/abeba-hisab/?shop=ABC123'); // the link carries the code, so the app never asks for it
  await hit(msg(1, '/stock'));
  assert.match(sent[1].text, /Rose: 1 left \(Bole 1\)/);
  await hit(msg(1, '/branches'));
  assert.match(sent[2].text, /Bole: 200 \(1 sales\)/);
});

test('buttons rewrite the same message, and alerts can be switched off', async () => {
  sent.length = 0;
  await hit({ callback_query: { id: 'q1', data: 'stock', message: { message_id: 9, chat: { id: 1 } } } });
  assert.equal(sent.at(-1).method, 'editMessageText');
  await hit({ callback_query: { id: 'q2', data: 'alerts', message: { message_id: 9, chat: { id: 1 } } } });
  assert.equal(kvStore.get('alerts'), 'off');
  assert.match(sent.at(-1).text, /Alerts are off/);
});

test('the alert check remembers first, then speaks only about what is new', async () => {
  kvStore.set('alerts', 'on');
  sent.length = 0;
  await worker.scheduled({} as any, env);
  assert.equal(sent.length, 0); // first look: only remembered
  const state = JSON.parse(kvStore.get('alertState')!);
  state.low = []; // pretend the rose was not low before
  kvStore.set('alertState', JSON.stringify(state));
  await worker.scheduled({} as any, env);
  assert.match(sent[0].text, /Running low:\n- Rose: 1 left/);
});

test('/unlink lets another chat connect', async () => {
  await hit(msg(1, '/unlink'));
  assert.equal(kvStore.has('owner'), false);
});
