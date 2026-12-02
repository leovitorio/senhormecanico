# Senhor Mecânico

Acompanhamento de serviços para oficinas: a oficina dá entrada no carro e envia ao cliente um link onde ele acompanha cada etapa, sem precisar instalar nada.

**Fluxo:** Check-in (fotos + checklist) → Termo de responsabilidade (assinatura digital) → Orçamento → Aprovação pelo cliente → Execução → Serviços adicionais (aprovação pelo link) → Pronto → Entregue.

## Configuração do Supabase (uma vez)

1. Abra o **SQL Editor** do projeto e execute todo o arquivo [supabase/schema.sql](supabase/schema.sql).
2. (Opcional) Em **Authentication → Sign In / Providers → Email**, desative "Confirm email" para testar mais rápido.
3. (Opcional) Em **Authentication → URL Configuration**, coloque a URL do app (ex.: `http://localhost:5173`) como Site URL.

## Rodar

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # gera a pasta dist/ para publicar (Vercel, Netlify etc.)
```

Ao publicar, configure o servidor para redirecionar todas as rotas para `index.html` (SPA). Na Vercel/Netlify isso já funciona com rewrite `/* → /index.html`.

## Modelagem (schema `public`)

| Tabela | Função |
|---|---|
| `oficinas` | Dados da oficina, termo padrão e contador de nº de OS |
| `membros` | Vínculo do usuário (auth) com a oficina e papel |
| `clientes`, `veiculos` | Cadastro (placa única por oficina) |
| `ordens_servico` | OS com etapa (enum), check-in, termo assinado, totais e marcos de tempo |
| `os_itens` | Serviços/peças do orçamento e adicionais, com status por item |
| `os_fotos` | Fotos do check-in (Storage bucket `senhor_mecanico`) |
| `os_eventos` | Linha do tempo, gerada automaticamente por triggers |

Decisões de performance e segurança:
- **Multi-oficina com RLS**: cada oficina só enxerga os próprios dados; `oficina_id` é preenchido automaticamente.
- **Totais desnormalizados por trigger** (`valor_orcado`, `valor_aprovado`, `adicionais_pendentes`), para listas e painel sem agregações caras.
- **Marcos de tempo** (`aprovado_em`, `iniciado_em`, `finalizado_em`, `entregue_em`) para análises de lead time.
- **Índices compostos** por `(oficina_id, etapa)` e `(oficina_id, created_at)`, e trigram para busca por nome.
- **O cliente não tem acesso às tabelas**: a página pública usa só 3 funções (`os_publica`, `aceitar_termo`, `responder_orcamento`) validadas por um token aleatório de 32 caracteres.
- **Snapshot do termo** na OS no momento do envio, com nome, CPF, assinatura e data/hora do aceite.

## Estrutura

```
src/
  lib/          supabase.js (cliente com schema único), etapas.js, format.js
  context/      Auth e Toast
  components/   UI (Button, Card, Modal...), Stepper, SignaturePad, Galeria, Timeline
  layouts/      AppLayout (sidebar no desktop/tablet, barra inferior no celular)
  pages/        Login, Onboarding, Dashboard, Ordens, NovaOS, OSDetalhe, Clientes, Configuracoes
                Acompanhar (página pública do cliente)
```
