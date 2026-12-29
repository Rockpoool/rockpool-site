#!/bin/bash
# Rebuilds demo/, a small taste of the extension: ./build-demo.sh path/to/rockpool
# To change which apps are in it, edit APPS here, the same list in demo-boot.js, and the buttons in index.html.
APPS="notes paint pixel beats crabhop widgetshop settings converter" # file names: Widgets lives in widgetshop.js, and the search box needs converter.js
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
ed('js/main.js',("if (first) wm.launch('guide');","await rpDemo.seed({ wm, fs, set, first });"),("import { settings, bus,","import { set, settings, bus,"))
ed('js/core/shell.js',('location.href = url','rpDemo.leave()'),("chrome.search.query({ text, disposition: where }).catch(e => toast(e.message))","rpDemo.leave()"),("[...newMenu('desktop'), '-', ","["))
ed('js/core/widgets.js',('u ? location.href = u : webSearch(i.value.trim())','rpDemo.leave()'))
ed('js/core/ext.js',(': window.open(url)',': rpDemo.leave()'))
ed('js/apps/settings.js',('  async function go(k) {',"""  for (const k of Object.keys(P)) if (k !== 'look' && k !== 'desk') delete P[k]; // the rest is in the full version
  async function go(k) { if (!P[k]) k = 'look';"""))
ed('js/core/registry.js',("];\nexport const CATS","].filter(a => rpDemo.apps.includes(a.id));\nexport const CATS"))
ed('js/core/wm.js',('That app isn’t installed.','That comes with the full version of Rockpool.'))
# One made-up person, so no guests or new people
import re
t=open('demo/js/core/login.js').read(); n=re.sub(r"\n        btn\('Guest'.*?\{ icon: 'user-plus' \}\)","\n        null",t,flags=re.S); assert n!=t; open('demo/js/core/login.js','w').write(n)
P
