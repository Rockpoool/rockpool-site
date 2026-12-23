#!/bin/bash
# Rebuilds demo/ from the extension's code: ./build-demo.sh path/to/rockpool
set -e; cd "$(dirname "$0")"; S=${1:?path to the extension}
rm -rf demo; mkdir demo; cp -r "$S"/{js,css,fonts,icons,licenses,index.html,sandbox.html,sandbox.js} demo/; cp demo-boot.js demo/boot.js
python3 - <<'P'
def ed(p,*rs):
    t=open('demo/'+p).read()
    for a,b in rs:
        assert a in t,(p,a); t=t.replace(a,b)
    open('demo/'+p,'w').write(t)
ed('index.html',('<script src="js/early.js">','<script src="boot.js"></script>\n<script src="js/early.js">'),('<title>New tab','<title>Rockpool demo'))
ed('js/main.js',("if (first) wm.launch('guide');","await rpDemo.seed({ wm, fs, set, first });"))
ed('js/core/shell.js',('location.href = url','rpDemo.leave()'),('location.href = searchUrl(q)','rpDemo.leave()'))
ed('js/core/ext.js',(': window.open(url)',': rpDemo.leave()'))
ed('js/apps/settings.js',('  async function go(k) {',"""  delete P.access; // needs the real extension, as does opening every site inside Rockpool
  P.web[2] = () => [h('h2', {}, 'Websites'), toggle('Ask Google for missing icons', settings.googleIcons, v => { saveSettings({ googleIcons: v }); if (v) fillIcons(true); }, 'Rockpool asks the website first. If it finds nothing, it sends Google the site’s name to get an icon')];
  async function go(k) {"""))
ed('js/apps/code.js',("class: 'web', title: 'Preview'","class: 'web', sandbox: 'allow-scripts', title: 'Preview'"))
P
