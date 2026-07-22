/* ============================================================
   EC-CORE · núcleo compartilhado do ErgoCampo
   ------------------------------------------------------------
   Uma única fonte de verdade no aparelho:
     ec_projeto_v1  → projeto (empresa avaliada) → setores → GHEs
                      cada GHE guarda a varredura E os resultados
                      das avaliações (iluminância, conforto, NIOSH,
                      Corlett), permitindo o relatório consolidado.
     ec_brand       → marca do profissional (sai nos PDFs)
     ec_ctx         → GHE ativo (contexto passado entre as telas)
   Migração automática: se existir o antigo 'voaseg_v1' (varredura
   isolada), ele é importado na primeira carga e preservado.
   ============================================================ */
(function(){
  const K_PROJ='ec_projeto_v1', K_BRAND='ec_brand', K_CTX='ec_ctx', K_LEGADO='voaseg_v1';

  function uid(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,6); }
  function esc(s){ return (s==null?'':String(s)).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
  function hoje(){ const d=new Date(); return String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+d.getFullYear(); }

  /* ---------- projeto ---------- */
  let _proj=null;
  function novoProjeto(){ return {empresa:'',resp:'',dataRef:'',setores:[]}; }
  function migrarLegado(p){
    try{
      const leg=JSON.parse(localStorage.getItem(K_LEGADO)||'null');
      if(leg && Array.isArray(leg.setores) && leg.setores.length){
        leg.setores.forEach(s=>{
          (s.ghes||[]).forEach(g=>{ if(!g.resultados) g.resultados={}; });
          p.setores.push(s);
        });
        p._migrado=true;
      }
    }catch(e){}
    return p;
  }
  function proj(){
    if(_proj) return _proj;
    try{ _proj=JSON.parse(localStorage.getItem(K_PROJ)||'null'); }catch(e){ _proj=null; }
    if(!_proj){ _proj=migrarLegado(novoProjeto()); salvar(); }
    if(!Array.isArray(_proj.setores)) _proj.setores=[];
    migrarEixo1(_proj);
    return _proj;
  }
  // Eixo 1 passou de 8 para 11 itens (alinhado ao inventário 1.1–1.11).
  // Remapeia respostas antigas para os novos índices, uma única vez por GHE.
  function migrarEixo1(p){
    const mapa={0:0,1:1,2:2,3:3,4:4,5:5,6:8,7:10};
    let mudou=false;
    p.setores.forEach(st=>(st.ghes||[]).forEach(g=>{
      if(g._e1v2||!g.resp) return;
      // padrão novo detectado (chaves além do formato de 8 itens)? marca e não migra
      if(Object.keys(g.resp).some(k=>/^1_(8|9|10|11)$/.test(k))){ g._e1v2=true; mudou=true; return; }
      const antigas={};
      Object.keys(g.resp).forEach(k=>{
        const m=k.match(/^1_(\d+)$/);
        if(m){ antigas[+m[1]]=g.resp[k]; delete g.resp[k]; }
      });
      Object.keys(antigas).forEach(i=>{
        const novo=mapa[i]; if(novo!=null) g.resp['1_'+novo]=antigas[i];
      });
      g._e1v2=true; mudou=true;
    }));
    if(mudou){ try{ localStorage.setItem(K_PROJ,JSON.stringify(p)); }catch(e){} }
  }

  function salvar(){
    try{
      // trava otimista multi-aba/multi-janela: se OUTRA aba salvou depois de
      // nós termos carregado, sobrescrever cegamente apagaria o trabalho dela.
      _proj.mut=(_proj.mut||0);
      let armazenado=null;
      try{ armazenado=JSON.parse(localStorage.getItem(K_PROJ)||'null'); }catch(_){}
      if(armazenado && (armazenado.mut||0)>_proj.mut){
        const ok=confirm('ATENÇÃO: os dados deste projeto foram alterados em OUTRA aba ou janela depois que esta foi aberta.\n\nOK = sobrescrever (o que a outra aba salvou será perdido)\nCancelar = não salvar agora (recarregue esta página para ver os dados atuais)');
        if(!ok) return false;
        _proj.mut=(armazenado.mut||0);   // assume a dianteira a partir do estado mais novo
      }
      _proj.mut++;
      localStorage.setItem(K_PROJ,JSON.stringify(_proj)); return true;
    }
    catch(e){ alert('Não foi possível salvar (armazenamento cheio). Exporte um backup no painel e libere espaço.'); return false; }
  }
  // pedir ao navegador ARMAZENAMENTO PERSISTENTE (protege o projeto contra
  // expurgo automático de sites pouco visitados — crítico em celular/campo)
  try{ if(navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(()=>{}); }catch(e){}

  /* ---------- setores e GHEs ---------- */
  function novoSetor(nome){ const s={id:uid(),nome:nome,ghes:[]}; proj().setores.push(s); salvar(); return s; }
  function novoGhe(setorId,nome){
    const s=proj().setores.find(x=>x.id===setorId); if(!s) return null;
    const g={id:uid(),nome:nome,setor_func:'',efetivo:'',obsGeral:'',resp:{},resultados:{},_e1v2:true,
             inv:{dataAval:'',descSetor:'',descAtividade:'',jornada:'',criterioAgrup:'',
                  funcoes:[],verbalizacao:'',acaoPrioritaria:''}};
    s.ghes.push(g); salvar(); return g;
  }
  function findGhe(gheId){
    for(const s of proj().setores){
      const g=(s.ghes||[]).find(x=>x.id===gheId);
      if(g){ if(!g.resultados) g.resultados={}; if(!g.inv) g.inv={dataAval:'',descSetor:'',descAtividade:'',jornada:'',criterioAgrup:'',funcoes:[],verbalizacao:'',acaoPrioritaria:''}; return {setor:s,ghe:g}; }
    }
    return null;
  }

  /* ---------- contexto ativo (GHE em avaliação) ---------- */
  function ctxId(){
    const u=new URLSearchParams(location.search).get('ghe');
    if(u){ try{localStorage.setItem(K_CTX,u);}catch(e){} return u; }
    try{ return localStorage.getItem(K_CTX)||null; }catch(e){ return null; }
  }
  function setCtx(id){ try{ id?localStorage.setItem(K_CTX,id):localStorage.removeItem(K_CTX);}catch(e){} }
  function ctx(){ const id=ctxId(); return id?findGhe(id):null; }

  /* ---------- resultados das avaliações ---------- */
  // Tipos que aceitam VÁRIOS registros por GHE (várias tarefas, vários ambientes)
  const MULTI=['niosh','iluminancia','rosa','kimlhc','kimpp','strain','reba','rula','ocra','lifft','owas','shoulder','duet','nasatlx'];
  // ITEM 2 da OS (Opção A): aguardando documentação metodológica — Rev02.
  // Métodos SEM faixa de conversão no Quadro 8 da Rev01: desativados na
  // versão comercial (código preservado; dados salvos preservados no storage).
  // OWAS permanece ativo por exigência do Item 6 da própria OS (dupla
  // severidade REBA/OWAS) — divergência registrada: incluir no Quadro 8 na Rev02.
  const DESATIVADOS={nasatlx:true,lifft:true,shoulder:true,duet:true};
  function metodoAtivo(id){ return !DESATIVADOS[id]; }
  function arr(res,tipo){ // normaliza: registro antigo (objeto único) vira lista de 1
    const v=(res||{})[tipo];
    if(v==null) return [];
    return Array.isArray(v)?v:[v];
  }
  function salvarResultado(gheId,tipo,dados){
    const f=findGhe(gheId); if(!f) return false;
    dados.quando=hoje();
    if(MULTI.includes(tipo)){
      const lista=arr(f.ghe.resultados,tipo); lista.push(dados);
      f.ghe.resultados[tipo]=lista;
    }
    else f.ghe.resultados[tipo]=dados;
    return salvar();
  }
  function removerResultado(gheId,tipo,idx){
    const f=findGhe(gheId); if(!f) return false;
    if(MULTI.includes(tipo)){ const l=arr(f.ghe.resultados,tipo); l.splice(idx,1); f.ghe.resultados[tipo]=l; }
    else delete f.ghe.resultados[tipo];
    return salvar();
  }


  /* ---------- FICHA DE VARREDURA — fonte única dos 6 eixos + anexos ----------
     Usada pela varredura (preenchimento) e pelo relatório consolidado
     (transcrição integral para AEP/AET). ---------- */
  const EIXOS = [
 {n:"1",t:"Mobiliário",sub:"NR-17 · 17.6 · itens 1.1–1.11 do inventário",tipo:"check",itens:[
   {x:"1.1 Conjunto do mobiliário apresenta regulagens, em um ou mais elementos, que permitem adaptá-lo às características antropométricas do conjunto dos trabalhadores e à natureza do trabalho",r:"17.6.1"},
   {x:"1.2 Quando a tarefa permite alternância sentado/em pé, o posto foi planejado ou adaptado para favorecer a alternância",r:"17.6.2"},
   {x:"1.3 Plano de trabalho: altura e características da superfície compatíveis com a atividade, com a distância olhos–campo de trabalho e com a altura do assento",r:"17.6.3 “b”"},
   {x:"1.4 Área de trabalho dentro da zona de alcance manual e de fácil visualização pelo trabalhador",r:"17.6.3 “c”"},
   {x:"1.5 Trabalho sentado: espaço suficiente para pernas e pés sob o plano, permitindo aproximação ao ponto de operação e apoio completo da região plantar",r:"17.6.3 “d”"},
   {x:"1.6 Trabalho em pé: espaço suficiente para os pés na base do plano de trabalho",r:"17.6.3 “e”"},
   {x:"1.7 Zona de alcance máximo restrita a ações que não prejudiquem segurança e saúde (eventuais ou, conforme AET, não eventuais)",r:"17.6.3.1"},
   {x:"1.8 Apoio para os pés disponível sempre que o trabalhador não puder manter a planta dos pés completamente apoiada no piso",r:"17.6.4"},
   {x:"1.9 Assento atende aos requisitos mínimos: altura ajustável, ajustes acessíveis e operantes, pouca conformação na base, borda frontal arredondada, encosto com proteção lombar e estofamento adequado",r:"17.6.6"},
   {x:"1.10 Atividades em pé: assentos COM ENCOSTO para descanso, em locais utilizáveis durante as pausas (dispensados dos requisitos do 17.6.6)",r:"17.6.7 · 17.6.7.1"},
   {x:"1.11 Estado de conservação: regulagens efetivamente funcionais — mecanismo travado, quebrado ou inacessível equivale a regulagem ausente (reflete no FeC)",r:"17.6.1 c/c 1.5.5.2 NR-01"},
   {x:"1.12 Pedais e demais comandos acionados pelos pés: posicionamento e dimensões que possibilitem fácil alcance",r:"17.6.5 c/c 17.6.3"},
 ]},
 {n:"2",t:"Máquinas, Equipamentos e Ferramentas",sub:"NR-17 · 17.7",tipo:"check",itens:[
   {x:"Máquinas/equipamentos em consonância com NR-12 (comandos, acionamentos)",r:"17.7.1"},
   {x:"Posto da máquina permite postura adequada e alcance sem torção/flexão excessiva",r:"17.7 c/c 17.4.6"},
   {x:"Monitor: ajuste de altura/distância/inclinação; legível; sem reflexos",r:"17.7.3 · 17.7.3.1"},
   {x:"Teclado e mouse posicionáveis, com mobilidade na superfície",r:"17.7.3"},
   {x:"Notebook em uso não eventual: teclado, mouse ou tela adaptados",r:"17.7.3.2"},
   {x:"Suporte de documentos quando há leitura para digitação",r:"Boa prática c/c 17.6.3 “b”"},
   {x:"Ferramenta/equipamento pesado: dispositivo de sustentação ou equivalente",r:"17.7.4"},
   {x:"Ferramenta: sem compressão de palma/dedos em arestas ou quinas vivas; vibração mão-braço controlada",r:"17.7.5 “b” · vibração: 17.4.3 “e” c/c NR-09"},
   {x:"Empunhadura adequada à tarefa e ao uso de luvas",r:"17.7.6"},
   {x:"Acionamento repetitivo (gatilho/pedal/botão)? → marcar família no Eixo 5",r:"17.4.3 “d” c/c ISO 11228-3"},
   {x:"Painéis e comandos: acessíveis e visíveis sem exigir postura forçada",r:"17.7.2.1"},
 ]},
 {n:"3",t:"Condições Ambientais de Conforto",sub:"NR-17 · 17.8",tipo:"check",agentes:true,itens:[
   {x:"Iluminação apropriada à atividade (natural/artificial, geral/suplementar)",r:"17.8.1"},
   {x:"Sem ofuscamento, reflexos incômodos, sombras ou contrastes excessivos",r:"17.8.2"},
   {x:"Iluminância aparenta inadequada à tarefa? Marque PI e meça no app (botão do eixo)",p:"Iluminância adequada à natureza da tarefa",r:"17.8.3 c/c NHO 11 (2018)",flag:true},
   {x:"Ruído de fundo atrapalha a atenção/comunicação? Marque PI e avalie no app de conforto (limite da norma técnica do ambiente; subsidiário 65 dB(A) Slow)",p:"Ruído de fundo compatível com a atenção e a comunicação — conforto acústico",r:"17.8.4.1.1 · 17.8.4.1.2",flag:true},
   {x:"Calor, frio ou corrente de ar percebidos no posto? Marque PI e avalie no app de conforto",p:"Conforto térmico do posto: temperatura, velocidade do ar e umidade",r:"17.8.4.2",flag:true},
   {x:"Agentes físicos como risco à saúde: gradados no PGR/NR-09 — só remissão",p:"Agentes físicos como risco à saúde — gradação no PGR",r:"NR-01 c/c NR-09"},
   {x:"Piso/circulação: desníveis, irregularidade, escorregadio induzindo postura/marcha",r:"17.4.6 c/c NR-08"},
 ]},
 {n:"4",t:"Organização do Trabalho",sub:"NR-17 · 17.4",tipo:"check",dados:true,itens:[
   {x:"Metas/normas de produção compatíveis (registrar meta e produção real)",r:"17.4.1 “a”"},
   {x:"Modo operatório (quando aplicável) não impõe posturas/gestos/esforços lesivos",r:"17.4.1 “b” c/c 17.4.3 “a”"},
   {x:"Ritmo imposto (máquina/esteira/fila/meta)? Registrar cadência e ciclo",r:"17.4.1 “c”/“d”"},
   {x:"Conteúdo das tarefas: monotonia/repetitividade; variação possível?",r:"17.4.1 “e” c/c 17.4.3.1 “b”"},
   {x:"Pausas: existem? estruturadas? suficientes? Computadas como tempo de trabalho efetivo?",r:"17.4.3.1 “a”"},
   {x:"Jornada estendida: horas extras habituais / tempo efetivo de trabalho (registrar jornada real; se houver OCRA/NIOSH no eixo 5, conferir se a DURAÇÃO lançada no método reflete a jornada com extras — vedada dupla contagem da mesma dose no IEq)",p:"Jornada estendida: horas extras habituais / tempo efetivo de trabalho",r:"17.4.1 “c”"},
   {x:"Percepções sobre relação de trabalho → NÃO gradar aqui: remeter ao Eixo 6",r:"Regra ErgoCampo"},
   {x:"Tempo suficiente para realizar a tarefa sem pressão excessiva",r:"17.4.1 “c”"},
   {x:"Trabalhador tem algum controle sobre o próprio ritmo de trabalho",r:"17.4.1 “d”"},
   {x:"Exigência cognitiva/atenção contínua NÃO imposta de forma contínua e repetitiva",r:"17.4.1 “f” · 17.4.3 “f”"},
   {x:"Tarefas com repetitivos: há pelo menos 2 medidas de prevenção implementadas",r:"17.4.3.1"},
   {x:"Pausas usufruídas FORA do posto e sem aumento de cadência para compensar",r:"17.4.3.2"},
   {x:"Saída do posto para necessidades fisiológicas permitida a qualquer momento, independentemente das pausas",r:"17.4.3.3 c/c NR-24"},
   {x:"Sistema de avaliação de desempenho não induz risco (considera a saúde)",r:"17.4.4"},
   {x:"Superiores hierárquicos FORMALMENTE orientados (ata/treinamento registrado): clareza, diálogo, equipe, respeito",r:"17.4.7 · disp. ≤10 empreg. (17.4.7.1)"},
   {x:"Espaços de trabalho e circulação suficientes para movimentar os segmentos corporais livremente, sem posturas extremas",r:"17.4.6"},
   {x:"Trabalho noturno / turnos alternantes: existência e desenho da escala (permanente × eventual, velocidade de rotação, folgas compensatórias) — dano de cronodisrupção/fadiga; OCRA e NIOSH NÃO possuem multiplicador de noturno",p:"Trabalho noturno / turnos alternantes: existência e desenho da escala",r:"17.4.1 c/c 17.4.3 “b”"},
 ]},
 {n:"5",t:"Manuseio de Cargas · Biomecânico",sub:"Triagem F · D · Fo — NR-17 17.5",tipo:"triagem",familias:[
   {f:"Levantar / transportar / despejar cargas",m:"NIOSH · NBR ISO 11228-1",app:"niosh.html"},
   {f:"Empurrar / puxar (carrinhos, paleteiras)",m:"Liberty Mutual / KIM-PP · 11228-2"},
   {f:"Movimentos repetitivos de MMSS",m:"OCRA Checklist · 11228-3"},
   {f:"Posturas mantidas / forçadas (picos)",m:"REBA / RULA · ISO 11226",app:"reba.html",app2:"rula.html"},
   {f:"Postura variável ao longo do turno",m:"OWAS · REBA nos picos",app:"owas.html",app2:"reba.html"},
   {f:"Posto informatizado reprovado no eixo 1/2",m:"ROSA",app:"rosa.html"},
 ]},
 {n:"5B",t:"Manuseio de cargas — vedações e medidas",sub:"NR-17 · 17.5 (responder quando houver manuseio)",tipo:"check",opcional:true,itens:[
   {x:"Alcance horizontal de pega até 60 cm — MEDIR COM TRENA (VEDADO no levantamento NÃO eventual acima de 60 cm)",r:"17.5.2.1"},
   {x:"Locais de pega e depósito não obrigam flexões, extensões ou rotações excessivas do tronco; cargas o mais próximo possível do corpo",r:"17.5.2 “a”/“b”"},
   {x:"Transporte manual NÃO eventual: pelo menos 1 medida de prevenção implementada (meios técnicos, peso/tamanho, limites, distâncias ou alternância/pausas ≤ 2h)",r:"17.5.4"},
   {x:"Trabalhadores designados ao transporte manual não eventual receberam orientação sobre levantamento, carregamento e deposição",r:"17.5.5"},
   {x:"Carga reduzida para trabalhadora mulher e trabalhador menor (nas atividades permitidas)",r:"17.5.1.1"},
 ]},
 {n:"6",t:"Fatores Psicossociais",sub:"NR-01 c/c Portaria MTE 1.419/2024",tipo:"check",itens:[
   {x:"Instrumento psicossocial ErgoCampo aplicado (18 dimensões · P75 → IE)",r:"N ≥ 3 · anonimato ok"},
   {x:"N < 3: agrupamento interfuncional OU abordagem qualitativa (IEq) registrada",r:"Regra ErgoCampo"},
   {x:"Comportamentos ofensivos: canal de denúncia verificado; regra própria aplicada",r:"Lei 14.457/2022"},
   {x:"Verbalizações registradas na ficha (citação fiel, sem identificação)",r:"17.3.8 c/c LGPD · registro: 17.3.1.2.1"},
 ]},
 {n:"A1",t:"Anexo I · Operador de Checkout",sub:"Só se o GHE for caixa de supermercado · numeração por seção (confira na cópia oficial)",tipo:"check",opcional:true,itens:[
   {x:"Posto atende às medidas antropométricas de 90% dos trabalhadores, compatibilizando visão e manipulação",r:"An.I · Posto a"},
   {x:"Assegura postura confortável sentado E em pé, com boa posição dos membros superiores e inferiores nas duas situações",r:"An.I · Posto b"},
   {x:"Respeita ângulos-limite e trajetórias naturais dos movimentos; evita flexão e torção do tronco",r:"An.I · Posto c"},
   {x:"Espaço adequado para livre movimentação e para a cadeira, permitindo alternância sentado/em pé",r:"An.I · Posto d"},
   {x:"Cadeira com assento e encosto de apoio lombar, estofamento de densidade adequada, ajustável à estatura",r:"An.I · Posto e"},
   {x:"Apoio para os pés, independente da cadeira",r:"An.I · Posto f"},
   {x:"Esteira eletromecânica presente em checkout de 2,70 m ou mais de comprimento",r:"An.I · Posto g"},
   {x:"Sistema de comunicação com pessoal de apoio e supervisão",r:"An.I · Posto h"},
   {x:"Mobiliário sem quinas vivas ou rebarbas; fixações (pregos/rebites/parafusos) sem risco de acidente",r:"An.I · Posto i"},
   {x:"Equipamentos favorecem os movimentos sem força/pressão/preensão/flexão/extensão/torção excessivas",r:"An.I · Equip. a"},
   {x:"Equipamentos posicionados dentro do alcance manual e visual do operador",r:"An.I · Equip. b"},
   {x:"Proteção contra acidentes mecânicos e elétricos no checkout; equipamentos em bom funcionamento",r:"An.I · Equip. c/d"},
   {x:"Iluminação, ruído e conforto térmico conforme NR-17; proteção contra outros riscos químicos/físicos",r:"An.I · Ambiente a"},
   {x:"Proteção contra correntes de ar, vento ou grandes variações climáticas, quando necessário",r:"An.I · Ambiente b"},
   {x:"Superfícies opacas que evitem reflexos incômodos no campo visual",r:"An.I · Ambiente c"},
   {x:"Medidas contra uso de força muscular excessiva na manipulação (embalagens, tecnologia, código alternativo, pessoal auxiliar)",r:"An.I · Manip. 1"},
   {x:"Mecanismos auxiliares para mercadorias de grande volume ou excesso de peso",r:"An.I · Manip. 2"},
   {x:"Ensacamento não incorporado ao ciclo: ao menos 1 ensacador a cada 3 checkouts, ou ensacamento facilitado ao cliente",r:"An.I · Manip. 3"},
   {x:"Pesagem só se: balança frontal e próxima, nivelada, continuidade (até 2 cm), teclado a no máx. 45 cm da borda interna, código de até 8 dígitos",r:"An.I · Manip. 4"},
   {x:"Atendimento a idoso/gestante/PcD/incapacidade momentânea: pessoal auxiliar quando o operador solicitar",r:"An.I · Manip. 5"},
   {x:"Nº de checkouts abertos e de operadores compatível com o fluxo (apoio/substituição, filas únicas, caixas especiais, pausas, rodízio)",r:"An.I · Organiz. 1"},
   {x:"Saídas do posto para necessidades fisiológicas a qualquer momento (mediante comunicação)",r:"An.I · Organiz. 2"},
   {x:"Vedada avaliação de desempenho por nº de mercadorias/compras para remuneração ou premiação",r:"An.I · Organiz. 3"},
   {x:"Operador não executa tarefa de segurança patrimonial; apenas verifica as mercadorias",r:"An.I · Organiz. 4"},
   {x:"Crachá de identificação com nome/sobrenome escolhido pelo próprio trabalhador",r:"An.I · Psicoss. 1"},
   {x:"Vedado obrigar vestimenta, propaganda ou maquiagem temática que cause constrangimento",r:"An.I · Psicoss. 2"},
   {x:"Treinamento de no mín. 2 h até o 30º dia de admissão, reciclagem anual (2 h), na jornada, com material didático",r:"An.I · Formação"},
   {x:"Trabalhadores informados com antecedência sobre mudanças no processo de trabalho",r:"An.I · Formação"},
 ]},
 {n:"A2",t:"Anexo II · Teleatendimento / Telemarketing",sub:"Só se o GHE for call center · numeração por seção (confira na cópia oficial)",tipo:"check",opcional:true,itens:[
   {x:"Monitor e teclado em superfícies com regulagem independente (ou superfície única com regulagem vertical de ao menos 26 cm)",r:"An.II · Mobil. a/b"},
   {x:"Bancada: profundidade mín. 75 cm (sem consulta) ou 90 cm (com consulta); largura 90/100 cm; alcance manual até 65 cm por lado",r:"An.II · Mobil. c/d"},
   {x:"Plano de trabalho com bordas arredondadas",r:"An.II · Mobil. e"},
   {x:"Superfícies reguláveis em altura (intervalo mínimo de 13 cm), permitindo apoio das plantas dos pés no piso",r:"An.II · Mobil. f"},
   {x:"Mouse apoiado na mesma superfície do teclado, em área de fácil alcance",r:"An.II · Mobil. g"},
   {x:"Espaço sob a superfície: profundidade livre de ao menos 45 cm nos joelhos e 70 cm nos pés",r:"An.II · Mobil. h"},
   {x:"Apoio para os pés quando não alcançam o piso, ajustável, inclinável e antiderrapante",r:"An.II · Mobil. i"},
   {x:"Cadeira: 5 pés com rodízios; estofamento 40–50 kg/m³; altura 37–50 cm; profundidade 38–46 cm; encosto ajustável com apoio lombar; braços reguláveis 20–25 cm",r:"An.II · Mobil. j"},
   {x:"Headset individual, fornecido gratuitamente, permite alternar a orelha; higienizado e substituído quando com defeito/desgaste",r:"An.II · Equip. 1"},
   {x:"Headset com ajuste individual do volume e proteção contra choques acústicos e ruídos de alta intensidade",r:"An.II · Equip. 1.3"},
   {x:"Monitor frontal, com regulagem da tela à iluminação do ambiente, sem reflexos incômodos",r:"An.II · Equip. 3"},
   {x:"Novo método/dispositivo tecnológico precedido de análise ergonômica prévia, com capacitação e adaptação",r:"An.II · Equip. 4"},
   {x:"Ruído conforme NBR 10152: até 65 dB(A) e curva NC não superior a 60 dB",r:"An.II · Ambiente a"},
   {x:"Índice de temperatura efetiva entre 20 e 23 °C",r:"An.II · Ambiente b"},
   {x:"Velocidade do ar não superior a 0,75 m/s",r:"An.II · Ambiente c"},
   {x:"Umidade relativa do ar não inferior a 40%",r:"An.II · Ambiente d"},
   {x:"Qualidade do ar interior (ANVISA RE-9 / Portaria MS 3.523); climatização homogênea; documentação disponível à fiscalização",r:"An.II · Ambiente e"},
   {x:"Sem atividade em domingos/feriados sem autorização; ao menos um repouso semanal coincidente com domingo por mês",r:"An.II · Organiz. 1"},
   {x:"Tempo efetivo de teleatendimento de no máx. 6 h/dia (pausas incluídas) e 36 h/semana",r:"An.II · Organiz. tempo"},
   {x:"Duas pausas de 10 min contínuos, fora do posto, após os primeiros e antes dos últimos 60 min de trabalho",r:"An.II · Organiz. pausas"},
   {x:"Intervalo de repouso/alimentação de 20 min (jornada de 6 h); até 4 h efetivas: 1 pausa de 10 min",r:"An.II · Organiz. intervalo"},
   {x:"Pausas registradas (impresso/eletrônico), disponíveis à fiscalização e ao próprio trabalhador",r:"An.II · Organiz. registro"},
   {x:"Pausa garantida logo após atendimento com ameaça, abuso verbal, agressão ou especialmente desgastante",r:"An.II · Organiz. acolhimento"},
   {x:"Saída do posto para necessidades fisiológicas a qualquer momento; alternância de postura permitida",r:"An.II · Organiz. fisiológicas"},
   {x:"Tempo de atualização de conhecimento e de ajuste do posto contado como jornada normal",r:"An.II · Organiz. jornada"},
   {x:"Monitoramento (mensagens, sinais, tempo de ligação, filas) não usado para acelerar o trabalho; disponível ao operador a seu critério",r:"An.II · Organiz. monitor."},
   {x:"Vedado exigir observância estrita do script; não imputar ao operador interrupções alheias à sua conduta",r:"An.II · Organiz. script"},
   {x:"Monitoramento por escuta/gravação de ligações somente com conhecimento do operador",r:"An.II · Organiz. escuta"},
   {x:"Vedado assédio moral: competição abusiva, adereços/fantasias punitivos, exposição pública das avaliações",r:"An.II · Organiz. assédio"},
   {x:"Diálogos não exigem que o operador forneça o sobrenome ao cliente",r:"An.II · Organiz. privacidade"},
   {x:"Capacitação: 4 h na admissão e reciclagem a cada 6 meses, na jornada, com material didático impresso",r:"An.II · Capacitação"},
   {x:"Condições sanitárias e de conforto: sanitários por sexo, local para lanche, armários com chave; água potável (NR-24)",r:"An.II · Sanitárias"},
   {x:"Ambientes de descanso fora do posto, com assentos, água potável e instalações sanitárias",r:"An.II · Sanitárias descanso"},
   {x:"PCMSO reconhece os riscos da AET; vigilância epidemiológica; saúde vocal (micropausas, água, redução de ruído)",r:"An.II · Saúde"},
   {x:"Notificação de doenças relacionadas ao trabalho por CAT",r:"An.II · Saúde CAT"},
   {x:"Mobiliário e condições adaptados para pessoas com deficiência e medidas antropométricas não atendidas",r:"An.II · PcD"},
 ]},
  {n:"F",t:"Fechamento e Encaminhamentos",sub:"Síntese da varredura",tipo:"check",itens:[
   {x:"Todos os itens dos 6 eixos receberam resultado (nenhum campo em branco)",r:"1.5.4.4 NR-01"},
   {x:"Itens PI listados para a matriz de risco do GHE (método no Quadro 8)",r:"Quadro 8"},
   {x:"Fotos/vídeos e verbalizações coletados e referenciados",r:"Anexo de evidências"},
   {x:"Gatilho de AET identificado? (17.3.2 “a”–“d”) — registrar alínea e motivo",r:"17.3.2"},
   {x:"Critério de agrupamento do GHE confirmado em campo (ou exclusão registrada)",r:"1.5.4.3.1"},
   {x:"Trabalhadores CONSULTADOS durante a avaliação (participação efetiva)",r:"17.3.8"},
   {x:"Restituição dos resultados aos trabalhadores agendada ou realizada; comunicação registrada",r:"17.3.8 c/c 1.5.3.3 “c”"},
 ]},
];

  function eixoAtivado(ghe,E){ if(!ghe||!ghe.resp)return false;
    if(E.tipo==='triagem'){return E.familias.some((f,i)=>{const s=ghe.resp['T'+E.n+'_'+i];return s&&(s.F||s.D||s.Fo||s.obs);});}
    return E.itens.some((it,i)=>{const s=ghe.resp[E.n+'_'+i];return s&&s.v;});
  }

  /* ---------- gatilhos a partir da varredura ----------
     Lê as respostas da ficha (ghe.resp):
       Eixo 3 · item 2 (MEDIR iluminância)  → app.html
       Eixo 3 · itens 3 e 4 (ruído / temperatura) → conforto.html
       Eixo 5 · família 0 (levantar/transportar, F/D/Fo) → niosh.html
       Eixo 5 · qualquer família marcada → corlett.html (mapa de dor)
       Demais famílias → métodos externos (OCRA, REBA/OWAS, ROSA…)   */
  function gatilhos(ghe){
    const r=ghe.resp||{}, res=ghe.resultados||{};
    const pi=k=>{const s=r[k];return !!(s&&s.v==='PI');};
    const fam=k=>{const s=r[k];return !!(s&&(s.F||s.D||s.Fo));};
    const qualquerFam=[0,1,2,3,4,5].some(i=>fam('T5_'+i));
    // Posto informatizado detectado: itens de monitor/teclado/notebook (eixo 2) respondidos e aplicáveis
    const INFO=['2_2','2_3','2_4'];
    const postoInfo=INFO.some(k=>{const s=r[k];return s&&s.v&&s.v!=='NA';});
    // PI em mobiliário (eixo 1, qualquer item) ou nos itens de informática do eixo 2
    const eixo1=EIXOS.find(E=>E.n==='1');
    const piMob=eixo1?eixo1.itens.some((_,i)=>pi('1_'+i)):false;
    const piInfo=INFO.some(pi);
    // ROSA dispara pela triagem (T5_5) OU automaticamente: posto informatizado com PI de mobiliário/equipamento
    const rosaAuto=postoInfo&&(piMob||piInfo);
    // NASA-TLX só dispara de NÃO CONFORMIDADE: PI no eixo 4 (organização do
    // trabalho — 17.4.1, inclusive aspectos cognitivos "f"). Nunca incondicional.
    const eixo4=EIXOS.find(E=>E.n==='4');
    const piOrg=eixo4?eixo4.itens.some((_,i)=>pi('4_'+i)):false;
    const piListaDe=(E,pref)=>E?E.itens.map((it,i)=>pi(pref+i)?(it.x||'').split(' ')[0]:null).filter(Boolean).join(', '):'';
    // Alertas de coerência da triagem
    const alertas=[];
    if(rosaAuto&&!fam('T5_5')) alertas.push('ROSA acionado automaticamente: posto informatizado com PI de mobiliário/equipamento (17.6/17.7). Confirme também a família correspondente no eixo 5.');
    if(piMob&&!postoInfo&&!qualquerFam) alertas.push('Há PI de mobiliário (eixo 1) sem nenhuma família biomecânica marcada no eixo 5 — confira a triagem F·D·Fo (postura mantida? repetição?) antes de encerrar o GHE.');
    const G=[
      {id:'iluminancia',nome:'Iluminância (NHO 11)',href:'app.html',ativo:pi('3_0')||pi('3_1')||pi('3_2'),feito:arr(res,'iluminancia').length>0,
       motivo:(pi('3_0')||pi('3_1')||pi('3_2'))?('PI em iluminação/ofuscamento/iluminância (itens 3.1–3.3 — parâmetro único · 17.8.1/17.8.2/17.8.3)'):''},
      {id:'conforto',nome:'Conforto — calor e ruído (NR-17)',href:'conforto.html',ativo:pi('3_3')||pi('3_4'),feito:!!res.conforto},
      {id:'niosh',nome:'NIOSH — levantamento de carga',href:'niosh.html',ativo:fam('T5_0'),feito:arr(res,'niosh').length>0},
      {id:'lifft',nome:'LiFFT — carga cumulativa (dia variável)',href:'lifft.html',ativo:fam('T5_0'),feito:arr(res,'lifft').length>0},
      {id:'kimlhc',nome:'KIM-LHC — levantar/segurar/carregar',href:'kim-lhc.html',ativo:fam('T5_0'),feito:arr(res,'kimlhc').length>0},
      {id:'kimpp',nome:'KIM-PP — empurrar/puxar',href:'kim-pp.html',ativo:fam('T5_1'),feito:arr(res,'kimpp').length>0},
      {id:'strain',nome:'Strain Index — esforço de mão/punho',href:'strain.html',ativo:fam('T5_2'),feito:arr(res,'strain').length>0},
      {id:'ocra',nome:'OCRA Checklist — repetitivos MMSS',href:'ocra.html',ativo:fam('T5_2'),feito:arr(res,'ocra').length>0},
      {id:'duet',nome:'DUET — carga cumulativa de punho/mão',href:'duet.html',ativo:fam('T5_2'),feito:arr(res,'duet').length>0},
      {id:'reba',nome:'REBA — postura de corpo inteiro',href:'reba.html',ativo:fam('T5_3')||fam('T5_4'),feito:arr(res,'reba').length>0},
      {id:'owas',nome:'OWAS — postura ao longo do turno',href:'owas.html',ativo:fam('T5_4'),feito:arr(res,'owas').length>0},
      {id:'rula',nome:'RULA — postura de MMSS / bancada',href:'rula.html',ativo:fam('T5_3'),feito:arr(res,'rula').length>0},
      {id:'shoulder',nome:'Shoulder Tool — carga cumulativa de ombro',href:'shoulder.html',ativo:fam('T5_3'),feito:arr(res,'shoulder').length>0},
      {id:'rosa',nome:'ROSA — posto administrativo',href:'rosa.html',ativo:fam('T5_5')||rosaAuto,feito:arr(res,'rosa').length>0,
       motivo:fam('T5_5')?'família 5.6 marcada na triagem':(rosaAuto?('posto informatizado com PI de mobiliário/equipamento ('+(piListaDe(eixo1,'1_')||'eixo 2')+')'):'')},
      {id:'corlett',nome:'Corlett — mapa de desconforto',href:'corlett.html',ativo:qualquerFam,feito:!!res.corlett,
       motivo:qualquerFam?'família biomecânica marcada no eixo 5':''},
      {id:'nasatlx',nome:'NASA-TLX — carga mental (posto)',href:'nasatlx.html',ativo:piOrg,feito:arr(res,'nasatlx').length>0,
       motivo:piOrg?('PI na organização do trabalho (itens '+piListaDe(eixo4,'4_')+' — 17.4.1)'):''},
    ];
    // motivos padrão para os gatilhos de triagem/itens (transparência: por que disparou)
    const MOTIVO_PADRAO={iluminancia:'PI no item 3.3 (iluminância)',conforto:'PI em conforto acústico/térmico (3.4/3.5)',
      niosh:'família 5.1 (levantar) marcada',lifft:'família 5.1 (levantar) marcada',kimlhc:'família 5.1 (levantar) marcada',
      kimpp:'família 5.2 (empurrar/puxar) marcada',strain:'família 5.3 (repetitivos) marcada',ocra:'família 5.3 (repetitivos) marcada',
      duet:'família 5.3 (repetitivos) marcada',reba:'família 5.4/5.5 (postura) marcada',owas:'família 5.5 (postura mantida) marcada',
      rula:'família 5.4 (postura MMSS) marcada',shoulder:'família 5.4 (postura MMSS) marcada'};
    G.forEach(x=>{ if(x.ativo&&!x.motivo) x.motivo=MOTIVO_PADRAO[x.id]||'não conformidade na varredura'; });
    const Gat=G.filter(x=>metodoAtivo(x.id)); // ITEM 2 OS: desativados fora dos gatilhos
    const EXT=[];
    const externos=EXT.filter(([k])=>fam(k)).map(([,txt])=>txt);
    return {lista:Gat, externos:externos, alertas:alertas,
      pendentes:Gat.filter(x=>x.ativo&&!x.feito).length,
      concluidos:Gat.filter(x=>x.ativo&&x.feito).length};
  }

  /* ---------- métodos biomecânicos (moeda comum: IE 1–5) ---------- */
  const METODOS=[['kimlhc','KIM-LHC'],['kimpp','KIM-PP'],['strain','Strain Index'],['ocra','OCRA'],['duet','DUET'],['lifft','LiFFT'],['reba','REBA'],['rula','RULA'],['owas','OWAS'],['shoulder','Shoulder Tool'],['nasatlx','NASA-TLX'],['rosa','ROSA']];
  function metodosDoGhe(ghe){
    const res=ghe.resultados||{}, out=[];
    METODOS.forEach(([id,nome])=>{ if(!metodoAtivo(id)) return; arr(res,id).forEach(r=>out.push({id,nome,tarefa:r.tarefa,ie:+r.ie||null,risco:r.risco||'',veredito:r.veredito||'',quando:r.quando,segS:r.segS||null,segDom:r.segDom||null,segJust:r.segJust||null,segKeyQ9:r.segKeyQ9||null})); });
    return out;
  }

  /* ---------- veredito global do GHE ---------- */
  function veredito(ghe){
    const vr=ghe.varreduraResumo, res=ghe.resultados||{};
    const naoConf=[];
    if(vr&&vr.pi>0) naoConf.push('varredura: '+vr.pi+' PI');
    arr(res,'iluminancia').forEach(r=>{ if(/NÃO/i.test(r.veredito||'')) naoConf.push('iluminância'+(r.ambiente?' ('+r.ambiente+')':'')); });
    if(res.conforto&&/NÃO/i.test(res.conforto.global||'')) naoConf.push('conforto');
    arr(res,'niosh').forEach(n=>{
      const inv=n.inviavel||n.il===Infinity||/INVI/i.test(n.veredito||'');
      if(inv) naoConf.push('NIOSH: tarefa inviável');
      else if(n.il!=null&&n.il>1) naoConf.push('NIOSH IL '+n.il.toFixed(2));
    });
    metodosDoGhe(ghe).forEach(m=>{ if(m.ie!=null&&m.ie>=4) naoConf.push(m.nome+' IE '+m.ie+(m.tarefa&&m.tarefa!=='—'?' ('+m.tarefa+')':'')); });
    const semDados=!vr&&!arr(res,'iluminancia').length&&!res.conforto&&!arr(res,'niosh').length&&!res.corlett&&!metodosDoGhe(ghe).length;
    return {semDados:semDados, conforme:naoConf.length===0, motivos:naoConf};
  }

  /* ---------- sugestão técnica de AET (17.3.2) — motor de regras ----------
     Analisa os dados registrados e devolve uma SUGESTÃO automática.
     Não substitui o julgamento do responsável técnico. */
  /* ---------- paleta ÚNICA da régua (Quadro 4) — campo-dono ----------
     PC1 Aceitável=azul · PC2 Baixo=verde · PC3 Moderado=amarelo ·
     PC4 Crítico=vermelho · PC5 Inaceitável=preto. Toda tela e todo
     documento DEVEM colorir classe PC por aqui. */
  // Cores da régua: PC1 Aceitável AZUL · PC2 Baixo VERDE · PC3 Moderado
  // AMARELO · PC4 Crítico VERMELHO · PC5 Inaceitável PRETO.
  // solid/fg = célula de classe (fundo cheio, sem pastel — "vermelho pastel é rosa").
  const PC_PAL={
    PC1:{c:'#1f5fbf',bg:'#dce8fb',solid:'#1f5fbf',fg:'#ffffff'},
    PC2:{c:'#0f7a4d',bg:'#dff0e6',solid:'#0f7a4d',fg:'#ffffff'},
    PC3:{c:'#9a7a10',bg:'#fbf3d0',solid:'#f2c419',fg:'#1b2431'},
    PC4:{c:'#b4232a',bg:'#f8dcdc',solid:'#b4232a',fg:'#ffffff'},
    PC5:{c:'#111111',bg:'#d9d9d9',solid:'#111111',fg:'#ffffff'}
  };
  function pcCor(pc){ return PC_PAL[pc]||{c:'#61707f',bg:'#eceff2',solid:'#8a97a5',fg:'#ffffff'}; }

  /* ---------- DECISÃO DE AET — fonte única (campo-dono) ----------
     NR-17, item 17.3.2: a AET é devida quando ocorrer QUALQUER das alíneas:
       a) necessidade de avaliação mais aprofundada da situação;
       b) inadequações ou insuficiência das ações adotadas;
       c) sugerida pelo PCMSO (com 1.5.5.1.1 "c" da NR-01);
       d) causa nas condições de trabalho em análise de acidentes/doenças (PGR).
     17.3.4/17.3.4.1: ME/EPP grau de risco 1-2 e MEI ficam dispensados da AET
     pelas alíneas "a"/"b" (recomendação técnica apenas), mas OBRIGADOS por
     "c" e "d". A AEP é sempre obrigatória (Manual NR-01, Quadro 14).
     As alíneas "c" e "d" são fatos externos aos dados de campo → o RT as
     declara no inventário (flags), e esta função as incorpora à decisão. */
  function sugestaoAET(ghe){
    const res=ghe.resultados||{}, vr=ghe.varreduraResumo;
    const mets=metodosDoGhe(ghe), motivos=[];
    const inv=ghe.inv||{};
    const porte=(proj().porte)||'geral';           // geral | me_epp_12 | mei
    const dispensadoAB = porte==='me_epp_12'||porte==='mei';

    // ===== alínea "a" — necessidade de avaliação mais aprofundada =====
    let INV=null; try{ INV=montarInventario(ghe.id); }catch(e){}
    if(INV&&INV.segmentos){
      INV.segmentos.forEach(sg=>{
        if(sg.tipo==='nc') return;   // 4.8: risco evidente não é hipótese de AET (só 17.3.2 b/c/d)
        if(sg.pc==='PC4'||sg.pc==='PC5')
          motivos.push({al:'a',txt:sg.seg+' em '+sg.pc+' (NRO '+sg.nro.toFixed(2)+' — '+sg.metodo+') — situação exige análise aprofundada da atividade real'});
      });
    }
    arr(res,'niosh').forEach(n=>{
      const invi=n.inviavel||n.il===Infinity||/INVI/i.test(n.veredito||'');
      if(invi) motivos.push({al:'a',txt:'NIOSH: tarefa inviável — o redesenho exige análise da atividade'});
      else if(n.il!=null&&n.il>3) motivos.push({al:'a',txt:'NIOSH IL '+n.il.toFixed(2)+' (> 3) — risco alto, analisar a atividade'});
    });
    if(res.corlett&&res.corlett.regioes){
      const acesa=res.corlett.regioes.some(x=>x.pct>=50&&x.rel>0);
      const todosBaixos=mets.length>0&&mets.every(m=>m.ie==null||m.ie<=2);
      if(acesa&&(mets.length===0||todosBaixos))
        motivos.push({al:'a',txt:'Percepção (Corlett: região ≥ 50% com relação ao trabalho) diverge dos métodos — aprofundar antes de concluir e alinhar com o PCMSO'});
    }
    // OS 07/2026 (Erro 4): PI no eixo 4 NÃO é hipótese de AET — é pendência de
    // caracterização psicossocial (COPSOQ II, Eixo 6). A decisão de AET pela via
    // organizacional só se coloca APÓS o rastreio (classe PC real por dimensão).

    // ===== alínea "b" — inadequações/insuficiência das ações adotadas =====
    if(INV&&INV.segmentos){
      INV.segmentos.forEach(sg=>{
        const med=(sg.cp&&sg.cp.medidas||'').trim();
        const semMed=!med||/^inexistente$/i.test(med);
        const pcNum=parseInt((sg.pc||'').replace('PC',''))||0;
        if(pcNum>=3&&semMed)
          motivos.push({al:'b',txt:sg.seg+' com risco caracterizado '+sg.pc+' e medidas preventivas INEXISTENTES — insuficiência das ações adotadas'});
        else if(pcNum>=4&&!semMed)
          motivos.push({al:'b',txt:sg.seg+' permanece em '+sg.pc+' APESAR das medidas descritas ("'+med.slice(0,60)+'") — medidas existentes insuficientes'});
      });
    }

    // ===== alíneas "c" e "d" — fatos declarados pelo RT no inventário =====
    if(inv.aetPcmso) motivos.push({al:'c',txt:'AET sugerida pelo acompanhamento de saúde (PCMSO)'+(inv.aetPcmsoObs?' — '+inv.aetPcmsoObs:'')});
    if(inv.aetAcid)  motivos.push({al:'d',txt:'Análise de acidente/doença relacionada ao trabalho indicou causa nas condições de trabalho'+(inv.aetAcidObs?' — '+inv.aetAcidObs:'')});

    // ===== decisão =====
    const alineas=[...new Set(motivos.map(m=>m.al))].sort();
    const temCD=alineas.includes('c')||alineas.includes('d');
    const temAB=alineas.includes('a')||alineas.includes('b');
    const soAvaliar=motivos.length&&motivos.every(m=>/diverge/.test(m.txt)); // sinais fracos → avaliar
    let indicada=false;
    if(dispensadoAB){ indicada = temCD ? true : (temAB ? 'recomendada' : false); }
    else { indicada = (temCD||temAB) ? (soAvaliar?'avaliar':true) : false; }

    // ===== parecer redigido (padrão editável no inventário) =====
    const cite=alineas.length?('alínea'+(alineas.length>1?'s':'')+' "'+alineas.join('", "')+'"'):'';
    let parecer='';
    if(indicada===true){
      parecer='AET INDICADA — NR-17, item 17.3.2, '+cite+'. Motivos: '
        +motivos.map((m,i)=>(i+1)+') ['+m.al+'] '+m.txt).join('; ')+'. '
        +'A AET deve seguir as etapas do item 17.3.3 ("a" a "f"), com participação dos trabalhadores (17.3.8); '
        +'suas recomendações integram o plano de ação do PGR (17.3.6 "b") e a revisão do inventário de riscos (17.3.5 "b"); '
        +'o relatório fica à disposição por 20 anos (17.3.7).'
        +(dispensadoAB?' Obrigatoriedade decorrente das alíneas "c"/"d" — aplicável mesmo a ME/EPP grau 1-2 e MEI (17.3.4.1).':'');
    } else if(indicada==='recomendada'){
      parecer='AET RECOMENDADA TECNICAMENTE (não obrigatória) — a organização é ME/EPP grau de risco 1-2 ou MEI, dispensada da AET pelas alíneas "a"/"b" (NR-17, 17.3.4), permanecendo obrigada aos demais requisitos da NR-17. Sinais que fundamentam a recomendação: '
        +motivos.map((m,i)=>(i+1)+') ['+m.al+'] '+m.txt).join('; ')+'. '
        +'Caso o PCMSO sugira ou análise de acidente/doença aponte causa nas condições de trabalho (alíneas "c"/"d"), a AET torna-se obrigatória (17.3.4.1).';
    } else if(indicada==='avaliar'){
      parecer='AVALIAR NECESSIDADE DE AET — NR-17, item 17.3.2, '+cite+'. Sinais não conclusivos: '
        +motivos.map((m,i)=>(i+1)+') ['+m.al+'] '+m.txt).join('; ')+'. '
        +'Recomenda-se reobservação dirigida e alinhamento com o PCMSO antes da decisão definitiva; registrar a conclusão nesta AEP (17.3.1.2.1).';
    } else {
      parecer='AET NÃO INDICADA pelos dados desta AEP — nenhuma das hipóteses do item 17.3.2 da NR-17 ("a" a "d") foi observada: classes atuais abaixo de PC4, ações adotadas compatíveis com os riscos caracterizados, sem sugestão do PCMSO e sem acidente/doença com causa nas condições de trabalho. Decisão registrada nesta AEP (17.3.1.2.1); manter acompanhamento no ciclo do GRO (melhoria contínua, Manual NR-01).';
    }
    return {indicada, motivos, alineas, porte, dispensadoAB, parecer};
  }

  /* ---------- PLANO DE AÇÃO — motor de recomendação (fonte única) ----------
     NR-17, 17.3.6 "a" + NR-01, 1.5.5.2: plano de ação com medidas, cronograma,
     responsáveis e formas de acompanhamento/aferição de resultados.
     Motor DETERMINÍSTICO (não aleatório): lê os segmentos caracterizados do
     inventário (método + classe PC) e os PIs da varredura, e sugere a ação
     ancorada no item da NR-17 que trata daquele problema. Hierarquia conforme
     NR-01, 1.5.5.1.2 (eliminação > engenharia > administrativa > EPI).
     Prazos são SUGESTÃO por classe — o RT ajusta ao cronograma do PGR. */
  const PLANO_ACOES={
    niosh:{h:'Engenharia › Administrativa',t:'Implantar meios técnicos facilitadores (talha, mesa elevatória, transportador) — 17.5.4 "a"; adequar peso e formato da carga — 17.5.4 "b"; organizar alturas e locais de pega/depósito para eliminar flexões, extensões e rotações — 17.5.2 "a"; limitar duração e frequência dos levantamentos — 17.5.4 "c"; alternância/pausas em períodos não superiores a 2 h — 17.5.4 "e"; orientação sobre levantamento — 17.5.5. Eficácia: remedição NIOSH (meta IL ≤ 1).'},
    kimlhc:{h:'Engenharia › Administrativa',t:'Reduzir massa efetiva / usar auxílio mecânico — 17.5.4 "a"/"b"; melhorar condições de execução e postura de pega — 17.5.2; reduzir frequência e duração — 17.5.4 "c"; alternância/pausas ≤ 2 h — 17.5.4 "e". Eficácia: remedição KIM-LHC (meta < 20 pts).'},
    lifft:{h:'Engenharia › Administrativa',t:'Reduzir carga cumulativa lombar: auxílio mecânico e adequação de pesos — 17.5.4 "a"/"b"; reduzir nº de levantamentos/dia — 17.5.4 "c"; alturas de pega/depósito — 17.5.2 "a"; alternância/pausas ≤ 2 h — 17.5.4 "e". Eficácia: remedição LiFFT.'},
    kimpp:{h:'Engenharia › Administrativa',t:'Adequar o dispositivo de transporte (rodízios, manutenção, tipo) e o estado do piso; adequar massa movida, pega e frequência — 17.5.3; reduzir distâncias percorridas — 17.5.4 "d"; alternância/pausas — 17.5.4 "e". Eficácia: remedição KIM-PP.'},
    reba:{h:'Engenharia › Administrativa',t:'Redesenho do posto para eliminar posturas extremas de tronco/pescoço: alturas do plano de trabalho e alcances — 17.6.3 "a"/"b"/"c"; espaços de trabalho suficientes — 17.4.6; medidas técnicas/organizacionais contra sobrecarga estática e dinâmica — 17.4.2; se rodízio for adotado, formalizar escala e registro (17.4.3.1 "b"). Eficácia: remedição REBA.'},
    owas:{h:'Engenharia › Administrativa',t:'Reduzir a frequência das categorias de postura penosas: redesenho do posto e alturas — 17.6.3, 17.4.6; mecanização das fases críticas — 17.4.2; alternância de atividades — 17.4.3.1 "b". Eficácia: nova amostragem OWAS representativa.'},
    rula:{h:'Engenharia › Administrativa',t:'Adequar o plano de trabalho e a zona de alcance dos MMSS — 17.6.3 "b"/"c"; eliminar elevação/abdução de ombro acima do nível seguro; dispositivo de sustentação para ferramentas — 17.7.4; alternância/pausas — 17.4.3.1 "a"/"b". Eficácia: remedição RULA.'},
    shoulder:{h:'Engenharia › Administrativa',t:'Rebaixar o ponto de operação para abaixo do nível do ombro — 17.6.3; sustentação de ferramenta/peça — 17.7.4; reduzir frequência de alcances altos e alternar tarefas — 17.4.3.1 "b". Eficácia: remedição Shoulder Tool.'},
    ocra:{h:'Administrativa › Engenharia',t:'Implantar 2 ou mais alternativas do 17.4.3.1: pausas computadas como trabalho efetivo e fora do posto ("a", 17.4.3.2); alternância de grupos musculares ("b"); alteração do modo de execução/organização da tarefa ("c"); ferramentas com empunhadura adequada à tarefa e ao uso de luvas — 17.7.5/17.7.6. Eficácia: remedição OCRA (fator de recuperação e MD).'},
    strain:{h:'Administrativa › Engenharia',t:'Reduzir intensidade e duração do esforço de punho/mão: adequação de ferramenta e pega — 17.7.5/17.7.6; pausas e alternância — 17.4.3.1 "a"/"b"; limitar horas/dia na tarefa crítica. Eficácia: remedição Strain Index.'},
    duet:{h:'Administrativa › Engenharia',t:'Reduzir a dose cumulativa distal: alternância de tarefas e pausas — 17.4.3.1 "a"/"b"; adequação de ferramentas — 17.7.5/17.7.6; revisar método de trabalho — 17.4.3.1 "c". Eficácia: remedição DUET.'},
    rosa:{h:'Engenharia › Administrativa',t:'Mobiliário com regulagens adaptáveis — 17.6.1; assento conforme requisitos mínimos — 17.6.6; apoio para os pés — 17.6.4; monitor com mobilidade/ajuste e adaptação de teclado/mouse (inclusive portátil) — 17.7.3/17.7.3.1/17.7.3.2; alternância de posturas — 17.6.2. Eficácia: remedição ROSA.'},
    nasatlx:{h:'Organizacional',t:'Revisar a organização do trabalho — 17.4.1 (normas de produção, exigência de tempo, ritmo, conteúdo das tarefas e aspectos cognitivos "f"); pausas para recuperação psicofisiológica — 17.4.3.1 "a"; avaliação de desempenho considerando repercussões sobre a saúde — 17.4.4. Acompanhar pelo módulo psicossocial (COPSOQ).'},
    conforto:{h:'Engenharia',t:'Medidas de controle de ruído de fundo para conforto acústico — 17.8.4.1 (referência 17.8.4.1.1/17.8.4.1.2); controle de temperatura, velocidade do ar e umidade — 17.8.4.2; evitar correntes de ar diretas — 17.8.4.2.1. Eficácia: nova medição.'},
    ieq:{h:'Organizacional',t:'Revisar a organização do trabalho no fator constatado — 17.4.1 (normas de produção, exigência de tempo, ritmo, conteúdo das tarefas, aspectos cognitivos "f"); pausas e alternância — 17.4.3.1; avaliação de desempenho considerando repercussões sobre a saúde — 17.4.4. Eficácia: nova constatação em campo com repontuação do IEq (meta: reduzir o IE).'},
    iluminancia:{h:'Engenharia',t:'Adequar os níveis de iluminamento aos mínimos da NHO 11 — 17.8.3; projeto que evite ofuscamento, reflexos, sombras e contrastes excessivos — 17.8.2. Eficácia: nova medição NHO 11.'}
  };
  const PLANO_PRAZO={PC5:'Imediato: mitigar/bloquear a exposição; plano ≤ 30 dias',PC4:'≤ 90 dias',PC3:'≤ 180 dias',PC2:'≤ 12 meses',PC1:'Manter e monitorar (ciclo do GRO)'};
  function planoAcaoSugestao(ghe){
    const itens=[]; let INV=null;
    try{ INV=montarInventario(ghe.id); }catch(e){}
    if(INV&&INV.segmentos) INV.segmentos.forEach(sg=>{
      const pcN=parseInt((sg.pc||'').replace('PC',''))||0;
      if(pcN<3) return; // Seção 5 da metodologia: medida corretiva só PC3+; PC1/PC2 = monitoramento
      const a=(sg.tipo==='nc')
        ? {h:'Conforme o requisito',t:'Adequar o requisito descumprido — '+sg.metodo.replace('NC normativa ','')+'. Medida mitigadora não reduz a probabilidade enquanto o requisito permanecer descumprido; redução só na reavaliação do risco residual, após a correção (NR-01, 1.5.4.4.6 "a").'}
        : (PLANO_ACOES[sg.id]||{h:'Conforme avaliação',t:'Definir medidas de prevenção conforme NR-17 e reavaliar.'});
      itens.push({k:'seg:'+sg.id, risco:sg.seg+' — '+sg.metodo+' · '+sg.pc+' (NRO '+sg.nro.toFixed(2).replace('.',',')+')'+(sg.tarefa&&sg.tarefa!=='—'?' · '+sg.tarefa:''),
        acao:a.t, hier:a.h, prazo:PLANO_PRAZO[sg.pc]||'', resp:'',
        acomp:'Remedição pelo mesmo método após implantação (NR-01, 1.5.4.4.6 "a") + verificação in loco; meta: reduzir a classe', status:'Prevista', origem:'auto'});
    });
    const vr=ghe.varreduraResumo;
    // Roteamento do PI pelo classificador de regime (4.8):
    // · desempenho → providência de CARACTERIZAÇÃO (medir/avaliar; medida só após laudo)
    // · psicossocial → fora do plano (pendência COPSOQ, conduzida pelo Eixo 6)
    // · fora_escopo → fora do plano (remessa PGR/NR-08 registrada no inventário)
    // · normativo/dupla → a NC já gera ação própria via segmento (não duplicar)
    const _regPI=(pi)=>{
      if(pi.k){ const p=pi.k.split('_'); return regimeItem(p[0],+p[1]); }         // resumo novo (grava a chave)
      const m=(pi.txt||'').match(/^(\d+)\.(\d+)/);                                 // legado: nº no texto (eixo 1)
      if(m) return regimeItem(pi.eixo,(+m[2])-1);
      return regimeItem(pi.eixo,0);                                                // legado sem chave: regime do eixo
    };
    if(vr&&vr.piList) vr.piList.forEach((pi,i)=>{
      if(_regPI(pi)!=='desempenho') return;
      itens.push({k:'pi:'+pi.eixo+':'+i, risco:'PI (varredura) · Eixo '+pi.eixo+': '+pi.txt,
        acao:'Caracterizar por medição/método indicado no gatilho'+(pi.ref?' — '+pi.ref:'')+(pi.obs?'. Observação de campo: '+pi.obs:'')+'. Definição de medidas somente após o laudo (não se classifica o que não foi medido).',
        hier:'Caracterização (medição/método)', prazo:'≤ 30 dias (medição)', resp:'',
        acomp:'Laudo emitido e resultado lançado neste GHE', status:'Prevista', origem:'auto'});
    });
    return itens;
  }

  /* ---------- marca do profissional ---------- */
  function brand(){ try{return JSON.parse(localStorage.getItem(K_BRAND)||'{}')}catch(e){return{}} }
  function salvarBrand(b){ try{localStorage.setItem(K_BRAND,JSON.stringify(b));return true;}catch(e){alert('Não foi possível salvar a marca (armazenamento cheio).');return false;} }

  /* ---------- exportar / importar (backup do trabalho) ---------- */
  const K_LASTEXP='ec_ultima_exportacao';
  function diasSemBackup(){
    try{
      const p=proj(); const temTrabalho=(p.setores||[]).some(s=>(s.ghes||[]).length);
      if(!temTrabalho) return 0;
      const ult=localStorage.getItem(K_LASTEXP);
      if(!ult) return 999;
      return Math.floor((Date.now()-new Date(ult).getTime())/86400000);
    }catch(e){ return 0; }
  }
  function exportar(){
    try{ localStorage.setItem(K_LASTEXP,new Date().toISOString()); }catch(e){}
    const pacote={ergocampo:1,exportadoEm:new Date().toISOString(),projeto:proj(),brand:brand()};
    const blob=new Blob([JSON.stringify(pacote,null,1)],{type:'application/json'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download='ErgoCampo_projeto_'+hoje().replace(/\//g,'-')+'.json';
    a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  }
  const K_SNAP='ec_snapshot_pre_import';
  function validaProjeto(p){
    if(!p||typeof p!=='object') return 'estrutura ausente';
    if(!Array.isArray(p.setores)) return 'setores não é lista';
    for(const s of p.setores){
      if(!s||typeof s!=='object'||!s.id) return 'setor sem id';
      if(!Array.isArray(s.ghes)) return 'GHEs de um setor não é lista';
      for(const g of s.ghes){
        if(!g||typeof g!=='object'||!g.id) return 'GHE sem id';
        if(g.resp!=null&&typeof g.resp!=='object') return 'respostas corrompidas';
        if(g.resultados!=null&&typeof g.resultados!=='object') return 'resultados corrompidos';
      }
    }
    return null; // válido
  }
  function importar(file,cb){
    const r=new FileReader();
    r.onload=()=>{
      try{
        const p=JSON.parse(r.result);
        if(!p||p.ergocampo!==1||!p.projeto) throw 'formato';
        const erro=validaProjeto(p.projeto);
        if(erro) { alert('Backup rejeitado — estrutura inválida ('+erro+'). Nada foi alterado no projeto atual.'); cb&&cb(false); return; }
        // snapshot do projeto ATUAL antes de sobrescrever — permite desfazer
        try{ localStorage.setItem(K_SNAP,localStorage.getItem(K_PROJ)||''); }catch(_){}
        _proj=p.projeto; _proj.mut=(_proj.mut||0)+1;
        localStorage.setItem(K_PROJ,JSON.stringify(_proj));
        if(p.brand&&Object.keys(p.brand).length) salvarBrand(p.brand);
        cb&&cb(true);
      }catch(e){ alert('Arquivo inválido. Use um backup exportado pelo próprio ErgoCampo. Nada foi alterado no projeto atual.'); cb&&cb(false); }
    };
    r.readAsText(file);
  }
  function temSnapshotImport(){ try{ return !!localStorage.getItem(K_SNAP); }catch(e){ return false; } }
  function desfazerImport(){
    try{
      const s=localStorage.getItem(K_SNAP); if(!s){ alert('Não há importação para desfazer.'); return false; }
      localStorage.setItem(K_PROJ,s); localStorage.removeItem(K_SNAP); _proj=JSON.parse(s);
      return true;
    }catch(e){ alert('Não foi possível desfazer.'); return false; }
  }

  /* ---------- apoio às telas de avaliação ---------- */
  // Preenche identificação a partir do projeto/GHE ativo e desenha a faixa de contexto.
  function aplicarContexto(map){
    const c=ctx(); if(!c) return null;
    const p=proj(), b=brand();
    const valores={empresa:p.empresa||'',setor:(c.setor.nome+(c.ghe.setor_func?' · '+c.ghe.setor_func:'')),
                   ghe:c.ghe.nome,data:hoje(),resp:p.resp||b.nome||''};
    Object.keys(map||{}).forEach(campo=>{
      const el=document.getElementById(map[campo]);
      if(el&&!el.value) el.value=valores[campo]||'';
    });
    return c;
  }
  // Ferramenta aberta SEM contexto: oferece vincular a um GHE na hora.
  // Ao escolher, recarrega a mesma página com ?ghe= — entra no fluxo normal.
  function ofertaVinculo(){
    const p=proj();
    const ghes=[];
    p.setores.forEach(s=>(s.ghes||[]).forEach(g=>ghes.push({id:g.id,rot:s.nome+' · '+g.nome})));
    const div=document.createElement('div');
    div.id='ecCtxBar';
    let opts='<option value="">— avaliação avulsa (sem vínculo) —</option>';
    ghes.forEach(g=>opts+='<option value="'+esc(g.id)+'">'+esc(g.rot)+'</option>');
    div.innerHTML=
      '<style>#ecCtxBar{position:sticky;top:0;z-index:60;background:#0d1824;color:#c3d1e2;display:flex;align-items:center;gap:10px;padding:8px 14px;font:600 12.5px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;border-bottom:2px solid #24435c}'+
      '#ecCtxBar select{flex:1;min-width:0;background:#12202e;color:#fff;border:1px solid #24435c;border-radius:8px;padding:7px 9px;font:600 12.5px inherit;font-family:inherit}'+
      '#ecCtxBar a{color:#c3d1e2;text-decoration:none;font-weight:600;font-size:12px;flex:0 0 auto}</style>'+
      '<a href="index.html">‹ Painel</a>'+
      '<span style="flex:0 0 auto;color:#7fd4a6">Vincular a um GHE?</span>'+
      '<select onchange="if(this.value){ location.href=location.pathname+\'?ghe=\'+this.value; }">'+opts+'</select>';
    document.body.insertBefore(div,document.body.firstChild);
  }

  function faixaContexto(c,aoSalvarLabel){
    const div=document.createElement('div');
    div.id='ecCtxBar';
    div.innerHTML=
      '<style>#ecCtxBar{position:sticky;top:0;z-index:60;background:#0d1824;color:#fff;display:flex;align-items:center;gap:10px;padding:9px 14px;font:600 12.5px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;border-bottom:2px solid #1f8a54}'+
      '#ecCtxBar .g{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
      '#ecCtxBar .g b{color:#7fd4a6}#ecCtxBar a{color:#c3d1e2;text-decoration:none;font-weight:600;font-size:12px;flex:0 0 auto}'+
      '#ecCtxBar button{flex:0 0 auto;background:#1f8a54;border:none;color:#fff;font:700 12px inherit;padding:7px 12px;border-radius:8px;cursor:pointer;font-family:inherit}</style>'+
      '<a href="index.html?ghe='+esc(c.ghe.id)+'">‹ Painel</a>'+
      '<div class="g">Avaliando: <b>'+esc(c.ghe.nome)+'</b> · '+esc(c.setor.nome)+'</div>'+
      (aoSalvarLabel?'<button onclick="ecSalvarNoGhe()">'+esc(aoSalvarLabel)+'</button>':'');
    document.body.insertBefore(div,document.body.firstChild);
    // vínculo automático: a ferramenta já sabe qual função/GHE está avaliando
    setTimeout(preencherTarefaDoGhe,0);
  }
  /* ---------- retorno automático à varredura após salvar ----------
     Corrige o fluxo: ferramenta disparada pela varredura → salvar →
     volta sozinha para a seção "Avaliações disparadas pela varredura".
     O overlay bloqueia o fundo (evita salvar duplicado por toque repetido)
     e oferece "＋ novo registro" para os métodos multi-tarefa (MULTI). */
  function salvouEVoltar(msg, novoLabel){
    const id=ctxId();
    if(!id){ toastOk(msg); return; }
    const old=document.getElementById('ecSaveNav'); if(old) old.remove();
    const dest='varredura.html?ghe='+encodeURIComponent(id)+'#gatilhos';
    let seg=4, timer=null;
    const ov=document.createElement('div'); ov.id='ecSaveNav';
    ov.innerHTML=
      '<style>#ecSaveNav{position:fixed;inset:0;z-index:200;background:rgba(13,24,36,.55);display:flex;align-items:flex-end;justify-content:center}'+
      '#ecSaveNav .card{background:#fff;width:100%;max-width:560px;border-radius:16px 16px 0 0;padding:18px 18px 22px;box-shadow:0 -8px 30px rgba(0,0,0,.3);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;animation:ecsn .18s ease-out}'+
      '@keyframes ecsn{from{transform:translateY(30px);opacity:.4}to{transform:translateY(0);opacity:1}}'+
      '#ecSaveNav .ok{display:flex;align-items:center;gap:9px;font:700 15px inherit;color:#15683e;margin-bottom:4px}'+
      '#ecSaveNav .ok .b{width:26px;height:26px;border-radius:50%;background:#e6f3ec;display:flex;align-items:center;justify-content:center;font-size:15px}'+
      '#ecSaveNav .sub{font:600 12.5px inherit;color:#5b7188;margin-bottom:14px}'+
      '#ecSaveNav button{width:100%;border:none;border-radius:11px;padding:13px;font:700 14px inherit;cursor:pointer;font-family:inherit}'+
      '#ecSaveNav .go{background:#1f8a54;color:#fff;margin-bottom:8px}'+
      '#ecSaveNav .stay{background:#eef3f7;color:#24435c}</style>'+
      '<div class="card">'+
        '<div class="ok"><span class="b">✓</span>'+esc(msg)+'</div>'+
        '<div class="sub">Voltando às avaliações da varredura em <b id="ecsnS">'+seg+'</b> s…</div>'+
        '<button class="go" id="ecsnGo">‹ Voltar à varredura agora</button>'+
        '<button class="stay" id="ecsnStay">＋ '+esc(novoLabel||'Continuar nesta ferramenta')+'</button>'+
      '</div>';
    document.body.appendChild(ov);
    const ir=()=>{ clearInterval(timer); location.href=dest; };
    document.getElementById('ecsnGo').onclick=ir;
    document.getElementById('ecsnStay').onclick=()=>{ clearInterval(timer); ov.remove(); };
    timer=setInterval(()=>{ seg--; const s=document.getElementById('ecsnS');
      if(s) s.textContent=seg; if(seg<=0) ir(); },1000);
  }

  function toastOk(msg){
    let t=document.getElementById('ecToast');
    if(!t){ t=document.createElement('div'); t.id='ecToast';
      t.style.cssText='position:fixed;left:50%;bottom:28px;transform:translateX(-50%);background:#12202e;color:#fff;padding:11px 18px;border-radius:10px;font:600 13.5px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;z-index:99;box-shadow:0 6px 20px rgba(0,0,0,.35);opacity:0;transition:opacity .2s;border-left:4px solid #1f8a54';
      document.body.appendChild(t); }
    t.textContent=msg; t.style.opacity='1';
    clearTimeout(t._h); t._h=setTimeout(()=>t.style.opacity='0',2600);
  }

  // Imagem com caminho duplo: tenta img/<id>.webp e depois <id>.webp na raiz
  window.ecImgAlt=function(img,modo){
    if(img.dataset.alt){ img.src=img.dataset.alt; img.removeAttribute('data-alt'); return; }
    if(modo==='parent'&&img.parentElement) img.parentElement.remove();
    else if(modo==='gap'&&img.parentElement){ img.parentElement.style.gap='0'; img.remove(); }
    else img.remove();
  };
  /* ================= MOTOR DE INVENTÁRIO (Bloco 1 · cálculo) ================= */
  // NC-04 · Severidade CENTRAL por TIPO de avaliação (Quadro 5): lombar=5 · MMSS=4 · psicossocial/carga mental=3
  const SEV_METODO={ niosh:5, kimlhc:5, kimpp:5, lifft:5, owas:5,   // eixo axial/coluna → S5
                     reba:5, rula:4, ocra:4, strain:4, shoulder:4, duet:4,          // MMSS → S4
                     rosa:4,     // Quadro 9 Rev01 (AEP): sentada prolongada = exposição EXCLUSIVAMENTE postural → S4 (S5 só com carga/vibração)
                     nasatlx:3 };                                    // carga mental → S3
  const SEG_METODO={ niosh:'coluna lombar', kimlhc:'coluna lombar', kimpp:'coluna lombar',
                     lifft:'coluna lombar', owas:'tronco/corpo', reba:'corpo inteiro',
                     rula:'MMSS', ocra:'MMSS (punho)', strain:'MMSS (punho)',
                     shoulder:'ombro', duet:'punho/mão', rosa:'posto informatizado',
                     nasatlx:'carga mental' };
  // NC-01 + Regra 5 · Roteamento de instrumento por EIXO (bloqueia alocação cruzada)
  // Coerência gatilho ↔ eixo do resultado:
  // · ROSA avalia o POSTO INFORMATIZADO (17.6/17.7) — dispara por mobiliário
  //   → o resultado pertence ao eixo 1 (Mobiliário), não ao eixo 5.
  // · NASA-TLX é carga mental do posto — dispara por PI na organização
  //   (17.4.1 "f") → o resultado pertence ao eixo 4 (Organização).
  //   O eixo 6 fica exclusivo do rastreio psicossocial COPSOQ (fluxo externo).
  const EIXO_METODO={ niosh:5, kimlhc:5, kimpp:5, lifft:5, owas:5, reba:5, rula:5, ocra:5, strain:5,
                      shoulder:5, duet:5,
                      rosa:1,
                      nasatlx:4 };
  // Chave de segmento para dedupe/prevalência (NC-03): mesmo segmento anatômico
  const SEG_KEY={ niosh:'lombar', kimlhc:'lombar', kimpp:'lombar', lifft:'lombar', owas:'tronco',
                  reba:'corpo', rula:'mmss', ocra:'mmss', strain:'mmss',
                  shoulder:'ombro', duet:'punho', rosa:'posto', nasatlx:'mental' };

  // Régua oficial (Quadro 4, AEP Rev01): PC5 ≥ 20
  function classePC(nro){
    if(nro==null) return '';
    if(nro<=4) return 'PC1'; if(nro<=5.99) return 'PC2';
    if(nro<=12) return 'PC3'; if(nro<=19.99) return 'PC4'; return 'PC5';
  }
  // NC-05 + Regra 6 · cadeia completa: P = max(round(IE×FeC,2),1,00) · NRO = round(P×S,2)
  function calcNRO(ie, fec, s){
    const P = Math.max(Math.round(ie*fec*100)/100, 1.00);
    const NRO = Math.round(P*s*100)/100;
    return { p:P, nro:NRO };
  }

  function fmtN(n){ return (Math.round(n*10)/10).toString().replace('.',','); }

  /* ========== Seção 4.8 · CLASSIFICADOR DE REGIME (filtro ANTES da Regra PN) ==========
     O CÁLCULO é decidido pela NATUREZA DO REQUISITO, nunca pela resposta do checklist.
     · normativo      = requisito objetivo/prescritivo (presença/ausência):
                        mobiliário/regulagens 17.6.x (eixo 1) e dispositivos/
                        comandos 17.7.x (eixo 2). Desvio → Regra PN: P=5,00,
                        SEM IE/FeC (NR-01 1.5.4.4.5.1), S=Quadro 9, NRO=P×S (≥PC4).
     · desempenho     = exposição MENSURÁVEL: eixo 3 ambiental (iluminância
                        17.8.1/17.8.2/17.8.3 c/c NHO 11 — PARÂMETRO ÚNICO — ·
                        ruído/calor 17.8.4 c/c NBR 10152) e famílias do eixo 5
                        (método → IE → P=IE×FeC → S → NRO → PC). Não medido =
                        'Pendente de medição'. NUNCA NC por presença/ausença.
     · psicossocial   = eixo 4 INTEIRO (17.4.x — requisitos de meio/resultado,
                        juízo de desempenho organizacional) + eixo 6. Fluxo:
                        COPSOQ II (P75→IE) ou IEq · S=Quadro 5 POR DIMENSÃO
                        (2–5, nunca chapado). Sem COPSOQ = 'Pendente COPSOQ'.
                        PROIBIDO: P máxima, NC normativa, S fixo.
     · fora_escopo    = NÃO entra na matriz ergonômica: agentes físicos como
                        risco à saúde (NR-15/NR-09 → PGR) e piso/estrutura
                        (NR-08/segurança). Só remessa registrada. Sem PC, sem NC.
     · dupla          = 17.6.3 "b" (item 1.3): NC normativa + elegível a método.
     GUARD-RAIL: P=5,00 SÓ pode nascer de regime normativo/dupla (ou NC
     comprovada POR MEDIÇÃO no regime de desempenho). Qualquer outra origem
     é bloqueada e acusada como inconsistência. */
  const FORA_ESCOPO_NOTA={
    '3_5':'Fora de escopo NR-17 — agente físico como risco à saúde: gradação no PGR (NR-01 c/c NR-09/NR-15). Remessa registrada.',
    '3_6':'Fora de escopo ergonômico — condição estrutural de piso/circulação: remeter à gestão de segurança (NR-08). Remessa registrada.'
  };
  // 17.8.1 (iluminação) · 17.8.2 (ofuscamento) · 17.8.3 (iluminância) = o MESMO
  // parâmetro físico, caracterizado UMA única vez pela luximetria NHO 11.
  const GRUPO_ILUMINANCIA=['3_0','3_1','3_2'];
  /* ---- EIXO 4 · Ordem RT 17/07/2026: AVALIAÇÃO DIRETA (como o eixo 3) ----
     A natureza do que a pergunta MEDE decide a via:
     · fato organizacional OBJETIVO (presença/ausência verificável: pausa
       computada? 2 medidas implementadas? saída fisiológica livre? registro
       formal de orientação?) → 'normativo': desvio = NC, P máx (1.5.4.4.5.1).
     · fato observável GRADUÁVEL sem limiar objetivo (metas, ritmo, monotonia,
       jornada, pressão de tempo, exigência cognitiva, avaliação de desempenho)
       → 'ieq': o RT constata e PONTUA IEq (IE 1–5) → P=IE×FeC → S → NRO → PC.
       NUNCA P máxima automática.
     · PERCEPÇÃO SUBJETIVA do trabalhador (controle/autonomia percebida,
       relações) → 'psicossocial': caracterização pelo COPSOQ II (Eixo 6) —
       não se constata olhando o posto. No checklist atual: 4.9 (17.4.1 "d")
       e 4.7 (item que o próprio texto remete ao Eixo 6). */
  const REGIME_E4={
    '4_4' :'normativo',   // 4.5  pausas existem/estruturadas/COMPUTADAS (17.4.3.1 "a")
    '4_10':'normativo',   // 4.11 repetitivos: ≥ 2 medidas implementadas (17.4.3.1)
    '4_11':'normativo',   // 4.12 pausas fora do posto, sem compensar cadência (17.4.3.2)
    '4_12':'normativo',   // 4.13 saída fisiológica a qualquer momento (17.4.3.3)
    '4_14':'normativo',   // 4.15 orientação FORMAL registrada dos superiores (17.4.7)
    '4_15':'normativo',   // 4.16 espaços suficientes — constatável por observação (17.4.6)
    '4_6' :'psicossocial',// 4.7  percepções sobre relação de trabalho → Eixo 6 (texto do item)
    // 4_5 (4.6 jornada estendida) e 4_16 (4.17 noturno/turnos): IEq (default) —
    // desmembramento OS 17/07/2026; jornada modula a DURAÇÃO dos métodos do
    // eixo 5 (não é porta de método) e noturno não tem multiplicador em OCRA/NIOSH.
    '4_8' :'psicossocial' // 4.9  controle percebido sobre o próprio ritmo (17.4.1 "d")
  };
  function regimeItem(eixo,i){
    const e=String(eixo), k=e+'_'+i;
    if(e==='6') return 'psicossocial';
    if(e==='4') return REGIME_E4[k]||'ieq';
    if(e==='3'){
      if(FORA_ESCOPO_NOTA[k]) return 'fora_escopo';
      return 'desempenho';           // 3.1–3.5: ambiental mensurável
    }
    if(k==='1_2') return 'dupla';    // 17.6.3 "b"
    return 'normativo';              // eixos 1 e 2 (17.6.x / 17.7.x)
  }

  // Constrói o dataset do inventário a partir do que já está no GHE
  function montarInventario(gheId){
    const f=findGhe(gheId); if(!f) return null;
    const g=f.ghe, res=g.resultados||{}, resp=g.resp||{}, inv=g.inv||{};
    if(!g.inv) g.inv=inv; // garante persistência dos defaults
    // fim do retrabalho: identificação pré-preenchida com o que o app JÁ SABE
    // (setor e função vêm do cadastro; atividade e data vêm da varredura).
    // O RT pode sobrescrever tudo — os defaults só entram quando vazio.
    if(!inv.descSetor) inv.descSetor=f.setor.nome||'';
    if(!inv.descAtividade) inv.descAtividade=g.descAtiv||'';
    if(!inv.dataAval) inv.dataAval=(g.varreduraResumo&&g.varreduraResumo.quando)||'';
    if(!inv.funcoes||!inv.funcoes.length||!(inv.funcoes.some(x=>(x.cargo||'').trim())))
      inv.funcoes=[{cargo:g.nome||'',h:(inv.funcoes&&inv.funcoes[0]&&inv.funcoes[0].h)||'',m:(inv.funcoes&&inv.funcoes[0]&&inv.funcoes[0].m)||''}];
    const famMarcada=(cod)=>{ const r=resp[cod]; return !!(r&&(r.F||r.D||r.Fo)); };
    const eixoTemFam=(nEixo)=>Object.keys(resp).some(k=>k.indexOf('T'+nEixo+'_')===0&&famMarcada(k));

    // --- reunir resultados das ferramentas (com IE) ---
    const bruto=metodosDoGhe(g).filter(m=>m.ie!=null).map(m=>({id:m.id,nome:m.nome,tarefa:m.tarefa,ie:+m.ie,veredito:m.veredito||m.risco||'',segS:m.segS,segDom:m.segDom,segJust:m.segJust,segKeyQ9:m.segKeyQ9}));
    // NIOSH tem lógica própria (IL→IE)
    function ilParaIE(il){ if(il==null)return null; if(il<=1)return 1; if(il<=2)return 3; if(il<=3)return 4; return 5; }
    arr(res,'niosh').forEach(n=>{
      let ie=n.ie;
      const ilNum=(n.il===Infinity||n.inviavel)?null:n.il;
      if(ie==null){ const il=(n.il===Infinity||n.inviavel)?99:n.il; ie=ilParaIE(il); }
      const ilTxt = ilNum!=null ? ('IL '+((''+ilNum).replace('.',','))) : (n.inviavel?'IL inviável':'IL —');
      if(ie!=null) bruto.push({id:'niosh',nome:'NIOSH',tarefa:n.tarefa,ie:+ie,
        veredito:'NIOSH · '+ilTxt});
    });

    // --- FeC conforme AEP Rev01 (seções 5.6.1, 6.3 e Quadro 10) ---
    // Regra taxativa (5.6.1): "FeC inferior a 1,00 é admitida EXCLUSIVAMENTE
    // nas hipóteses de exceção do Quadro 10". Portanto:
    // · REBA/RULA — exceção expressa: rodízio formal documentado e verificado,
    //   limite 0,75, com justificativa (controle · insumo não afetado · fundamento).
    // · OWAS — mesma exceção SOMENTE se a amostragem for pontual; amostragem
    //   representativa da jornada já captura o rodízio → 1,00.
    // · TODOS os demais métodos (NIOSH, KIM-LHC, KIM-PP, OCRA, Strain, ROSA,
    //   LiFFT, DUET, Shoulder, NASA-TLX) — sem exceção no Quadro 10 →
    //   FeC = 1,00 obrigatório. Eficácia de medida = remedição (NR-01, 1.5.4.4.6 "a").
    // Escala de referência (Quadro 3): 1,00 · 0,75 · 0,50 · 0,25 · 0,10 — os
    // patamares 0,50/0,25/0,10 pertencem ao fluxo psicossocial COPSOQ (fora do app).
    const FEC_PERMITIDO={ reba:[1.00,0.75], rula:[1.00,0.75], owas:[1.00,0.75] };
    function fecOpts(id){ return FEC_PERMITIDO[id]||[1.00]; }
    function fecDe(id){
      const lista=fecOpts(id);
      const c=(inv.campos||{})['fec:'+id];
      const v=(c&&c.fec!=null)?+c.fec:1.00;
      return lista.indexOf(v)>=0 ? v : 1.00;
    }
    function fecJust(id){ const c=(inv.campos||{})['fec:'+id]; return (c&&c.just)||''; }

    // Quadro 9 Rev01: S pelo SEGMENTO × NATUREZA — mobiliário (eixo 1) é
    // exposição exclusivamente postural da coluna → S4 (S5 exige carga/vibração,
    // caso em que o RT justifica severidade diversa na ficha, regra do Quadro 5/9).
    const S_NC={1:4,2:4,3:2,4:3,6:3};
    // Possíveis danos das NC: agora direcionados no anexo de campos pela
    // fonte única DANOS_Q9 (Quadro 9/Quadro 5 da AEP, LDRT) — sem trinca.

    // --- resultado registrado em eixo marcado N/A = INCONSISTÊNCIA ---
    // Eixo N/A não foi avaliado: não pode receber classe. O resultado fica
    // FORA do cálculo (segmentos, AET, plano) e o app acusa a pendência para
    // o RT resolver: desmarcar o N/A na varredura OU excluir o resultado.
    const _naSet=g.eixoNA||{};
    const inconsistencias=[];
    const brutoValido=bruto.filter(m=>{
      const ex=EIXO_METODO[m.id]||5;
      if(_naSet[ex]){
        inconsistencias.push({eixo:ex, txt:m.nome+(m.tarefa&&m.tarefa!=='—'?' ('+m.tarefa+')':'')+
          ' está registrado no eixo '+ex+', que foi marcado N/A na varredura. Desmarque o N/A (se o eixo se aplica) ou exclua o resultado (se não se aplica). Enquanto isso, este resultado NÃO entra no cálculo.'});
        return false;
      }
      return true;
    });

    // --- calcular cadeia completa (NC-05) por resultado ---
    const todos=brutoValido.map(m=>{
      // ITEM 6 OS — REBA/OWAS: severidade e segmento decididos pelo RT no
      // registro (Quadro 9) prevalecem sobre o mapa fixo; rótulo nunca "corpo inteiro".
      const S=(m.segS!=null?+m.segS:(SEV_METODO[m.id]!=null?SEV_METODO[m.id]:4)), IE=+m.ie||0, FeC=fecDe(m.id);
      const c=calcNRO(IE,FeC,S);
      return { id:m.id, segKey:(m.segKeyQ9||SEG_KEY[m.id]||m.id), eixo:EIXO_METODO[m.id]||5,
               seg:(m.segDom||SEG_METODO[m.id]||m.nome), metodo:m.nome, tarefa:m.tarefa, segJust:(m.segJust||''),
               ie:IE, fec:FeC, fecOpts:fecOpts(m.id), fecJust:fecJust(m.id),
               p:c.p, s:S, nro:c.nro, pc:classePC(c.nro), veredito:m.veredito };
    });

    // --- NC-03 + Regra 3 · dedupe por segmento: prevalece o PIOR NRO; demais viram complementares ---
    const porSeg={};
    todos.forEach(t=>{ (porSeg[t.eixo+'|'+t.segKey]=porSeg[t.eixo+'|'+t.segKey]||[]).push(t); });
    const segmentos=[]; const complementares=[];
    Object.values(porSeg).forEach(grupo=>{
      grupo.sort((a,b)=>b.nro-a.nro);
      const principal=grupo[0];
      principal.compl=grupo.slice(1);                 // complementares anexados à principal (p/ nota)
      segmentos.push(principal);                       // pior prevalece
      grupo.slice(1).forEach(x=>complementares.push(x)); // também na lista geral (rastreio)
    });
    segmentos.sort((a,b)=>b.nro-a.nro);

    // --- NC-02 + Regra 2 · herança do pior NRO POR EIXO (linhas PI fora da herança) ---
    // ---------- NC normativa: desvio de requisito objetivo vira segmento
    // classificado (nunca PI) — Seção 4.8 · NR-01 1.5.4.4.5.1 ----------
    EIXOS.forEach(E=>{
      if(E.tipo==='triagem'||!E.itens) return;
      if(!['1','2','3','4'].includes(String(E.n))) return;
      if(g.eixoNA&&g.eixoNA[E.n]) return;
      E.itens.forEach((it,i)=>{
        const r=resp[E.n+'_'+i]||{};
        const reg=regimeItem(E.n,i);
        // GUARD-RAIL 4.8: Regra PN (P=5,00) SÓ em regime normativo/dupla.
        // desempenho → método/medição · psicossocial → COPSOQ · fora_escopo → remessa.
        if(r.v!=='PI'||(reg!=='normativo'&&reg!=='dupla')) return;
        const S=S_NC[E.n]||3, P=5.00, nro=Math.round(P*S*100)/100;
        const registroVar=(r.obs||'').trim();   // rastreabilidade — nunca vira causa/tarefa
        const num=((it.x||'').match(/^(\d+\.\d+)/)||[,''])[1]||(E.n+'.'+(i+1));
        segmentos.push({ id:'nc', tipo:'nc', ncKey:E.n+'_'+i, segKey:'nc:'+E.n+'_'+i, eixo:+E.n,
          seg:'Item '+num, metodo:'NC normativa ('+(it.r||'')+')',
          tarefa:'—', registroVar, ie:null, fec:null, fecOpts:[], fecJust:'',
          p:P, s:S, nro:nro, pc:classePC(nro),
          veredito:'Descumprimento de requisito objetivo de NR — probabilidade máxima (1.5.4.4.5.1); FeC não aplicável' });
      });
    });

    // ---------- EIXO 4 · AVALIAÇÃO DIRETA por IEq (Ordem RT 17/07/2026) ----------
    // Fator graduável sem limiar objetivo: o RT constata em campo e PONTUA
    // IEq (IE 1–5, Quadro 8) + S (Quadro 5, 2–5; padrão 3 organizacional).
    // FeC travado em 1,00 (regra 5.6.1 — sem exceção do Quadro 10 para IEq).
    // Sem pontuação lançada, o item fica "IEq a pontuar" (nunca COPSOQ, nunca P máx).
    (function(){
      const E4=EIXOS.find(E=>String(E.n)==='4');
      if(!E4||(g.eixoNA&&g.eixoNA['4'])) return;
      E4.itens.forEach((it,i)=>{
        const k='4_'+i, r=resp[k]||{};
        if(r.v!=='PI'||regimeItem('4',i)!=='ieq') return;
        const c=(inv.campos||{})['ieq:'+k]||{};
        if(c.ie==null||!(+c.ie>=1&&+c.ie<=5)) return;      // ainda não pontuado → pendência informativa
        const IE=+c.ie, S=(+c.s>=2&&+c.s<=5)?+c.s:3, FeC=1.00;
        const cc=calcNRO(IE,FeC,S);
        const num=((it.x||'').match(/^(\d+\.\d+)/)||[,''])[1]||('4.'+(i+1));
        segmentos.push({ id:'ieq', tipo:'ieq', ieqKey:k, segKey:'ieq:'+k, eixo:4,
          seg:'Item '+num, metodo:'Avaliação direta — IEq qualitativo ('+(it.r||'17.4')+')',
          tarefa:'—', registroVar:(r.obs||'').trim(), ie:IE, fec:FeC, fecOpts:[1.00], fecJust:'',
          ieqJust:(c.just||''),
          p:cc.p, s:S, nro:cc.nro, pc:classePC(cc.nro),
          veredito:'IEq '+IE+' pontuado pelo RT (observação/entrevista/registro)'+(c.just?' — '+c.just:'') });
      });
    })();


    // ---------- desempenho MEDIDO e NÃO CONFORME (iluminância NHO 11 ·
    // conforto 17.8.4): descumprimento comprovado por medição → lança na
    // matriz com P máximo (Seção 4.8/NR-01 1.5.4.4.5.1); medição CONFORME
    // permanece "Avaliado — Conforme", sem risco a lançar. ----------
    (function(){
      const na3=g.eixoNA&&g.eixoNA['3']; if(na3) return;
      const ilum=arr(res,'iluminancia');
      const iluNC=ilum.filter(x=>/N[ÃA]O/i.test(x.veredito||''));
      // Parâmetro ÚNICO (17.8.1/17.8.2/17.8.3): o PI pode ter sido marcado em
      // qualquer item do grupo — a medição NHO 11 caracteriza todos de uma vez.
      const piIlum=GRUPO_ILUMINANCIA.some(k=>(resp[k]||{}).v==='PI');
      if(piIlum&&iluNC.length){
        const nro=Math.round(5*2*100)/100;   // Quadro 9: conforto ambiental → agravo reversível sem limitação (S 1–2)
        segmentos.push({ id:'nc', tipo:'nc', medicao:true, ncKey:'3_2', segKey:'nc:3_2', eixo:3, cobre:GRUPO_ILUMINANCIA.slice(),
          seg:'Itens 3.1–3.3 · Iluminância (parâmetro único)', metodo:'NC comprovada por medição (NHO 11 · 17.8.3)',
          tarefa:iluNC.map(x=>x.ambiente||'ambiente').join('; '), ie:null, fec:null, fecOpts:[], fecJust:'',
          p:5.00, s:2, nro, pc:classePC(nro),
          veredito:'Iluminância abaixo do mínimo do Quadro 1 em '+iluNC.length+' de '+ilum.length+' ambiente(s) medido(s) — ver laudo(s) NHO 11' });
      }
      const conf=res.conforto;
      if(conf&&/N[ÃA]O/i.test(conf.veredito||'')&&((resp['3_3']||{}).v==='PI'||(resp['3_4']||{}).v==='PI')){
        const key=(resp['3_3']||{}).v==='PI'?'3_3':'3_4';
        const nro=Math.round(5*2*100)/100;   // Quadro 9: conforto ambiental → agravo reversível sem limitação (S 1–2)
        segmentos.push({ id:'nc', tipo:'nc', medicao:true, ncKey:key, segKey:'nc:'+key, eixo:3,
          seg:'Item 3.'+(key==='3_3'?'4':'5'), metodo:'NC comprovada por medição (17.8.4)',
          tarefa:'—', ie:null, fec:null, fecOpts:[], fecJust:'',
          p:5.00, s:2, nro, pc:classePC(nro),
          veredito:(conf.veredito||'Parâmetro de conforto fora da referência')+' — ver laudo' });
      }
    })();


    // ---------- GUARD-RAIL final (cinto e suspensório) ----------
    // Auditoria pós-montagem: P máximo fora do regime permitido é EXPURGADO
    // do cálculo e acusado como inconsistência — nunca vira classe.
    for(let gi=segmentos.length-1;gi>=0;gi--){
      const sg=segmentos[gi];
      if(sg.tipo!=='nc') continue;
      const par=(sg.ncKey||'').split('_');
      const reg=regimeItem(par[0],+par[1]);
      const ok = sg.medicao ? (reg==='desempenho') : (reg==='normativo'||reg==='dupla');
      if(!ok){
        inconsistencias.push({eixo:+par[0], txt:'Bloqueado pelo classificador de regime (4.8): o item '+sg.ncKey.replace('_','.')+' não admite probabilidade máxima ('+reg+'). O lançamento foi retirado do cálculo.'});
        segmentos.splice(gi,1);
      }
    }

    function eixoInfo(n){
      const segs=segmentos.filter(s=>s.eixo===n);
      const temFam=eixoTemFam(n);
      // situação REAL dos itens de checklist deste eixo (g.resp), não presumida
      let piItens=0, respondidos=0, totItens=0, piPsico=0, piMed=0, piFora=0, piIeq=0, piIeqPend=0;
      const E=EIXOS.find(x=>String(x.n)===String(n));
      if(E&&E.tipo!=='triagem'&&E.itens){
        totItens=E.itens.length;
        E.itens.forEach((it,i)=>{ const s=resp[n+'_'+i];
          if(s&&s.v){ respondidos++;
            if(s.v==='PI'){ piItens++;
              const rg=regimeItem(n,i);
              if(rg==='psicossocial') piPsico++;
              else if(rg==='fora_escopo') piFora++;
              else if(rg==='desempenho') piMed++;
              else if(rg==='ieq'){ piIeq++;
                const c=(inv.campos||{})['ieq:'+n+'_'+i]||{};
                if(!(c.ie>=1&&c.ie<=5)) piIeqPend++;
              }
            } } });
      }
      const naMarcado=!!(g.eixoNA&&g.eixoNA[n]);
      const cont={piItens,piPsico,piMed,piFora,piIeq,piIeqPend};
      if(naMarcado) return { n, status:'N/A', pc:null, nro:null, temFam:false, segs:[], na:true, piItens:0, piPsico:0, piMed:0, piFora:0, piIeq:0, piIeqPend:0,
                             inconsistente:inconsistencias.some(x=>String(x.eixo)===String(n)) };
      if(segs.length){
        segs.sort((a,b)=>b.nro-a.nro);
        return Object.assign({ n, status:segs[0].pc, pc:segs[0].pc, nro:segs[0].nro, temFam, segs },cont);
      }
      // Eixo psicossocial/organizacional: PI = pendência de COPSOQ, não "PI de método"
      if(piPsico>0&&piPsico===piItens&&!temFam) return Object.assign({ n, status:'PSICO', pc:null, nro:null, temFam, segs:[] },cont);
      // Só remessas fora de escopo: eixo não fica "contaminado" como PI
      if(piFora>0&&piFora===piItens&&!temFam) return Object.assign({ n, status:'FORA', pc:null, nro:null, temFam, segs:[] },cont);
      if(temFam||piItens>0) return Object.assign({ n, status:'PI', pc:null, nro:null, temFam, segs:[] },cont);
      if(totItens>0&&respondidos===0) return Object.assign({ n, status:'PEND', pc:null, nro:null, temFam, segs:[] },cont);
      return Object.assign({ n, status:'OK', pc:null, nro:null, temFam, segs:[] },cont);
    }
    const eixos=[1,2,3,4,5,6].map(eixoInfo);

    // pior global (para AET)
    const piorSeg=segmentos.length?segmentos[0]:null;
    const piorNRO=piorSeg?piorSeg.nro:null, piorPC=piorSeg?piorSeg.pc:'';

    // --- campos editáveis com padrão fixo por regra (fonte/danos/medidas) ---
    const FONTE_PAD={1:'Posto de trabalho',2:'Equipamento/ferramenta',3:'Ambiente do posto',4:'Gestão/ritmo/metas',5:'Tarefa de esforço/postura',6:'Organização e relações'};
    /* ---------- POSSÍVEIS DANOS — campo-dono: Quadro 9 e Quadro 5 da AEP ----------
       OS 17/07/2026: em documento oficial sai SOMENTE o que a norma pede —
       danos plausíveis (CID, LDRT Portaria GM/MS nº 5.674/2024), SEM estrutura
       de trinca numerada. O dano é direcionado AUTOMATICAMENTE pela combinação
       segmento corporal × natureza da exposição (Quadro 9) ou pela dimensão
       psicossocial (Quadro 5). Rastreabilidade epidemiológica da gradação —
       não é diagnóstico nem nexo individual. Padrão editável pelo RT. */
    const DANOS_Q9={
      coluna_carga:    'Outros transtornos de discos intervertebrais — hérnia de disco lombar (M51/M51.1); Espondilose (M47); Lumbago com ciática (M54.4)',      // toracolombar · carga/vibração (S5)
      coluna_postural: 'Outras dorsopatias (M53); Dor lombar baixa — lombalgia (M54.5)',                                                                        // toracolombar · exclusivamente postural (S4)
      cervical_postural:'Transtornos dos discos cervicais (M50); Outras dorsopatias (M53); Cervicalgia (M54.2)',                                                // cervical · postural mantida/repetida (S4)
      coluna_leve:     'Dor lombar baixa — lombalgia (M54.5); Dorsalgia não especificada (M54.9)',                                                              // postural leve (S3)
      mmss:            'Sinovite e tenossinovite (M65); Transtornos dos tecidos moles por uso excessivo (M70); Lesões do ombro (M75); Outras entesopatias (M77); Mononeuropatias dos membros superiores — inclui síndrome do túnel do carpo (G56/G56.0)', // força/repetitividade (S4)
      mmss_leve:       'Outras entesopatias (M77); Dorsalgia não especificada (M54.9)',                                                                          // postural leve (S3)
      mmii:            'Gonartrose — artrose do joelho (M17); Transtornos dos tecidos moles por uso excessivo (M70); Entesopatias dos membros inferiores (M76); Outras entesopatias (M77)', // agachamento/sobrecarga (S4)
      mmii_leve:       'Transtornos dos tecidos moles por uso excessivo (M70); Outros transtornos dos tecidos moles (M79)',
      conforto_visual: 'Distúrbios visuais subjetivos — fadiga visual (H53.1); Esgotamento (Z73.0)',                                                             // sem segmento · conforto (S1–2)
      conforto_amb:    'Esgotamento — desconforto sem limitação funcional (Z73.0)',
      org:             'Esgotamento (Z73.0); Outros transtornos ansiosos (F41); Reações ao estresse grave e transtornos de adaptação (F43)',                     // Quadro 5 · organizacional S3
      org_cog:         'Esgotamento (Z73.0); Episódios depressivos (F32); Outros transtornos ansiosos (F41); Reações ao estresse grave e transtornos de adaptação (F43)', // Quadro 5 · exigências cognitivas S4
      nc_generico:     'conforme o agravo verificado (Quadro 2)'
    };
    // método → chave do Quadro 9 (quando o método não traz Q9 próprio)
    const DANOS_METODO={
      niosh:'coluna_carga', kimlhc:'coluna_carga', lifft:'coluna_carga', kimpp:'coluna_carga',
      reba:'coluna_postural', owas:'coluna_postural',                 // refinado pelo Q9 coletado
      rula:'mmss', shoulder:'mmss', ocra:'mmss', duet:'mmss', strain:'mmss',
      rosa:'cervical_postural'
    };
    // segmento dominante coletado (Quadro 9 do REBA/OWAS) → danos da linha certa
    function danosPorSegmento(sg){
      const dom=(sg.seg||'').toLowerCase();
      if(/tronco|coluna|lombar/.test(dom)) return (sg.s===5)?DANOS_Q9.coluna_carga:DANOS_Q9.coluna_postural;
      if(/mmss|superior|ombro|punho|m[aã]o/.test(dom)) return DANOS_Q9.mmss;
      if(/mmii|inferior|joelho|perna/.test(dom)) return DANOS_Q9.mmii;
      return DANOS_Q9[DANOS_METODO[sg.id]]||'';
    }
    if(!inv.campos) inv.campos={};
    // migração: campos digitados quando rosa/nasatlx moravam nos eixos antigos
    [['seg:5:posto','seg:1:posto'],['seg:6:mental','seg:4:mental']].forEach(([de,para])=>{
      if(inv.campos[de]&&!inv.campos[para]){ inv.campos[para]=inv.campos[de]; delete inv.campos[de]; }
    });
    function campos(chave, eixoN, danosPad){
      const c=inv.campos[chave]||{};
      return {
        chave,
        fonte: c.fonte!=null ? c.fonte : (FONTE_PAD[eixoN]||''),
        danos: c.danos!=null ? c.danos : (danosPad||''),
        danosPad: danosPad||'',
        danosEditado: c.danos!=null && c.danos!==(danosPad||''),
        medidas: c.medidas!=null ? c.medidas : ''   /* ITEM 9 OS: sem default — declaração é do RT */
      };
    }
    // anexa campos a cada segmento e complementar (trinca padrão por método)
    segmentos.forEach(sg=>{
      let pad;
      if(sg.tipo==='nc'){
        if(sg.medicao) pad=(sg.ncKey==='3_2')?DANOS_Q9.conforto_visual:DANOS_Q9.conforto_amb;   // Quadro 9 · sem segmento/conforto
        else if(sg.eixo===1) pad=(sg.s===5)?DANOS_Q9.coluna_carga:DANOS_Q9.coluna_postural;      // coluna, pela S vigente
        else if(sg.eixo===2) pad=DANOS_Q9.mmss;
        else if(sg.eixo===4) pad=DANOS_Q9.org;                                                    // Quadro 5
        else pad=DANOS_Q9.nc_generico;
      }
      else if(sg.tipo==='ieq') pad=(sg.ieqKey==='4_9')?DANOS_Q9.org_cog:DANOS_Q9.org;             // Quadro 5 por dimensão
      else pad=danosPorSegmento(sg);                                                              // Quadro 9 por segmento
      sg.cp=campos((sg.tipo==='nc'?'nc:'+sg.ncKey:'seg:'+sg.eixo+':'+sg.segKey), sg.eixo, pad);
    });
    complementares.forEach(sg=>{ sg.cp=campos('cmp:'+sg.eixo+':'+sg.segKey+':'+sg.id, sg.eixo, danosPorSegmento(sg)); });

    // --- NC-06 · efetivo somado das funções ---
    const funcoes=inv.funcoes||[];
    const totalH=funcoes.reduce((a,x)=>a+(parseInt(x.h)||0),0);
    const totalM=funcoes.reduce((a,x)=>a+(parseInt(x.m)||0),0);

    return {
      ghe:g.nome||'', setor:f.setor.nome||'',
      totalH, totalM, efetivo:totalH+totalM,
      inv, segmentos, complementares, piorSeg, piorNRO, piorPC, eixos, respostas:resp, eixoNA:(g.eixoNA||{}), eixoNAJust:(g.eixoNAJust||{}), eixo6:(g.eixo6||null), inconsistencias,
      metodos:bruto, brand:brand(), empresa:(proj().empresa||''), resp:(proj().resp||''),
      FONTE_PAD
    };
  }


  window.EC={uid,esc,hoje,proj,salvar,arr,removerResultado,EIXOS,diasSemBackup,validaProjeto,temSnapshotImport,desfazerImport,eixoAtivado,metodosDoGhe,sugestaoAET,novoSetor,novoGhe,findGhe,ctx,ctxId,setCtx,planoAcaoSugestao,metodoAtivo,
             salvarResultado,gatilhos,veredito,brand,salvarBrand,exportar,importar,
             aplicarContexto,faixaContexto,ofertaVinculo,toastOk,salvouEVoltar,
             montarInventario,classePC,SEV_METODO,SEG_METODO,PC_PAL,pcCor,
             regimeItem,FORA_ESCOPO_NOTA,GRUPO_ILUMINANCIA};

  // Item 4 · corrige navegação: link "Voltar" retorna à ficha do GHE em contexto (não ao menu)
  // ferramenta aberta em contexto: pré-preenche o campo "tarefa/posto" com a
  // função do GHE — o vínculo setor/GHE já é automático (ctx); isto elimina a
  // redigitação do rótulo. O usuário pode alterar livremente.
  function preencherTarefaDoGhe(){
    const c=ctx(); if(!c) return;
    ['tarefa','posto','ambiente'].forEach(id=>{
      const el=document.getElementById(id);
      if(el&&'value' in el&&!el.value) el.value=c.ghe.nome||'';
    });
  }
  function ajustarVoltar(){
    const back=document.getElementById('ecBack'); if(!back) return;
    const id=ctxId();
    if(id){ back.setAttribute('href','varredura.html?ghe='+encodeURIComponent(id)); back.innerHTML='&#8249; Voltar ao GHE'; }
    else { back.setAttribute('href','index.html'); back.innerHTML='&#8249; Menu ErgoCampo'; }
  }
  if(document.readyState!=='loading') ajustarVoltar();
  else document.addEventListener('DOMContentLoaded', ajustarVoltar);

  /* ---------- ONLINE + OFFLINE (PWA) ----------
     O core roda em todas as páginas: registrar aqui garante o cache
     completo do app a partir de qualquer porta de entrada. Guardas:
     · file:// (abertura local sem servidor) → SW indisponível; o app
       segue funcionando normalmente, só sem o cache automático.
     · navegador sem suporte → segue online normalmente. */
  try{
    if('serviceWorker' in navigator && /^https?:$/.test(location.protocol)){
      navigator.serviceWorker.register('sw.js').then(reg=>{
        // BLINDAGEM (auditoria): fim da atualização silenciosa — quando uma
        // versão nova é instalada, o RT vê o aviso e decide recarregar.
        function avisaNova(w){
          if(!w) return;
          w.addEventListener('statechange',()=>{
            if(w.state==='installed' && navigator.serviceWorker.controller){
              const d=document.createElement('div');
              d.id='ecNovaVersao';
              d.style.cssText='position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;background:#1F3864;color:#fff;padding:12px 14px;border-radius:10px;font:14px/1.4 system-ui;display:flex;gap:10px;align-items:center;box-shadow:0 6px 24px rgba(0,0,0,.25)';
              d.innerHTML='<span style="flex:1">🔄 <b>Nova versão do ErgoCampo disponível.</b> Recarregue para atualizar (seus dados não são afetados).</span>';
              const b=document.createElement('button');
              b.textContent='Recarregar agora';
              b.style.cssText='background:#7F6000;color:#fff;border:0;padding:8px 14px;border-radius:8px;font-weight:700;cursor:pointer';
              b.onclick=()=>{ try{ w.postMessage('SKIP_WAITING'); }catch(e){} };
              d.appendChild(b); document.body.appendChild(d);
              navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload());
            }
          });
        }
        if(reg.waiting) avisaNova(reg.waiting);
        reg.addEventListener('updatefound',()=>avisaNova(reg.installing));
      }).catch(()=>{});
    }
  }catch(e){}
})();
