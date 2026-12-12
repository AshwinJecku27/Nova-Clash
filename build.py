import pathlib
src = pathlib.Path('src')
order = ['data.js','sig.js','elem.js','kit.js','audio.js','gfx.js','game.js','ai.js','match.js','aug.js','war.js','raid.js','render.js','cine.js','r3d.js','pilotr.js','worldr.js','style.js','relay.js','net.js','social.js','ui.js','forge.js','progress.js','account.js','main.js']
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
<link href="https://fonts.googleapis.com/css2?family=Bungee&family=Russo+One&family=Baloo+2:wght@500;600;700;800&display=swap" rel="stylesheet" media="print" onload="this.media='all'">
<style>{boot}</style>
<style>
{css}</style></head><body>
<div id="boot"><div class="bplan"><i></i><b></b><s><u style="--a:0deg;--c:#ff8a2a"></u><u style="--a:51deg;--c:#8ae6ff"></u><u style="--a:103deg;--c:#fff06a"></u><u style="--a:154deg;--c:#b46aff"></u><u style="--a:206deg;--c:#ffe88a"></u><u style="--a:257deg;--c:#9dff4a"></u><u style="--a:309deg;--c:#e8ecff"></u></s></div><div class="blogo">NOVA<span>CLASH</span></div><div class="bbar"><i></i></div><div class="btip" id="btip">Warming up the arena…</div></div><script>(function(){{var t=["Warming up the arena…","Charging 7 elements…","Teaching bots new tricks…","Polishing 62 pilots…","Raising the walls…","Calibrating the arena cam…"],i=0,e=document.getElementById("btip");var h=setInterval(function(){{if(!document.getElementById("boot")){{clearInterval(h);return}}i=(i+1)%t.length;e.style.opacity=0;setTimeout(function(){{e.textContent=t[i];e.style.opacity=.7}},180)}},900)}})();</script>
<canvas id="cv"></canvas><div id="ui"></div>
<script type="text/x-nc">{three}</script>
<script type="text/x-nc">
{{
{js}
}}
</script>
<script>(function(){{var go=0;function run(){{if(go++)return;var l=document.querySelectorAll('script[type="text/x-nc"]');for(var i=0;i<l.length;i++){{var n=document.createElement('script');n.textContent=l[i].textContent;l[i].remove();document.body.appendChild(n);}}}}requestAnimationFrame(function(){{setTimeout(run,0);}});setTimeout(run,150);}})();</script></body></html>'''
pathlib.Path('index.html').write_text(html)
print(len(html), 'bytes')
