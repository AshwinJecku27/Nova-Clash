import pathlib
src = pathlib.Path('src')
order = ['data.js','sig.js','audio.js','gfx.js','game.js','ai.js','match.js','raid.js','render.js','r3d.js','relay.js','net.js','social.js','ui.js','progress.js','account.js','main.js']
js = '\n'.join((src/f).read_text() for f in order)
three = pathlib.Path('vendor/three.js').read_text()
assert '</script' not in three.lower()
assert '</script' not in js.lower()
css = (src/'style.css').read_text()
html = f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<title>Nova Clash</title>
<meta name="claude:search" content="Nova Clash is a neon space-themed 3D hero arena shooter rendered with three.js with 60 original pilots, bots, a co-op boss raid and live online 3v3 arenas. Players pick a pilot, fight in Core Rush, Star Hunt, Uplink or the Last Orbit survival mode, then spend Flux, Power Cores and Signal from Nova Pods to upgrade, unlock tech, traits, mods, overdrive and skins. A twin-stick arena brawler in the style of mobile hero shooters, with glowing sci-fi visuals.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bungee&family=Russo+One&family=Baloo+2:wght@500;600;700;800&display=swap" rel="stylesheet">
<style>
{css}</style></head><body>
<canvas id="cv"></canvas><div id="ui"></div>
<script>{three}</script>
<script>
{{
{js}
}}
</script></body></html>'''
pathlib.Path('index.html').write_text(html)
print(len(html), 'bytes')
