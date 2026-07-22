/* ============================================================
   ErgoCampo · Service Worker — funcionamento ONLINE + OFFLINE
   ------------------------------------------------------------
   Estratégia (prática e à prova de campo):
   1. Na PRIMEIRA visita com internet, TODO o app é guardado no
      cache do navegador (pré-cache).
   2. A partir daí, cada página abre PRIMEIRO do cache (abre sem
      internet, instantâneo) e, se houver rede, o arquivo é
      atualizado em segundo plano para a próxima abertura
      (stale-while-revalidate).
   3. Publicou versão nova no GitHub Pages? Basta trocar VERSAO
      abaixo: o cache antigo é apagado e o novo é baixado.
   Os DADOS do projeto ficam no localStorage (fora deste cache):
   limpar o cache de páginas NÃO apaga o projeto. Ainda assim,
   exporte backups .json pelo painel (botão ⬇ Exportar backup).
   ============================================================ */
const VERSAO = 'ergocampo-v54';
// atualização coordenada: a página pede a troca imediata quando o RT clica
// em "Recarregar" no aviso de versão nova
self.addEventListener('message',e=>{ if(e.data==='SKIP_WAITING') self.skipWaiting(); });
const ARQUIVOS = [
  './',
  'index.html','varredura.html','inventario.html','relatorio.html','consultor.html',
  'app.html','quadro1.html','conforto.html',
  'niosh.html','kim-lhc.html','kim-pp.html','reba.html','rula.html','owas.html',
  'ocra.html','strain.html','rosa.html','corlett.html',
  'lifft.html','duet.html','shoulder.html','nasatlx.html',
  'ec-core.js','icones.js','jspdf.umd.min.js','manifest.json','metodologia-aep.js','docx-lote.js',
  'icone.png','icone-192.png',
  'img/conforto.webp','img/corlett.webp','img/duet.webp','img/iluminancia.webp',
  'img/kimlhc.webp','img/kimpp.webp','img/lifft.webp','img/nasatlx.webp',
  'img/niosh.webp','img/ocra.webp','img/owas.webp','img/prancha.webp',
  'img/quadro.webp',
  'img/reba.webp',
  'img/rosa.webp',
  'img/rula.webp',
  'img/shoulder.webp',
  'img/strain.webp',
  'img/varredura.webp',
  'img/reba/legs1.webp',
  'img/reba/legs2.webp',
  'img/reba/lower1.webp',
  'img/reba/lower2.webp',
  'img/reba/neck1.webp',
  'img/reba/neck2.webp',
  'img/reba/trunk2.webp',
  'img/reba/trunk4.webp',
  'img/reba/upper1.webp',
  'img/reba/upper2.webp',
  'img/reba/upper3.webp',
  'img/reba/upper4.webp',
  'img/reba/wrist1.webp',
  'img/reba/wrist2.webp',
  'img/rula/legs1.webp',
  'img/rula/legs2.webp',
  'img/rula/lower1.webp',
  'img/rula/lower2.webp',
  'img/rula/neck1.webp',
  'img/rula/neck2.webp',
  'img/rula/neck3.webp',
  'img/rula/trunk1.webp',
  'img/rula/trunk2.webp',
  'img/rula/trunk4.webp',
  'img/rula/twist1.webp',
  'img/rula/twist2.webp',
  'img/rula/upper1.webp',
  'img/rula/upper2.webp',
  'img/rula/upper3.webp',
  'img/rula/upper4.webp',
  'img/rula/wrist1.webp',
  'img/rula/wrist2.webp',
  'img/rula/wrist3.webp'
];

self.addEventListener('install', (ev) => {
  ev.waitUntil(
    caches.open(VERSAO).then((c) =>
      // addAll falha em bloco se 1 arquivo faltar; adiciona um a um e tolera ausências
      Promise.all(ARQUIVOS.map((a) => c.add(a).catch(() => null)))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches.keys().then((ks) =>
      Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // só o próprio app
  ev.respondWith(
    caches.open(VERSAO).then(async (c) => {
      const emCache = await c.match(req, { ignoreSearch: true });
      const daRede = fetch(req).then((resp) => {
        if (resp && resp.ok) c.put(req, resp.clone());
        return resp;
      }).catch(() => null);
      // cache primeiro (instantâneo/offline); rede atualiza por trás
      return emCache || daRede.then((r) => r || emCache) || Response.error();
    })
  );
});
