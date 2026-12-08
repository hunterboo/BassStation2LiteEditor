# Simulation Playwright : edition directe, suivi des potards, anti-boucle (MIDI simule).
import sys, json, pathlib
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parent.parent
INIT = """
window.__out=[]; window.__inp=null;
const out={send:m=>window.__out.push(Array.from(m)),id:'o',name:'O',state:'connected',type:'output'};
const inp={id:'i',name:'I',state:'connected',type:'input',onmidimessage:null};
window.__inp=inp;
const acc={inputs:new Map([['i',inp]]),outputs:new Map([['o',out]]),onstatechange:null};
navigator.requestMIDIAccess=async()=>acc;
"""
def syx(n):
    d=[0xF0,0,0x20,0x29,0,0x33,0,1,n]+[0]*144+[0xF7]; assert len(d)==154
    for i,c in enumerate(f"Patch {n}"): d[137+i]=ord(c)
    return d
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.add_init_script(INIT)
    pg.goto((root/'renderer/index.html').as_uri()); pg.wait_for_timeout(500)
    pg.evaluate("(a)=>{for(const d of a){const m=Codec.classify(Uint8Array.from(d));store.patches[m.n]=Uint8Array.from(d);store.orig[m.n]=Uint8Array.from(d);} sel=0; buildList(); render();}",[syx(0),syx(1)])
    ok=True
    def chk(name,c):
        global ok; ok&=bool(c); print(('OK  ' if c else 'FAIL'),name)
    pg.evaluate("window.__out.length=0")
    # 1. premiere edition : patch complet (154 octets, octets 7,8 = 0) puis rien d'autre
    pg.evaluate("setValue(Codec.byId['cc-82-filter-resonance'],40)")
    o=pg.evaluate("window.__out"); chk('1re edition = dump tampon',len(o)==1 and len(o[0])==154 and o[0][7]==0 and o[0][8]==0)
    # 2. edition suivante : CC 82
    pg.evaluate("window.__out.length=0; setValue(Codec.byId['cc-82-filter-resonance'],41)")
    chk('2e edition = CC82',pg.evaluate("window.__out")==[[0xB0,82,41]])
    # 3. 8 bits : MSB+LSB
    pg.evaluate("window.__out.length=0; setValue(Codec.byId['cc-16-filter-frequency'],201)")
    chk('8 bits MSB/LSB',pg.evaluate("window.__out")==[[0xB0,16,100],[0xB0,48,64]])
    # 4. NRPN
    pg.evaluate("window.__out.length=0; setValue(Codec.byId['nrpn-72-osc1-waveform'],1)")
    chk('NRPN',pg.evaluate("window.__out")==[[0xB0,99,0],[0xB0,98,72],[0xB0,6,1]])
    # 5. clic sur un autre patch : Program Change, puis edition sans dump
    pg.evaluate("window.__out.length=0; select(1,false,true)")
    chk('clic = Program Change',pg.evaluate("window.__out")==[[0xC0,1]])
    pg.evaluate("window.__out.length=0; setValue(Codec.byId['cc-82-filter-resonance'],10)")
    chk('apres PC : CC direct',pg.evaluate("window.__out")==[[0xB0,82,10]])
    # 6. suivi potard : CC recu -> controle mis a jour, aucun envoi
    pg.wait_for_timeout(350); pg.evaluate("window.__out.length=0; window.__inp.onmidimessage({data:Uint8Array.of(0xB0,82,99)})")
    chk('CC recu -> valeur',pg.evaluate("Codec.readRaw(Codec.byId['cc-82-filter-resonance'],rawOf(1))")==99)
    chk('CC recu -> pas d\'echo',pg.evaluate("window.__out")==[])
    # 7. 8 bits recu
    pg.evaluate("for(const m of [[0xB0,16,50],[0xB0,48,64]]) window.__inp.onmidimessage({data:Uint8Array.from(m)})")
    chk('8 bits recu',pg.evaluate("Codec.readRaw(Codec.byId['cc-16-filter-frequency'],rawOf(1))")==101)
    # 8. anti-echo : renvoi du meme CC <300 ms ignore
    pg.evaluate("setValue(Codec.byId['cc-82-filter-resonance'],5); window.__inp.onmidimessage({data:Uint8Array.of(0xB0,82,77)})")
    chk('echo ignore',pg.evaluate("Codec.readRaw(Codec.byId['cc-82-filter-resonance'],rawOf(1))")==5)
    # 9. suivi desactive
    pg.wait_for_timeout(350); pg.evaluate("document.querySelector('#syncIn').checked=false; window.__inp.onmidimessage({data:Uint8Array.of(0xB0,82,33)})")
    chk('suivi off',pg.evaluate("Codec.readRaw(Codec.byId['cc-82-filter-resonance'],rawOf(1))")==5)
    # 10. direct desactive : rien envoye
    pg.evaluate("document.querySelector('#live').checked=false; window.__out.length=0; setValue(Codec.byId['cc-82-filter-resonance'],6)")
    chk('direct off',pg.evaluate("window.__out")==[])
    # 11. Renvoyer au synthe : patch modifie -> dump tampon ; inactif si non modifie
    pg.evaluate("sel=1; render(); window.__out.length=0; setValue(Codec.byId['cc-82-filter-resonance'],77); window.__out.length=0; document.querySelector('#btnResend').click()")
    o=pg.evaluate("window.__out"); chk('Renvoyer au synthe : dump tampon',len(o)==1 and len(o[0])==154 and o[0][7]==0 and pg.evaluate("isMod(1)"))
    chk('Renvoyer inactif si non modifie',pg.evaluate("const d=Uint8Array.from(store.orig[1]); store.patches[9]=Uint8Array.from(d); store.orig[9]=d; sel=9; render(); !isMod(9) && document.querySelector('#btnResend').disabled"))
    chk('pas d\'erreur JS',not errs); print(errs)
    b.close(); sys.exit(0 if ok else 1)
