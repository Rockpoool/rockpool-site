#!/bin/bash
# Rebuilds demo/, a small taste of the extension: ./build-demo.sh path/to/rockpool
# To change which apps are in it, edit APPS here, the same list in demo-boot.js, and the buttons in index.html.
APPS="notes paint pixel beats calculator urchins settings"
set -e; cd "$(dirname "$0")"; S=${1:?path to the extension}
rm -rf demo; mkdir demo; cp -r "$S"/{js,css,fonts,icons,licenses,index.html,sandbox.html,sandbox.js} demo/; cp demo-boot.js demo/boot.js
# Leave out everything the demo doesn't use
for f in demo/js/apps/*.js; do n=$(basename "$f" .js); [[ " $APPS " == *" $n "* ]] || rm "$f"; done
rm -rf demo/js/vendor demo/sandbox.html demo/sandbox.js demo/licenses/chess.js.txt demo/licenses/qrcode-generator.txt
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
ed('js/apps/settings.js',('  async function go(k) {',"""  for (const k of Object.keys(P)) if (k !== 'look' && k !== 'desk') delete P[k]; // the rest is in the full version
  async function go(k) {"""))
ed('js/core/registry.js',("];\nexport const CATS","].filter(a => rpDemo.apps.includes(a.id));\nexport const CATS"))
ed('js/core/wm.js',('That app isn’t installed.','That comes with the full version of Rockpool.'))
ed('js/core/shell.js',("[...newMenu('desktop'), '-', ","["))
P
