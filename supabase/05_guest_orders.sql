-- Commande SANS compte : le client remplit un formulaire (nom, téléphone, adresse).
-- Les infos de livraison sont stockées sur la commande.

alter table public.orders alter column user_id drop not null;
alter table public.orders
  add column if not exists customer_name    varchar(100),
  add column if not exists customer_phone   varchar(30),
  add column if not exists customer_address varchar(300),
  add column if not exists customer_note    varchar(500);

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
     where shoe_id = v_shoe and size = v_size for update;
    if not found then raise exception 'Taille % indisponible pour %', v_size, v_sname; end if;
    if v_stock < v_qty then raise exception 'Stock insuffisant pour % (taille %)', v_sname, v_size; end if;

    update shoe_sizes set quantity = quantity - v_qty where shoe_id = v_shoe and size = v_size;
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

revoke all on function public.create_guest_order(text, text, text, text, jsonb) from public;
grant execute on function public.create_guest_order(text, text, text, text, jsonb) to anon, authenticated;

notify pgrst, 'reload schema';
