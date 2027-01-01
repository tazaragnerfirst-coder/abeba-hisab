// The owner's Telegram bot: a quick look at today, the branches and the stock, alerts, and a button that opens the whole owner app.
import { cleanCode } from '../../src/account-logic.ts';
import { idToken, loadShop, shopBranches } from './cloud.ts';
import { alertState, alertTexts, branchesText, stockText, todayText, type AlertState } from './report.ts';
import { appLink, menu, tg, webhookSecret } from './telegram.ts';

export interface Env { BOT_TOKEN: string; STATE: KVNamespace; APP_URL?: string }
type Owner = { chat: number; shop: string };

const getOwner = async (env: Env): Promise<Owner | null> => JSON.parse((await env.STATE.get('owner')) ?? 'null');
const alertsOn = async (env: Env) => (await env.STATE.get('alerts')) !== 'off';
const open = (env: Env, o: Owner) => appLink(env.APP_URL, o.shop);
const kv = (env: Env) => ({ get: (k: string) => env.STATE.get(k), put: (k: string, v: string) => env.STATE.put(k, v) });

const HELP = 'Send /start and your shop code (for example: /start AB12CD) to connect this chat. The first chat to connect becomes the owner.';

async function answer(env: Env, what: string, owner: Owner): Promise<string> {
  const shop = await loadShop(await idToken(kv(env)), owner.shop);
  if (!shop) return 'The shop code was not found any more.';
  return what === 'branches' ? branchesText(shop) : what === 'stock' ? stockText(shop) : todayText(shop);
}

async function onMessage(env: Env, m: any) {
  const chat: number = m.chat.id;
  const text: string = (m.text ?? '').trim();
  const send = (t: string, extra: object = {}) => tg(env.BOT_TOKEN, 'sendMessage', { chat_id: chat, text: t, ...extra });
  const owner = await getOwner(env);
  if (m.chat.type !== 'private') return;
  if (!owner) {
    if (!text.startsWith('/start')) return void (await send(HELP));
    const code = cleanCode(text.replace('/start', ''));
    if (code.length !== 6) return void (await send(HELP));
    let branches;
    try { branches = await shopBranches(await idToken(kv(env)), code); } catch { return void (await send('Could not reach the shop data. Try again in a moment.')); }
    if (!branches) return void (await send('That shop code was not found.'));
    await env.STATE.put('owner', JSON.stringify({ chat, shop: code } satisfies Owner));
    await env.STATE.delete('alertState');
    const me: Owner = { chat, shop: code };
    // this chat's own "Open app" button carries the shop code
    await tg(env.BOT_TOKEN, 'setChatMenuButton', { chat_id: chat, menu_button: { type: 'web_app', text: 'Open app', web_app: { url: open(env, me) } } });
    return void (await send(`Connected. ${branches.length} branch${branches.length === 1 ? '' : 'es'} found. Alerts are on.`, { reply_markup: menu(true, open(env, me)) }));
  }
  if (owner.chat !== chat) return void (await send('This bot is private.'));
  if (text.startsWith('/unlink')) { await env.STATE.delete('owner'); await env.STATE.delete('alertState'); await tg(env.BOT_TOKEN, 'setChatMenuButton', { chat_id: chat, menu_button: { type: 'default' } }); return void (await send('Disconnected. Send /start and a shop code to connect again.')); }
  const want = text.startsWith('/branches') ? 'branches' : text.startsWith('/stock') ? 'stock' : 'today';
  try { await send(await answer(env, want, owner), { reply_markup: menu(await alertsOn(env), open(env, owner)) }); }
  catch { await send('Could not read the shop data. Try again in a moment.', { reply_markup: menu(await alertsOn(env), open(env, owner)) }); }
}

async function onButton(env: Env, q: any) {
  const owner = await getOwner(env);
  const chat: number | undefined = q.message?.chat?.id;
  if (!owner || owner.chat !== chat) return void (await tg(env.BOT_TOKEN, 'answerCallbackQuery', { callback_query_id: q.id }));
  let on = await alertsOn(env);
  let text: string;
  try {
    if (q.data === 'alerts') { on = !on; await env.STATE.put('alerts', on ? 'on' : 'off'); text = on ? 'Alerts are on. You will get a message when an item runs out or low, and when a worker hands over cash.' : 'Alerts are off.'; }
    else text = await answer(env, q.data, owner);
  } catch { text = 'Could not read the shop data. Try again in a moment.'; }
  await tg(env.BOT_TOKEN, 'answerCallbackQuery', { callback_query_id: q.id });
  // the same message is rewritten, so the chat does not fill up
  await tg(env.BOT_TOKEN, 'editMessageText', { chat_id: chat, message_id: q.message.message_id, text, reply_markup: menu(on, open(env, owner)) });
}

/** Every 15 minutes: tell the owner what is new. The first look only remembers the state, it sends nothing. */
export async function checkAlerts(env: Env) {
  const owner = await getOwner(env);
  if (!owner || !(await alertsOn(env))) return;
  const shop = await loadShop(await idToken(kv(env)), owner.shop);
  if (!shop) return;
  const next = alertState(shop);
  const prev: AlertState | null = JSON.parse((await env.STATE.get('alertState')) ?? 'null');
  if (prev) for (const t of alertTexts(prev, next, shop)) await tg(env.BOT_TOKEN, 'sendMessage', { chat_id: owner.chat, text: t, reply_markup: menu(true, open(env, owner)) });
  await env.STATE.put('alertState', JSON.stringify(next));
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.method !== 'POST') return new Response('Abeba bot');
    if (req.headers.get('X-Telegram-Bot-Api-Secret-Token') !== (await webhookSecret(env.BOT_TOKEN))) return new Response('no', { status: 403 });
    const u: any = await req.json();
    try {
      if (u.message) await onMessage(env, u.message);
      else if (u.callback_query) await onButton(env, u.callback_query);
    } catch { /* Telegram must always get a 200, or it keeps resending */ }
    return new Response('ok');
  },
  async scheduled(_e: ScheduledController, env: Env) {
    try { await checkAlerts(env); } catch { /* try again in 15 minutes */ }
  },
};
