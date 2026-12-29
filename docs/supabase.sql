-- Таблица заявок. Выполнить один раз в Supabase → SQL Editor, порядок описан в README.md.
create table public.requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('order', 'partner')),
  name text not null check (char_length(name) between 2 and 100),
  phone text not null check (phone ~ '^[0-9+() -]{6,30}$'),
  email text check (email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' and char_length(email) <= 200),
  address text check (char_length(address) <= 500),
  message text check (char_length(message) <= 2000),
  items jsonb not null default '[]'::jsonb check (
    case when jsonb_typeof(items) = 'array' then jsonb_array_length(items) <= 145 else false end
    and octet_length(items::text) <= 20000
  ),
  lang text not null check (lang in ('ro', 'ru', 'en'))
);

create index requests_created_at_idx on public.requests (created_at desc);

-- Посетитель может только добавить строку. Прочитать, изменить и удалить чужие заявки нельзя.
alter table public.requests enable row level security;
revoke all on public.requests from anon, authenticated;
grant insert (kind, name, phone, email, address, message, items, lang) on public.requests to anon;
create policy "visitors can send a request" on public.requests for insert to anon with check (true);

-- Предохранитель от спама: не больше 20 заявок в минуту на весь сайт.
create function public.requests_flood_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.requests where created_at > now() - interval '1 minute') >= 20 then
    raise exception 'too many requests' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.requests_flood_guard() from public, anon, authenticated;
create trigger requests_flood_guard before insert on public.requests
  for each row execute function public.requests_flood_guard();
