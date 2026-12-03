-- Ziyaret istatistiklerini anonimleştirme (3 Aralık 2026)
-- Supabase panelinde SQL Editor'e yapıştırıp bir kez çalıştırın.
-- 1) upgrade_visit fonksiyonunu günceller: ziyaretçi numarası, ziyaret sırası, şehir,
--    kurum/İSS adı ve cihaz modeli artık hiç kaydedilmez (eski sürüm tarayıcılardan gelse bile).
-- 2) Mevcut kayıtlardaki bu alanları siler. Bu işlem geri alınamaz.

create or replace function public.upgrade_visit(
  p_id uuid, p_visitor uuid, p_visit_no int,
  p_country text, p_region text, p_city text, p_screen text,
  p_extra jsonb default null)
returns void
language sql
security definer
set search_path = public
as $$
  update public.visits
     set consent = true,
         visitor_id = null,
         visit_no = null,
         country = left(p_country, 60),
         region = left(p_region, 80),
         city = null,
         screen = left(p_screen, 20),
         extra = case when p_extra is not null and jsonb_typeof(p_extra) = 'object'
                       and length(p_extra::text) <= 1500 then p_extra - 'org' - 'model' else '{}'::jsonb end,
         last_seen = now()
   where id = p_id and not consent and started_at > now() - interval '1 day';
$$;

update public.visits
   set visitor_id = null,
       visit_no = null,
       city = null,
       extra = coalesce(extra, '{}'::jsonb) - 'org' - 'model'
 where visitor_id is not null or visit_no is not null or city is not null
    or extra ? 'org' or extra ? 'model';

-- Kontrol: aşağıdaki sorgu 0 döndürmeli
select count(*) as kalan
  from public.visits
 where visitor_id is not null or visit_no is not null or city is not null
    or extra ? 'org' or extra ? 'model';
