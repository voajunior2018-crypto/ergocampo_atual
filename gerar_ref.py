# Gera o Word do cenário-padrão e salva — usado antes (referência v36) e depois (comparação v37)
import http.server, threading, functools, sys
from playwright.sync_api import sync_playwright
PORT=8141
srv=http.server.ThreadingHTTPServer(('127.0.0.1',PORT),functools.partial(http.server.SimpleHTTPRequestHandler,directory='.'))
threading.Thread(target=srv.serve_forever,daemon=True).start()
B=f'http://127.0.0.1:{PORT}/'
out=sys.argv[1]
with sync_playwright() as p:
    br=p.chromium.launch(); pg=br.new_context().new_page()
    pg.goto(B+'index.html'); pg.wait_for_load_state('networkidle')
    pg.evaluate("""()=>{const s=EC.novoSetor('Produção');const g=EC.novoGhe(s.id,'Soldador');
      localStorage.setItem('ec_ctx',g.id);
      g.resp['1_8']={v:'PI',obs:'assento sem regulagem'};
      g.resp['3_0']={v:'PI'}; g.resp['3_5']={v:'PI'};
      for(let i=0;i<16;i++) g.resp['4_'+i]={v:'PI'};
      g.resultados.reba=[{tarefa:'Solda',ie:4,veredito:'REBA 9',segS:5,segDom:'tronco',
        segJust:'Postura de tronco com carga sustentada, justificativa de campo valida',segKeyQ9:'tronco'}];
      g.resultados.iluminancia=[{ambiente:'Bancada',veredito:'NÃO CONFORME — 180 lx < 300 lx'}];
      g.eixo6={estado:'prog',prazo:'30/08/2026'};
      g.varreduraResumo={ok:0,na:0,pi:19,piList:[
        {eixo:'1',k:'1_8',txt:'1.9 Assento',ref:'17.6.6'},
        {eixo:'3',k:'3_0',txt:'Iluminação apropriada à atividade',ref:'17.8.1'},
        {eixo:'4',k:'4_0',txt:'Metas/normas',ref:'17.4.1'}],quando:EC.hoje()};
      EC.salvar();}""")
    gid=pg.evaluate("()=>EC.proj().setores[0].ghes[0].id")
    pg.goto(B+f'inventario.html?ghe={gid}'); pg.wait_for_load_state('networkidle')
    pg.evaluate("()=>{updIeq('4_0','ie','4');updIeq('4_0','just','Meta 120');updIeq('4_2','ie','3');}")
    w=pg.evaluate("()=>montarWordHTML(EC.montarInventario(EC.ctxId()))")
    open(out,'w',encoding='utf-8').write(w)
    br.close()
srv.shutdown()
print('gerado',out,len(w),'chars')
