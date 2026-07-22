# ErgoCampo v2 — como publicar

Arquivos: index.html (painel do projeto), ec-core.js (núcleo compartilhado),
varredura.html, app.html (iluminância), conforto.html, niosh.html, corlett.html,
quadro1.html, relatorio.html (relatório consolidado), jspdf.umd.min.js, icone.png.

## Publicar (GitHub Pages, grátis)
1. Crie um repositório (ex.: `ergocampo`) em github.com, marque **Public**.
2. **Add file → Upload files** → arraste todos os arquivos → **Commit**.
3. **Settings → Pages → Deploy from a branch → main → / (root) → Save**.
4. Em ~1 min você recebe o link `https://SEU-USUARIO.github.io/ergocampo/`.

> Para VENDER com controle de acesso (login/licença), o GitHub Pages não basta —
> use uma hospedagem com área de membros (ex.: Hotmart/Kiwify entregando o acesso,
> ou um domínio próprio com proteção por senha).

## Como o fluxo funciona (v2)
1. No **painel** (index.html) você cadastra a empresa, os setores e os GHEs.
2. A **varredura** de cada GHE dispara os **gatilhos**: iluminância, conforto
   (calor/ruído), NIOSH e Corlett aparecem como PENDENTE no painel e na ficha.
3. Cada ferramenta abre já com empresa/setor/GHE preenchidos (faixa verde no topo)
   e tem o botão **💾 Salvar no GHE** — além do laudo individual em PDF.
   Iluminância e NIOSH aceitam VÁRIOS registros por GHE (vários ambientes/tarefas):
   altere o campo Setor/ambiente (ou Tarefa), meça e salve de novo.
4. **relatorio.html** reúne tudo num único PDF consolidado: por projeto, setor
   ou GHE, com os pontos de intervenção da varredura, resultados e a situação
   final de cada GHE.

## Dados e backup
Tudo fica no aparelho (localStorage), na chave `ec_projeto_v1`. Dados antigos da
varredura (`voaseg_v1`) são migrados automaticamente na primeira abertura — o
original é preservado como cópia de segurança.
**Importante:** oriente o usuário a **Exportar backup** (arquivo .json) ao fim de
cada dia de campo. O backup restaura setores, GHEs, varreduras e resultados neste
ou em outro aparelho.

## Marca do cliente
No painel, o comprador toca em **⚙ Configurar minha empresa**, coloca nome e logo →
os laudos individuais e o relatório consolidado saem com a marca dele.

## v34 — Funcionamento ONLINE + OFFLINE (PWA)
O app agora tem `sw.js` (service worker). Publicação continua igual (GitHub Pages,
todos os arquivos na raiz do repositório — inclua o `sw.js`). Como funciona:
1. O usuário abre o link UMA vez com internet → o navegador guarda o app inteiro.
2. Depois disso, abre em campo SEM sinal, normalmente, pelo mesmo link.
3. No celular: menu do navegador → "Adicionar à tela inicial" → vira ícone VOASEG.
4. Ao publicar uma versão nova, edite a linha `const VERSAO = 'ergocampo-v54'` do
   `sw.js` (ex.: v35) — os aparelhos baixam a atualização sozinhos quando online.
Os DADOS do projeto ficam no aparelho (localStorage) e NÃO são apagados pela
atualização. Rotina recomendada: ⬇ Exportar backup (.json) ao fim de cada dia de campo.
