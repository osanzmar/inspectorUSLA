-- Inspector USLA: tablas para la sincronización cifrada.
-- Pegar entero en Supabase > SQL Editor > New query > Run. Se puede ejecutar más de una vez.
-- Supabase solo guarda texto cifrado; cada usuario ve únicamente sus propias filas (RLS).

create table if not exists public.usla_registros (
  usuario     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  almacen     text not null check (almacen in ('entidades','inspecciones','revisiones','pendientes')),
  id          text not null,
  iv          text,
  datos       text,
  actualizado text not null,
  borrado     boolean not null default false,
  primary key (usuario, almacen, id)
);

create table if not exists public.usla_claves (
  usuario        uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  salt           text not null,
  verificador_iv text not null,
  verificador    text not null
);

alter table public.usla_registros enable row level security;
alter table public.usla_claves    enable row level security;

drop policy if exists "solo_lo_mio" on public.usla_registros;
create policy "solo_lo_mio" on public.usla_registros
  for all to authenticated
  using (usuario = (select auth.uid()))
  with check (usuario = (select auth.uid()));

drop policy if exists "solo_lo_mio" on public.usla_claves;
create policy "solo_lo_mio" on public.usla_claves
  for all to authenticated
  using (usuario = (select auth.uid()))
  with check (usuario = (select auth.uid()));

-- Nadie sin sesión puede leer ni escribir.
revoke all on public.usla_registros, public.usla_claves from anon;
grant select, insert, update, delete on public.usla_registros, public.usla_claves to authenticated;
