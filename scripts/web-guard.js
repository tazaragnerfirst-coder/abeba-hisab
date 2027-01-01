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
const splash = `<div id="abeba-load" style="position:fixed;inset:0;z-index:8;background:#D3D0E5;color:#0D0D0F;display:flex;flex-direction:column;align-items:center;justify-content:center;font:16px system-ui,sans-serif"><style>@keyframes abl{0%{transform:translateX(-100%)}100%{transform:translateX(250%)}}</style><div style="font-size:34px;font-weight:800;letter-spacing:-1px">Abeba</div><div style="margin-top:6px;color:#57537A;font-weight:600">Loading\u2026</div><div style="margin-top:18px;width:120px;height:4px;border-radius:2px;background:#E9E9EF;overflow:hidden"><div style="width:40%;height:100%;border-radius:2px;background:#0D0D0F;animation:abl 1.2s ease-in-out infinite"></div></div></div>`;
const html = fs.readFileSync(file, 'utf8');
if (html.includes('abeba-guard')) process.exit(0);
if (!html.includes('<head>')) throw new Error('no <head> in ' + file);
fs.writeFileSync(file, html.replace('<head>', '<head>' + guard).replace(/<body[^>]*>/, (m) => m + splash));
console.log('web guard added to', file);
