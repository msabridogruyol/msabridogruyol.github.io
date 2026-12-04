-- © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
-- Hata bildirimleri (Hak Pusulası ve Veri Köprüsü)
-- Supabase > SQL Editor'e yapıştırıp bir kez çalıştırın. Mevcut tablolar etkilenmez.
-- Ziyaretçi yalnızca yeni bildirim ekleyebilir; bildirimleri yalnızca yönetici görür, günceller ve siler.
-- Ad, e-posta, IP gibi hiçbir kişisel bilgi alanı yoktur.

create table if not exists public.hata_bildirimleri (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  proje       text not null default 'hp' check (proje in ('hp', 'vk', 'site')),
  sayfa       text check (char_length(sayfa) <= 300),
  konu        text check (char_length(konu) <= 200),
  tur         text not null default 'icerik' check (tur in ('icerik', 'yazim', 'guncel', 'teknik', 'diger')),
  mesaj       text not null check (char_length(mesaj) between 5 and 2000),
  durum       text not null default 'yeni' check (durum in ('yeni', 'inceleniyor', 'duzeltildi', 'gecersiz')),
  yonetici_notu text check (char_length(yonetici_notu) <= 2000),
  cozuldu_at  timestamptz
);
create index if not exists hata_bildirimleri_created_idx on public.hata_bildirimleri (created_at desc);

-- Kötüye kullanıma karşı: dakikada en fazla 20 bildirim (site geneli)
create or replace function public.hata_bildirimi_sinir()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.hata_bildirimleri where created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Çok fazla bildirim; lütfen biraz sonra tekrar deneyin.';
  end if;
  new.durum := 'yeni'; new.yonetici_notu := null; new.cozuldu_at := null; new.created_at := now();
  return new;
end;
$$;
drop trigger if exists hata_bildirimi_sinir on public.hata_bildirimleri;
create trigger hata_bildirimi_sinir before insert on public.hata_bildirimleri
  for each row execute function public.hata_bildirimi_sinir();

alter table public.hata_bildirimleri enable row level security;
revoke all on public.hata_bildirimleri from anon, authenticated;
grant insert (proje, sayfa, konu, tur, mesaj) on public.hata_bildirimleri to anon, authenticated;
grant select, update, delete on public.hata_bildirimleri to authenticated;

drop policy if exists "hata_insert" on public.hata_bildirimleri;
create policy "hata_insert" on public.hata_bildirimleri for insert to anon, authenticated with check (true);
drop policy if exists "hata_admin_read" on public.hata_bildirimleri;
create policy "hata_admin_read" on public.hata_bildirimleri for select to authenticated using (public.is_admin());
drop policy if exists "hata_admin_update" on public.hata_bildirimleri;
create policy "hata_admin_update" on public.hata_bildirimleri for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "hata_admin_delete" on public.hata_bildirimleri;
create policy "hata_admin_delete" on public.hata_bildirimleri for delete to authenticated using (public.is_admin());

-- Kontrol: aşağıdaki sorgu 0 döndürmeli (tablo boş başlar)
select count(*) as bildirim from public.hata_bildirimleri;
