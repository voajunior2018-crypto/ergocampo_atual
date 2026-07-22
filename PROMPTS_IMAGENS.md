# ErgoCampo — Imagens hero (guia de geração)

O app já está preparado: basta gerar as imagens abaixo, salvá-las na pasta **img/**
do repositório com o nome exato indicado, e os cards do painel ganham o visual
cinematográfico automaticamente. **Sem a imagem, o card mostra o ícone vetorial**
— nada quebra.

## Especificação técnica (importante!)
- Formato: **WebP** (converta em https://squoosh.app — qualidade ~75)
- Tamanho: **800×500 px** (proporção 16:10) para as ferramentas;
  **1050×400 px** (21:8) para varredura.webp, consultor.webp e relatorio.webp
- Peso alvo: **abaixo de 80 KB cada** (12 imagens pesadas deixam o app lento no 4G)
- Sem texto dentro da imagem (letras de IA saem erradas e não traduzem)

## Estilo base (cole antes de cada prompt)
> Cinematic 3D render, dark navy blue background (#0a1420), translucent holographic
> blue human figure with glowing amber-orange joints and biomechanical measurement
> arcs, subtle grid floor reflection, professional ergonomics visualization,
> ultra detailed, no text, no watermark, 16:10

## Prompts por arquivo

**img/varredura.webp** — wide banner: a safety engineer silhouette holding a glowing
holographic clipboard checklist, factory environment blurred behind, blue hologram
UI panels floating

**img/iluminancia.webp** — professional digital lux meter on tripod in a dark office,
beams of white light from ceiling fixtures, light rays visualized

**img/conforto.webp** — split scene: glowing thermometer hologram and sound waves
ripples in the air of an industrial hall

**img/niosh.webp** — worker in squat position lifting a box, glowing amber joints at
knees, hips and lower back, vertical measurement arrows and dashed lift path

**img/kimlhc.webp** — worker walking while carrying a box at waist height, glowing
spine and shoulder joints, distance markers on the floor

**img/kimpp.webp** — worker pushing a loaded industrial cart, leaning forward,
glowing shoulder and elbow joints, motion arrow forward

**img/strain.webp** — x-ray style translucent human hand gripping a tool, glowing
tendons and wrist joints, orange stress highlights

**img/reba.webp** — full-body posture analysis: bent worker with protractor arcs
measuring trunk and knee angles, glowing joint chain

**img/rula.webp** — upper body close-up from behind: flexed arm with angle arcs at
shoulder, elbow and wrist, glowing joint markers

**img/rosa.webp** — modern office workstation at night: ergonomic chair, monitor,
desk lamp, holographic posture overlay on an empty chair

**img/corlett.webp** — frontal standing translucent human body map with orange pain
regions highlighted on lower back and shoulders, concentric pain rings

**img/quadro.webp** — holographic data table floating over a dark desk, magnifier
lens, light measurements

**img/consultor.webp** — wide banner: glowing blue neural network brain hologram
above an open laptop, AI sparkles

**img/relatorio.webp** — wide banner: laptop screen showing dashboard charts and
gauges, dark room, blue-amber palette

## Como publicar
1. Gere as imagens (Midjourney, DALL-E, Ideogram, Leonardo — a sua referência
   parece Midjourney/DALL-E).
2. Converta para WebP no squoosh.app (qualidade 75, redimensione).
3. No GitHub: **Add file → Upload files** → crie a pasta digitando `img/` antes
   do nome → suba as imagens → Commit.
4. Recarregue o app: os cards trocam sozinhos para as imagens.

Dica de consistência: gere todas na MESMA sessão/seed do gerador, repetindo o
estilo base — assim o conjunto sai uniforme como o da sua referência.
