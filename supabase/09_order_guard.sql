-- =====================================================================
--  Protection contre les fausses commandes
--  À exécuter dans : Supabase Dashboard > SQL Editor (après 08)
--  Réexécutable sans risque. Pour changer une limite : modifier les
--  constantes ci-dessous puis réexécuter ce fichier.
--
--  Les limites s'appliquent à tous sauf aux admins connectés. Elles sont
--  posées en déclencheurs : elles couvrent create_guest_order ET
--  create_order sans modifier ces fonctions. Si une limite est atteinte,
--  toute la commande est annulée (le stock n'est pas touché).
-- =====================================================================

create schema if not exists private;

-- Journal des commandes passées (sert uniquement à compter).
-- Schéma private : inaccessible depuis le site.
create table if not exists private.order_log (
  order_id   bigint      not null,
  phone      text,
  ip         text,
  user_id    uuid,
  created_at timestamptz not null default now()
);
create index if not exists idx_order_log_date  on private.order_log (created_at);
create index if not exists idx_order_log_phone on private.order_log (phone);
create index if not exists idx_order_log_ip    on private.order_log (ip, created_at);
revoke all on private.order_log from public, anon, authenticated;

-- 1) Fréquence des commandes --------------------------------------------
create or replace function private.guard_order()
returns trigger
language plpgsql
security definer
set search_path = public, private
as $$
declare
  c_phone_pending constant integer := 3;   -- commandes "Pending" par téléphone
  c_phone_day     constant integer := 5;   -- commandes par téléphone / 24 h
  c_ip_hour       constant integer := 8;   -- commandes par adresse IP / heure
  c_ip_day        constant integer := 25;  -- commandes par adresse IP / 24 h
  c_all_hour      constant integer := 60;  -- commandes au total / heure

  v_headers json;
  v_ip      text;
  v_phone   text;
begin
  if public.is_admin() then return new; end if;

  -- Une commande à la fois : sans ce verrou, des envois simultanés
  -- passeraient tous le comptage.
  perform pg_advisory_xact_lock(hashtext('private.guard_order'));

  if new.customer_phone is not null then
    -- 8 derniers chiffres : "+216 22 333 444" et "22333444" = même numéro
    v_phone := regexp_replace(new.customer_phone, '[^0-9]', '', 'g');
    if length(v_phone) < 8 then raise exception 'Téléphone invalide'; end if;
    v_phone := right(v_phone, 8);
  end if;

  -- Adresse IP transmise par l'API Supabase (absente depuis le SQL Editor)
  v_headers := nullif(current_setting('request.headers', true), '')::json;
  v_ip := coalesce(
    v_headers->>'cf-connecting-ip',
    nullif(btrim(split_part(v_headers->>'x-forwarded-for', ',', 1)), ''));

  if (select count(*) from order_log l join orders o on o.id = l.order_id
       where o.status = 'Pending'
         and (l.phone = v_phone or l.user_id = new.user_id)) >= c_phone_pending then
    raise exception 'Vous avez déjà % commandes en attente de confirmation. Nous vous appelons très bientôt.', c_phone_pending;
  end if;

  if (select count(*) from order_log
       where (phone = v_phone or user_id = new.user_id)
         and created_at > now() - interval '24 hours') >= c_phone_day then
    raise exception 'Trop de commandes pour ce numéro. Réessayez demain.';
  end if;

  if v_ip is not null and (
       (select count(*) from order_log
         where ip = v_ip and created_at > now() - interval '1 hour') >= c_ip_hour
    or (select count(*) from order_log
         where ip = v_ip and created_at > now() - interval '24 hours') >= c_ip_day) then
    raise exception 'Trop de commandes depuis votre connexion. Réessayez plus tard.';
  end if;

  if (select count(*) from order_log
       where created_at > now() - interval '1 hour') >= c_all_hour then
    raise exception 'Les commandes sont momentanément saturées. Réessayez dans quelques minutes.';
  end if;

  insert into order_log (order_id, phone, ip, user_id)
  values (new.id, v_phone, v_ip, new.user_id);

  -- On ne garde pas les adresses IP plus que nécessaire
  delete from order_log where created_at < now() - interval '30 days';

  return new;
end;
$$;

drop trigger if exists trg_guard_order on public.orders;
create trigger trg_guard_order
  before insert on public.orders
  for each row execute function private.guard_order();

-- 2) Taille d'une commande ----------------------------------------------
-- Sans cette limite, une seule fausse commande pouvait vider le stock
-- (30 lignes x 20 paires).
create or replace function private.guard_order_size()
returns trigger
language plpgsql
security definer
set search_path = public, private
as $$
declare
  c_max_pairs constant integer := 10;      -- paires par commande
begin
  if public.is_admin() then return new; end if;

  if (select sum(quantity) from order_items where order_id = new.order_id) > c_max_pairs then
    raise exception 'Maximum % paires par commande. Pour une plus grande quantité, contactez-nous.', c_max_pairs;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_order_size on public.order_items;
create trigger trg_guard_order_size
  after insert on public.order_items
  for each row execute function private.guard_order_size();

revoke all on function private.guard_order()      from public, anon, authenticated;
revoke all on function private.guard_order_size() from public, anon, authenticated;
