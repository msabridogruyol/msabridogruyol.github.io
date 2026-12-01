-- © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
-- İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
-- Veri Köprüsü istatistikleri: sayfa görüntüleme ve PDF indirme olayları
-- Supabase > SQL Editor'de bir kez çalıştırın. Mevcut kayıtlar etkilenmez.
alter table public.events drop constraint if exists events_type_check;
alter table public.events add constraint events_type_check
  check (type in ('click', 'section', 'view', 'download'));
create index if not exists events_type_ts_idx on public.events (type, ts desc);
