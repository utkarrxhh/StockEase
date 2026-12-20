-- StockEase database schema for Supabase (PostgreSQL 15+).
-- Run once in: Supabase Dashboard > SQL Editor > New query > paste > Run.

-- ============ TABLES ============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  workspace_name text not null default 'My Workspace',
  currency text not null default 'INR',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)                       -- lets other tables reference (id, user_id)
);
create unique index categories_user_name_key on public.categories (user_id, lower(name));

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 120),
  company text, email text, phone text, address text, contact_person text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 200),
  sku text not null check (length(btrim(sku)) between 1 and 60),
  description text not null default '',
  category_id uuid,
  supplier_id uuid,
  purchase_cost numeric(12,2) not null default 0 check (purchase_cost >= 0),
  selling_price numeric(12,2) not null default 0 check (selling_price >= 0),
  quantity integer not null default 0 check (quantity >= 0),
  reorder_threshold integer not null default 10 check (reorder_threshold >= 0),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  -- composite foreign keys: a product can only point at the SAME user's category/supplier
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete restrict,
  foreign key (supplier_id, user_id) references public.suppliers (id, user_id) on delete restrict
);
create unique index products_user_sku_key on public.products (user_id, lower(sku));  -- SKU unique per user

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_id uuid,
  product_name text not null,
  type text not null check (type in ('in','out','adj')),
  quantity integer not null check (quantity >= 0),
  previous_quantity integer not null check (previous_quantity >= 0),
  new_quantity integer not null check (new_quantity >= 0),
  reason text not null default '',
  user_email text,
  created_at timestamptz not null default now(),
  foreign key (product_id, user_id) references public.products (id, user_id) on delete set null (product_id)
);

-- ============ INDEXES ============
create index products_user_idx on public.products (user_id);
create index products_category_idx on public.products (user_id, category_id);
create index products_supplier_idx on public.products (user_id, supplier_id);
create index categories_user_idx on public.categories (user_id);
create index suppliers_user_idx on public.suppliers (user_id);
create index movements_user_time_idx on public.stock_movements (user_id, created_at desc);
create index movements_product_idx on public.stock_movements (product_id);

-- ============ TRIGGERS ============
create function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger t_profiles_upd before update on public.profiles for each row execute function public.set_updated_at();
create trigger t_categories_upd before update on public.categories for each row execute function public.set_updated_at();
create trigger t_suppliers_upd before update on public.suppliers for each row execute function public.set_updated_at();
create trigger t_products_upd before update on public.products for each row execute function public.set_updated_at();

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name) values (new.id, split_part(new.email, '@', 1));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ============ TRANSACTIONAL STOCK FUNCTION ============
-- The ONLY way to change quantity. Locks the product row, validates, updates stock and logs the movement atomically.
create function public.record_stock_movement(p_product_id uuid, p_type text, p_quantity integer, p_reason text default '')
returns public.stock_movements language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid(); v_p public.products; v_new integer; v_m public.stock_movements;
begin
  if v_uid is null then raise exception 'Not signed in' using errcode = '28000'; end if;
  if p_type not in ('in','out','adj') then raise exception 'Invalid movement type'; end if;
  if p_quantity is null or p_quantity < 0 or (p_type <> 'adj' and p_quantity < 1) then raise exception 'Invalid quantity'; end if;
  select * into v_p from public.products where id = p_product_id and user_id = v_uid for update;
  if not found then raise exception 'Product not found'; end if;
  if v_p.archived then raise exception 'Archived products cannot be changed. Restore the product first.'; end if;
  v_new := case p_type when 'in' then v_p.quantity + p_quantity when 'out' then v_p.quantity - p_quantity else p_quantity end;
  if v_new < 0 then raise exception 'Not enough stock: this would make inventory negative.'; end if;
  update public.products set quantity = v_new where id = v_p.id;
  insert into public.stock_movements (user_id, product_id, product_name, type, quantity, previous_quantity, new_quantity, reason, user_email)
  values (v_uid, v_p.id, v_p.name, p_type, case when p_type = 'adj' then abs(v_new - v_p.quantity) else p_quantity end,
          v_p.quantity, v_new, coalesce(btrim(p_reason), ''), (select email from auth.users where id = v_uid))
  returning * into v_m;
  return v_m;
end $$;
revoke all on function public.record_stock_movement(uuid, text, integer, text) from public, anon;
grant execute on function public.record_stock_movement(uuid, text, integer, text) to authenticated;

-- ============ ROW-LEVEL SECURITY ============
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.suppliers enable row level security;
alter table public.products enable row level security;
alter table public.stock_movements enable row level security;

create policy profiles_own on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy categories_own on public.categories for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy suppliers_own on public.suppliers for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy products_own on public.products for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy movements_read_own on public.stock_movements for select to authenticated
  using (user_id = (select auth.uid()));   -- no insert/update/delete policy: the ledger is written only by the function

-- ============ GRANTS (least privilege) ============
revoke all on public.profiles, public.categories, public.suppliers, public.products, public.stock_movements from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, workspace_name, currency) on public.profiles to authenticated;
grant select, insert, update, delete on public.categories, public.suppliers to authenticated;
grant select, delete on public.products to authenticated;
grant insert (id, name, sku, description, category_id, supplier_id, purchase_cost, selling_price, reorder_threshold, archived) on public.products to authenticated;
grant update (name, sku, description, category_id, supplier_id, purchase_cost, selling_price, reorder_threshold, archived) on public.products to authenticated;  -- not quantity, not user_id
grant select on public.stock_movements to authenticated;
