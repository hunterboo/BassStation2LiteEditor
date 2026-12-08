# Simulation de « Recuperer les patchs » : (a) mode rapide (requete 0x41 par patch), (b) rapide avec pertes (reprise des manquants), (c) repli lent.
import sys, pathlib
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parent.parent
def init(mode):
    return """
window.__mode='MODE'; window.__out=[]; window.__pc=0;
const stored=(n)=>{const a=new Array(154).fill(0); a[0]=0xF0;a[1]=0;a[2]=0x20;a[3]=0x29;a[4]=0;a[5]=0x33;a[6]=0;a[7]=1;a[8]=n;a[153]=0xF7; const nm='Patch '+n; for(let i=0;i<nm.length;i++) a[137+i]=nm.charCodeAt(i); return a;};
const inp={id:'i',name:'I',state:'connected',type:'input',onmidimessage:null};
const reply=(m,t)=>setTimeout(()=>inp.onmidimessage({data:Uint8Array.from(m)}),t||3);
window.__dropped={};
const out={id:'o',name:'O',state:'connected',type:'output',send:m=>{ m=Array.from(m); window.__out.push(m);
  if(m[0]===0xC0) window.__pc=m[1];
  else if(m[0]===0xF0&&m[7]===0x41&&window.__mode!=='slow'){ const n=m[8];
    if(window.__mode==='lossy'&&n%10===3&&!window.__dropped[n]){ window.__dropped[n]=1; return; }
    reply(stored(n), 5+n*2); }
  else if(m[0]===0xF0&&m[7]===0x40){ const a=stored(window.__pc); a[7]=0;a[8]=0; reply(a,5); } }};
navigator.requestMIDIAccess=async()=>({inputs:new Map([['i',inp]]),outputs:new Map([['o',out]]),onstatechange:null});
window.confirm=()=>true;
""".replace("MODE", mode)
ok = True
def chk(n, c):
    global ok; ok &= bool(c); print('OK  ' if c else 'FAIL', n)
with sync_playwright() as p:
    for mode in ('fast', 'lossy', 'slow'):
        b = p.chromium.launch(); pg = b.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.add_init_script(init(mode))
        pg.goto((root/'renderer/index.html').as_uri()); pg.wait_for_timeout(500)
        if mode == 'slow': pg.evaluate("setTimeout(()=>{abortFetch=true},12000)")
        pg.evaluate("fetchBank()"); pg.wait_for_function("!fetching", timeout=60000)
        n = pg.evaluate("Object.keys(store.patches).length"); txt = pg.evaluate("document.querySelector('#lastIn').textContent")
        pc = pg.evaluate("window.__out.some(m=>m[0]===0xC0)")
        if mode == 'fast':
            chk('mode rapide : 128 patchs', n == 128)
            chk('numerotation et noms exacts', pg.evaluate("[0,63,127].every(k=>Codec.nameOf(store.patches[k])==='Patch '+k)"))
            chk('patchs memorises au format stocke (octet 7 = 1, octet 8 = n)', pg.evaluate("[0,50,127].every(k=>store.patches[k][7]===1&&store.patches[k][8]===k)"))
            chk('aucun Program Change', not pc)
            chk('128 requetes 0x41, 00..7F', pg.evaluate("window.__out.filter(m=>m[0]===0xF0&&m[7]===0x41).map(m=>m[8]).join()===[...Array(128).keys()].join()"))
            chk('libelle : mode rapide', 'mode rapide' in txt or 'fast mode' in txt)
        elif mode == 'lossy':
            chk('pertes : 128 patchs apres reprise des manquants', n == 128)
            chk('aucun Program Change (pas de repli lent)', not pc)
        else:
            chk('repli lent : patchs lus via PC + 0x40', n >= 1 and pc and pg.evaluate("Codec.nameOf(store.patches[0])")=='Patch 0')
        chk("pas d'erreur JS", not errs); print(txt[:150]); b.close()
sys.exit(0 if ok else 1)
