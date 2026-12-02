-- =====================================================================
--  SENHOR MECÂNICO — Modelagem de dados (schema public)
--  Execute este arquivo inteiro no SQL Editor do Supabase.
-- =====================================================================

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------
--  Tipos enumerados (ocupam 4 bytes, garantem integridade e são rápidos
--  para agrupar em análises)
-- ---------------------------------------------------------------------
do $$ begin
  create type public.etapa_os as enum (
    'checkin',               -- veículo recebido, check-in em andamento
    'aguardando_termo',      -- termo enviado ao cliente
    'orcamento',             -- oficina elaborando orçamento
    'aguardando_aprovacao',  -- orçamento enviado ao cliente
    'aprovado',              -- cliente aprovou (total ou parcial)
    'em_execucao',           -- serviço iniciado
    'finalizado',            -- pronto para retirada
    'entregue',              -- veículo entregue
    'cancelado'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.tipo_item   as enum ('servico', 'peca');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.status_item as enum ('pendente', 'aprovado', 'recusado');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.autor_evento as enum ('oficina', 'cliente', 'sistema');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.papel_membro as enum ('dono', 'atendente', 'mecanico');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
--  Tabelas
-- ---------------------------------------------------------------------
create table if not exists public.oficinas (
  id            uuid primary key default gen_random_uuid(),
  nome          text not null check (length(trim(nome)) > 1),
  email         text,
  logo_url      text,
  termo_padrao  text not null default
'Declaro que entreguei o veículo acima identificado nas condições registradas no check-in desta ordem de serviço, incluindo as avarias, objetos e níveis apontados.

1. A oficina se responsabiliza pela guarda do veículo durante o período em que estiver sob seus cuidados.
2. Objetos de valor não declarados no check-in não são de responsabilidade da oficina.
3. Nenhum serviço será executado sem a minha aprovação prévia do orçamento por este canal.
4. Serviços adicionais identificados durante a execução serão enviados para minha aprovação antes de serem realizados.
5. Peças substituídas ficarão à disposição por até 7 dias após a entrega.
6. Após a comunicação de conclusão, o veículo deverá ser retirado em até 3 dias úteis.',
  created_at    timestamptz not null default now()
);

-- Itens do checklist de entrada, personalizáveis por oficina (uma linha por item).
-- Cada OS guarda o resultado em ordens_servico.checklist (cópia no momento do check-in).
create table if not exists public.checklist_itens (
  id          uuid primary key default gen_random_uuid(),
  oficina_id  uuid not null references public.oficinas(id) on delete cascade,
  nome        text not null check (length(trim(nome)) > 1),
  ordem       smallint not null default 0,
  created_at  timestamptz not null default now(),
  unique (oficina_id, nome)
);
create index if not exists checklist_itens_oficina_idx on public.checklist_itens (oficina_id, ordem);

-- Lista inicial de toda oficina nova.
create or replace function public.checklist_padrao()
returns text[] language sql immutable set search_path = '' as $$
  select array['Lataria', 'Pintura', 'Para-brisa e vidros', 'Faróis e lanternas', 'Retrovisores',
               'Pneus', 'Rodas e calotas', 'Estepe', 'Macaco e chave de roda', 'Triângulo',
               'Tapetes', 'Bancos e estofados', 'Som / multimídia', 'Luzes do painel']
$$;

-- Atualização de bancos da versão anterior: a coluna oficinas.checklist_itens (text[])
-- vira linhas na tabela, mantendo a ordem; depois a coluna é removida.
do $$ begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'oficinas' and column_name = 'checklist_itens') then
    execute $q$
      insert into public.checklist_itens (oficina_id, nome, ordem)
      select o.id, trim(x.nome), x.ord
        from public.oficinas o
        cross join lateral unnest(o.checklist_itens) with ordinality as x(nome, ord)
       where length(trim(x.nome)) > 1
      on conflict (oficina_id, nome) do nothing
    $q$;
    alter table public.oficinas drop column checklist_itens;
  end if;
end $$;

-- Filiais (unidades) da oficina. Toda oficina tem ao menos uma ("Matriz").
-- Endereço estruturado preenchido pelo CEP; "endereco" guarda a linha montada,
-- que é a exibida para o cliente.
create table if not exists public.filiais (
  id          uuid primary key default gen_random_uuid(),
  oficina_id  uuid not null references public.oficinas(id) on delete cascade,
  nome        text not null check (length(trim(nome)) > 1),
  cnpj        text,
  telefone    text,
  cep         text check (cep ~ '^\d{5}-?\d{3}$'),
  logradouro  text,
  numero      text,
  complemento text,
  bairro      text,
  cidade      text,
  uf          char(2) check (uf ~ '^[A-Z]{2}$'),
  endereco    text,
  seq_os      integer not null default 0,     -- contador de nº de OS por filial
  created_at  timestamptz not null default now(),
  unique (oficina_id, nome)
);
create index if not exists filiais_oficina_idx on public.filiais (oficina_id, created_at);

-- Atualização de bancos criados antes das filiais: cada oficina ganha a filial
-- "Matriz" com o telefone, CNPJ, endereço e contador de OS que estavam na oficina.
do $$
declare tem_endereco boolean;
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'oficinas' and column_name = 'seq_os') then
    select exists (select 1 from information_schema.columns
                    where table_schema = 'public' and table_name = 'oficinas' and column_name = 'cep')
      into tem_endereco;
    if tem_endereco then
      execute $q$
        insert into public.filiais (oficina_id, nome, telefone, cnpj, endereco, seq_os,
                                    cep, logradouro, numero, complemento, bairro, cidade, uf, created_at)
        select o.id, 'Matriz', o.telefone, o.cnpj, o.endereco, o.seq_os,
               o.cep, o.logradouro, o.numero, o.complemento, o.bairro, o.cidade, o.uf, o.created_at
          from public.oficinas o
         where not exists (select 1 from public.filiais f where f.oficina_id = o.id)
      $q$;
    else
      execute $q$
        insert into public.filiais (oficina_id, nome, telefone, cnpj, endereco, seq_os, created_at)
        select o.id, 'Matriz', o.telefone, o.cnpj, o.endereco, o.seq_os, o.created_at
          from public.oficinas o
         where not exists (select 1 from public.filiais f where f.oficina_id = o.id)
      $q$;
    end if;
  end if;
end $$;

-- Telefone, CNPJ, endereço e numeração de OS pertencem a cada filial.
alter table public.oficinas
  drop column if exists telefone,   drop column if exists cnpj,
  drop column if exists endereco,   drop column if exists seq_os,
  drop column if exists cep,        drop column if exists logradouro,
  drop column if exists numero,     drop column if exists complemento,
  drop column if exists bairro,     drop column if exists cidade,
  drop column if exists uf;

-- filial_id nulo = acesso a todas as filiais (dono)
create table if not exists public.membros (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  oficina_id  uuid not null references public.oficinas(id) on delete cascade,
  filial_id   uuid references public.filiais(id) on delete set null,
  nome        text,
  papel       public.papel_membro not null default 'atendente',
  created_at  timestamptz not null default now()
);
alter table public.membros
  add column if not exists filial_id uuid references public.filiais(id) on delete set null;
alter table public.membros add column if not exists email text;  -- e-mail da conta (para a tela de equipe)
create index if not exists membros_oficina_idx on public.membros (oficina_id);

-- Função usada nas políticas RLS e como DEFAULT de oficina_id.
create or replace function public.oficina_do_usuario()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select oficina_id from public.membros where user_id = auth.uid()
$$;

create or replace function public.e_dono()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.membros where user_id = auth.uid() and papel = 'dono')
$$;

-- Filiais que o usuário pode ver: dono vê todas; equipe só a sua.
create or replace function public.filiais_do_usuario()
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select f.id
    from public.filiais f
    join public.membros m on m.oficina_id = f.oficina_id
   where m.user_id = auth.uid()
     and (m.papel = 'dono' or m.filial_id = f.id)
$$;

-- Filial usada por padrão ao abrir uma OS: a do funcionário, ou a primeira da oficina.
create or replace function public.filial_padrao()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select coalesce(m.filial_id,
                  (select f.id from public.filiais f
                    where f.oficina_id = m.oficina_id order by f.created_at limit 1))
    from public.membros m where m.user_id = auth.uid()
$$;

-- Membros já existentes: preenche o e-mail a partir da conta.
update public.membros m set email = u.email
  from auth.users u where u.id = m.user_id and m.email is null;

-- ---------------------------------------------------------------------
--  Equipe: mecânicos e atendentes de cada filial.
--  • Todos são cadastrados pelo dono (com ou sem conta no app).
--  • Quem vai usar o app recebe um convite e entra com a própria conta (mesmo
--    e-mail); ao aceitar, user_id é preenchido e o acesso é criado em membros.
--  • Quem não tem celular/conta fica cadastrado sem acesso (user_id nulo).
-- ---------------------------------------------------------------------
create table if not exists public.equipe (
  id          uuid primary key default gen_random_uuid(),
  oficina_id  uuid not null default public.oficina_do_usuario()
              references public.oficinas(id) on delete cascade,
  filial_id   uuid not null references public.filiais(id) on delete restrict,
  nome        text not null check (length(trim(nome)) > 1),
  papel       public.papel_membro not null default 'mecanico' check (papel <> 'dono'),
  telefone    text,
  email       text,
  user_id     uuid unique references auth.users(id) on delete set null,  -- conta vinculada (quando tem acesso)
  created_at  timestamptz not null default now()
);
create index if not exists equipe_oficina_idx on public.equipe (oficina_id, filial_id);

-- Membros com acesso que ainda não estão na equipe (bancos anteriores): cadastra.
insert into public.equipe (oficina_id, filial_id, nome, papel, email, user_id)
select m.oficina_id,
       coalesce(m.filial_id, (select f.id from public.filiais f where f.oficina_id = m.oficina_id order by f.created_at limit 1)),
       coalesce(nullif(trim(m.nome), ''), split_part(coalesce(m.email, 'membro'), '@', 1)),
       m.papel, m.email, m.user_id
  from public.membros m
 where m.papel <> 'dono'
   and not exists (select 1 from public.equipe e where e.user_id = m.user_id)
   and exists (select 1 from public.filiais f where f.oficina_id = m.oficina_id);

-- Convites para usar o app (ligados a um cadastro da equipe).
create table if not exists public.convites (
  id          uuid primary key default gen_random_uuid(),
  oficina_id  uuid not null default public.oficina_do_usuario()
              references public.oficinas(id) on delete cascade,
  filial_id   uuid not null references public.filiais(id) on delete cascade,
  email       text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  nome        text,
  papel       public.papel_membro not null default 'mecanico' check (papel <> 'dono'),
  token       text not null unique default replace(gen_random_uuid()::text, '-', ''),
  status      text not null default 'pendente' check (status in ('pendente', 'aceito', 'cancelado')),
  equipe_id   uuid references public.equipe(id) on delete cascade,  -- cadastro da pessoa na equipe
  criado_por  uuid default auth.uid() references auth.users(id) on delete set null,
  aceito_em   timestamptz,
  created_at  timestamptz not null default now()
);
alter table public.convites add column if not exists equipe_id uuid references public.equipe(id) on delete cascade;
create index if not exists convites_oficina_idx on public.convites (oficina_id, created_at desc);
create index if not exists convites_email_idx on public.convites (lower(email)) where status = 'pendente';
-- um convite pendente por e-mail em cada oficina
create unique index if not exists convites_pendente_unico on public.convites (oficina_id, lower(email)) where status = 'pendente';

create table if not exists public.clientes (
  id          uuid primary key default gen_random_uuid(),
  oficina_id  uuid not null default public.oficina_do_usuario()
              references public.oficinas(id) on delete cascade,
  nome        text not null check (length(trim(nome)) > 1),
  telefone    text,
  email       text,
  documento   text,           -- CPF / CNPJ
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists clientes_oficina_idx   on public.clientes (oficina_id, created_at desc);
create index if not exists clientes_nome_trgm_idx on public.clientes using gin (nome extensions.gin_trgm_ops);
create index if not exists clientes_tel_idx       on public.clientes (oficina_id, telefone);

create table if not exists public.veiculos (
  id          uuid primary key default gen_random_uuid(),
  oficina_id  uuid not null default public.oficina_do_usuario()
              references public.oficinas(id) on delete cascade,
  cliente_id  uuid not null references public.clientes(id) on delete cascade,
  placa       text not null check (placa ~ '^[A-Z0-9]{7}$'),
  marca       text,
  modelo      text,
  ano         smallint check (ano between 1900 and 2100),
  cor         text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (oficina_id, placa)
);
create index if not exists veiculos_cliente_idx on public.veiculos (cliente_id);

-- ---------------------------------------------------------------------
--  Referência: marcas e modelos de veículos (listas suspensas do cadastro)
--  Tabelas globais, iguais para todas as oficinas, alimentadas à parte (sem seed).
--  Veículos guardam o nome em texto, então marcas/modelos fora da lista
--  continuam aceitos.
-- ---------------------------------------------------------------------
create table if not exists public.marcas (
  id    smallint generated always as identity primary key,
  nome  text not null unique
);
create table if not exists public.modelos (
  id        integer generated always as identity primary key,
  marca_id  smallint not null references public.marcas(id) on delete cascade,
  nome      text not null,
  unique (marca_id, nome)
);


create table if not exists public.ordens_servico (
  id                  uuid primary key default gen_random_uuid(),
  oficina_id          uuid not null default public.oficina_do_usuario()
                      references public.oficinas(id) on delete cascade,
  filial_id           uuid not null default public.filial_padrao()
                      references public.filiais(id),
  numero              integer not null,           -- sequencial por filial
  token_publico       text not null default replace(gen_random_uuid()::text, '-', ''),
  cliente_id          uuid not null references public.clientes(id),
  veiculo_id          uuid not null references public.veiculos(id),
  etapa               public.etapa_os not null default 'checkin',

  -- check-in
  km_entrada          integer check (km_entrada >= 0),
  combustivel         smallint check (combustivel between 0 and 100),
  checklist           jsonb not null default '{}'::jsonb,
  relato_cliente      text,
  relato_audio        text,           -- caminho do áudio do relato no bucket (opcional)
  observacoes         text,
  previsao_orcamento  timestamptz,    -- quando a oficina promete retornar com o orçamento
  previsao_entrega    date,           -- definida depois da aprovação

  -- termo (snapshot do texto no momento do envio = valor jurídico)
  termo_texto         text,
  termo_aceito_em     timestamptz,
  termo_aceito_nome   text,
  termo_documento     text,
  termo_assinatura    text,           -- PNG em data URL

  -- totais desnormalizados (mantidos por trigger) => dashboards rápidos
  valor_orcado          numeric(12,2) not null default 0,
  valor_aprovado        numeric(12,2) not null default 0,
  adicionais_pendentes  smallint      not null default 0,

  -- orçamento informado/anexado (sistema próprio da oficina): substitui a soma dos itens
  valor_informado         numeric(12,2) check (valor_informado >= 0),
  orcamento_resposta      text check (orcamento_resposta in ('aprovado', 'recusado')),
  orcamento_respondido_em timestamptz,

  -- marcos de tempo => análise de lead time
  orcamento_enviado_em  timestamptz,
  aprovado_em           timestamptz,
  iniciado_em           timestamptz,
  finalizado_em         timestamptz,
  entregue_em           timestamptz,
  cancelado_em          timestamptz,

  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (filial_id, numero),
  unique (token_publico)
);
-- Atualização de bancos criados antes das filiais: OS existentes vão para a
-- primeira filial da oficina e a numeração passa a ser única por filial.
alter table public.ordens_servico add column if not exists filial_id uuid references public.filiais(id);
alter table public.ordens_servico add column if not exists previsao_orcamento timestamptz;
alter table public.ordens_servico add column if not exists relato_audio text;
alter table public.ordens_servico
  add column if not exists valor_informado numeric(12,2) check (valor_informado >= 0),
  add column if not exists orcamento_resposta text check (orcamento_resposta in ('aprovado', 'recusado')),
  add column if not exists orcamento_respondido_em timestamptz;
update public.ordens_servico o
   set filial_id = (select f.id from public.filiais f
                     where f.oficina_id = o.oficina_id order by f.created_at limit 1)
 where o.filial_id is null;
alter table public.ordens_servico
  alter column filial_id set default public.filial_padrao(),
  alter column filial_id set not null,
  drop constraint if exists ordens_servico_oficina_id_numero_key;
do $$ begin
  if not exists (select 1 from pg_constraint
                  where conrelid = 'public.ordens_servico'::regclass
                    and conname = 'ordens_servico_filial_id_numero_key') then
    alter table public.ordens_servico
      add constraint ordens_servico_filial_id_numero_key unique (filial_id, numero);
  end if;
end $$;

create index if not exists os_oficina_etapa_idx   on public.ordens_servico (oficina_id, etapa);
create index if not exists os_oficina_criada_idx  on public.ordens_servico (oficina_id, created_at desc);
create index if not exists os_filial_etapa_idx    on public.ordens_servico (filial_id, etapa);
create index if not exists os_filial_criada_idx   on public.ordens_servico (filial_id, created_at desc);
create index if not exists os_oficina_entrega_idx on public.ordens_servico (oficina_id, entregue_em) where entregue_em is not null;
create index if not exists os_cliente_idx         on public.ordens_servico (cliente_id);
create index if not exists os_veiculo_idx         on public.ordens_servico (veiculo_id);

create table if not exists public.os_itens (
  id              uuid primary key default gen_random_uuid(),
  oficina_id      uuid not null default public.oficina_do_usuario()
                  references public.oficinas(id) on delete cascade,
  os_id           uuid not null references public.ordens_servico(id) on delete cascade,
  tipo            public.tipo_item not null default 'servico',
  descricao       text not null check (length(trim(descricao)) > 1),
  quantidade      numeric(10,2) not null default 1 check (quantidade > 0),
  valor_unitario  numeric(12,2) not null default 0 check (valor_unitario >= 0),
  subtotal        numeric(12,2) generated always as (round(quantidade * valor_unitario, 2)) stored,
  adicional       boolean not null default false,   -- incluído durante a execução
  status          public.status_item not null default 'pendente',
  respondido_em   timestamptz,
  created_at      timestamptz not null default now()
);
create index if not exists os_itens_os_idx      on public.os_itens (os_id);
create index if not exists os_itens_oficina_idx on public.os_itens (oficina_id, created_at desc);

-- Fotos e vídeos da OS (check-in e execução). "item" liga a mídia a um item do checklist.
create table if not exists public.os_fotos (
  id          uuid primary key default gen_random_uuid(),
  oficina_id  uuid not null default public.oficina_do_usuario()
              references public.oficinas(id) on delete cascade,
  os_id       uuid not null references public.ordens_servico(id) on delete cascade,
  caminho     text not null,     -- caminho no bucket "senhor_mecanico"
  tipo        text not null default 'foto' check (tipo in ('foto', 'video')),
  item        text,              -- item do checklist (ex.: "Lataria"), quando houver
  legenda     text,
  created_at  timestamptz not null default now()
);
alter table public.os_fotos
  add column if not exists tipo text not null default 'foto' check (tipo in ('foto', 'video')),
  add column if not exists item text;
create index if not exists os_fotos_os_idx on public.os_fotos (os_id);

-- Arquivos do orçamento (PDF, planilhas, CSV, imagens/fotos da tela) para o cliente consultar e aprovar.
create table if not exists public.os_anexos (
  id          uuid primary key default gen_random_uuid(),
  oficina_id  uuid not null default public.oficina_do_usuario()
              references public.oficinas(id) on delete cascade,
  os_id       uuid not null references public.ordens_servico(id) on delete cascade,
  caminho     text not null,     -- caminho no bucket "senhor_mecanico"
  nome        text not null,     -- nome original do arquivo
  tipo_mime   text,
  tamanho     integer,           -- bytes
  created_at  timestamptz not null default now()
);
create index if not exists os_anexos_os_idx on public.os_anexos (os_id, created_at);

create table if not exists public.os_eventos (
  id          bigint generated always as identity primary key,
  oficina_id  uuid not null references public.oficinas(id) on delete cascade,
  os_id       uuid not null references public.ordens_servico(id) on delete cascade,
  tipo        text not null,
  titulo      text not null,
  descricao   text,
  autor       public.autor_evento not null default 'oficina',
  created_at  timestamptz not null default now()
);
create index if not exists os_eventos_os_idx on public.os_eventos (os_id, created_at);
create index if not exists os_eventos_oficina_idx on public.os_eventos (oficina_id, created_at desc);

-- ---------------------------------------------------------------------
--  Funções e triggers
-- ---------------------------------------------------------------------
create or replace function public.tg_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

drop trigger if exists clientes_updated on public.clientes;
create trigger clientes_updated before update on public.clientes
  for each row execute function public.tg_updated_at();
drop trigger if exists veiculos_updated on public.veiculos;
create trigger veiculos_updated before update on public.veiculos
  for each row execute function public.tg_updated_at();

create or replace function public.etapa_titulo(e public.etapa_os)
returns text language sql immutable set search_path = '' as $$
  select case e
    when 'checkin'              then 'Check-in de entrada iniciado'
    when 'aguardando_termo'     then 'Termo de responsabilidade enviado'
    when 'orcamento'            then 'Orçamento em elaboração'
    when 'aguardando_aprovacao' then 'Orçamento enviado para aprovação'
    when 'aprovado'             then 'Orçamento aprovado'
    when 'em_execucao'          then 'Serviço iniciado'
    when 'finalizado'           then 'Serviço concluído — pronto para retirada'
    when 'entregue'             then 'Veículo entregue'
    when 'cancelado'            then 'Ordem de serviço cancelada'
  end
$$;

-- Normaliza placa
create or replace function public.tg_veiculo_placa()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.placa := upper(regexp_replace(new.placa, '[^A-Za-z0-9]', '', 'g'));
  return new;
end $$;
drop trigger if exists veiculos_placa on public.veiculos;
create trigger veiculos_placa before insert or update of placa on public.veiculos
  for each row execute function public.tg_veiculo_placa();

-- Numeração sequencial por filial (sem buracos de concorrência: lock da linha)
-- e garante que a filial pertence à oficina da OS.
create or replace function public.tg_os_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.filiais set seq_os = seq_os + 1
   where id = new.filial_id and oficina_id = new.oficina_id
  returning seq_os into new.numero;
  if new.numero is null then raise exception 'Filial inválida para esta oficina'; end if;
  return new;
end $$;
drop trigger if exists os_before_insert on public.ordens_servico;
create trigger os_before_insert before insert on public.ordens_servico
  for each row execute function public.tg_os_before_insert();

-- Marcos de tempo + snapshot do termo
create or replace function public.tg_os_before_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if new.etapa is distinct from old.etapa then
    case new.etapa
      when 'aguardando_termo' then
        if new.termo_texto is null then
          select o.termo_padrao into new.termo_texto
            from public.oficinas o where o.id = new.oficina_id;
        end if;
      when 'aguardando_aprovacao' then
        new.orcamento_enviado_em := now();
        -- novo envio: zera a resposta anterior do orçamento informado
        new.orcamento_resposta := null;
        new.orcamento_respondido_em := null;
      when 'aprovado'    then new.aprovado_em   := coalesce(new.aprovado_em, now());
      when 'em_execucao' then new.iniciado_em   := coalesce(new.iniciado_em, now());
      when 'finalizado'  then new.finalizado_em := now();
      when 'entregue'    then new.entregue_em   := now();
      when 'cancelado'   then new.cancelado_em  := now();
      else null;
    end case;
  end if;
  return new;
end $$;
drop trigger if exists os_before_update on public.ordens_servico;
create trigger os_before_update before update on public.ordens_servico
  for each row execute function public.tg_os_before_update();

-- Linha do tempo automática
create or replace function public.tg_os_evento()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_autor public.autor_evento :=
  coalesce(nullif(current_setting('senhor_mecanico.autor', true), ''), 'oficina')::public.autor_evento;
begin
  if tg_op = 'INSERT' then
    insert into public.os_eventos (oficina_id, os_id, tipo, titulo, autor)
    values (new.oficina_id, new.id, 'etapa', 'Veículo recebido na oficina', 'oficina');
  elsif new.etapa is distinct from old.etapa then
    insert into public.os_eventos (oficina_id, os_id, tipo, titulo, autor)
    values (new.oficina_id, new.id, 'etapa', public.etapa_titulo(new.etapa), v_autor);
  end if;
  return null;
end $$;
drop trigger if exists os_evento on public.ordens_servico;
create trigger os_evento after insert or update of etapa on public.ordens_servico
  for each row execute function public.tg_os_evento();

-- Recalcula os totais da OS.
--  • Orçamento por itens: soma dos itens (recusados fora do orçado; aprovado = itens aprovados).
--  • Orçamento informado (valor_informado preenchido, ex.: anexo de outro sistema):
--      orçado   = valor informado + adicionais não recusados
--      aprovado = valor informado (se o cliente aprovou) + adicionais aprovados
--    Itens que não são adicionais são ignorados nesse modo.
create or replace function public.recalcular_totais(p_os uuid)
returns void language sql security definer set search_path = '' as $$
  update public.ordens_servico o set
    valor_orcado = case when o.valor_informado is null then t.orcado
                        else o.valor_informado + t.adic_orcado end,
    valor_aprovado = case when o.valor_informado is null then t.aprovado
                          else (case when o.orcamento_resposta = 'aprovado' then o.valor_informado else 0 end)
                               + t.adic_aprovado end,
    adicionais_pendentes = t.pend
  from (
    select coalesce(sum(subtotal) filter (where status <> 'recusado'), 0)                 as orcado,
           coalesce(sum(subtotal) filter (where status = 'aprovado'), 0)                  as aprovado,
           coalesce(sum(subtotal) filter (where adicional and status <> 'recusado'), 0)   as adic_orcado,
           coalesce(sum(subtotal) filter (where adicional and status = 'aprovado'), 0)    as adic_aprovado,
           count(*) filter (where adicional and status = 'pendente')::smallint            as pend
      from public.os_itens where os_id = p_os
  ) t
  where o.id = p_os
$$;

-- Valor informado ou resposta do cliente mudaram: recalcula.
create or replace function public.tg_os_totais()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.recalcular_totais(new.id);
  return null;
end $$;
drop trigger if exists os_totais on public.ordens_servico;
create trigger os_totais after update of valor_informado, orcamento_resposta on public.ordens_servico
  for each row execute function public.tg_os_totais();

-- Recalcula totais da OS sempre que itens mudam
create or replace function public.tg_itens_totais()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_os uuid := coalesce(new.os_id, old.os_id);
begin
  perform public.recalcular_totais(v_os);

  if tg_op = 'INSERT' and new.adicional then
    insert into public.os_eventos (oficina_id, os_id, tipo, titulo, descricao, autor)
    values (new.oficina_id, new.os_id, 'adicional', 'Serviço adicional aguardando aprovação',
            new.descricao, 'oficina');
  end if;
  return null;
end $$;
drop trigger if exists itens_totais on public.os_itens;
create trigger itens_totais after insert or update or delete on public.os_itens
  for each row execute function public.tg_itens_totais();

-- ---------------------------------------------------------------------
--  RPCs — oficina
-- ---------------------------------------------------------------------
drop function if exists public.criar_oficina(text, text, text, text, text);
create or replace function public.criar_oficina(
  p_nome text, p_telefone text default null, p_cnpj text default null,
  p_endereco text default null, p_nome_usuario text default null,
  p_cep text default null, p_logradouro text default null, p_numero text default null,
  p_complemento text default null, p_bairro text default null,
  p_cidade text default null, p_uf text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Não autenticado'; end if;
  if exists (select 1 from public.membros where user_id = auth.uid()) then
    raise exception 'Usuário já vinculado a uma oficina';
  end if;
  insert into public.oficinas (nome, email)
  values (p_nome, (select email from auth.users where id = auth.uid()))
  returning id into v_id;
  -- primeira filial: Matriz, com o endereço informado no cadastro
  insert into public.filiais (oficina_id, nome, telefone, cnpj, endereco,
                              cep, logradouro, numero, complemento, bairro, cidade, uf)
  values (v_id, 'Matriz', p_telefone, p_cnpj, p_endereco,
          p_cep, p_logradouro, p_numero, p_complemento, p_bairro, p_cidade, upper(p_uf));
  -- dono: filial_id nulo = acesso a todas
  insert into public.membros (user_id, oficina_id, nome, papel, email)
  values (auth.uid(), v_id, p_nome_usuario, 'dono', (select email from auth.users where id = auth.uid()));
  -- checklist inicial
  insert into public.checklist_itens (oficina_id, nome, ordem)
  select v_id, x.nome, x.ord from unnest(public.checklist_padrao()) with ordinality as x(nome, ord);
  return v_id;
end $$;

-- ---------------------------------------------------------------------
--  RPCs — equipe (convites)
-- ---------------------------------------------------------------------
-- Dados do convite para a tela do link (pode ser vista antes do login).
create or replace function public.convite_info(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'email', c.email, 'nome', c.nome, 'papel', c.papel, 'status', c.status,
    'oficina', o.nome, 'logo_url', o.logo_url, 'filial', f.nome)
  from public.convites c
  join public.oficinas o on o.id = c.oficina_id
  join public.filiais f on f.id = c.filial_id
  where c.token = p_token
$$;

-- Convites pendentes para o e-mail da conta logada.
create or replace function public.meus_convites()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'token', c.token, 'nome', c.nome, 'papel', c.papel,
           'oficina', o.nome, 'logo_url', o.logo_url, 'filial', f.nome) order by c.created_at desc), '[]'::jsonb)
  from public.convites c
  join public.oficinas o on o.id = c.oficina_id
  join public.filiais f on f.id = c.filial_id
  where c.status = 'pendente'
    and lower(c.email) = lower((select email from auth.users where id = auth.uid()))
$$;

-- Aceita o convite: a conta precisa ter o mesmo e-mail e não pode estar em outra oficina.
create or replace function public.aceitar_convite(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v public.convites; v_email text;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta para aceitar o convite'; end if;
  select * into v from public.convites where token = p_token for update;
  if not found then raise exception 'Convite não encontrado'; end if;
  if v.status <> 'pendente' then raise exception 'Este convite não está mais disponível'; end if;
  select email into v_email from auth.users where id = auth.uid();
  if lower(v_email) <> lower(v.email) then
    raise exception 'Este convite foi enviado para %. Entre com essa conta para aceitar.', v.email;
  end if;
  if exists (select 1 from public.membros where user_id = auth.uid()) then
    raise exception 'Sua conta já faz parte de uma oficina';
  end if;

  -- cadastro na equipe: usa o do convite (com filial/função atuais) ou cria um
  if v.equipe_id is not null then
    update public.equipe set user_id = auth.uid(), email = v_email where id = v.equipe_id
    returning filial_id, papel, nome into v.filial_id, v.papel, v.nome;
  else
    insert into public.equipe (oficina_id, filial_id, nome, papel, email, user_id)
    values (v.oficina_id, v.filial_id, coalesce(nullif(trim(v.nome), ''), split_part(v_email, '@', 1)), v.papel, v_email, auth.uid());
  end if;

  insert into public.membros (user_id, oficina_id, filial_id, nome, papel, email)
  values (auth.uid(), v.oficina_id, v.filial_id, coalesce(nullif(trim(v.nome), ''), split_part(v_email, '@', 1)), v.papel, v_email);
  update public.convites set status = 'aceito', aceito_em = now() where id = v.id;
  return v.oficina_id;
end $$;

-- Equipe → acesso: mudar filial/função de quem tem conta atualiza a permissão;
-- remover da equipe retira o acesso ao app.
create or replace function public.tg_equipe_acesso()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.user_id is not null then
      delete from public.membros where user_id = old.user_id and papel <> 'dono';
    end if;
    return old;
  end if;
  if new.user_id is not null then
    update public.membros set filial_id = new.filial_id, papel = new.papel, nome = new.nome
     where user_id = new.user_id and papel <> 'dono';
  end if;
  return new;
end $$;
drop trigger if exists equipe_acesso on public.equipe;
create trigger equipe_acesso after update of filial_id, papel, nome or delete on public.equipe
  for each row execute function public.tg_equipe_acesso();

-- Salva a lista de itens do checklist de uma vez (somente o dono):
-- remove os que saíram, inclui os novos e grava a ordem. Tudo numa transação.
create or replace function public.salvar_checklist(p_itens text[])
returns void language plpgsql security definer set search_path = '' as $$
declare v_oficina uuid := public.oficina_do_usuario();
begin
  if not public.e_dono() then raise exception 'Somente o dono da oficina pode alterar o checklist'; end if;
  -- limpa espaços, ignora vazios e repetidos, preservando a ordem informada
  p_itens := array(select t from (select trim(x) t, min(o) o from unnest(p_itens) with ordinality u(x, o)
                                    where length(trim(x)) > 1 group by trim(x)) s order by o);
  if coalesce(array_length(p_itens, 1), 0) = 0 then raise exception 'O checklist precisa de pelo menos um item'; end if;

  delete from public.checklist_itens
   where oficina_id = v_oficina and nome <> all(p_itens);

  insert into public.checklist_itens (oficina_id, nome, ordem)
  select v_oficina, x.nome, x.ord from unnest(p_itens) with ordinality as x(nome, ord)
  on conflict (oficina_id, nome) do update set ordem = excluded.ordem;
end $$;

-- Indicadores do painel (RLS aplicada: security invoker).
-- p_filial nulo = todas as filiais que o usuário pode ver.
drop function if exists public.dashboard(date, date);
create or replace function public.dashboard(p_inicio date, p_fim date, p_filial uuid default null)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with os as (
    select * from public.ordens_servico
     where oficina_id = (select public.oficina_do_usuario())
       and (p_filial is null or filial_id = p_filial)
  ),
  entregues as (
    select * from os where entregue_em >= p_inicio and entregue_em < p_fim + 1
  ),
  itens as (
    select i.status from public.os_itens i
      join os on os.id = i.os_id
     where i.respondido_em >= p_inicio and i.respondido_em < p_fim + 1
  )
  select jsonb_build_object(
    'abertas',        (select count(*) from os where etapa not in ('entregue','cancelado')),
    'aguardando_cliente', (select count(*) from os where etapa in ('aguardando_termo','aguardando_aprovacao') or adicionais_pendentes > 0),
    'por_etapa',      (select coalesce(jsonb_object_agg(etapa, n), '{}'::jsonb)
                         from (select etapa, count(*) n from os
                                where etapa not in ('entregue','cancelado') group by etapa) s),
    'entradas',       (select count(*) from os where created_at >= p_inicio and created_at < p_fim + 1),
    'entregues',      (select count(*) from entregues),
    'faturamento',    (select coalesce(sum(valor_aprovado), 0) from entregues),
    'ticket_medio',   (select coalesce(round(avg(valor_aprovado), 2), 0) from entregues where valor_aprovado > 0),
    'taxa_aprovacao', (select case when count(*) = 0 then null
                              else round(100.0 * count(*) filter (where status = 'aprovado') / count(*), 1) end
                         from itens),
    'tempo_medio_h',  (select round(avg(extract(epoch from finalizado_em - created_at)) / 3600, 1)
                         from os where finalizado_em >= p_inicio and finalizado_em < p_fim + 1)
  )
$$;

-- ---------------------------------------------------------------------
--  RPCs — cliente (link público, acesso via token, sem login)
-- ---------------------------------------------------------------------
create or replace function public.os_publica(p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', o.id, 'numero', o.numero, 'etapa', o.etapa, 'created_at', o.created_at,
    'previsao_orcamento', o.previsao_orcamento,
    'previsao_entrega', o.previsao_entrega, 'km_entrada', o.km_entrada,
    'combustivel', o.combustivel, 'checklist', o.checklist,
    'relato_cliente', o.relato_cliente, 'relato_audio', o.relato_audio, 'observacoes', o.observacoes,
    'termo_texto', o.termo_texto, 'termo_aceito_em', o.termo_aceito_em,
    'termo_aceito_nome', o.termo_aceito_nome,
    'valor_orcado', o.valor_orcado, 'valor_aprovado', o.valor_aprovado,
    'adicionais_pendentes', o.adicionais_pendentes,
    'valor_informado', o.valor_informado, 'orcamento_resposta', o.orcamento_resposta,
    'finalizado_em', o.finalizado_em, 'entregue_em', o.entregue_em,
    'oficina', jsonb_build_object('nome', f.nome, 'filial', fi.nome,
                                  'telefone', fi.telefone,
                                  'endereco', fi.endereco, 'logo_url', f.logo_url,
                                  'tem_filiais', (select count(*) > 1 from public.filiais x
                                                   where x.oficina_id = f.id)),
    'cliente', jsonb_build_object('nome', c.nome),
    'veiculo', jsonb_build_object('placa', v.placa, 'marca', v.marca, 'modelo', v.modelo,
                                  'ano', v.ano, 'cor', v.cor),
    'itens', coalesce((select jsonb_agg(jsonb_build_object(
                 'id', i.id, 'tipo', i.tipo, 'descricao', i.descricao,
                 'quantidade', i.quantidade, 'valor_unitario', i.valor_unitario,
                 'subtotal', i.subtotal, 'adicional', i.adicional, 'status', i.status)
                 order by i.adicional, i.created_at)
               from public.os_itens i where i.os_id = o.id), '[]'::jsonb),
    'fotos', coalesce((select jsonb_agg(jsonb_build_object('caminho', p.caminho, 'legenda', p.legenda,
                                                           'tipo', p.tipo, 'item', p.item)
                 order by p.created_at)
               from public.os_fotos p where p.os_id = o.id), '[]'::jsonb),
    'anexos', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'caminho', x.caminho, 'nome', x.nome,
                                                           'tipo_mime', x.tipo_mime, 'tamanho', x.tamanho)
                 order by x.created_at)
               from public.os_anexos x where x.os_id = o.id), '[]'::jsonb),
    'eventos', coalesce((select jsonb_agg(jsonb_build_object(
                 'titulo', e.titulo, 'descricao', e.descricao, 'autor', e.autor,
                 'created_at', e.created_at) order by e.created_at desc)
               from public.os_eventos e where e.os_id = o.id), '[]'::jsonb)
  )
  from public.ordens_servico o
  join public.oficinas f on f.id = o.oficina_id
  join public.filiais fi on fi.id = o.filial_id
  join public.clientes c on c.id = o.cliente_id
  join public.veiculos v on v.id = o.veiculo_id
  where o.token_publico = p_token
$$;

create or replace function public.aceitar_termo(
  p_token text, p_nome text, p_documento text, p_assinatura text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_os public.ordens_servico;
begin
  select * into v_os from public.ordens_servico where token_publico = p_token for update;
  if not found then raise exception 'Ordem de serviço não encontrada'; end if;
  if v_os.etapa <> 'aguardando_termo' then raise exception 'O termo não está disponível para aceite'; end if;
  if length(trim(coalesce(p_nome, ''))) < 3 then raise exception 'Informe seu nome completo'; end if;
  if p_assinatura is null or length(p_assinatura) > 400000 then raise exception 'Assinatura inválida'; end if;

  perform set_config('senhor_mecanico.autor', 'cliente', true);
  update public.ordens_servico set
    termo_aceito_em = now(), termo_aceito_nome = trim(p_nome),
    termo_documento = p_documento, termo_assinatura = p_assinatura,
    etapa = 'orcamento'
  where id = v_os.id;

  insert into public.os_eventos (oficina_id, os_id, tipo, titulo, descricao, autor)
  values (v_os.oficina_id, v_os.id, 'termo', 'Termo de responsabilidade assinado',
          'Assinado por ' || trim(p_nome), 'cliente');
end $$;

create or replace function public.responder_orcamento(
  p_token text, p_aprovados uuid[], p_recusados uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare v_os public.ordens_servico; n_ap int; n_rec int;
begin
  select * into v_os from public.ordens_servico where token_publico = p_token for update;
  if not found then raise exception 'Ordem de serviço não encontrada'; end if;
  if v_os.etapa in ('entregue', 'cancelado', 'finalizado') then
    raise exception 'Esta ordem de serviço já foi encerrada';
  end if;

  update public.os_itens set status = 'aprovado', respondido_em = now()
   where os_id = v_os.id and status = 'pendente' and id = any(coalesce(p_aprovados, '{}'));
  get diagnostics n_ap = row_count;
  update public.os_itens set status = 'recusado', respondido_em = now()
   where os_id = v_os.id and status = 'pendente' and id = any(coalesce(p_recusados, '{}'));
  get diagnostics n_rec = row_count;

  if n_ap + n_rec = 0 then raise exception 'Nenhum item pendente foi respondido'; end if;

  insert into public.os_eventos (oficina_id, os_id, tipo, titulo, descricao, autor)
  values (v_os.oficina_id, v_os.id, 'aprovacao', 'Cliente respondeu ao orçamento',
          n_ap || ' item(ns) aprovado(s), ' || n_rec || ' recusado(s)', 'cliente');

  if v_os.etapa = 'aguardando_aprovacao' then
    perform set_config('senhor_mecanico.autor', 'cliente', true);
    update public.ordens_servico
       set etapa = case when exists (select 1 from public.os_itens
                                      where os_id = v_os.id and status = 'aprovado')
                        then 'aprovado'::public.etapa_os else 'orcamento'::public.etapa_os end
     where id = v_os.id;
  end if;
end $$;

-- Cliente aprova ou recusa o orçamento informado/anexado (como um todo).
create or replace function public.responder_orcamento_informado(p_token text, p_aprovar boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_os public.ordens_servico;
begin
  select * into v_os from public.ordens_servico where token_publico = p_token for update;
  if not found then raise exception 'Ordem de serviço não encontrada'; end if;
  if v_os.etapa <> 'aguardando_aprovacao' then raise exception 'Este orçamento não está aguardando aprovação'; end if;
  if v_os.valor_informado is null then raise exception 'Este orçamento deve ser respondido item a item'; end if;

  perform set_config('senhor_mecanico.autor', 'cliente', true);
  update public.ordens_servico set
    orcamento_resposta      = case when p_aprovar then 'aprovado' else 'recusado' end,
    orcamento_respondido_em = now(),
    etapa = case when p_aprovar then 'aprovado'::public.etapa_os else 'orcamento'::public.etapa_os end
  where id = v_os.id;

  insert into public.os_eventos (oficina_id, os_id, tipo, titulo, descricao, autor)
  values (v_os.oficina_id, v_os.id, 'aprovacao',
          case when p_aprovar then 'Cliente aprovou o orçamento' else 'Cliente recusou o orçamento' end,
          'Valor: R$ ' || translate(to_char(v_os.valor_informado, 'FM999,999,990.00'), ',.', '.,'), 'cliente');
end $$;

-- ---------------------------------------------------------------------
--  Segurança: RLS + privilégios
-- ---------------------------------------------------------------------
alter table public.oficinas       enable row level security;
alter table public.filiais        enable row level security;
alter table public.checklist_itens enable row level security;
alter table public.membros        enable row level security;
alter table public.convites       enable row level security;
alter table public.equipe         enable row level security;
alter table public.clientes       enable row level security;
alter table public.veiculos       enable row level security;
alter table public.ordens_servico enable row level security;
alter table public.os_itens       enable row level security;
alter table public.os_fotos       enable row level security;
alter table public.os_eventos     enable row level security;
alter table public.os_anexos      enable row level security;
alter table public.marcas         enable row level security;
alter table public.modelos        enable row level security;

-- Marcas e modelos: leitura para quem está logado (a lista é a mesma para todos).
drop policy if exists marcas_leitura on public.marcas;
create policy marcas_leitura on public.marcas for select to authenticated using (true);
drop policy if exists modelos_leitura on public.modelos;
create policy modelos_leitura on public.modelos for select to authenticated using (true);

drop policy if exists oficina_select on public.oficinas;
create policy oficina_select on public.oficinas for select to authenticated
  using (id = (select public.oficina_do_usuario()));
drop policy if exists oficina_update on public.oficinas;
create policy oficina_update on public.oficinas for update to authenticated
  using (id = (select public.oficina_do_usuario()) and (select public.e_dono()))
  with check (id = (select public.oficina_do_usuario()));

-- Filiais: todos da oficina enxergam a lista; só o dono cria, edita e exclui.
drop policy if exists filiais_select on public.filiais;
create policy filiais_select on public.filiais for select to authenticated
  using (oficina_id = (select public.oficina_do_usuario()));
drop policy if exists filiais_dono on public.filiais;
create policy filiais_dono on public.filiais for all to authenticated
  using (oficina_id = (select public.oficina_do_usuario()) and (select public.e_dono()))
  with check (oficina_id = (select public.oficina_do_usuario()) and (select public.e_dono()));

-- Checklist: todos da oficina leem; só o dono altera (direto ou via salvar_checklist).
drop policy if exists checklist_itens_select on public.checklist_itens;
create policy checklist_itens_select on public.checklist_itens for select to authenticated
  using (oficina_id = (select public.oficina_do_usuario()));
drop policy if exists checklist_itens_dono on public.checklist_itens;
create policy checklist_itens_dono on public.checklist_itens for all to authenticated
  using (oficina_id = (select public.oficina_do_usuario()) and (select public.e_dono()))
  with check (oficina_id = (select public.oficina_do_usuario()) and (select public.e_dono()));

drop policy if exists membros_select on public.membros;
create policy membros_select on public.membros for select to authenticated
  using (oficina_id = (select public.oficina_do_usuario()));
-- Dono gerencia a equipe (filial, função, remoção), mas não altera nem remove a si mesmo.
drop policy if exists membros_dono_update on public.membros;
create policy membros_dono_update on public.membros for update to authenticated
  using (oficina_id = (select public.oficina_do_usuario()) and (select public.e_dono()) and user_id <> auth.uid())
  with check (oficina_id = (select public.oficina_do_usuario()) and papel <> 'dono'
              and filial_id in (select id from public.filiais where oficina_id = (select public.oficina_do_usuario())));
drop policy if exists membros_dono_delete on public.membros;
create policy membros_dono_delete on public.membros for delete to authenticated
  using (oficina_id = (select public.oficina_do_usuario()) and (select public.e_dono()) and user_id <> auth.uid());

-- Equipe: todos da oficina veem; só o dono cadastra, altera e remove.
drop policy if exists equipe_select on public.equipe;
create policy equipe_select on public.equipe for select to authenticated
  using (oficina_id = (select public.oficina_do_usuario()));
drop policy if exists equipe_dono on public.equipe;
create policy equipe_dono on public.equipe for all to authenticated
  using (oficina_id = (select public.oficina_do_usuario()) and (select public.e_dono()))
  with check (oficina_id = (select public.oficina_do_usuario()) and (select public.e_dono())
              and filial_id in (select id from public.filiais where oficina_id = (select public.oficina_do_usuario())));

-- Convites: só o dono vê e gerencia (o convidado usa as funções convite_info/aceitar_convite).
drop policy if exists convites_dono on public.convites;
create policy convites_dono on public.convites for all to authenticated
  using (oficina_id = (select public.oficina_do_usuario()) and (select public.e_dono()))
  with check (oficina_id = (select public.oficina_do_usuario()) and (select public.e_dono())
              and filial_id in (select id from public.filiais where oficina_id = (select public.oficina_do_usuario())));

-- Clientes e veículos: compartilhados entre as filiais da oficina.
do $$
declare t text;
begin
  foreach t in array array['clientes','veiculos'] loop
    execute format('drop policy if exists %I_tenant on public.%I', t, t);
    execute format(
      'create policy %I_tenant on public.%I for all to authenticated
         using (oficina_id = (select public.oficina_do_usuario()))
         with check (oficina_id = (select public.oficina_do_usuario()))', t, t);
  end loop;
end $$;

-- Ordens de serviço: só das filiais que o usuário pode ver.
drop policy if exists ordens_servico_tenant on public.ordens_servico;
create policy ordens_servico_tenant on public.ordens_servico for all to authenticated
  using (oficina_id = (select public.oficina_do_usuario())
         and filial_id in (select public.filiais_do_usuario()))
  with check (oficina_id = (select public.oficina_do_usuario())
              and filial_id in (select public.filiais_do_usuario()));

-- Itens, fotos, eventos e anexos seguem a OS (a RLS da OS vale dentro do exists).
do $$
declare t text;
begin
  foreach t in array array['os_itens','os_fotos','os_eventos','os_anexos'] loop
    execute format('drop policy if exists %I_tenant on public.%I', t, t);
    execute format(
      'create policy %I_tenant on public.%I for all to authenticated
         using (oficina_id = (select public.oficina_do_usuario())
                and exists (select 1 from public.ordens_servico o where o.id = os_id))
         with check (oficina_id = (select public.oficina_do_usuario())
                     and exists (select 1 from public.ordens_servico o where o.id = os_id))', t, t);
  end loop;
end $$;

grant usage on schema public to anon, authenticated, service_role;
revoke all on all tables    in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables     in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
grant execute on function public.os_publica(text)                          to anon;
grant execute on function public.aceitar_termo(text, text, text, text)     to anon;
grant execute on function public.responder_orcamento(text, uuid[], uuid[]) to anon;
grant execute on function public.responder_orcamento_informado(text, boolean)     to anon;
grant execute on function public.convite_info(text)                         to anon;

-- ---------------------------------------------------------------------
--  Storage: fotos, vídeos, áudios, anexos do orçamento e logo (pasta = id da oficina)
--  Vídeos até 50 MB (limite por arquivo do plano gratuito do Supabase).
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('senhor_mecanico', 'senhor_mecanico', true, 52428800,
        array['image/jpeg','image/png','image/webp',
              'video/mp4','video/quicktime','video/webm','video/3gpp',
              'audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/aac','audio/wav','audio/x-m4a','audio/3gpp','audio/amr',
              -- anexos do orçamento
              'application/pdf','text/csv','text/plain',
              'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
              'application/vnd.oasis.opendocument.spreadsheet',
              'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "senhor_mecanico_upload" on storage.objects;
create policy "senhor_mecanico_upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'senhor_mecanico'
              and (storage.foldername(name))[1] = (select public.oficina_do_usuario())::text);
drop policy if exists "senhor_mecanico_delete" on storage.objects;
create policy "senhor_mecanico_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'senhor_mecanico'
         and (storage.foldername(name))[1] = (select public.oficina_do_usuario())::text);

-- ---------------------------------------------------------------------
--  Realtime: oficina vê na hora quando o cliente assina/aprova
-- ---------------------------------------------------------------------
do $$ begin
  alter publication supabase_realtime add table public.ordens_servico;
exception when duplicate_object or undefined_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.os_itens;
exception when duplicate_object or undefined_object then null; end $$;

notify pgrst, 'reload schema';
