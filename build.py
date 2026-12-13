import pathlib
src = pathlib.Path('src')
order = ['data.js','sig.js','elem.js','kit.js','audio.js','gfx.js','game.js','ai.js','match.js','war.js','raid.js','render.js','cine.js','r3d.js','pilotr.js','worldr.js','style.js','relay.js','net.js','social.js','ui.js','forge.js','progress.js','account.js','main.js']
js = '\n'.join((src/f).read_text() for f in order)
three = pathlib.Path('vendor/three.js').read_text()
assert '</script' not in three.lower()
assert '</script' not in js.lower()
css = (src/'style.css').read_text()
boot = (src/'boot.css').read_text()
html = f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<title>Nova Clash</title>
<meta name="claude:search" content="Nova Clash is a neon space-themed 3D hero arena shooter rendered with three.js with 60 original pilots, bots, a co-op boss raid and live online 3v3 arenas. Players pick a pilot, fight in Core Rush, Star Hunt, Uplink or the Last Orbit survival mode, then spend Flux, Power Cores and Signal from Nova Pods to upgrade, unlock tech, traits, mods, overdrive and skins. A twin-stick arena brawler in the style of mobile hero shooters, with glowing sci-fi visuals.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bungee&family=Russo+One&family=Baloo+2:wght@500;600;700;800&display=swap" rel="stylesheet" media="print" onload="this.media='all';window.__fcss=1;window.__fl&&__fl()">
<style>{boot}</style>
<style>
{css}</style></head><body>
<div id="boot"><div class="bt-warp"><i></i><i></i><i></i></div><div class="bt-logo"><span>NOVA</span><span>CLASH</span></div><div class="bt-tag">Neon arena warfare among the stars</div><div class="bt-load"><div class="bt-bar"><i id="bbar"></i></div><div class="bt-row"><span id="btip">Warming up the arena…</span><b id="bpct">0%</b></div></div><div class="bt-foot">38 pilots · 7 modes · online 3v3</div></div><script>(function(){{var t=["Warming up the arena…","Charging Fire, Frost and Shock…","Teaching the bots new tricks…","Suiting up 38 pilots…","Raising the walls…","Fuelling the Titan…","Calibrating the arena cam…"],i=0,e=document.getElementById("btip"),b=document.getElementById("bbar"),c=document.getElementById("bpct"),p=4,f=4,t0=Date.now();
var bo=document.getElementById("boot"),fk=function(){{bo.classList.add("fok")}};window.__fl=function(){{try{{document.fonts.load("64px Bungee").then(fk,fk)}}catch(x){{fk()}}}};if(window.__fcss)__fl();setTimeout(fk,1000);
window.__bp=function(v,m){{if(v>f)f=v;if(m){{e.textContent=m}}}};
var h=setInterval(function(){{if(!document.getElementById("boot")){{clearInterval(h);return}}var k=(Date.now()-t0)/1000;var soft=Math.min(f+12,f<100?92:100);p+=(Math.max(f,Math.min(soft,4+70*(1-Math.exp(-k/1.4))))-p)*.25;b.style.width=p.toFixed(1)+"%";c.textContent=Math.round(p)+"%"}},50);
var h2=setInterval(function(){{if(!document.getElementById("boot")||f>=100){{clearInterval(h2);return}}i=(i+1)%t.length;e.style.opacity=0;setTimeout(function(){{e.textContent=t[i];e.style.opacity=1}},180)}},1100)}})();</script>
<canvas id="cv"></canvas><div id="ui"></div>
<script type="text/x-nc">{three}</script>
<script type="text/x-nc">
{{
{js}
}}
</script>
<script>(function(){{var go=0;function run(){{if(go++)return;var l=[].slice.call(document.querySelectorAll('script[type="text/x-nc"]'));var k=0;(function nx(){{if(k>=l.length)return;var x=l[k++],n=document.createElement('script');n.textContent=x.textContent;x.remove();document.body.appendChild(n);if(window.__bp)__bp(k===1?38:84,k===1?'Loading the 3D engine…':'Building the arena…');setTimeout(nx,30);}})();}}requestAnimationFrame(function(){{setTimeout(run,0);}});setTimeout(run,150);}})();</script></body></html>'''
pathlib.Path('index.html').write_text(html)
print(len(html), 'bytes')
