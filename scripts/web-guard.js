// Run after `expo export --platform web`: puts a small safety script into the page's HTML.
// After a new version goes out, a phone can still hold the OLD page that points at script files that no longer exist,
// which leaves a blank white page. This reloads the page once with a fresh address, and says so if it still cannot start.
const fs = require('fs');
const file = process.argv[2] || 'dist/index.html';
const guard = `<script>(function(){
var KEY='abeba-guard';
function done(){try{sessionStorage.removeItem(KEY)}catch(e){}}
function fresh(){try{if(sessionStorage.getItem(KEY))return false;sessionStorage.setItem(KEY,'1')}catch(e){return false}
location.replace(location.pathname+'?v='+Date.now()+location.hash);return true}
function say(){if(document.getElementById('guard-box'))return;var b=document.createElement('div');b.id='guard-box';
b.style.cssText='position:fixed;inset:0;z-index:9;padding:24px;background:#F1F1F3;color:#0D0D0F;font:16px system-ui,sans-serif';
b.innerHTML='<p>Abeba is taking too long to open. Check the internet and try again.</p><p><a href="'+location.pathname+'?v='+Date.now()+'" style="color:#0D0D0F;font-weight:700">Reload</a></p>';
document.body.appendChild(b)}
window.addEventListener('error',function(e){var t=e.target;if(t&&t.tagName==='SCRIPT'){if(!fresh())say()}},true);
setTimeout(function(){var r=document.getElementById('root');if(r&&!r.firstChild){if(!fresh())say()}else done()},8000);
})();</script>`;
const html = fs.readFileSync(file, 'utf8');
if (html.includes('abeba-guard')) process.exit(0);
if (!html.includes('<head>')) throw new Error('no <head> in ' + file);
fs.writeFileSync(file, html.replace('<head>', '<head>' + guard));
console.log('web guard added to', file);
