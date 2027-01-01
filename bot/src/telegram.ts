// Thin Telegram helpers (Bot API over fetch).
export const APP_URL = 'https://tazaragnerfirst-coder.github.io/abeba-hisab/';

export type Button = { text: string; callback_data?: string; web_app?: { url: string } };
export type Keyboard = { inline_keyboard: Button[][] };

export async function tg(token: string, method: string, body: object): Promise<any> {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return res.json();
}

/** The buttons under every answer. "Alerts" shows what pressing it will do. */
export const menu = (alertsOn: boolean, appUrl = APP_URL): Keyboard => ({
  inline_keyboard: [
    [{ text: 'Today', callback_data: 'today' }, { text: 'Branches', callback_data: 'branches' }, { text: 'Stock', callback_data: 'stock' }],
    [{ text: alertsOn ? 'Alerts: on' : 'Alerts: off', callback_data: 'alerts' }, { text: 'Open app', web_app: { url: appUrl } }],
  ],
});

/** A secret only Telegram and this bot know, made from the bot token (so no extra secret to set up). */
export async function webhookSecret(token: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`abeba-bot:${token}`));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 48);
}

/** The app link for this owner: it carries the shop code, so the app connects by itself and never asks for it. */
export const appLink = (base: string | undefined, shop: string) => `${base || APP_URL}?shop=${shop}`;
