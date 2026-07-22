# ErgoCampo — Imagens angulares (kit de geração · RULA e REBA)

O RULA e o REBA agora selecionam por imagem, no estilo Ergonizar: cada faixa de
ângulo pode ter sua figura. A ferramenta procura o arquivo pelo nome exato —
**se a imagem existir, o botão vira um card visual; se não existir, continua em
texto.** Você pode gerar aos poucos, na ordem que quiser.

Sua **Prancha Angular VOASEG** já está no app como consulta rápida (botão
"📐 Prancha angular" no topo do RULA e do REBA). As imagens abaixo são as
versões POR OPÇÃO, uma figura por faixa de ângulo.

## Especificação técnica
- Pasta e nome EXATOS (ex.: `img/rula/upper2.webp`)
- WebP · **440×440 px (quadrada)** · qualidade ~78 no squoosh.app · alvo < 30 KB
- **SEM texto nem números dentro da imagem** (os graus já aparecem no botão;
  texto gerado por IA sai errado)

## Estilo base (cole antes de cada prompt)
> Realistic 3D human mannequin in dark gray athletic clothing, clean white
> background, translucent blue angle wedge with dashed neutral reference line,
> professional ergonomics assessment illustration, side view, no text, no
> numbers, no watermark, square format

---

## RULA — pasta img/rula/

**Braço (vista lateral, ângulo ombro→cotovelo em relação ao tronco):**
- `upper1.webp` — arm hanging close to the torso, within 20 degrees of neutral, small blue wedge at the shoulder
- `upper2.webp` — arm raised forward about 30–40 degrees, blue wedge at the shoulder
- `upper3.webp` — arm raised forward about 70 degrees (hand near chest height), wide blue wedge
- `upper4.webp` — arm raised above shoulder level, higher than 90 degrees, large blue wedge

**Antebraço (ângulo do cotovelo):**
- `lower1.webp` — elbow bent about 90 degrees, forearm horizontal, blue wedge at the elbow
- `lower2.webp` — two faded poses side by side: forearm almost straight down AND hand near the shoulder, blue wedges at the elbow

**Punho (vista lateral da mão/antebraço, close-up):**
- `wrist1.webp` — close-up hand and forearm perfectly straight, neutral wrist, thin blue line
- `wrist2.webp` — close-up wrist slightly bent about 10–15 degrees, small blue wedge
- `wrist3.webp` — close-up wrist strongly bent beyond 15 degrees, wide blue wedge

**Giro do punho (pronação/supinação, close-up):**
- `twist1.webp` — close-up forearm mid-rotation, palm facing sideways, small blue rotation arrow around the wrist
- `twist2.webp` — close-up forearm at the end of rotation, palm fully up or fully down, strong blue rotation arrow

**Pescoço (vista lateral, cabeça/pescoço):**
- `neck1.webp` — head upright, neck flexed only slightly (up to 10 degrees), small blue wedge at the neck
- `neck2.webp` — head tilted forward about 15 degrees, blue wedge at the neck
- `neck3.webp` — head tilted forward beyond 20 degrees, looking down at hands, wide blue wedge
- `neck4.webp` — head tilted backward, looking upward (neck in extension), blue wedge behind the neck

**Tronco (vista lateral):**
- `trunk1.webp` — person sitting fully upright, back supported by chair backrest, thin blue neutral line
- `trunk2.webp` — trunk leaning forward slightly, about 10–15 degrees, small blue wedge at the hip
- `trunk3.webp` — trunk leaning forward about 40 degrees, blue wedge at the hip
- `trunk4.webp` — trunk bent forward beyond 60 degrees, deep forward bend, large blue wedge

**Pernas / apoio:**
- `legs1.webp` — person standing with both feet flat and balanced, weight evenly distributed, small blue ground line
- `legs2.webp` — person standing on one foot with the other heel lifted, unbalanced posture, blue marker at the feet

*(A sua prancha já cobre bem: punho ±15/>15, torção do tronco, inclinação
lateral e rotação da cabeça — os ajustes de +1 continuam como caixas de texto,
não precisam de imagem.)*

---

## REBA — pasta img/reba/
Mesmo estilo. O REBA usa faixas diferentes em alguns segmentos:

- `trunk1.webp` — trunk perfectly upright, neutral, thin blue line
- `trunk2.webp` — trunk slightly flexed about 10–15 degrees, small blue wedge
- `trunk3.webp` — trunk flexed about 40 degrees, blue wedge
- `trunk4.webp` — trunk flexed beyond 60 degrees, deep bend, large blue wedge
- `neck1.webp` — head slightly forward up to 20 degrees, small blue wedge
- `neck2.webp` — head strongly forward beyond 20 degrees OR tilted back, wide blue wedge
- `legs1.webp` — standing on both legs, weight even, knees straight, blue ground line
- `legs2.webp` — standing on one leg OR unstable posture, blue marker at the feet
- `upper1.webp` — arm close to torso within 20 degrees, small blue wedge at the shoulder
- `upper2.webp` — arm raised about 30–40 degrees forward, blue wedge
- `upper3.webp` — arm raised about 70 degrees, wide blue wedge
- `upper4.webp` — arm above shoulder height beyond 90 degrees, large blue wedge
- `lower1.webp` — elbow bent about 90 degrees, forearm horizontal, blue wedge at the elbow
- `lower2.webp` — forearm almost straight OR hand near shoulder, blue wedge at the elbow
- `wrist1.webp` — close-up wrist near neutral, up to 15 degrees, thin blue wedge
- `wrist2.webp` — close-up wrist bent beyond 15 degrees, wide blue wedge
- `coupling1.webp` — close-up hand with a comfortable full-grip handle, good coupling, subtle blue highlight
- `coupling2.webp` — close-up hand gripping an object awkwardly with fingertips, poor coupling, subtle blue highlight

*(load/força e os checkboxes de ajuste seguem em texto.)*

---

## Dica de consistência
Gere tudo na mesma sessão do gerador, repetindo o estilo base — e gere primeiro
o `upper1`–`upper4` do RULA para validar o visual antes de fazer o resto.

## Publicar
Suba os arquivos nas pastas `img/rula/` e `img/reba/` do repositório
(Add file → Upload files; para criar a pasta pelo site, digite `img/rula/` antes
do nome do arquivo). Recarregue o app: os botões que tiverem imagem viram cards.
