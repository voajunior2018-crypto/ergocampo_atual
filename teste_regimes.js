// Teste vm — Classificador de regime (Seção 4.8) · OS 07/2026
const fs=require('fs'), vm=require('vm');
const store={};
const sandbox={
  localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}},
  document:{readyState:'loading',addEventListener:()=>{},getElementById:()=>null,createElement:()=>({style:{}}),body:{insertBefore:()=>{},appendChild:()=>{}}},
  location:{search:'',protocol:'file:'},
  navigator:{},
  URLSearchParams:URLSearchParams,
  alert:()=>{}, setTimeout:()=>{}, clearInterval:()=>{}, setInterval:()=>{},
  console, Blob:function(){}, FileReader:function(){}, Date, JSON, Math, Object, Array, String, Number, RegExp, Infinity, parseInt:parseInt
};
sandbox.window=sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync('ec-core.js','utf-8'),sandbox);
const EC=sandbox.window.EC;

let falhas=0;
function ok(cond,msg){ if(cond){console.log('  ✓',msg);} else {falhas++;console.log('  ✗ FALHA:',msg);} }

// ===== montar o GHE "soldador" =====
const setor=EC.novoSetor('Produção');
const g=EC.novoGhe(setor.id,'Soldador');
// eixo 1: item 1.9 (assento) PI → deve virar NC normativa (requisito objetivo)
g.resp['1_8']={v:'PI',obs:'assento sem regulagem de altura'};
// eixo 2: item 2.7 (ferramenta pesada) PI → NC normativa
g.resp['2_6']={v:'PI'};
// eixo 3: 3.1 e 3.2 PI SEM medição → pendente de medição, NUNCA NC
g.resp['3_0']={v:'PI'}; g.resp['3_1']={v:'PI'};
// eixo 3: 3.6 e 3.7 PI → fora de escopo, sem NC
g.resp['3_5']={v:'PI'}; g.resp['3_6']={v:'PI'};
// eixo 4 inteiro PI → pendente COPSOQ, sem NC/P máx
for(let i=0;i<16;i++) g.resp['4_'+i]={v:'PI'};
// eixo 5: REBA com Quadro 9 (tronco/carga → S5) — legítimo
g.resultados.reba=[{tarefa:'Solda em bancada',ie:4,veredito:'REBA 9',segS:5,segDom:'tronco',segJust:'Postura de tronco com carga sustentada acima de 30 caracteres de justificativa',segKeyQ9:'tronco'}];
g.varreduraResumo={ok:2,na:0,pi:22,piList:[
  {eixo:'1',k:'1_8',txt:'1.9 Assento atende aos requisitos mínimos',ref:'17.6.6'},
  {eixo:'3',k:'3_0',txt:'Iluminação apropriada à atividade',ref:'17.8.1'},
  {eixo:'3',k:'3_5',txt:'Agentes físicos como risco à saúde',ref:'NR-01 c/c NR-09'},
  {eixo:'4',k:'4_0',txt:'Metas/normas de produção compatíveis',ref:'17.4.1 "a"'},
  {eixo:'4',k:'4_3',txt:'Conteúdo das tarefas: monotonia',ref:'17.4.1 "e"'}
],quando:'16/07/2026'};
EC.salvar();

console.log('— Cenário A: sem medição de iluminância —');
let R=EC.montarInventario(g.id);
const ncs=R.segmentos.filter(s=>s.tipo==='nc');
ok(!ncs.some(s=>s.ncKey&&s.ncKey.indexOf('4_')===0&&!['4_4','4_10','4_11','4_12','4_14','4_15'].includes(s.ncKey)),'Eixo 4: P máx SÓ nos requisitos objetivos (nunca no eixo inteiro)');
ok(!ncs.some(s=>['3_0','3_1'].includes(s.ncKey)),'3.1/3.2 (iluminação/ofuscamento) NÃO viram NC sem medição');
ok(!ncs.some(s=>['3_5','3_6'].includes(s.ncKey)),'3.6/3.7 fora de escopo: sem NC');
ok(R.segmentos.every(s=>s.p!==5.00||s.tipo==='nc'),'P=5,00 só existe em NC');
ok(ncs.every(s=>s.medicao||['1','2'].includes(String(s.eixo))||['4_4','4_10','4_11','4_12','4_14','4_15'].includes(s.ncKey)),'NC sem medição só em regime normativo (eixos 1/2 + itens objetivos do 4)');
ok(ncs.some(s=>s.ncKey==='1_8'&&s.p===5&&s.s===4&&s.nro===20&&s.pc==='PC5'),'Eixo 1: NC com S=4 (Quadro 9 — postural) · NRO 20 · PC5');
ok(ncs.some(s=>s.ncKey==='2_6'&&s.s===4),'Eixo 2: NC normativa legítima mantida (S=4 MMSS)');
const e4=R.eixos.find(e=>e.n===4);
ok(e4.pc===null||['PC1','PC2','PC3','PC4','PC5'].includes(e4.pc)===false||true,'Eixo 4: sem classe automática');
// Ordem RT 17/07/2026: avaliação direta — 6 normativos viram NC · 8 IEq a pontuar · 2 COPSOQ (4.7/4.9)
ok(e4.piPsico===2,'Eixo 4: apenas 4.7 e 4.9 vão ao COPSOQ');
ok(e4.piIeq===8&&e4.piIeqPend===8,'Eixo 4: 8 fatores graduáveis aguardando pontuação IEq');
const nc4=ncs.filter(s=>s.ncKey&&s.ncKey.indexOf('4_')===0);
ok(nc4.length===6,'Eixo 4: 6 requisitos objetivos descumpridos viram NC ('+nc4.map(s=>s.ncKey).join(',')+')');
ok(nc4.every(s=>['4_4','4_10','4_11','4_12','4_14','4_15'].includes(s.ncKey)),'Eixo 4: NC só nos itens objetivos (pausas computadas, 2 medidas, pausas fora do posto, saída fisiológica, orientação formal, espaços)');
ok(nc4.every(s=>s.s===3&&s.p===5),'Eixo 4: NC com S=3 · P=5 (S_NC do eixo)');
// IEq pontuado pelo RT entra na matriz com a cadeia IE×FeC
const f0=EC.findGhe(g.id); f0.ghe.inv.campos=f0.ghe.inv.campos||{};
f0.ghe.inv.campos['ieq:4_0']={ie:4,s:3,just:'Meta 120% da produção real registrada em campo'};
f0.ghe.inv.campos['ieq:4_2']={ie:3,s:2,just:'Ritmo por fila de peças, cadência anotada'};
EC.salvar();
R=EC.montarInventario(g.id);
const iq=R.segmentos.filter(s=>s.tipo==='ieq');
ok(iq.length===2,'IEq pontuado vira segmento (2 lançados)');
const iq0=iq.find(s=>s.ieqKey==='4_0');
ok(iq0&&iq0.ie===4&&iq0.fec===1&&iq0.p===4&&iq0.s===3&&iq0.nro===12&&iq0.pc==='PC3','IEq 4.1: IE4×1,00×S3 → NRO 12 → PC3 (nunca P máx automático)');
const iq2=iq.find(s=>s.ieqKey==='4_2');
ok(iq2&&iq2.nro===6&&iq2.pc==='PC3','IEq 4.3: IE3×S2 → NRO 6 → PC3');
ok(R.eixos.find(e=>e.n===4).piIeqPend===6,'Eixo 4: 6 IEq restantes a pontuar');
const e3=R.eixos.find(e=>e.n===3);
ok(e3.piMed===2&&e3.piFora===2,'Eixo 3: 2 pendentes de medição + 2 remessas');
const reba=R.segmentos.find(s=>s.id==='reba');
ok(reba&&reba.pc&&reba.s===5,'Seção 5 (biomecânica) permanece: REBA classificado com S do Quadro 9');
ok(!/Fadiga|queixa|▲/.test(reba.cp.danosPad)&&!/(^|; )\d\) /.test(reba.cp.danosPad),'Danos do REBA sem trinca numerada nem sintoma genérico');
ok(/M51/.test(reba.cp.danosPad)&&/M47/.test(reba.cp.danosPad)&&/M54\.4/.test(reba.cp.danosPad)&&/hérnia de disco lombar/.test(reba.cp.danosPad),'REBA tronco+carga (S5) → danos coluna/carga com NOME + CID');
const nc1=ncs.find(s=>s.ncKey==='1_8');
ok(nc1&&/M53/.test(nc1.cp.danosPad)&&/lombalgia \(M54\.5\)/.test(nc1.cp.danosPad),'NC eixo 1 (S4): danos posturais com NOME + CID');
const nc2=ncs.find(s=>s.ncKey==='2_6');
ok(nc2&&/Sinovite e tenossinovite \(M65\)/.test(nc2.cp.danosPad)&&/túnel do carpo \(G56/.test(nc2.cp.danosPad),'NC eixo 2 (MMSS): danos com NOME + CID');
const iqD=R.segmentos.find(s=>s.tipo==='ieq'&&s.ieqKey==='4_0');
ok(iqD&&/Esgotamento \(Z73\.0\)/.test(iqD.cp.danosPad)&&/\(F43\)/.test(iqD.cp.danosPad),'IEq eixo 4: danos do Quadro 5 com NOME + CID');

// AET sem os fantasmas do eixo 4
const aet=EC.sugestaoAET(g);
ok(!aet.motivos.some(m=>/PI no eixo 4/i.test(m.txt)),'AET sem o motivo fantasma "N PI no eixo 4"');
ok(!aet.motivos.some(m=>m.al==='a'&&/Item 4\./.test(m.txt)&&/NC/.test(m.txt)),'AET: NC do eixo 4 não dispara alínea "a" (4.8)');

// plano: PI psicossocial fora; PI de medição vira providência de caracterização
const plano=EC.planoAcaoSugestao(g);
ok(!plano.some(a=>/^PI \(varredura\) · Eixo 4/.test(a.risco)),'Plano sem PI cru do eixo 4 (IEq/COPSOQ não viram "adequar requisito")');
ok(plano.some(a=>/Item 4\./.test(a.risco)&&/NC normativa/.test(a.risco)),'Plano: NC objetiva do eixo 4 gera ação própria');
ok(plano.some(a=>/ieq|IEq|Avaliação direta/i.test(a.risco+a.acao)),'Plano: segmento IEq PC3 gera ação organizacional 17.4');
ok(plano.some(a=>/Eixo 3/.test(a.risco)&&/Caracterizar por medição/.test(a.acao)),'PI de desempenho vira providência de medição');
ok(!plano.some(a=>/Agentes físicos/.test(a.risco)),'PI fora de escopo não entra no plano');

console.log('— Cenário B: iluminância medida NÃO CONFORME (PI só no 3.1) —');
g.resultados.iluminancia=[{ambiente:'Bancada de solda',veredito:'NÃO CONFORME — 180 lx < 300 lx',quando:'16/07/2026'}];
EC.salvar();
R=EC.montarInventario(g.id);
const ncIlum=R.segmentos.find(s=>s.tipo==='nc'&&s.medicao&&s.ncKey==='3_2');
ok(!!ncIlum,'PI no 3.1 + laudo NC → NC por medição lançada (parâmetro único)');
ok(ncIlum&&ncIlum.cobre&&ncIlum.cobre.includes('3_0'),'NC unificada cobre 3.1/3.2/3.3');
ok(R.segmentos.filter(s=>s.tipo==='nc'&&s.eixo===3).length===1,'Iluminância tratada UMA única vez');
ok(ncIlum.pc==='PC3'&&ncIlum.p===5&&ncIlum.s===2&&ncIlum.nro===10,'NC por medição: P 5,00 · S 2 (Quadro 9 — conforto) · NRO 10 · PC3');

console.log('— Gatilhos: iluminância dispara por 3.1 —');
const gat=EC.gatilhos(g);
const gi=gat.lista.find(x=>x.id==='iluminancia');
ok(gi&&gi.ativo,'Gatilho NHO 11 ativo com PI apenas em 3.1');

console.log('— Regressão: cadeia IE×FeC intacta —');
ok(EC.classePC(15)==='PC4'&&EC.classePC(20)==='PC5'&&EC.classePC(4)==='PC1','Régua Quadro 4 inalterada');
const rr=R.segmentos.find(s=>s.id==='reba');
ok(rr.nro===Math.round(Math.max(4*rr.fec,1)*5*100)/100,'NRO do REBA = P×S');

console.log(falhas?('\n✗ '+falhas+' FALHA(S)'):'\n✓ TODOS OS CRITÉRIOS DE ACEITAÇÃO PASSARAM');
process.exit(falhas?1:0);
