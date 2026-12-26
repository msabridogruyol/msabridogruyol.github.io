"""Veri yükleme, örnek veri ve alt bilgi — İstatistik Analiz Paketi.
© Mustafa Sabri Doğruyol · https://msabridogruyol.com
"""
import io
import sys

import numpy as np
import pandas as pd

SITE = "https://msabridogruyol.com"
SAYFA = SITE + "/araclar/istatistik-analiz-paketi/"
TARAYICIDA = sys.platform == "emscripten"  # Pyodide/stlite: araç msabridogruyol.com içinde çalışıyor
KAYNAK = "https://github.com/msabridogruyol/istatistik-analiz"


def _sayisallastir(df: pd.DataFrame) -> pd.DataFrame:
    """Metin olarak okunmuş sayısal sütunları (ör. '1.234,5') sayıya çevirir."""
    out = df.copy()
    for c in out.columns:
        if out[c].dtype == object:
            s = out[c].astype(str).str.strip()
            dogrudan = pd.to_numeric(s, errors="coerce")
            virgullu = pd.to_numeric(s.str.replace(".", "", regex=False).str.replace(",", ".", regex=False), errors="coerce")
            out[c] = virgullu if virgullu.notna().sum() > dogrudan.notna().sum() else dogrudan
    return out


def dosya_oku(dosya) -> pd.DataFrame:
    """Excel (.xlsx/.xls) ya da CSV dosyasını ilk sütun indeks olacak biçimde okur."""
    ad = dosya.name.lower()
    if ad.endswith(".csv"):
        ham = dosya.getvalue()
        for kod in ("utf-8-sig", "cp1254", "latin-1"):
            try:
                df = pd.read_csv(io.BytesIO(ham), index_col=0, sep=None, engine="python", encoding=kod)
                break
            except UnicodeDecodeError:
                continue
    else:
        df = pd.read_excel(dosya, index_col=0)
    return _sayisallastir(df).select_dtypes(include=[np.number])


def ornek_veri() -> pd.DataFrame:
    """Yapay örnek veri seti (150 çalışan). Gerçek istatistik değildir.

    Sayısal değişkenler birbiriyle ilişkilidir (regresyon için); bolum ve cinsiyet kategorik
    gruplardır (grup karşılaştırmaları ve ki-kare için); terfi 0/1 sonuç değişkenidir (lojistik regresyon).
    """
    rng = np.random.default_rng(42)
    n = 150
    bolum = rng.choice(["Satış", "Pazarlama", "Finans"], n, p=[0.45, 0.3, 0.25])
    cinsiyet = rng.choice(["Kadın", "Erkek"], n)
    deneyim = rng.uniform(0, 20, n)
    egitim = rng.integers(8, 19, n)
    bolum_etki = pd.Series(bolum).map({"Satış": 0.0, "Pazarlama": 2.0, "Finans": 5.0}).values
    maas = 25 + 1.2 * deneyim + 1.8 * (egitim - 8) + bolum_etki + rng.normal(0, 4, n)
    performans = np.clip(60 + 0.8 * deneyim + rng.normal(0, 8, n), 0, 100)
    once = np.clip(rng.normal(62, 10, n), 0, 100)
    sonra = np.clip(once + rng.normal(5, 6, n), 0, 100)
    olasilik = 1 / (1 + np.exp(-(-6 + 0.07 * performans + 0.08 * deneyim)))
    terfi = (rng.uniform(size=n) < olasilik).astype(int)
    df = pd.DataFrame({
        "bolum": bolum,
        "cinsiyet": cinsiyet,
        "deneyim_yil": deneyim.round(2),
        "egitim_yil": egitim.astype(float),
        "maas_bin_tl": maas.round(2),
        "performans_puani": performans.round(2),
        "egitim_oncesi_puan": once.round(2),
        "egitim_sonrasi_puan": sonra.round(2),
        "terfi": terfi,
    }, index=pd.RangeIndex(1, n + 1, name="gozlem"))
    return df


def alt_bilgi_html() -> str:
    return f"""
<div style="margin-top:48px;padding:20px 0 8px;border-top:1px solid rgba(176,141,87,0.35);
            font-size:12px;line-height:1.7;color:#A4A7AA;">
  <b style="color:#F3F3F4;">İstatistik Analiz Paketi</b> · Mustafa Sabri Doğruyol tarafından geliştirildi.
  Sonuçlar eğitim ve ön analiz amaçlıdır; akademik ya da resmî çalışmalarda yöntem varsayımlarını ayrıca doğrulayın.<br>
  <a href="{SAYFA}" target="_blank" style="color:#CDAE7A;">Araç hakkında</a> ·
  <a href="{SITE}" target="_blank" style="color:#CDAE7A;">msabridogruyol.com</a> ·
  <a href="{KAYNAK}" target="_blank" style="color:#CDAE7A;">Kaynak kod</a>
  <br>{"Dosyalarınız tarayıcınızda işlenir; hiçbir sunucuya gönderilmez." if TARAYICIDA else "Yüklediğiniz dosyalar yalnızca bu oturumda işlenir, saklanmaz."}
</div>"""


def tasima_notu(st) -> None:
    """Eski Streamlit Cloud adresinde çalışırken kullanıcıyı sitedeki güncel adrese yönlendirir."""
    if not TARAYICIDA:
        st.info(f"Bu aracın güncel ve her zaman açık sürümü artık sitemde çalışıyor: [{SAYFA}]({SAYFA})")
