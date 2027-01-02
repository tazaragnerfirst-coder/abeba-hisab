// Run after `expo export --platform web`: puts a small safety script into the page's HTML.
// After a new version goes out, a phone can still hold the OLD page that points at script files that no longer exist,
// which leaves a blank white page. This reloads the page once with a fresh address, and says so if it still cannot start.
const fs = require('fs');
const file = process.argv[2] || 'dist/index.html';
const guard = `<script>(function(){
var KEY='abeba-guard';
function done(){try{sessionStorage.removeItem(KEY)}catch(e){}}
function fresh(){try{if(sessionStorage.getItem(KEY))return false;sessionStorage.setItem(KEY,'1')}catch(e){return false}
location.replace(location.pathname+location.search+(location.search?'&':'?')+'v='+Date.now()+location.hash);return true}
function say(){if(document.getElementById('guard-box'))return;var b=document.createElement('div');b.id='guard-box';
b.style.cssText='position:fixed;inset:0;z-index:9;padding:24px;background:#F1F1F3;color:#0D0D0F;font:16px system-ui,sans-serif';
b.innerHTML='<p>Abeba is taking too long to open. Check the internet and try again.</p><p><a href="'+location.pathname+location.search+(location.search?'&':'?')+'v='+Date.now()+'" style="color:#0D0D0F;font-weight:700">Reload</a></p>';
document.body.appendChild(b)}
window.addEventListener('error',function(e){var t=e.target;if(t&&t.tagName==='SCRIPT'){if(!fresh())say()}},true);
function up(){var r=document.getElementById('root');return !!(r&&r.firstChild)}
var iv=setInterval(function(){if(up()){clearInterval(iv);['abeba-load','guard-box'].forEach(function(i){var x=document.getElementById(i);if(x)x.remove()});done()}},300);
setTimeout(function(){if(!up()){if(!fresh())say()}},30000);
})();</script>`;
// Every open checks version.json: a newer build means the page reloads itself once (also when the app comes back to the front).
// Inside Telegram: opens full screen, and leaves room under Telegram's own buttons.
const build = String(Date.now());
const base = ((process.env.WEB_BASE || '').replace(/\/$/, '')) + '/';
const extra = `<script>(function(){
var BUILD='${build}',BASE='${base}';
function bump(id){try{if(sessionStorage.getItem('abeba-bv')===id)return;sessionStorage.setItem('abeba-bv',id)}catch(e){return}
var u=new URLSearchParams(location.search);u.set('v',id);location.replace(location.pathname+'?'+u.toString()+location.hash)}
function check(){fetch(BASE+'version.json?'+Date.now(),{cache:'no-store'}).then(function(r){return r.json()}).then(function(j){if(j&&j.build&&j.build!==BUILD)bump(j.build)}).catch(function(){})}
window.addEventListener('load',function(){setTimeout(check,3000)});
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')check()});
if(/tgWebAppVersion/.test(location.hash)){
var s=document.createElement('script');s.src='https://telegram.org/js/telegram-web-app.js';
s.onload=function(){try{var W=window.Telegram.WebApp;W.ready();W.expand();
try{W.disableVerticalSwipes()}catch(e){}
try{W.setHeaderColor('#D3D0E5');W.setBackgroundColor('#F1F1F3')}catch(e){}
function pad(){var h=document.documentElement;
if(W.isFullscreen){var t=((W.safeAreaInset||{}).top||0)+((W.contentSafeAreaInset||{}).top||0);h.style.cssText='box-sizing:border-box;height:100%;background:#D3D0E5;padding-top:'+t+'px'}
else h.style.cssText=''}
W.onEvent('fullscreenChanged',pad);W.onEvent('safeAreaChanged',pad);W.onEvent('contentSafeAreaChanged',pad);
if(W.requestFullscreen&&parseFloat(W.version)>=8){try{W.requestFullscreen()}catch(e){}}
pad()}catch(e){}};
document.head.appendChild(s)}
})();</script>`;
const splash = `<div id="abeba-load" style="position:fixed;inset:0;z-index:8;background:#D3D0E5;color:#0D0D0F;display:flex;flex-direction:column;align-items:center;justify-content:center;font:16px system-ui,sans-serif"><style>@keyframes abl{0%{transform:translateX(-100%)}100%{transform:translateX(250%)}}</style><div style="font-size:34px;font-weight:800;letter-spacing:-1px">Abeba</div><div style="margin-top:6px;color:#57537A;font-weight:600">Loading\u2026</div><div style="margin-top:18px;width:120px;height:4px;border-radius:2px;background:#E9E9EF;overflow:hidden"><div style="width:40%;height:100%;border-radius:2px;background:#0D0D0F;animation:abl 1.2s ease-in-out infinite"></div></div></div>`;
const html = fs.readFileSync(file, 'utf8');
if (html.includes('abeba-guard')) process.exit(0);
if (!html.includes('<head>')) throw new Error('no <head> in ' + file);
fs.writeFileSync(file, html.replace('<head>', '<head>' + guard + extra).replace(/<body[^>]*>/, (m) => m + splash));
fs.writeFileSync(require('path').join(require('path').dirname(file), 'version.json'), JSON.stringify({ build }));
console.log('web guard added to', file);
