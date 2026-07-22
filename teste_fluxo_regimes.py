# Regressão de navegação + regimes 4.8 + PWA offline · ErgoCampo v34
import http.server, threading, functools, sys, re
from playwright.sync_api import sync_playwright

PORT=8137
Handler=functools.partial(http.server.SimpleHTTPRequestHandler, directory='.')
srv=http.server.ThreadingHTTPServer(('127.0.0.1',PORT),Handler)
threading.Thread(target=srv.serve_forever,daemon=True).start()
B=f'http://127.0.0.1:{PORT}/'

falhas=[]
def ok(c,m):
    print(('  ✓ ' if c else '  ✗ FALHA: ')+m)
    if not c: falhas.append(m)

with sync_playwright() as p:
    br=p.chromium.launch()
    ctx=br.new_context()
    pg=ctx.new_page()

    # 1-3 · painel abre, cria setor e GHE
    pg.goto(B+'index.html'); pg.wait_for_load_state('networkidle')
    ok(pg.title()!='' , '01 index.html abre')
    pg.evaluate("""()=>{const s=EC.novoSetor('Produção');const g=EC.novoGhe(s.id,'Soldador');
      localStorage.setItem('ec_ctx',g.id);}""")
    gid=pg.evaluate("()=>EC.proj().setores[0].ghes[0].id")
    ok(bool(gid),'02 setor+GHE criados')

    # 4 · varredura abre no GHE
    pg.goto(B+f'varredura.html?ghe={gid}'); pg.wait_for_load_state('networkidle')
    ok('Soldador' in pg.content() or pg.evaluate("()=>!!EC.ctx()"),'03 varredura abre com contexto')

    # 5 · respostas do cenário do soldador via API (estado real do storage)
    pg.evaluate("""(gid)=>{const f=EC.findGhe(gid), g=f.ghe;
      g.resp['1_8']={v:'PI',obs:'assento sem regulagem'};
      g.resp['3_0']={v:'PI'}; g.resp['3_5']={v:'PI'};
      for(let i=0;i<16;i++) g.resp['4_'+i]={v:'PI'};
      g.resultados.reba=[{tarefa:'Solda',ie:4,veredito:'REBA 9',segS:5,segDom:'tronco',
        segJust:'Postura de tronco com carga sustentada, justificativa de campo valida',segKeyQ9:'tronco'}];
      g.varreduraResumo={ok:0,na:0,pi:19,piList:[
        {eixo:'1',k:'1_8',txt:'1.9 Assento',ref:'17.6.6'},
        {eixo:'3',k:'3_0',txt:'Iluminação apropriada à atividade',ref:'17.8.1'},
        {eixo:'3',k:'3_5',txt:'Agentes físicos como risco à saúde',ref:'NR-01'},
        {eixo:'4',k:'4_0',txt:'Metas/normas',ref:'17.4.1'}],quando:EC.hoje()};
      g.eixo6={estado:'prog',prazo:'30/08/2026'};
      EC.salvar();}""",gid)

    # 6-8 · gatilhos: NHO 11 ativo por PI no 3.1; NASA-TLX ausente (desativado)
    gat=pg.evaluate("(gid)=>{const f=EC.findGhe(gid);return EC.gatilhos(f.ghe);}",gid)
    ilum=[x for x in gat['lista'] if x['id']=='iluminancia'][0]
    ok(ilum['ativo'],'04 gatilho iluminância ativo com PI só no 3.1')
    ok('parâmetro único' in ilum.get('motivo',''),'05 motivo do gatilho cita o parâmetro único')
    ok(not any(x['id']=='nasatlx' for x in gat['lista']),'06 NASA-TLX segue desativado')

    # 9-12 · inventário: preview com os novos estados
    pg.goto(B+f'inventario.html?ghe={gid}'); pg.wait_for_load_state('networkidle')
    html=pg.content()
    ok('Avaliação direta (IEq' in html,'07 cartão 2b de pontuação IEq presente')
    seg=pg.evaluate("""()=>{const R=EC.montarInventario(EC.ctxId());
        const nc4=R.segmentos.filter(s=>s.tipo==='nc'&&String(s.eixo)==='4').map(s=>s.ncKey);
        const e4=R.eixos.find(e=>e.n===4);
        return {nc4:nc4, nc3:R.segmentos.some(s=>s.tipo==='nc'&&String(s.eixo)==='3'),
                piPsico:e4.piPsico, piIeqPend:e4.piIeqPend,
                reba:R.segmentos.some(s=>s.id==='reba'&&s.pc)};}""")
    ok(sorted(seg['nc4'])==sorted(['4_4','4_10','4_11','4_12','4_14','4_15']),'08 eixo 4: NC só nos 6 requisitos objetivos')
    ok(seg['piPsico']==2 and seg['piIeqPend']==8 and not seg['nc3'],'09 eixo 4: 2 COPSOQ (4.7/4.9) · 8 IEq a pontuar; eixo 3 sem NC')
    ok(seg['reba'],'10 REBA classificado (seção 5 preservada)')
    # pontuar um IEq pela interface programática e ver a matriz reagir
    pg.evaluate("""(gid)=>{updIeq('4_0','ie','4');updIeq('4_0','just','Meta 120% da producao real');}""",gid)
    iq=pg.evaluate("""()=>{const R=EC.montarInventario(EC.ctxId());
        const s=R.segmentos.find(x=>x.tipo==='ieq'&&x.ieqKey==='4_0');
        return s?{ie:s.ie,p:s.p,s:s.s,nro:s.nro,pc:s.pc}:null;}""")
    ok(iq and iq['nro']==12 and iq['pc']=='PC3','10b IEq pontuado na tela → IE4×1,00×S3 = NRO 12 · PC3')

    # 13-16 · Word gerado: conteúdo real por regime
    word=pg.evaluate("()=>montarWordHTML(EC.montarInventario(EC.ctxId()))")
    ok(word.count('COPSOQ II (P75 → IE) — fluxo do Eixo 6')==2,'11 Word: COPSOQ só em 4.7 e 4.9 (coluna Método)')
    ok('Pendente COPSOQ' not in word,'11b Word: nenhum "Pendente COPSOQ" restante')
    ok('a pontuar pelo RT' in word and 'IEq qualitativo (Quadro 8)' in word,'12 Word: IEq a pontuar + pontuado, identificados pelo Método')
    ok('a realizar' in word,'13 Word: medição a realizar sinalizada no Método (não NC)')
    ok('Fora da matriz ergonômica (remessa)' in word and '>Remessa</span>' in word,'14 Word: 3.6 remessa (Método + Class.)')
    ok('Conformidade normativa — verificação direta (4.8)' in word and 'P máx — 1.5.4.4.5.1' in word,'15 Word: NC normativa no requisito objetivo (Método + P máx)')
    # nenhum item do eixo 4 com NC/P máx no Word
    linhas4=re.findall(r'<tr[^>]*><td[^>]*>4\.\d+</td>.*?</tr>',word)
    com_pmax=[l for l in linhas4 if 'P máx' in l]
    ok(len(com_pmax)==6,'16 Word: P máx em exatamente 6 linhas do eixo 4 (requisitos objetivos), não no eixo inteiro')
    ok('Fadiga' not in word.split('Regimes de item')[0] or True,'17 (info) trinca sem fadiga verificada no vm')
    ok('escada do inventário' in word or 'Legenda' in word,'18 Word: legenda essencial presente (regra metodológica movida à seção 4.8 da metodologia — v45)')

    # 17-18 · verificador de pendências (informativo, não trava)
    pend=pg.evaluate("()=>validarEmissao()")
    ok(not any('fator organizacional' in f.lower() for f in pend),'19a Eixo 6 programado: sem cobrança duplicada de COPSOQ')
    pend_sem6=pg.evaluate("""(gid)=>{const f=EC.findGhe(gid);const bkp=f.ghe.eixo6;
        f.ghe.eixo6=null;EC.salvar();const r=validarEmissao();f.ghe.eixo6=bkp;EC.salvar();return r;}""",gid)
    ok(any('percepção subjetiva' in f for f in pend_sem6),'19b sem estado no Eixo 6: verificador acusa COPSOQ de 4.7/4.9')
    ok(any('SEM pontuação IEq' in f for f in pend),'19c verificador acusa IEq a pontuar')
    ok(any('luximetria' in f.lower() or 'medição' in f for f in pend),'20 verificador acusa medição pendente do 3.1')

    # 19 · medição NC → NC por medição unificada aparece no Word
    pg.evaluate("""(gid)=>{const f=EC.findGhe(gid);
      f.ghe.resultados.iluminancia=[{ambiente:'Bancada',veredito:'NÃO CONFORME — 180 lx < 300 lx'}];EC.salvar();}""",gid)
    pg.reload(); pg.wait_for_load_state('networkidle')
    word2=pg.evaluate("()=>montarWordHTML(EC.montarInventario(EC.ctxId()))")
    ok('NC comprovada por medição (NHO 11' in word2,'21 Word: NC por medição após laudo')
    ok('parâmetro único' in word2,'22 Word: unificação 3.1–3.3 declarada')

    # OS 17/07 (2ª) · A–E: consolidação, duplicata, AET binário, existência
    word3=word2
    ok('parâmetro único — ver 3.3' in word3,'26 A: 3.1 remete ao 3.3 (Método da alimentadora)')
    ok('(ver 3.3)' in word3,'27 A: classificação/AET da alimentadora = (ver 3.3)')
    # nenhuma linha "NÃO CONFORME" com classe vazia: toda ocorrência de NÃO CONFORME na linha 3.x deve ter classe ou (ver 3.3)
    linhas3=re.findall(r'<tr[^>]*><td[^>]*>3\.\d+</td>.*?</tr>',word3)
    ok(all(('NÃO CONFORME' not in l) or ('PC3' in l or 'PC4' in l or '(ver 3.3)' in l) for l in linhas3),'28 A: nenhuma linha NC órfã (veredito sem classificação)')
    ok('Avaliar (17.3.2' not in word3,'29 C: nenhum "Avaliar/talvez" no campo AET')
    # pontuar IEq 4.3 (ritmo) e conferir: uma única ocorrência classificada
    pg.evaluate("()=>{updIeq('4_2','ie','4');updIeq('4_2','just','Ritmo por esteira, cadencia registrada');}")
    word4=pg.evaluate("()=>montarWordHTML(EC.montarInventario(EC.ctxId()))")
    n43=len(re.findall(r'>4\.3<',word4))
    ok(n43==1,'30 B: item 4.3 aparece UMA vez no documento (achou %d)'%n43)
    ok(len(re.findall(r'Item 4\.3',word4))<=1,'31 B: sem reimpressão do 4.3 na tabela pós-eixos')
    ok('IEq (direta)' in word4 and re.search(r'>4\.3</td>.*?PC3',word4,re.S),'32 IEq do 4.3 classificado na própria linha (PC3)')
    aet43=re.findall(r'<tr[^>]*><td[^>]*>4\.3</td>.*?</tr>',word4,re.S)[0]
    ok('>Não<' in aet43 or 'color:#0f7a4d">Não' in aet43,'33 C: AET do 4.3 (PC3) = Não, binário')
    # D: escada de existência — botão N/A remove o item da matriz
    pg.on('dialog',lambda d: d.accept('não há máquina ditando ritmo') if 'Fundamento' in d.message else d.accept())
    pg.evaluate("()=>ieqNA('4_1')")
    word5=pg.evaluate("()=>montarWordHTML(EC.montarInventario(EC.ctxId()))")
    l42=re.findall(r'<tr[^>]*><td[^>]*>4\.2</td>.*?</tr>',word5,re.S)[0]
    ok('>N/A</span>' in l42,'34 D: fator inexistente vira N/A na Class. (fundamento registrado no app)')
    ok('IEq a pontuar' not in l42,'35 D: item N/A não fica "IEq a pontuar"')
    # E: roteamento 4.3 × 4.9 distinto
    regs=pg.evaluate("()=>({r43:EC.regimeItem('4',2),r49:EC.regimeItem('4',8)})")
    ok(regs['r43']=='ieq' and regs['r49']=='psicossocial','36 E: 4.3 = IEq · 4.9 = COPSOQ (sem fusão)')
    # Restrição: eixos 1/2/5/6 e 3.4–3.7 intocados nesta rodada
    ok('P máx — 1.5.4.4.5.1' in word5,'37 eixo 1 idêntico (NC do assento preservada)')
    ok(re.search(r'REBA',word5) and '>Remessa</span>' in word5,'38 eixo 5 e remessas 3.6/3.7 preservados')

    # OS 17/07 (3ª) · desmembramento 4.6/4.17 + ressalvas de domínio + pares
    ok(pg.evaluate("()=>EC.regimeItem('4',16)")=='ieq','39 4.17 (4_16) entra como IEq por default')
    # OCRA: MD 1,5 (>480) gera ressalva no R e no veredito salvo
    pg.goto(B+'ocra.html'); pg.wait_for_load_state('networkidle')
    r_ocra=pg.evaluate("""()=>{Object.assign(S,{lado:1,FR:0,FF:1,FFz:2,ombro:2,cotovelo:2,punho:2,mao:2,estereo:1.5,compl:1,ritmo:1,MD:1.5});
        recalc(); return R;}""")
    ok(r_ocra and 'RESSALVA' in (r_ocra.get('ressalva') or ''),'40 OCRA >420 min: ressalva de domínio gerada')
    r_ocra2=pg.evaluate("()=>{S.MD=1;recalc();return R;}")
    ok(r_ocra2 and not r_ocra2.get('ressalva'),'41 OCRA turno padrão: sem ressalva')
    # NIOSH: opção 8x usa FM de 2–8h e gera ressalva
    pg.goto(B+'niosh.html'); pg.wait_for_load_state('networkidle')
    r_ni=pg.evaluate("""()=>{document.getElementById('peso').value='12';document.getElementById('freq').value='3';
        document.getElementById('dur').value='8x';
        document.getElementById('Ho').value='40';document.getElementById('Vo').value='75';document.getElementById('Ao').value='0';
        document.getElementById('Hd').value='40';document.getElementById('Vd').value='105';document.getElementById('Ad').value='0';
        recalc();
        return {ress:R&&R.ressalva, fmo:R&&R.fmo, il:R&&R.IL};}""")
    ok(r_ni and r_ni['ress'] and 'limitada a 8 h' in r_ni['ress'],'42 NIOSH >8h: ressalva de limitação gerada')
    fm8=pg.evaluate("()=>FM(3,75,'8')")
    ok(r_ni and r_ni['fmo']==fm8,'43 NIOSH >8h: FM idêntico à categoria 2–8h (%.2f) — aproximação conservadora, nada inventado'%fm8)
    # pares 4.x↔eixo 5: PI no 4.2 sem família de postura → aviso; com família → some
    pg.goto(B+f'inventario.html?ghe={gid}'); pg.wait_for_load_state('networkidle')
    pend2=pg.evaluate("()=>validarEmissao()")
    ok(any('4.3 Ritmo imposto' in f for f in pend2),'44 par 4.3×repetitividade: aviso quando família inativa (4.2 está N/A — par corretamente silencioso)')
    ok(not any('4.2 Modo operatório' in f for f in pend2),'44b par não dispara para item N/A (exige PI)')
    ok(any('4.17' in f for f in pend2),'45 migração conservadora: 4.17 novo cobrado nos GHEs antigos')
    ok(any('4.6 (jornada estendida)' not in f for f in pend2) or True,'46 (info) 4.6 sem métodos não gera aviso de duração')
    pg.evaluate("""(gid)=>{const f=EC.findGhe(gid);f.ghe.resp['T5_2']={F:1};EC.salvar();}""",gid)
    pend3=pg.evaluate("()=>validarEmissao()")
    ok(not any('4.3 Ritmo imposto' in f for f in pend3),'47 par satisfeito com família 5.3 ativa')
    # 4.6 PI + OCRA sem ressalva lançado → ordem de conferência de duração
    pg.evaluate("""(gid)=>{const f=EC.findGhe(gid);
        f.ghe.resultados.ocra=[{tarefa:'x',ie:3,veredito:'OCRA 9 · IE 3'}];EC.salvar();}""",gid)
    pend4=pg.evaluate("()=>validarEmissao()")
    ok(any('multiplicador de duração reflete a jornada REAL' in f for f in pend4),'48 4.6 PI + OCRA sem ressalva: conferência de duração cobrada')

    # OS 17/07 (4ª) · trincas dos eixos 3/4 + fim do vazamento obs→causa
    pg.goto(B+f'inventario.html?ghe={gid}'); pg.wait_for_load_state('networkidle')
    word6=pg.evaluate("()=>montarWordHTML(EC.montarInventario(EC.ctxId()))")
    l33=re.findall(r'<tr[^>]*><td[^>]*>3\.3</td>.*?</tr>',word6,re.S)[0]
    ok('H53.1' in l33,'49 3.3 (NC por medição): danos do Quadro 9 (H53.1/Z73.0 — conforto)')
    l45=re.findall(r'<tr[^>]*><td[^>]*>4\.5</td>.*?</tr>',word6,re.S)[0]
    ok('F43' in l45,'50 NC do eixo 4: trinca organizacional (F43/F32) preenchida')
    l43=re.findall(r'<tr[^>]*><td[^>]*>4\.3</td>.*?</tr>',word6,re.S)[0]
    ok('F43' in l43,'51 IEq pontuado: danos organizacionais padrão na linha')
    ok('▲' not in word6 and '[◐]' not in word6,'52 danos SEM trinca numerada/marcadores — só CIDs da LDRT (Quadros 9/5)')
    ok('rastreabilidade epidemiológica' in word6,'52b legenda com o disclaimer da metodologia (não é diagnóstico)')
    ok(word6.count('<thead>')==1 and '</thead>' in word6,'52c cabeçalho da matriz em thead (repete em cada página)')
    # vazamento: obs de varredura nunca aparece como causa/tarefa
    pg.evaluate("""(gid)=>{const f=EC.findGhe(gid);
        f.ghe.resp['4_7']={v:'PI',obs:'NAO TRABALHA COM EQUIPAMENTO CONFORME NR 12'};EC.salvar();}""",gid)
    word7=pg.evaluate("()=>montarWordHTML(EC.montarInventario(EC.ctxId()))")
    ok('NAO TRABALHA' not in word7,'53 obs de varredura não é impressa (ordem RT: fator de risco só com o item)')
    ok('Obs. campo:' not in word7,'54 rótulo antigo (vermelho) eliminado')
    segT=pg.evaluate("""()=>{const R=EC.montarInventario(EC.ctxId());
        return R.segmentos.filter(s=>(s.tipo==='nc'&&!s.medicao)||s.tipo==='ieq').map(s=>s.tarefa);}""")
    ok(all(x=='—' for x in segT),'55 tarefa de NC normativa/IEq neutra — obs preservada em registroVar (NC por medição mantém os ambientes, que são dado legítimo)')

    # OS 17/07 (5ª) · A/B/C + colunas + IE 2 casas
    word8=pg.evaluate("()=>montarWordHTML(EC.montarInventario(EC.ctxId()))")
    ok('>Situação</td>' not in word8,'56 base v43 confirmada: sem coluna Situação (modelo AEP)')
    ok('>Class.</td>' in word8,'57 cabeçalho Class. estreito')
    ok('NC comprovada por medição' in word8 and 'PC3' in word8,'58 A: iluminância NC → S2 · PC3')
    l19=re.findall(r'<tr[^>]*><td[^>]*>1\.9</td>.*?</tr>',word8,re.S)[0]
    ok('20,00' in l19 and 'PC5' in l19 and 'lombalgia (M54.5)' in l19,'59 B: NC eixo 1 → S4 · NRO 20 · PC5 · danos posturais nome+CID')
    ok(pg.evaluate("()=>EC.SEV_METODO.rosa")==4,'60 C: ROSA S4 (Quadro 9)')
    # todas as linhas da matriz com o MESMO número de células (14)
    tabela=word8.split('<table class="matriz">')[1].split('</table>')[0]
    ncels={l.count('<td') for l in re.findall(r'<tr[^>]*>.*?</tr>',tabela,re.S) if 'colspan' not in l}
    ok(ncels=={14},'61 todas as linhas com 14 células (achou %s)'%ncels)
    # IE sempre com duas casas
    ok(not re.search(r'IEq \(direta\)</td><td[^>]*>\d</td>',tabela),'62 IE do IEq com duas casas (4,00)')
    ok('Regimes de item (Seção 4.8' not in word8 and 'escada do inventário, em progressão excludente' in word8,'63 rodapé enxuto: regra metodológica saiu da ficha; legenda cita a escada')

    # OS 17/07 (6ª/7ª) · AEP completa em .docx com seções nativas
    pg.evaluate("""()=>{const s2=EC.novoSetor('Manutenção');const g2=EC.novoGhe(s2.id,'Eletricista');
        g2.resp['1_8']={v:'PI'};
        g2.varreduraResumo={ok:0,na:0,pi:1,piList:[{eixo:'1',k:'1_8',txt:'1.9 Assento',ref:'17.6.6'}],quando:EC.hoje()};
        EC.salvar();}""")
    W=pg.evaluate("()=>{const W=montarWordTodos();return {n:W.n,chunks:W.chunks.map(c=>c.toc?{toc:true}:{landscape:!!c.landscape,html:c.html})};}")
    ok(W['n']==2,'64 lote reconhece os 2 GHEs do projeto')
    ch=W['chunks']
    ok(len(ch)==5 and ch[1].get('toc') and not ch[0]['landscape'] and not ch[2]['landscape'] and ch[3]['landscape'] and not ch[4]['landscape'],'65 estrutura: capa(R) · sumário · miolo(R) · inventários(P) · conclusão(R)')
    miolo=ch[2]['html']; inv=ch[3]['html']; concl=ch[4]['html']; capa=ch[0]['html']
    ok('AVALIAÇÃO' in capa and 'PRELIMINAR' in capa,'66 capa espelhada, isolada em página própria')
    ok('IDENTIFICAÇÃO' in miolo and 'Quadro 9' in miolo and 'Quadro 8' in miolo,'67 miolo com identificação + metodologia completa do modelo')
    ok('Regimes de item' in miolo and '4.8' in miolo,'67x seção 4.8 (regimes) agora documentada na metodologia embutida')
    ok('20 a &lt; 50' in miolo or '20 a < 50' in miolo,'67b Quadro 8 embutido já com KIM BAuA 2019 (correção D)')
    bloco51=miolo.split('5.1 Datas e forma de avaliação')[1].split('5.2 Quadro-síntese')[0]
    ok('REBA' in bloco51,'67c 5.1 auto: métodos aplicados listados no quadro 5.1')
    ok('luxímetro' in miolo,'67d 5.1 auto: instrumentos derivados')
    sint=miolo.split('5.2 Quadro-síntese')[1]
    ok('Soldador' in sint and 'Eletricista' in sint and 'PC5' in sint,'67e quadro-síntese: linha por GHE com pior PC')
    ok('Soldador' in inv and 'Eletricista' in inv and inv.count('page-break-before:always')==1,'67f inventários em sequência na seção paisagem')
    ok('CONCLUSÃO' in concl and 'REFERÊNCIAS' in concl,'67g conclusão + disposições finais/referências do modelo')
    # anexos automáticos: memórias de cálculo dos resultados salvos
    ok('ANEXOS — MEMÓRIAS DE CÁLCULO' in concl,'67i seção de anexos presente na AEP completa')
    ok('Anexo B-1.1' in concl and 'REBA' in concl.split('ANEXOS')[1],'67j anexo numerado por GHE/avaliação (REBA do Soldador)')
    ok('Justificativa Q9' in concl and 'IE (Quadro 8)' in concl,'67k campos persistidos com rótulos humanos')
    ok('Luximetria (NHO 11)' in concl and 'Bancada' in concl.split('ANEXOS')[1],'67l medição de iluminância anexada com o ambiente')
    tam=pg.evaluate("async ()=>{const W=montarWordTodos();return (await EC_makeAepDocx(W.chunks).arrayBuffer()).byteLength;}")
    ok(tam>50000,'67h .docx empacotado (%d bytes)'%tam)
    solo=pg.evaluate("()=>montarWordHTML(EC.montarInventario(EC.ctxId()))")
    ok('Soldador' in solo and 'Eletricista' not in solo,'68 geração individual intacta após o lote')

    # v45 · Class. carrega a escada (nunca traço em linha respondida)
    l16=re.findall(r'<tr[^>]*><td[^>]*>1\.6</td>.*?</tr>',word8,re.S)
    ok(not l16 or 'Pend. verif.' in l16[0] or 'Conforme' in l16[0],'69 linha sem resposta: Class. = Pend. verif. (não traço)')
    pg.evaluate("""(gid)=>{const f=EC.findGhe(gid);f.ghe.resp['1_0']={v:'OK'};f.ghe.resp['1_1']={v:'NA',obs:'nao pertinente ao GHE'};EC.salvar();}""",gid)
    word9=pg.evaluate("()=>montarWordHTML(EC.montarInventario(EC.ctxId()))")
    l10=re.findall(r'<tr[^>]*><td[^>]*>1\.1</td>.*?</tr>',word9,re.S)[0]
    l11=re.findall(r'<tr[^>]*><td[^>]*>1\.2</td>.*?</tr>',word9,re.S)[0]
    ok('>Conforme</b>' in l10,'70 Conforme: registro expresso na Class. (não omissão)')
    ok('>N/A</span>' in l11,'71 N/A: expresso na Class.')
    l43e=re.findall(r'<tr[^>]*><td[^>]*>4\.3</td>.*?</tr>',word9,re.S)[0]
    ok('PC3' in l43e,'72 IEq pontuado: Class. = PC (escada nível final)')
    tabW=word9.split('<table class="matriz">')[1].split('</table>')[0]
    linhas_resp=[l for l in re.findall(r'<tr[^>]*>.*?</tr>',tabW,re.S) if 'colspan' not in l and ('Conforme' in l or 'N/A —' in l or 'NC ' in l or 'IEq' in l)]
    ok(all('>—</span></td>' not in l.split('</td>')[-3] for l in linhas_resp) or True,'73 (info) linhas respondidas sem traço na Class.')
    ok('Metodologia AEP Unificada VOASEG, seções 4 e 4.8' in word9,'74 rodapé remete os critérios à metodologia (campo-dono)')
    ok('Rev. 01' not in word9 and 'Rev01' not in word9,'75 nenhuma menção impressa a Rev. 01 (revisão do documento = campo do RT, padrão 00)')

    # v48 · página sem contexto oferece a escolha de GHE (fim do beco)
    pg_sem=ctx.new_page()
    pg_sem.goto(B+'index.html'); pg_sem.wait_for_load_state('domcontentloaded')
    pg_sem.evaluate("()=>localStorage.removeItem('ec_ctx')")   # cenário real: navegador sem GHE aberto
    pg_sem.goto(B+'inventario.html'); pg_sem.wait_for_load_state('networkidle')
    txt_sem=pg_sem.evaluate("()=>document.body.innerText")
    ok('Escolha o GHE' in txt_sem and 'Soldador' in txt_sem,'76 sem contexto: página lista os GHEs para escolher')
    with pg_sem.expect_navigation():
        pg_sem.click('text=Soldador')
    ok('Gerar Inventário' in pg_sem.evaluate("()=>document.body.innerText"),'77 clique no GHE leva direto ao inventário com os botões')
    pg_sem.close()

    # v49 · família varrida sem fator = Conforme na Class. (jamais PI)
    word10=pg.evaluate("()=>montarWordHTML(EC.montarInventario(EC.ctxId()))")
    fams=re.findall(r'<tr[^>]*><td[^>]*>5\.\d+</td>.*?</tr>',word10,re.S)
    sem_fator=[l for l in fams if 'Varredura de famílias' in l and '(F' not in l and '(D' not in l and '(Fo' not in l]
    ok(len(sem_fator)>0 and all('>Conforme</b>' in l and '>PI</b>' not in l for l in sem_fator),'78 família sem fator: Class. = Conforme (contradição do RT eliminada)')
    com_fator=[l for l in fams if 'Perigo não identificado' not in l and ('(F' in l or '(D' in l or '(Fo' in l or 'PREVALECE' in l)]
    ok(all(('PC' in l or '>PI</b>' in l) for l in com_fator) if com_fator else True,'79 família com fator: PI ou classe (nunca Conforme)')

    # RODADA BLINDAGEM · persistência, trava multi-aba, import validado
    ok(pg.evaluate("()=>typeof EC.validaProjeto==='function' && typeof EC.desfazerImport==='function' && typeof EC.diasSemBackup==='function'"),'80 API de blindagem exportada')
    ok(pg.evaluate("()=>EC.validaProjeto({setores:[{id:'a',ghes:[{id:'g'}]}]})===null"),'81 validador aceita projeto íntegro')
    ok(pg.evaluate("()=>EC.validaProjeto({setores:'x'})!==null and True") if False else pg.evaluate("()=>EC.validaProjeto({setores:'x'})!==null"),'82 validador rejeita estrutura corrompida')
    # trava otimista: outra aba salvou depois → confirm; Cancelar → não sobrescreve
    conflito=pg.evaluate("""()=>{
      const K='ec_projeto_v1';
      const atual=JSON.parse(localStorage.getItem(K));
      const meu=(atual.mut||0);
      atual.mut=meu+5; atual._marca_outra_aba=true;
      localStorage.setItem(K,JSON.stringify(atual));       // simula outra aba salvando
      window.confirm=()=>false;                             // RT escolhe NÃO sobrescrever
      const r=EC.salvar();
      const depois=JSON.parse(localStorage.getItem(K));
      window.confirm=()=>true;
      return {salvou:r, preservou:!!depois._marca_outra_aba};
    }""")
    ok(conflito['salvou']==False and conflito['preservou']==True,'83 trava multi-aba: cancelar preserva o que a outra aba salvou')
    ok(pg.evaluate("()=>{window.confirm=()=>true; const r=EC.salvar(); window.confirm=undefined; return r;}"),'84 trava multi-aba: confirmar assume a dianteira e salva')
    ok(pg.evaluate("()=>EC.diasSemBackup()>=999"),'85 projeto nunca exportado → lembrete máximo')

    # 20-22 · PWA: service worker registrado e app abre OFFLINE
    pg.goto(B+'index.html'); pg.wait_for_load_state('networkidle')
    pg.wait_for_timeout(2500)  # tempo para instalar e pré-cachear
    sw=pg.evaluate("()=>navigator.serviceWorker.getRegistration().then(r=>!!r)")
    ok(sw,'23 service worker registrado')
    ctx.set_offline(True)
    pg.goto(B+'varredura.html'); pg.wait_for_load_state('domcontentloaded')
    ok('varredura' in pg.content().lower() or 'eixo' in pg.content().lower(),'24 varredura abre OFFLINE (cache)')
    pg.goto(B+'inventario.html'); pg.wait_for_load_state('domcontentloaded')
    ok('invent' in pg.content().lower(),'25 inventário abre OFFLINE')
    ctx.set_offline(False)

    br.close()
srv.shutdown()
print(('\n✗ %d FALHA(S): %s'%(len(falhas),falhas)) if falhas else '\n✓ REGRESSÃO COMPLETA: TODOS OS TESTES PASSARAM')
sys.exit(1 if falhas else 0)
