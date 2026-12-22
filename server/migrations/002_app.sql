create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth."user"(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 30),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  -- todos가 (category_id, user_id)로 참조해 남의 카테고리를 막는다.
  unique (id, user_id)
);

create table public.todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth."user"(id) on delete cascade,
  text text not null,
  kind text not null default 'todo' check (kind in ('todo','memo')),
  category_id uuid,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  done_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint todos_category_fk foreign key (category_id, user_id)
    references public.categories (id, user_id) on delete set null (category_id)
);

create index todos_user_idx on public.todos (user_id, is_archived, created_at desc);
create index todos_category_idx on public.todos (category_id);
create index categories_user_idx on public.categories (user_id, position);

create function public.set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger todos_set_updated_at before update on public.todos
  for each row execute function public.set_updated_at();
