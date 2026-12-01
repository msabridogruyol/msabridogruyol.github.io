-- © 2026 Mustafa Sabri Doğruyol — msabridogruyol.com. Tüm hakları saklıdır.
-- İzinsiz kopyalanamaz, çoğaltılamaz. Koşullar: https://msabridogruyol.com/kullanim.html
-- Veri Köprüsü: parçalı yayın (bir kez çalıştırın)
-- Büyük veri tek satıra yazılınca "canceling statement due to statement timeout" hatası alınıyordu.
-- Yönetim paneli artık değerleri birkaç satıra bölerek yazıyor (id 2–97). Bu komut bu satırlara izin verir.
alter table public.vk_dataset drop constraint if exists vk_dataset_id_check;
alter table public.vk_dataset add constraint vk_dataset_id_check check (id between 1 and 97 or id between 101 and 181);
