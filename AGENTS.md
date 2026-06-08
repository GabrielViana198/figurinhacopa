# Figurinha GOLD Brasil — Agentes e Estrutura

## Visão Geral
Projeto Next.js para criação de figurinhas GOLD/LENDA do Mundial 2026 com a camisa do Brasil.
Edição especial premium com tema ouro/escuro.

## Tecnologias
- Next.js 16 (App Router)
- TailwindCSS v4
- OpenAI gpt-image-2 (geração de imagens)
- Neon PostgreSQL (banco de dados)
- Vercel Blob (armazenamento de imagens)
- Nodemailer / Resend (envio de email)
- Hotmart (processamento de pagamentos)

## Estrutura de Rotas
- `/` — Hero + Quiz + Resultado
- `/obrigado` — Página pós-pagamento
- `/recuperar` — Busca e recuperação de figurinhas
- `/preview` — Preview de loading
- `/admin` — Dashboard administrativo
- `/privacidade` — Política de privacidade

## APIs
- `POST /api/figurinha` — Gera figurinha GOLD com IA
- `GET /api/recuperar` — Busca figurinha por email/telefone
- `GET /api/pedidos` — Lista pedidos (admin)
- `GET /api/download` — Download de arquivo
- `POST /api/webhook/hotmart` — Webhook de pagamento
- `GET /api/setup-db` — Configura banco de dados
- `GET /api/admin/pedidos` — Pedidos admin com paginação
- `POST /api/admin/resend` — Reenvio de email
- `POST /api/admin/whats-ok` — Marca WhatsApp enviado

## Banco de Dados
Tabela principal: `pedidos`
Colunas: id, nome, data_nascimento, clube, jogador_favorito, peso_estimado, altura_estimada,
dados_editados, sticker_id, sticker_url, preview_url, pdf_url, email, telefone, status,
created_at, paid_at, delivered_at

Status: `pendente` → `pago` → `entregado`

## Configuração
Copiar `.env.example` para `.env.local` e preencher as variáveis.
Executar `/api/setup-db` para criar as tabelas.

## Imagens Necessárias (public/)
- `sticker-ouro-1.png` — Exemplo de figurinha GOLD 1
- `sticker-ouro-2.png` — Exemplo de figurinha GOLD 2
- `sticker-ouro-3.png` — Exemplo de figurinha GOLD 3
- `modelo-figurita.png` — Template Panini para IA
- `sorteio-figurinha-ouro.png` — Imagem do sorteio na tela de loading
- `loading-sticker.gif` — GIF de loading (opcional)
- `fonts/` — Copiar da pasta fonts de outro projeto

## Tema Visual
- Background: `#1A1000` (escuro quente)
- Foreground: `#FFFFFF`
- Ouro principal: `#D4AF37`
- Ouro brilhante: `#FFD700`
- Ouro hover: `#B8960C`
- Verde Brasil: `#009C3B`
