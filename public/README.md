# Public Assets — Figurinha GOLD Brasil

Coloque os seguintes arquivos nesta pasta antes de fazer deploy:

## Imagens obrigatórias
- `sticker-ouro-1.png` — Exemplo de figurinha GOLD (lado esquerdo no Hero)
- `sticker-ouro-2.png` — Exemplo de figurinha GOLD (centro no Hero)
- `sticker-ouro-3.png` — Exemplo de figurinha GOLD (lado direito no Hero)
- `modelo-figurita.png` — Template Panini usado pela IA para gerar as figurinhas
- `sorteio-figurinha-ouro.png` — Imagem exibida na tela de loading longo (sorteio)

## Imagens opcionais
- `loading-sticker.gif` — GIF animado para a tela de preview
- `favicon.ico` — Ícone do site

## Fontes (pasta fonts/)
Copiar a pasta `fonts/` de outro projeto que já tenha as fontes:
- `fonts/CBFHomeAway2026.ttf` — Fonte CBF para títulos
- `fonts/papernotes/` — Pasta com arquivos da fonte Papernotes (woff2, woff, ttf)

## Nota
Os arquivos PNG/JPG/GIF não são versionados no git.
Faça upload manual para a pasta public/ antes do build ou configure como assets estáticos no Vercel.
