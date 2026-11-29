-- Badge "Original" : true si la chaussure est authentique
alter table public.shoes add column if not exists is_original boolean not null default false;
