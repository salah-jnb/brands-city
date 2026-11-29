-- Chaque couleur a ses propres tailles et son propre stock.
-- Migration : le stock existant est attribué à la PREMIÈRE couleur de chaque
-- modèle ; les autres couleurs démarrent à 0 (à renseigner dans l'admin).

alter table public.shoe_sizes
  add column if not exists color_id bigint references public.shoe_colors (id) on delete cascade;

alter table public.shoe_sizes drop constraint if exists shoe_sizes_shoe_id_size_key;

-- 1) le stock existant va sur la première couleur du modèle
update public.shoe_sizes ss
   set color_id = (select min(c.id) from public.shoe_colors c where c.shoe_id = ss.shoe_id)
 where ss.color_id is null;

-- 2) les autres couleurs reçoivent les mêmes tailles avec un stock de 0
insert into public.shoe_sizes (shoe_id, color_id, size, quantity)
select ss.shoe_id, c.id, ss.size, 0
  from public.shoe_sizes ss
  join public.shoe_colors c on c.shoe_id = ss.shoe_id and c.id <> ss.color_id
 where not exists (
   select 1 from public.shoe_sizes x where x.color_id = c.id and x.size = ss.size
 );

alter table public.shoe_sizes drop constraint if exists shoe_sizes_color_id_size_key;
alter table public.shoe_sizes add constraint shoe_sizes_color_id_size_key unique (color_id, size);
create index if not exists idx_shoe_sizes_color on public.shoe_sizes (color_id);

create or replace function public.add_to_cart(
  p_shoe_id  bigint,
  p_color_id bigint,
  p_size     integer,
  p_quantity integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_cart  bigint;
  v_stock integer;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  if p_quantity is null or p_quantity < 1 then raise exception 'Invalid quantity'; end if;

  if not exists (select 1 from shoe_colors where id = p_color_id and shoe_id = p_shoe_id) then
    raise exception 'Color not found';
  end if;

  select quantity into v_stock from shoe_sizes
   where shoe_id = p_shoe_id and size = p_size and color_id = p_color_id;
  if not found then raise exception 'Size not available'; end if;
  if v_stock < p_quantity then raise exception 'Not enough stock'; end if;

  insert into carts (user_id) values (v_uid) on conflict (user_id) do nothing;
  select id into v_cart from carts where user_id = v_uid;

  update cart_items
     set quantity = quantity + p_quantity
   where cart_id = v_cart and shoe_id = p_shoe_id
     and size = p_size and color_id is not distinct from p_color_id;

  if not found then
    insert into cart_items (cart_id, shoe_id, color_id, size, quantity)
    values (v_cart, p_shoe_id, p_color_id, p_size, p_quantity);
  end if;
end;
$$;

create or replace function public.create_order()
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_cart  bigint;
  v_order bigint;
  v_total numeric(10,2);
  v_stock integer;
  r       record;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;

  select id into v_cart from carts where user_id = v_uid;
  if v_cart is null or not exists (select 1 from cart_items where cart_id = v_cart) then
    raise exception 'Cart is empty';
  end if;

  insert into orders (user_id, status, total_amount)
  values (v_uid, 'Pending', 0)
  returning id into v_order;

  for r in
    select ci.shoe_id, ci.color_id, ci.size, ci.quantity, s.name, s.price
      from cart_items ci
      join shoes s on s.id = ci.shoe_id
     where ci.cart_id = v_cart
     order by ci.id
  loop
    select quantity into v_stock from shoe_sizes
     where shoe_id = r.shoe_id and size = r.size and color_id is not distinct from r.color_id
     for update;

    if not found then
      raise exception 'Size % not available for %', r.size, r.name;
    end if;
    if v_stock < r.quantity then
      raise exception 'Not enough stock for % size %', r.name, r.size;
    end if;

    update shoe_sizes set quantity = quantity - r.quantity
     where shoe_id = r.shoe_id and size = r.size and color_id is not distinct from r.color_id;

    insert into order_items (order_id, shoe_id, color_id, size, quantity, price)
    values (v_order, r.shoe_id, r.color_id, r.size, r.quantity, r.price);
  end loop;

  select coalesce(sum(price * quantity), 0) into v_total
    from order_items where order_id = v_order;
  update orders set total_amount = v_total where id = v_order;

  delete from cart_items where cart_id = v_cart;

  -- Notification push aux admins : ne doit jamais faire échouer la commande
  begin
    perform private.notify_new_order(v_order);
  exception when others then
    null;
  end;

  return v_order;
end;
$$;

create or replace function public.create_guest_order(
  p_name    text,
  p_phone   text,
  p_address text,
  p_note    text,
  p_items   jsonb
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order bigint;
  v_total numeric(10,2);
  v_stock integer;
  v_name  text := btrim(coalesce(p_name, ''));
  v_phone text := btrim(coalesce(p_phone, ''));
  v_addr  text := btrim(coalesce(p_address, ''));
  it      jsonb;
  v_shoe  bigint;
  v_color bigint;
  v_size  integer;
  v_qty   integer;
  v_sname text;
  v_price numeric(10,2);
begin
  if length(v_name) < 2 or length(v_name) > 100 then raise exception 'Nom invalide'; end if;
  if v_phone !~ '^[0-9 +().-]{8,20}$' then raise exception 'Téléphone invalide'; end if;
  if length(v_addr) < 5 or length(v_addr) > 300 then raise exception 'Adresse invalide'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Panier vide';
  end if;
  if jsonb_array_length(p_items) > 30 then raise exception 'Panier trop grand'; end if;

  insert into orders (user_id, status, total_amount, customer_name, customer_phone, customer_address, customer_note)
  values (null, 'Pending', 0, v_name, v_phone, v_addr, left(nullif(btrim(coalesce(p_note, '')), ''), 500))
  returning id into v_order;

  for it in select * from jsonb_array_elements(p_items) loop
    v_shoe  := (it->>'shoeId')::bigint;
    v_color := nullif(it->>'colorId', '')::bigint;
    v_size  := (it->>'size')::integer;
    v_qty   := (it->>'quantity')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 20 then raise exception 'Quantité invalide'; end if;

    select name, price into v_sname, v_price from shoes where id = v_shoe;
    if not found then raise exception 'Produit introuvable'; end if;
    if v_color is not null and not exists (select 1 from shoe_colors where id = v_color and shoe_id = v_shoe) then
      raise exception 'Couleur invalide pour %', v_sname;
    end if;

    select quantity into v_stock from shoe_sizes
     where shoe_id = v_shoe and size = v_size and color_id is not distinct from v_color for update;
    if not found then raise exception 'Taille % indisponible pour %', v_size, v_sname; end if;
    if v_stock < v_qty then raise exception 'Stock insuffisant pour % (taille %)', v_sname, v_size; end if;

    update shoe_sizes set quantity = quantity - v_qty
     where shoe_id = v_shoe and size = v_size and color_id is not distinct from v_color;
    insert into order_items (order_id, shoe_id, color_id, size, quantity, price)
    values (v_order, v_shoe, v_color, v_size, v_qty, v_price);
  end loop;

  select coalesce(sum(price * quantity), 0) into v_total from order_items where order_id = v_order;
  update orders set total_amount = v_total where id = v_order;

  begin
    perform private.notify_new_order(v_order);
  exception when others then
    null;
  end;

  return v_order;
end;
$$;

revoke all on function public.add_to_cart(bigint, bigint, integer, integer) from public, anon;
grant execute on function public.add_to_cart(bigint, bigint, integer, integer) to authenticated;
revoke all on function public.create_order() from public, anon;
grant execute on function public.create_order() to authenticated;
revoke all on function public.create_guest_order(text, text, text, text, jsonb) from public;
grant execute on function public.create_guest_order(text, text, text, text, jsonb) to anon, authenticated;

notify pgrst, 'reload schema';
