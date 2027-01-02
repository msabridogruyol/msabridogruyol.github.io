import warnings
import numpy as np
import pandas as pd
import streamlit as st
from ortak import ornek_veri, alt_bilgi_html, tasima_notu
from veri import veri_paneli
import analiz as A
import io
import plotly.graph_objects as go
import plotly.figure_factory as ff
from itertools import combinations

warnings.filterwarnings("ignore")

# ─────────────────────────────────────────
# SAYFA AYARLARI
# ─────────────────────────────────────────
st.set_page_config(
    page_title="İstatistik Analiz Paketi | Mustafa Sabri Doğruyol",
    page_icon=None,
    layout="wide",
    initial_sidebar_state="expanded",
)
tasima_notu(st)

# ─────────────────────────────────────────
# COUNTER
# ─────────────────────────────────────────
_chart_counter = {"n": 0}
def _next_key():
    _chart_counter["n"] += 1
    return f"chart_{_chart_counter['n']}"

# ─────────────────────────────────────────
# CSS
# ─────────────────────────────────────────
st.markdown("""
<style>
/* Dosya yükleme alanı: Streamlit'in İngilizce metinleri yerine Türkçe */
[data-testid="stFileUploaderDropzone"] button [data-testid="stMarkdownContainer"] p { font-size: 0 !important; }
[data-testid="stFileUploaderDropzone"] button [data-testid="stMarkdownContainer"] p::after { content: "Dosya seç"; font-size: 14px; }
[data-testid="stFileUploaderDropzoneInstructions"] span { font-size: 0 !important; }
[data-testid="stFileUploaderDropzoneInstructions"] span::after { content: "Dosya başına en fazla 200 MB · XLSX, XLS, CSV, TXT"; font-size: 13px; }
[data-testid="stToolbar"]   { display: none !important; }
[data-testid="stDecoration"]{ display: none !important; }
#MainMenu { display: none !important; }
footer    { display: none !important; }

.stApp { background-color: #0E1526; color: #F3F3F4; }

[data-testid="stSidebar"] {
    background-color: #121B30 !important;
    border-right: 1px solid rgba(176,141,87,0.15);
}
[data-testid="stSidebar"] * { color: #F3F3F4 !important; }
[data-testid="stSidebar"] .stSelectbox > div > div {
    background: #18223A !important;
    border-color: rgba(176,141,87,0.3) !important;
}

.stTabs [data-baseweb="tab-list"] {
    background-color: #121B30;
    border-bottom: 1px solid rgba(176,141,87,0.2);
    gap: 4px;
}
.stTabs [data-baseweb="tab"] {
    background-color: transparent;
    color: #A4A7AA !important;
    border: 1px solid transparent;
    border-radius: 4px 4px 0 0;
    padding: 8px 20px;
    font-size: 13px;
}
.stTabs [aria-selected="true"] {
    background-color: #18223A !important;
    color: #CDAE7A !important;
    border-color: rgba(176,141,87,0.3) !important;
    border-bottom-color: #18223A !important;
}

[data-testid="stDataFrame"] {
    border: 1px solid rgba(176,141,87,0.2);
    border-radius: 4px;
}
[data-testid="stDataFrame"] th {
    background-color: #18223A !important;
    color: #CDAE7A !important;
    border-bottom: 1px solid rgba(176,141,87,0.3) !important;
    font-size: 12px;
}
[data-testid="stDataFrame"] td {
    color: #F3F3F4 !important;
    background-color: #121B30 !important;
    border-color: rgba(176,141,87,0.1) !important;
    font-size: 13px;
}
[data-testid="stDataFrame"] tr:hover td {
    background-color: #18223A !important;
}

.stButton > button {
    background-color: #3A4D7A;
    color: #F3F3F4;
    border: 1px solid rgba(176,141,87,0.3);
    border-radius: 3px;
    font-size: 12px;
    letter-spacing: 1px;
}
.stButton > button:hover {
    background-color: #CDAE7A;
    color: #0E1526;
}
[data-testid="stDownloadButton"] > button {
    background-color: transparent;
    color: #CDAE7A;
    border: 1px solid rgba(176,141,87,0.4);
    border-radius: 3px;
    font-size: 12px;
}
.stSelectbox > div > div {
    background-color: #18223A !important;
    border-color: rgba(176,141,87,0.3) !important;
    color: #F3F3F4 !important;
}
[data-testid="stFileUploader"] {
    background-color: #18223A;
    border: 1px dashed rgba(176,141,87,0.3);
    border-radius: 4px;
}
h1, h2, h3, h4 { color: #F3F3F4 !important; font-weight: 500; }
.stMarkdown p, .stMarkdown li { color: #D6D7DA !important; line-height: 1.8; }
.stMarkdown strong { color: #F3F3F4 !important; }
.stMarkdown blockquote {
    border-left: 3px solid #3A4D7A;
    background: rgba(58,77,122,0.1);
    padding: 8px 16px;
    border-radius: 0 4px 4px 0;
    color: #A4A7AA !important;
}
hr { border-color: rgba(176,141,87,0.15) !important; }
[data-testid="stAlert"] {
    background-color: #18223A !important;
    border-color: rgba(176,141,87,0.3) !important;
    color: #F3F3F4 !important;
}
[data-testid="stMetricValue"] { color: #CDAE7A !important; font-size: 22px !important; }
[data-testid="stMetricLabel"] { color: #A4A7AA !important; font-size: 11px !important; }
</style>
""", unsafe_allow_html=True)

# ─────────────────────────────────────────
# BAŞLIK
# ─────────────────────────────────────────
import base64, os

def get_profile_img():
    img_path = "profil_daire.png"
    if os.path.exists(img_path):
        with open(img_path, "rb") as f:
            return base64.b64encode(f.read()).decode()
    return None

_prof_b64 = get_profile_img()
_prof_html = (
    f'<img src="data:image/png;base64,{_prof_b64}" style="'
    'width:52px;height:52px;border-radius:50%;border:2px solid rgba(176,141,87,0.4);'
    'object-fit:cover;object-position:center top;">'
) if _prof_b64 else '<div style="width:52px;height:52px;border-radius:50%;background:#3A4D7A;border:2px solid rgba(176,141,87,0.4);"></div>'

st.markdown(f"""
<div style="padding:32px 0 24px 0;border-bottom:1px solid rgba(176,141,87,0.15);margin-bottom:24px;">
    <div style="display:flex;align-items:center;gap:16px;margin-bottom:8px;">
        {_prof_html}
        <div>
            <div style="font-size:22px;font-weight:600;color:#F3F3F4;letter-spacing:-0.3px;">
                İstatistik Analiz Paketi
            </div>
            <div style="font-size:12px;color:#A4A7AA;letter-spacing:2px;text-transform:uppercase;margin-top:2px;">
                Mustafa Sabri Doğruyol &nbsp;·&nbsp; msabridogruyol.com
            </div>
        </div>
    </div>
    <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;">
        <span style="font-size:11px;color:#CDAE7A;border:1px solid rgba(176,141,87,0.25);padding:3px 10px;border-radius:2px;letter-spacing:1px;">Tanımlayıcı</span>
        <span style="font-size:11px;color:#CDAE7A;border:1px solid rgba(176,141,87,0.25);padding:3px 10px;border-radius:2px;letter-spacing:1px;">Hipotez</span>
        <span style="font-size:11px;color:#CDAE7A;border:1px solid rgba(176,141,87,0.25);padding:3px 10px;border-radius:2px;letter-spacing:1px;">Regresyon</span>
        <span style="font-size:11px;color:#CDAE7A;border:1px solid rgba(176,141,87,0.25);padding:3px 10px;border-radius:2px;letter-spacing:1px;">Dağılım</span>
    </div>
</div>
""", unsafe_allow_html=True)

# ─────────────────────────────────────────
# SIDEBAR
# ─────────────────────────────────────────
with st.sidebar:
    st.markdown("""
    <div style="padding:16px 0 8px 0;border-bottom:1px solid rgba(176,141,87,0.15);margin-bottom:16px;">
        <div style="font-size:13px;font-weight:600;color:#F3F3F4;">📊 İstatistik Analiz</div>
        <div style="font-size:10px;color:#A4A7AA;letter-spacing:2px;margin-top:3px;">MUSTAFA SABRİ DOĞRUYOL</div>
    </div>
    """, unsafe_allow_html=True)

    alpha = st.selectbox("Anlamlılık Düzeyi (α)", [0.01, 0.05, 0.10], index=1)
    st.markdown("""
    <div style="font-size:11px;color:#6B6E70;line-height:1.8;margin-top:8px;">
        <div style="color:#CDAE7A;font-size:10px;letter-spacing:2px;margin-bottom:8px;">KULLANIM</div>
        1. Veri bölümünden dosya yükle, tablo yapıştır ya da örnek veriyi aç<br>
        2. Sayısal ve kategorik değişkenleri kontrol et<br>
        3. Sekme, test ve değişken seç<br>
        4. ▶ Çalıştır düğmesine bas
    </div>
    """, unsafe_allow_html=True)

# ─────────────────────────────────────────
# VERİ YÜKLEME
# ─────────────────────────────────────────
BICIM = ("Biçim: ilk satır sütun adları, her satır bir gözlem. Sayısal değişkenler ve isteğe bağlı kategorik (grup) "
         "sütunları olabilir; ör. bolum, cinsiyet, maas. Excel (.xlsx) ve CSV desteklenir; Türkçe ondalık virgül otomatik tanınır.")
with st.container(border=True):
    VERI = veri_paneli(st, "ist", ornek_veri, BICIM)
if VERI is None:
    st.markdown("**İstatistik Analiz Paketi**, verinizde tanımlayıcı istatistik, hipotez testleri, regresyon ve dağılım analizlerini "
                "çalıştırır ve sonuçları otomatik olarak yorumlar. Başlamak için yukarıdan bir dosya yükleyin ya da örnek veriyi açın.")
    st.button("Örnek veriyle dene", key="ornek_ana", type="primary",
              on_click=lambda: st.session_state.update(veri_kaynak="Örnek veri"))
    st.markdown(alt_bilgi_html(), unsafe_allow_html=True)
    st.stop()

df_raw = VERI["df"]
VERI_ADI = VERI["ad"]
KAT = VERI["kategorik"]
KAT_NAMES = list(KAT.columns)
st.markdown("#### 4 · Analiz")

VARIABLES = {col: df_raw[col] for col in df_raw.columns}
VAR_NAMES = list(VARIABLES.keys())

with st.sidebar:
    st.markdown("---")
    st.markdown(f"**Veri:** {VERI_ADI}")
    st.markdown(f"**Gözlem:** {len(df_raw)}  ·  **Sayısal:** {len(VAR_NAMES)}  ·  **Kategorik:** {len(KAT_NAMES)}")

# ─────────────────────────────────────────
# RENK PALETİ & YARDIMCILAR
# ─────────────────────────────────────────
PALETTE = ["#CDAE7A","#3A4D7A","#81c784","#f3b235","#d264c8","#e67832","#e57373","#64b5f6"]
LAYOUT  = dict(
    paper_bgcolor="#0E1526", plot_bgcolor="#121B30",
    font=dict(color="#F3F3F4", size=11),
    xaxis=dict(gridcolor="rgba(176,141,87,0.06)", linecolor="rgba(176,141,87,0.15)",
               tickfont=dict(size=10, color="#A4A7AA")),
    yaxis=dict(gridcolor="rgba(176,141,87,0.06)", linecolor="rgba(176,141,87,0.15)",
               tickfont=dict(size=10, color="#A4A7AA")),
    legend=dict(bgcolor="#18223A", bordercolor="rgba(176,141,87,0.2)", borderwidth=1,
                font=dict(size=10, color="#D6D7DA")),
    margin=dict(l=48, r=16, t=24, b=40),
)

def karar(p, reverse=False):
    if reverse:
        return "🔴 H0 Reddedildi" if p < alpha else "🟢 H0 Reddedilemedi"
    return "🟢 H0 Reddedildi" if p <= alpha else "🔴 H0 Reddedilemedi"

def etki_d(d):
    d = abs(d)
    return "çok küçük" if d < 0.2 else "küçük" if d < 0.5 else "orta" if d < 0.8 else "büyük"

def df_to_excel(results_dict):
    buf = io.BytesIO()
    with pd.ExcelWriter(buf, engine="xlsxwriter") as writer:
        wb = writer.book
        fmt_h = wb.add_format({"bold":True,"bg_color":"#1F4E79","font_color":"white","border":1})
        fmt_n = wb.add_format({"border":1})
        for sheet, df in results_dict.items():
            df.to_excel(writer, sheet_name=sheet[:31], index=False, startrow=1)
            ws = writer.sheets[sheet[:31]]
            for c, col in enumerate(df.columns):
                ws.write(1, c, col, fmt_h)
                ws.set_column(c, c, max(len(str(col))+4, 14))
            for r in range(len(df)):
                for c in range(len(df.columns)):
                    v_ = df.iloc[r, c]
                    if v_ is None or (isinstance(v_, float) and not np.isfinite(v_)):
                        ws.write_blank(r+2, c, None, fmt_n)
                    else:
                        ws.write(r+2, c, v_, fmt_n)
    return buf.getvalue()

# ═══════════════════════════════════════════════════════
# SEKMELER
# ═══════════════════════════════════════════════════════
tab1, tab2, tab3, tab4 = st.tabs([
    "📋 Tanımlayıcı İstatistik",
    "🧪 Hipotez Testleri",
    "📈 Regresyon Analizi",
    "🔔 Dağılım Analizleri",
])

# ═══════════════════════════════════════════════════════
# TAB 1: TANIMLAIYICI İSTATİSTİK
# ═══════════════════════════════════════════════════════
with tab1:
    c1_, c2_ = st.columns(2)
    t1_grup = c1_.selectbox("Gruplara göre özet (isteğe bağlı)", ["(yok)"] + KAT_NAMES, key="t1_grup") if KAT_NAMES else "(yok)"
    c2_.radio("Korelasyon yöntemi", ["Pearson", "Spearman"], horizontal=True, key="t1_kor",
              help="Pearson doğrusal ilişkiyi ölçer ve normallik varsayar; Spearman sıralara dayanır, aykırı değerlere ve doğrusal olmayan tekdüze ilişkilere dayanıklıdır.")
    run_t1 = st.button("▶ Analizi Çalıştır", key="run_t1")

    if run_t1:
        results_export = {}

        # Özet tablo
        desc = df_raw.describe().T
        desc["Çarpıklık"] = df_raw.skew()
        desc["Basıklık"]  = df_raw.kurt()
        desc["Eksik"]     = df_raw.isnull().sum()
        desc["Medyan"]    = df_raw.median()
        desc["Varyans"]   = df_raw.var()
        desc["CV (%)"]    = (df_raw.std() / df_raw.mean().abs() * 100).round(2)
        desc = desc[["count","mean","std","Varyans","min","25%","Medyan","75%","max",
                      "Çarpıklık","Basıklık","Eksik","CV (%)"]].round(4)
        desc.columns = ["N","Ortalama","Std.Sapma","Varyans","Min","Q1","Medyan",
                         "Q3","Max","Çarpıklık","Basıklık","Eksik","CV (%)"]
        st.subheader("Özet İstatistikler")
        st.dataframe(desc, width="stretch")
        results_export["Özet"] = desc.reset_index().rename(columns={"index":"Değişken"})

        if t1_grup != "(yok)":
            grup_ozet = pd.concat([df_raw, KAT[[t1_grup]]], axis=1).groupby(t1_grup)[VAR_NAMES].agg(["count", "mean", "std"]).round(3)
            grup_ozet.columns = [f"{a} · { {'count': 'n', 'mean': 'ortalama', 'std': 'std. sapma'}[b]}" for a, b in grup_ozet.columns]
            st.subheader(f"{t1_grup} gruplarına göre özet")
            st.dataframe(grup_ozet, width="stretch")
            results_export["Gruplara_gore"] = grup_ozet.reset_index()
        for k in KAT_NAMES:
            fr = KAT[k].value_counts(dropna=False).rename_axis(k).reset_index(name="Frekans")
            fr["Yüzde"] = (fr["Frekans"] / fr["Frekans"].sum() * 100).round(1)
            st.markdown(f"**{k}: frekans tablosu**")
            st.dataframe(fr, width="stretch", hide_index=True)

        # ── Otomatik yorum ──
        from scipy import stats as _st
        n_top = len(df_raw)
        satir_v, aykiri_rows = [], []
        for var in VAR_NAMES:
            s_ = df_raw[var].dropna()
            if len(s_) < 3:
                continue
            ay, alt_s, ust_s = A.aykiri_say(s_)
            cv = s_.std() / abs(s_.mean()) * 100 if s_.mean() != 0 else np.nan
            cv_t = "" if not np.isfinite(cv) else (f"; göreli yayılım düşük (CV %{cv:.0f})" if cv < 15 else f"; göreli yayılım orta (CV %{cv:.0f})" if cv < 35 else f"; göreli yayılım yüksek (CV %{cv:.0f})")
            satir_v.append(f"**{var}**: ortalama {s_.mean():.2f}, medyan {s_.median():.2f}; dağılım {A.carpiklik_sinifi(_st.skew(s_))}{cv_t}"
                           + (f"; {ay} aykırı değer" if ay else "") + ".")
            if ay:
                aykiri_rows.append({"Değişken": var, "Aykırı değer sayısı": ay, "Oran (%)": round(ay / len(s_) * 100, 1),
                                    "Alt sınır (Q1 − 1,5·IQR)": round(alt_s, 4), "Üst sınır (Q3 + 1,5·IQR)": round(ust_s, 4),
                                    "En küçük": round(s_.min(), 4), "En büyük": round(s_.max(), 4)})
        eksik_top = int(df_raw.isnull().sum().sum())
        carpik = [v for v in VAR_NAMES if len(df_raw[v].dropna()) > 2 and abs(_st.skew(df_raw[v].dropna())) >= 1]
        oneriler = []
        if carpik:
            oneriler.append(f"Belirgin çarpık değişkenlerde ({', '.join(carpik)}) ortalama yerine medyanı raporlayın; karşılaştırmalarda parametrik olmayan testleri (Mann-Whitney, Kruskal-Wallis) ya da log dönüşümünü değerlendirin.")
        if aykiri_rows:
            oneriler.append("Aykırı değerlerin veri girişi hatası mı yoksa gerçek uç gözlem mi olduğunu kontrol edin; hatalıysa düzeltin, gerçekse analizi onlarla ve onlarsız tekrarlayarak sonucun değişip değişmediğine bakın.")
        if eksik_top:
            oneriler.append(f"Toplam {eksik_top} eksik hücre var; analizler her değişken için mevcut gözlemlerle yapılır (ikili silme).")
        A.yorum_karti("Veri setinin genel görünümü",
                      durum=f"{n_top} gözlem, {len(VAR_NAMES)} sayısal" + (f" ve {len(KAT_NAMES)} kategorik" if KAT_NAMES else "") + " değişken incelendi.",
                      bulgular=satir_v, oneri=oneriler or ["Belirgin çarpıklık, aykırı değer ya da eksik veri sorunu görünmüyor; parametrik yöntemler için ön koşullar uygun görünüyor (normallik testleriyle doğrulayın)."])
        if aykiri_rows:
            st.subheader("Aykırı değerler (IQR yöntemi)")
            aykiri_df = pd.DataFrame(aykiri_rows)
            st.dataframe(aykiri_df, width="stretch", hide_index=True)
            results_export["Aykiri_Degerler"] = aykiri_df

        # ── Korelasyon matrisi (p-değerli) ──
        if len(VAR_NAMES) > 1:
            st.subheader("Korelasyon Matrisi")
            kor_yontem = st.session_state.get("t1_kor", "Pearson")
            corr = df_raw.corr(method=kor_yontem.lower()).round(3)
            pmat = pd.DataFrame(np.ones(corr.shape), index=corr.index, columns=corr.columns)
            ciftler = []
            for i_, a_ in enumerate(VAR_NAMES):
                for b_ in VAR_NAMES[i_ + 1:]:
                    d_ = df_raw[[a_, b_]].dropna()
                    if len(d_) < 4:
                        continue
                    r_, p_ = (_st.pearsonr if kor_yontem == "Pearson" else _st.spearmanr)(d_[a_], d_[b_])
                    pmat.loc[a_, b_] = pmat.loc[b_, a_] = p_
                    ciftler.append({"Değişken 1": a_, "Değişken 2": b_, "r": round(float(r_), 3), "p-value": round(float(p_), 4), "n": len(d_),
                                    "Güç": A.kor_gucu(r_), "Anlamlı": "✓" if p_ <= alpha else "✗"})
            yildiz = pmat.map(lambda p_: "***" if p_ < 0.001 else "**" if p_ < 0.01 else "*" if p_ < 0.05 else "")
            metin = corr.map(lambda v: f"{v:.2f}") + yildiz
            for v_ in VAR_NAMES:
                metin.loc[v_, v_] = "1"
            fig_corr = go.Figure(data=go.Heatmap(
                z=corr.values, x=corr.columns.tolist(), y=corr.columns.tolist(),
                colorscale=[[0, "#e57373"], [0.5, "#18223A"], [1, "#CDAE7A"]], zmin=-1, zmax=1,
                text=metin.values, texttemplate="%{text}", textfont=dict(size=11, color="#F3F3F4"),
                hovertemplate="%{y} × %{x}: %{z:.3f}<extra></extra>",
                colorbar=dict(tickfont=dict(color="#A4A7AA", size=10), outlinecolor="rgba(176,141,87,0.2)", outlinewidth=1, thickness=12),
            ))
            fig_corr.update_layout(**{**LAYOUT, "height": max(320, 60 + 46 * len(VAR_NAMES))})
            fig_corr.update_yaxes(automargin=True, autorange="reversed")
            fig_corr.update_xaxes(automargin=True)
            fig_corr.update_layout(margin=dict(l=12, r=16, t=16, b=40))
            st.plotly_chart(fig_corr, width="stretch", key=_next_key())
            st.caption(f"{kor_yontem} korelasyonu · * p < ,05  ** p < ,01  *** p < ,001")
            if ciftler:
                cdf = pd.DataFrame(ciftler).sort_values("r", key=lambda x: x.abs(), ascending=False)
                results_export["Korelasyonlar"] = cdf
                anl = cdf[cdf["p-value"] <= alpha]
                en = cdf.iloc[0]
                A.yorum_karti("Değişkenler arası ilişkiler",
                              durum=f"{len(cdf)} değişken çifti için {kor_yontem} korelasyonu hesaplandı (α = {alpha}).",
                              bulgular=[f"**{r['Değişken 1']} – {r['Değişken 2']}**: r = {r['r']:.2f} ({r['Güç']}), {A.p_tr(r['p-value'])}" for _, r in anl.head(5).iterrows()]
                                       or ["Hiçbir çift arasında anlamlı korelasyon bulunamadı."],
                              sonuc=f"{len(anl)} / {len(cdf)} çift anlamlı. En güçlü ilişki {en['Değişken 1']} ile {en['Değişken 2']} arasında (r = {en['r']:.2f}).",
                              oneri=(["|r| ≥ 0,8 olan açıklayıcıları aynı regresyon modeline birlikte koymak çoklu doğrusallığa yol açabilir."] if (cdf["r"].abs() >= 0.8).any() else [])
                                    + ["Korelasyon nedensellik göstermez; ilişkinin doğrusal olup olmadığını aşağıdaki dağılım grafiğinden kontrol edin."],
                              rapor=f"{en['Değişken 1']} ile {en['Değişken 2']} arasında {A.kor_gucu(en['r'])} yönlü {'anlamlı ' if en['p-value'] <= alpha else ''}bir ilişki bulunmuştur, "
                                    f"{'r' if kor_yontem == 'Pearson' else 'rₛ'}({int(en['n']) - 2}) = {A.tr(en['r'])}, {A.p_tr(en['p-value'])}.")
                with st.expander("Tüm korelasyon çiftleri (p-değerleriyle)"):
                    st.dataframe(cdf, width="stretch", hide_index=True)
                d_ = df_raw[[en["Değişken 1"], en["Değişken 2"]]].dropna()
                xs, ys = d_[en["Değişken 1"]].values, d_[en["Değişken 2"]].values
                egim, kes = np.polyfit(xs, ys, 1)
                fig_sc = go.Figure(go.Scatter(x=xs, y=ys, mode="markers", marker=dict(color="#CDAE7A", size=6, opacity=0.6), name="Gözlem"))
                xx = np.linspace(xs.min(), xs.max(), 50)
                fig_sc.add_trace(go.Scatter(x=xx, y=egim * xx + kes, mode="lines", line=dict(color="#f3b235", width=2), name="Doğrusal eğilim"))
                fig_sc.update_layout(**{**LAYOUT, "height": 320, "xaxis_title": en["Değişken 1"], "yaxis_title": en["Değişken 2"],
                                        "title": dict(text=f"En güçlü ilişki: {en['Değişken 1']} – {en['Değişken 2']}", font=dict(size=12, color="#D6D7DA"))})
                fig_sc.update_layout(margin=dict(l=48, r=16, t=40, b=40))
                st.plotly_chart(fig_sc, width="stretch", key=_next_key())

        # Kutu grafikleri
        fig_box = go.Figure()
        for i, var in enumerate(VAR_NAMES):
            fig_box.add_trace(go.Box(
                y=df_raw[var].dropna().values, name=var,
                marker_color=PALETTE[i % len(PALETTE)],
                line_color=PALETTE[i % len(PALETTE)],
                boxmean=True,
            ))
        fig_box.update_layout(**{**LAYOUT, "height":350})
        st.subheader("Kutu Grafikleri")
        st.caption("Kutu: çeyrekler arası aralık · çizgi: medyan · kesikli: ortalama · noktalar: aykırı değerler. Değişkenlerin ölçekleri çok farklıysa histogramlara bakın.")
        st.plotly_chart(fig_box, width="stretch", key=_next_key())

        # Histogramlar
        st.subheader("Dağılımlar")
        st.caption("Sarı eğri: aynı ortalama ve standart sapmalı normal dağılım. Sütunlar eğriden belirgin sapıyorsa dağılım normal değildir.")
        cols = st.columns(min(3, len(VAR_NAMES)))
        for i, var in enumerate(VAR_NAMES):
            with cols[i % len(cols)]:
                A.ciz(A.hist_normal(df_raw[var], var, PALETTE[i % len(PALETTE)]))

        if t1_grup != "(yok)":
            st.subheader(f"{t1_grup} gruplarına göre ortalamalar")
            for var in VAR_NAMES[:6]:
                gr_ = {str(g): df_raw.loc[KAT[t1_grup] == g, var] for g in KAT[t1_grup].dropna().unique()}
                A.ciz(A.ortalama_ga_fig(gr_, baslik=f"{var} — {t1_grup} gruplarında ortalama ve %95 güven aralığı"))

        excel_bytes = df_to_excel(results_export)
        st.download_button("⬇️ Excel'e Aktar", on_click="ignore", data=excel_bytes,
                           file_name="tanimlayici_istatistik.xlsx",
                           mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")

# ═══════════════════════════════════════════════════════
# TAB 2: HİPOTEZ TESTLERİ
# ═══════════════════════════════════════════════════════
with tab2:
    from scipy import stats

    TESTLER_H = [
        "Tek Örneklem t-Testi",
        "Bağımsız İki Örneklem t-Testi (Welch)",
        "Bağımlı İki Örneklem t-Testi (Eşleştirilmiş)",
        "Tek Yönlü ANOVA",
        "Kruskal-Wallis (Parametrik Olmayan ANOVA)",
        "Mann-Whitney U Testi",
        "Wilcoxon İşaret Sıralaması",
        "Ki-Kare Bağımsızlık Testi",
        "F-Testi (Varyans Eşitliği)",
        "Levene Testi (Varyans Homojenliği)",
    ]
    DUGME = dict(zip(TESTLER_H, ["run_h1", "run_h2", "run_h3", "run_anova", "run_kw", "run_mw", "run_wc", "run_chi", "run_fv", "run_lev"]))
    IKI = {"Bağımsız İki Örneklem t-Testi (Welch)", "Mann-Whitney U Testi", "F-Testi (Varyans Eşitliği)"}
    COK = {"Tek Yönlü ANOVA", "Kruskal-Wallis (Parametrik Olmayan ANOVA)", "Levene Testi (Varyans Homojenliği)"}
    ESLI = {"Bağımlı İki Örneklem t-Testi (Eşleştirilmiş)", "Wilcoxon İşaret Sıralaması"}
    ALT = {"two-sided": "İki yönlü (≠)", "less": "Sol (<)", "greater": "Sağ (>)"}

    test_h = st.selectbox("Test Seç", TESTLER_H, key="hyp_test")
    gruplar, esli, alt = None, None, "two-sided"

    if test_h in IKI | COK:
        secenek = ["Her sütun ayrı bir grup"] + (["Bir değer sütunu ve bir grup sütunu"] if KAT_NAMES else [])
        yapi = st.radio("Gruplar nasıl tanımlı?", secenek, horizontal=True, index=len(secenek) - 1, key="h_yapi")
        if yapi.startswith("Bir değer"):
            c1, c2 = st.columns(2)
            deger = c1.selectbox("Değer (sayısal)", VAR_NAMES, key="h_deger")
            grup = c2.selectbox("Grup (kategorik)", KAT_NAMES, key="h_grup")
            duzeyler = [d for d in pd.Series(KAT[grup]).dropna().unique()]
            if test_h in IKI:
                sec = st.multiselect("Karşılaştırılacak iki grup", duzeyler, default=duzeyler[:2], max_selections=2, key="h_duzey2")
            else:
                sec = st.multiselect("Karşılaştırılacak gruplar", duzeyler, default=duzeyler, key="h_duzeyN")
            gruplar = {f"{grup} = {d}": df_raw.loc[KAT[grup] == d, deger].dropna() for d in sec}
        elif test_h in IKI:
            c1, c2 = st.columns(2)
            v1 = c1.selectbox("Grup 1", VAR_NAMES, key="h_v1")
            v2 = c2.selectbox("Grup 2", [v for v in VAR_NAMES if v != v1], key="h_v2")
            gruplar = {v1: df_raw[v1].dropna(), v2: df_raw[v2].dropna()}
        else:
            sec = st.multiselect("Gruplar (her biri bir sütun)", VAR_NAMES, default=VAR_NAMES[:min(3, len(VAR_NAMES))], key="h_cols")
            gruplar = {v: df_raw[v].dropna() for v in sec}
    elif test_h in ESLI:
        c1, c2 = st.columns(2)
        v1 = c1.selectbox("Birinci ölçüm (ör. önce)", VAR_NAMES, key="h_e1")
        v2 = c2.selectbox("İkinci ölçüm (ör. sonra)", [v for v in VAR_NAMES if v != v1], key="h_e2")
        ortak_idx = df_raw[[v1, v2]].dropna().index
        esli = (v1, v2, df_raw.loc[ortak_idx, v1], df_raw.loc[ortak_idx, v2])
    elif test_h == "Tek Örneklem t-Testi":
        c1, c2 = st.columns(2)
        var_h = c1.selectbox("Değişken", VAR_NAMES, key="h1v")
        mu0 = c2.number_input("Karşılaştırılacak değer (μ₀)", value=float(round(df_raw[var_h].mean(), 2)), key="h1mu")
    elif test_h == "Ki-Kare Bağımsızlık Testi":
        adaylar = KAT_NAMES + [f"{v} (aralıklara bölünmüş)" for v in VAR_NAMES]
        c1, c2 = st.columns(2)
        k1 = c1.selectbox("Değişken 1", adaylar, key="chi1")
        k2 = c2.selectbox("Değişken 2", [a for a in adaylar if a != k1], key="chi2")
        if not KAT_NAMES or "(aralıklara bölünmüş)" in k1 + k2:
            dilim = st.slider("Sayısal değişkenler için aralık sayısı (eşit frekanslı)", 2, 6, 3, key="chi_bin")
        else:
            dilim = 3

    if test_h in {"Tek Örneklem t-Testi", "Bağımsız İki Örneklem t-Testi (Welch)", "Bağımlı İki Örneklem t-Testi (Eşleştirilmiş)", "Mann-Whitney U Testi", "Wilcoxon İşaret Sıralaması"}:
        alt = st.radio("Alternatif hipotez", list(ALT), format_func=lambda k: ALT[k], horizontal=True, key="h_alt")

    run_h = st.button("▶ Testi Çalıştır", key=DUGME[test_h])
    results_export = {}

    ertele = []

    def kutu(gr, baslik=None):
        ertele.append(A.ortalama_ga_fig(gr, baslik=baslik or "Grup ortalamaları ve %95 güven aralıkları (noktalar tek tek gözlemler)"))

    def p_y(p):
        return "< 0,0001" if p < 1e-4 else f"{p:.4f}"

    def varsayim_kontrol(gr, esli_fark=None):
        """Normallik (Shapiro-Wilk) ve varyans homojenliği (Levene); öneri metni döndürür."""
        satir, normal_degil = [], []
        ogeler = {"Farklar (2 − 1)": esli_fark} if esli_fark is not None else gr
        for ad, x in ogeler.items():
            x = pd.Series(x).dropna()
            if len(x) < 3:
                continue
            x_ = x.sample(5000, random_state=0) if len(x) > 5000 else x
            w_, pn = stats.shapiro(x_)
            satir.append({"Kontrol": f"Normallik — {ad}", "İstatistik": round(w_, 4), "p-value": round(pn, 4), "n": len(x),
                          "Sonuç": "🟢 Normal" if pn > alpha else ("🟡 Normal değil (n ≥ 30: merkezi limit teoremi nedeniyle tolere edilebilir)" if len(x) >= 30 else "🔴 Normal değil")})
            if pn <= alpha and len(x) < 30:
                normal_degil.append(str(ad))
        lev = None
        if esli_fark is None and len(gr) >= 2:
            lev = stats.levene(*[pd.Series(v).dropna() for v in gr.values()], center="median").pvalue
            satir.append({"Kontrol": "Varyans homojenliği (Levene)", "İstatistik": None, "p-value": round(lev, 4), "n": None,
                          "Sonuç": "🟢 Homojen" if lev > alpha else "🟡 Homojen değil"})
        with st.expander("Varsayım kontrolleri", expanded=bool(normal_degil)):
            st.dataframe(pd.DataFrame(satir), width="stretch", hide_index=True)
        return normal_degil, lev

    if run_h:
        ret = None
        kart = {}
        ertele.clear()
        if test_h in IKI | COK:
            gruplar = {k: v for k, v in (gruplar or {}).items() if len(v) >= 2}
            if len(gruplar) < 2:
                st.error("Karşılaştırma için her birinde en az 2 gözlem olan en az iki grup seçin.")
                st.stop()
            ozet = pd.DataFrame([{"Grup": k, "n": len(v), "Ortalama": round(v.mean(), 4), "%95 GA": "[{:.3f}; {:.3f}]".format(*A.ga_ortalama(v)),
                                  "Medyan": round(v.median(), 4), "Std. sapma": round(v.std(), 4)} for k, v in gruplar.items()])
            st.dataframe(ozet, width="stretch", hide_index=True)
            (a_ad, a), (b_ad, b) = list(gruplar.items())[:2]
        ALT_METIN = {"two-sided": "", "less": " (tek yönlü, <)", "greater": " (tek yönlü, >)"}.get(alt, "")

        if test_h == "Tek Örneklem t-Testi":
            s = df_raw[var_h].dropna()
            normal_degil, _ = varsayim_kontrol({var_h: s})
            t_stat, p_val = stats.ttest_1samp(s, popmean=mu0, alternative=alt)
            d = (s.mean() - mu0) / s.std()
            lo, hi = A.ga_ortalama(s)
            df_res = pd.DataFrame([{"Değişken": var_h, "μ₀": mu0, "Ortalama": round(s.mean(), 4), "%95 GA (ortalama)": f"[{lo:.4f}; {hi:.4f}]", "t": round(t_stat, 4),
                                    "sd": len(s) - 1, "p-value": round(p_val, 4), "Cohen d": round(d, 3), "n": len(s), "Karar": karar(p_val)}])
            ret = p_val <= alpha
            kart = dict(baslik="Tek örneklem t-testi",
                        durum=f"{var_h} ortalamasının μ₀ = {mu0} değerinden farklı olup olmadığı sınandı (n = {len(s)}){ALT_METIN}.",
                        bulgular=[f"Örneklem ortalaması {s.mean():.4f}, %95 güven aralığı [{lo:.4f}; {hi:.4f}].",
                                  f"t({len(s) - 1}) = {t_stat:.3f}, {A.pe(p_val)}; etki büyüklüğü Cohen d = {d:.2f} ({etki_d(d)})."],
                        sonuc=("**Fark anlamlıdır**: ortalama μ₀'dan " + ("yüksektir." if s.mean() > mu0 else "düşüktür.")) if ret else "**Anlamlı fark yok**: ortalamanın μ₀'a eşit olduğu reddedilemedi.",
                        oneri=([f"Dağılım normal değil ve n küçük; Wilcoxon işaret sıralaması testiyle doğrulayın."] if normal_degil else [])
                              + (["Fark anlamlı ama etki çok küçük; pratik önemi sınırlı olabilir."] if ret and abs(d) < 0.2 else []),
                        rapor=f"{var_h} ortalaması (Ort = {A.tr(s.mean())}, SS = {A.tr(s.std())}) test değeri olan {A.tr(mu0)}'dan "
                              f"{'anlamlı düzeyde farklı bulunmuştur' if ret else 'anlamlı düzeyde farklı bulunmamıştır'}, t({len(s) - 1}) = {A.tr(t_stat)}, {A.p_tr(p_val)}, d = {A.tr(d)}.")
            ertele.append(A.hist_normal(s, var_h))

        elif test_h == "Bağımsız İki Örneklem t-Testi (Welch)":
            normal_degil, lev = varsayim_kontrol(gruplar)
            tt = stats.ttest_ind(a, b, equal_var=False, alternative=alt)
            t_stat, p_val = tt.statistic, tt.pvalue
            sdf = float(tt.df)
            gci = tt.confidence_interval()
            d = (a.mean() - b.mean()) / np.sqrt((a.var() + b.var()) / 2)
            df_res = pd.DataFrame([{"Grup 1": a_ad, "Grup 2": b_ad, "Fark": round(a.mean() - b.mean(), 4), "%95 GA (fark)": f"[{gci.low:.4f}; {gci.high:.4f}]",
                                    "t (Welch)": round(t_stat, 4), "sd": round(sdf, 1), "p-value": round(p_val, 4), "Cohen d": round(d, 3), "Karar": karar(p_val)}])
            ret = p_val <= alpha
            yuksek = a_ad if a.mean() > b.mean() else b_ad
            kart = dict(baslik="Bağımsız iki örneklem t-testi (Welch)",
                        durum=f"{a_ad} (n = {len(a)}) ve {b_ad} (n = {len(b)}) ortalamaları karşılaştırıldı{ALT_METIN}.",
                        bulgular=[f"Ortalamalar: {a_ad} {a.mean():.4f}, {b_ad} {b.mean():.4f}; fark {a.mean() - b.mean():.4f}, %95 GA [{gci.low:.4f}; {gci.high:.4f}].",
                                  f"t({sdf:.1f}) = {t_stat:.3f}, {A.pe(p_val)}; Cohen d = {d:.2f} ({etki_d(d)})."],
                        sonuc=f"**Fark anlamlıdır**: {yuksek} grubunun ortalaması daha yüksektir." if ret else "**Anlamlı fark yok**: güven aralığı sıfırı içeriyor.",
                        oneri=([f"{', '.join(normal_degil)} grubunda normallik sağlanmıyor ve n küçük; Mann-Whitney U testiyle doğrulayın."] if normal_degil else [])
                              + ["Welch düzeltmesi varyansların eşit olmasını gerektirmez; bu nedenle sonuç Levene sonucundan bağımsız olarak geçerlidir."],
                        rapor=f"{a_ad} (Ort = {A.tr(a.mean())}, SS = {A.tr(a.std())}) ile {b_ad} (Ort = {A.tr(b.mean())}, SS = {A.tr(b.std())}) arasındaki fark "
                              f"{'anlamlıdır' if ret else 'anlamlı değildir'}, t({A.tr(sdf, 1)}) = {A.tr(t_stat)}, {A.p_tr(p_val)}, d = {A.tr(d)}, "
                              f"%95 GA [{A.tr(gci.low)}; {A.tr(gci.high)}].")
            kutu(gruplar)

        elif test_h in ESLI:
            v1, v2, s1, s2 = esli
            fark = s2 - s1
            normal_degil, _ = varsayim_kontrol(None, esli_fark=fark)
            if test_h.startswith("Bağımlı"):
                tt = stats.ttest_rel(s2, s1, alternative=alt)
                t_stat, p_val = tt.statistic, tt.pvalue
                gci = tt.confidence_interval()
                dz = fark.mean() / fark.std()
                df_res = pd.DataFrame([{"Birinci": v1, "İkinci": v2, "Ortalama fark (2 − 1)": round(fark.mean(), 4), "%95 GA (fark)": f"[{gci.low:.4f}; {gci.high:.4f}]",
                                        "t": round(t_stat, 4), "sd": len(fark) - 1, "p-value": round(p_val, 4), "Cohen dz": round(dz, 3), "n": len(fark), "Karar": karar(p_val)}])
                ret = p_val <= alpha
                kart = dict(baslik="Eşleştirilmiş örneklem t-testi",
                            durum=f"{len(fark)} birimin {v1} ve {v2} ölçümleri karşılaştırıldı{ALT_METIN}.",
                            bulgular=[f"Ortalama değişim (2 − 1) {fark.mean():.4f}, %95 GA [{gci.low:.4f}; {gci.high:.4f}].",
                                      f"t({len(fark) - 1}) = {t_stat:.3f}, {A.pe(p_val)}; dz = {dz:.2f} ({etki_d(dz)}).",
                                      f"Birimlerin %{(fark > 0).mean() * 100:.0f}'inde artış, %{(fark < 0).mean() * 100:.0f}'inde azalış var."],
                            sonuc=("**Değişim anlamlıdır** (" + ("artış" if fark.mean() > 0 else "azalış") + ").") if ret else "**Anlamlı değişim yok**.",
                            oneri=["Farkların dağılımı normal değil ve n küçük; Wilcoxon işaret sıralaması testiyle doğrulayın."] if normal_degil else None,
                            rapor=f"{v1} (Ort = {A.tr(s1.mean())}) ile {v2} (Ort = {A.tr(s2.mean())}) ölçümleri arasındaki fark "
                                  f"{'anlamlıdır' if ret else 'anlamlı değildir'}, t({len(fark) - 1}) = {A.tr(t_stat)}, {A.p_tr(p_val)}, dz = {A.tr(dz)}.")
            else:
                w_stat, p_val = stats.wilcoxon(s2, s1, alternative=alt)
                z_ = stats.norm.isf(p_val / 2) if alt == "two-sided" else stats.norm.isf(p_val)
                r_ = z_ / np.sqrt(len(fark))
                df_res = pd.DataFrame([{"Birinci": v1, "İkinci": v2, "Medyan fark (2 − 1)": round(fark.median(), 4), "W": round(w_stat, 4),
                                        "p-value": round(p_val, 4), "Etki r": round(r_, 3), "n": len(fark), "Karar": karar(p_val)}])
                ret = p_val <= alpha
                kart = dict(baslik="Wilcoxon işaret sıralaması testi",
                            durum=f"{len(fark)} birimin {v1} ve {v2} ölçümleri sıralara dayalı olarak karşılaştırıldı{ALT_METIN}.",
                            bulgular=[f"Medyan değişim {fark.median():.4f}; W = {w_stat:.1f}, {A.pe(p_val)}; etki r = {r_:.2f} "
                                      f"({'küçük' if r_ < 0.3 else 'orta' if r_ < 0.5 else 'büyük'})."],
                            sonuc="**Değişim anlamlıdır**." if ret else "**Anlamlı değişim yok**.",
                            rapor=f"Wilcoxon işaret sıralaması testi, {v1} ile {v2} arasında {'anlamlı' if ret else 'anlamlı olmayan'} bir fark göstermiştir, "
                                  f"W = {A.tr(w_stat, 1)}, {A.p_tr(p_val)}, r = {A.tr(r_)}.")
            # Önce–sonra çizgi grafiği
            fig = go.Figure()
            n_goster = min(len(s1), 150)
            for i_ in range(n_goster):
                yukari = s2.iloc[i_] >= s1.iloc[i_]
                fig.add_trace(go.Scatter(x=[v1, v2], y=[s1.iloc[i_], s2.iloc[i_]], mode="lines+markers",
                                         line=dict(color="rgba(129,199,132,0.35)" if yukari else "rgba(229,115,115,0.35)", width=1),
                                         marker=dict(size=4), hoverinfo="skip"))
            fig.add_trace(go.Scatter(x=[v1, v2], y=[s1.mean(), s2.mean()], mode="lines+markers", line=dict(color="#CDAE7A", width=4),
                                     marker=dict(size=12, symbol="diamond"), name="Ortalama"))
            fig.update_layout(**{**LAYOUT, "height": 340, "showlegend": False,
                                 "title": dict(text="Birim bazında değişim (yeşil: artış, kırmızı: azalış; kalın: ortalama)", font=dict(size=12, color="#D6D7DA"))})
            fig.update_layout(margin=dict(l=48, r=16, t=40, b=40))
            ertele.append(fig)

        elif test_h == "Tek Yönlü ANOVA":
            from statsmodels.stats.oneway import anova_oneway
            normal_degil, lev_p = varsayim_kontrol(gruplar)
            g = list(gruplar.values())
            f_stat, p_val = stats.f_oneway(*g)
            w = anova_oneway(g, use_var="unequal")
            tum = pd.concat(g)
            eta2 = sum(len(x) * (x.mean() - tum.mean()) ** 2 for x in g) / ((tum - tum.mean()) ** 2).sum()
            k_, N_ = len(g), len(tum)
            omega2 = max(0.0, (f_stat - 1) * (k_ - 1) / ((f_stat - 1) * (k_ - 1) + N_))
            df_res = pd.DataFrame([
                {"Test": "Klasik ANOVA (eşit varyans)", "F": round(f_stat, 4), "sd": f"({k_ - 1}, {N_ - k_})", "p-value": round(p_val, 4), "η²": round(eta2, 3), "ω²": round(omega2, 3), "Karar": karar(p_val)},
                {"Test": "Welch ANOVA (eşit olmayan varyans)", "F": round(float(w.statistic), 4), "sd": f"({k_ - 1}, {float(w.df[1]):.1f})", "p-value": round(float(w.pvalue), 4), "η²": None, "ω²": None, "Karar": karar(float(w.pvalue))},
            ])
            welch = lev_p is not None and lev_p <= alpha
            esas = float(w.pvalue) if welch else p_val
            ret = esas <= alpha
            satirlar = []
            for (n1, x1), (n2, x2) in combinations(gruplar.items(), 2):
                tt_ = stats.ttest_ind(x1, x2, equal_var=False)
                satirlar.append({"Grup 1": n1, "Grup 2": n2, "Fark": round(x1.mean() - x2.mean(), 4), "t": round(tt_.statistic, 4),
                                 "p": round(tt_.pvalue, 4), "p (Holm)": None})
            anl_ikili = []
            if satirlar:
                from statsmodels.stats.multitest import multipletests
                holm = multipletests([s_["p"] for s_ in satirlar], method="holm")[1]
                for s_, h in zip(satirlar, holm):
                    s_["p (Holm)"] = round(h, 4)
                    s_["Karar"] = karar(h)
                    if h <= alpha:
                        anl_ikili.append(f"{s_['Grup 1']} – {s_['Grup 2']} (fark {s_['Fark']:.3f})")
            sira = sorted(gruplar.items(), key=lambda kv: kv[1].mean(), reverse=True)
            kart = dict(baslik="Tek yönlü varyans analizi (ANOVA)",
                        durum=f"{k_} grubun ortalamaları karşılaştırıldı (toplam n = {N_}). Levene {A.pe(lev_p)}; bu nedenle **{'Welch' if welch else 'klasik'} ANOVA** esas alındı.",
                        bulgular=[f"{'Welch' if welch else 'Klasik'} ANOVA: F = {float(w.statistic) if welch else f_stat:.3f}, {A.pe(esas)}.",
                                  f"η² = {eta2:.3f}, ω² = {omega2:.3f}: grupların açıkladığı değişkenlik payı yaklaşık %{omega2 * 100:.1f} "
                                  f"({'küçük' if omega2 < 0.06 else 'orta' if omega2 < 0.14 else 'büyük'} etki).",
                                  "Ortalama sırası: " + " > ".join(f"{k} ({v.mean():.2f})" for k, v in sira) + "."],
                        sonuc=("**En az bir grup farklıdır.** " + (f"Holm düzeltmeli ikili karşılaştırmalarda anlamlı farklar: {'; '.join(anl_ikili)}." if anl_ikili else "İkili karşılaştırmalarda düzeltme sonrası anlamlı fark kalmadı."))
                              if ret else "**Grup ortalamaları arasında anlamlı fark yok.**",
                        oneri=[f"{', '.join(normal_degil)} grubunda normallik sağlanmıyor; Kruskal-Wallis testiyle doğrulayın."] if normal_degil else None,
                        rapor=f"Tek yönlü varyans analizi sonucunda gruplar arasında {'anlamlı' if ret else 'anlamlı olmayan'} bir fark bulunmuştur, "
                              + (f"Welch F({k_ - 1}, {A.tr(float(w.df[1]), 1)}) = {A.tr(float(w.statistic))}" if welch else f"F({k_ - 1}, {N_ - k_}) = {A.tr(f_stat)}")
                              + f", {A.p_tr(esas)}, ω² = {A.tr(omega2)}.")
            if satirlar:
                st.markdown("**İkili karşılaştırmalar (Welch t, Holm düzeltmeli)**")
                st.dataframe(pd.DataFrame(satirlar), width="stretch", hide_index=True)
                results_export["Ikili"] = pd.DataFrame(satirlar)
            kutu(gruplar)

        elif test_h == "Kruskal-Wallis (Parametrik Olmayan ANOVA)":
            g = list(gruplar.values())
            h_stat, p_val = stats.kruskal(*g)
            n = sum(len(x) for x in g)
            eps2 = h_stat / (n - 1)
            df_res = pd.DataFrame([{"Gruplar": ", ".join(map(str, gruplar)), "H": round(h_stat, 4), "sd": len(g) - 1, "p-value": round(p_val, 4),
                                    "ε²": round(eps2, 3), "Karar": karar(p_val)}])
            ret = p_val <= alpha
            ikili = []
            if ret and len(g) > 2:
                from statsmodels.stats.multitest import multipletests
                cift = list(combinations(gruplar.items(), 2))
                pv = [stats.mannwhitneyu(x1, x2).pvalue for (_, x1), (_, x2) in cift]
                holm = multipletests(pv, method="holm")[1]
                ikili = [f"{n1} – {n2}" for ((n1, _), (n2, _)), h in zip(cift, holm) if h <= alpha]
                results_export["Ikili_MW"] = pd.DataFrame([{"Grup 1": n1, "Grup 2": n2, "p": round(p_, 4), "p (Holm)": round(h, 4), "Karar": karar(h)}
                                                           for ((n1, _), (n2, _)), p_, h in zip(cift, pv, holm)])
                st.markdown("**İkili karşılaştırmalar (Mann-Whitney, Holm düzeltmeli)**")
                st.dataframe(results_export["Ikili_MW"], width="stretch", hide_index=True)
            kart = dict(baslik="Kruskal-Wallis testi",
                        durum=f"{len(g)} grubun dağılımları sıralara dayalı olarak karşılaştırıldı (n = {n}).",
                        bulgular=[f"H({len(g) - 1}) = {h_stat:.3f}, {A.pe(p_val)}; ε² = {eps2:.3f}.",
                                  "Medyan sırası: " + " > ".join(f"{k} ({v.median():.2f})" for k, v in sorted(gruplar.items(), key=lambda kv: kv[1].median(), reverse=True)) + "."],
                        sonuc=("**Gruplar arasında anlamlı fark var.** " + (f"Farklı çiftler: {'; '.join(ikili)}." if ikili else "")) if ret else "**Anlamlı fark yok.**",
                        rapor=f"Kruskal-Wallis testi gruplar arasında {'anlamlı' if ret else 'anlamlı olmayan'} bir fark göstermiştir, H({len(g) - 1}) = {A.tr(h_stat)}, {A.p_tr(p_val)}, ε² = {A.tr(eps2)}.")
            kutu(gruplar)

        elif test_h == "Mann-Whitney U Testi":
            u_stat, p_val = stats.mannwhitneyu(a, b, alternative=alt)
            r_rb = -(1 - 2 * u_stat / (len(a) * len(b)))
            df_res = pd.DataFrame([{"Grup 1": a_ad, "Grup 2": b_ad, "Medyan 1": round(a.median(), 4), "Medyan 2": round(b.median(), 4),
                                    "U": round(u_stat, 2), "p-value": round(p_val, 4), "Sıra-çift serisel r": round(r_rb, 3), "Karar": karar(p_val)}])
            ret = p_val <= alpha
            kart = dict(baslik="Mann-Whitney U testi",
                        durum=f"{a_ad} (n = {len(a)}) ve {b_ad} (n = {len(b)}) dağılımları sıralara dayalı olarak karşılaştırıldı{ALT_METIN}.",
                        bulgular=[f"Medyanlar: {a_ad} {a.median():.4f}, {b_ad} {b.median():.4f}.",
                                  f"U = {u_stat:.1f}, {A.pe(p_val)}; sıra-çift serisel r = {r_rb:.2f} "
                                  f"({'küçük' if abs(r_rb) < 0.3 else 'orta' if abs(r_rb) < 0.5 else 'büyük'} etki). "
                                  f"Rastgele seçilen bir {a_ad} gözleminin bir {b_ad} gözleminden büyük olma olasılığı ≈ %{(1 + r_rb) / 2 * 100:.0f}."],
                        sonuc="**İki grup anlamlı biçimde farklıdır.**" if ret else "**Anlamlı fark yok.**",
                        rapor=f"Mann-Whitney U testi, {a_ad} (Mdn = {A.tr(a.median())}) ile {b_ad} (Mdn = {A.tr(b.median())}) arasında "
                              f"{'anlamlı' if ret else 'anlamlı olmayan'} bir fark göstermiştir, U = {A.tr(u_stat, 1)}, {A.p_tr(p_val)}, r = {A.tr(r_rb)}.")
            kutu(gruplar)

        elif test_h == "Ki-Kare Bağımsızlık Testi":
            def kat_seri(ad):
                if ad.endswith("(aralıklara bölünmüş)"):
                    v = ad.replace(" (aralıklara bölünmüş)", "")
                    return pd.qcut(df_raw[v], q=dilim, duplicates="drop").astype(str).where(df_raw[v].notna())
                return KAT[ad]
            s1, s2 = kat_seri(k1), kat_seri(k2)
            ct = pd.crosstab(s1, s2)
            chi2_stat, p_val, dof, beklenen = stats.chi2_contingency(ct)
            n = ct.values.sum()
            v_cr = np.sqrt(chi2_stat / (n * (min(ct.shape) - 1))) if min(ct.shape) > 1 else np.nan
            az = (beklenen < 5).mean()
            df_res = pd.DataFrame([{"Değişken 1": k1, "Değişken 2": k2, "χ²": round(chi2_stat, 4), "sd": dof, "p-value": round(p_val, 4),
                                    "Cramér V": round(v_cr, 3), "n": int(n), "Karar": karar(p_val)}])
            st.markdown("**Çapraz tablo (gözlenen frekanslar)**")
            st.dataframe(ct, width="stretch")
            ret = p_val <= alpha
            # Düzeltilmiş standart artıklar: hangi hücreler ilişkiyi taşıyor
            sat_o = ct.sum(1).values[:, None] / n
            sut_o = ct.sum(0).values[None, :] / n
            adj = (ct.values - beklenen) / np.sqrt(beklenen * (1 - sat_o) * (1 - sut_o))
            adj_df = pd.DataFrame(adj, index=ct.index.astype(str), columns=ct.columns.astype(str))
            one = [f"{i_} × {j_} ({'beklenenden fazla' if adj_df.loc[i_, j_] > 0 else 'beklenenden az'}, z = {adj_df.loc[i_, j_]:.1f})"
                   for i_ in adj_df.index for j_ in adj_df.columns if abs(adj_df.loc[i_, j_]) > 1.96]
            kart = dict(baslik="Ki-kare bağımsızlık testi",
                        durum=f"{k1} ile {k2} arasındaki ilişki {ct.shape[0]}×{ct.shape[1]} çapraz tabloyla sınandı (n = {int(n)}).",
                        bulgular=[f"χ²({dof}) = {chi2_stat:.3f}, {A.pe(p_val)}; Cramér V = {v_cr:.2f} "
                                  f"({'zayıf' if v_cr < 0.2 else 'orta' if v_cr < 0.4 else 'güçlü'} ilişki)."]
                                 + ([f"İlişkiyi taşıyan hücreler (|z| > 1,96): {'; '.join(one[:6])}."] if one and ret else []),
                        sonuc=f"**{k1} ile {k2} arasında anlamlı bir ilişki vardır.**" if ret else f"**{k1} ile {k2} bağımsız görünüyor** (anlamlı ilişki yok).",
                        uyari=f"Beklenen frekansı 5'in altında olan hücre oranı %{az * 100:.0f}; ki-kare yaklaşımı güvenilir olmayabilir. Kategorileri birleştirin ya da (2×2 tabloda) Fisher kesin testini kullanın." if az > 0.2 else None,
                        rapor=f"{k1} ile {k2} arasında {'anlamlı' if ret else 'anlamlı olmayan'} bir ilişki bulunmuştur, χ²({dof}, N = {int(n)}) = {A.tr(chi2_stat)}, {A.p_tr(p_val)}, Cramér V = {A.tr(v_cr)}.")
            yuzde = ct.div(ct.sum(1), axis=0) * 100
            fig = go.Figure()
            for i_, c_ in enumerate(yuzde.columns):
                fig.add_trace(go.Bar(y=yuzde.index.astype(str), x=yuzde[c_], name=str(c_), orientation="h", marker_color=PALETTE[i_ % len(PALETTE)],
                                     text=[f"%{v:.0f}" if v >= 6 else "" for v in yuzde[c_]], textposition="inside",
                                     hovertemplate=f"{c_}: %{{x:.1f}}%<extra></extra>"))
            fig.update_layout(**{**LAYOUT, "barmode": "stack", "height": max(240, 70 + 38 * len(yuzde)), "xaxis_title": f"{k2} dağılımı (%)",
                                 "title": dict(text=f"{k1} kategorilerinde {k2} dağılımı (satır yüzdesi)", font=dict(size=12, color="#D6D7DA"))})
            fig.update_layout(margin=dict(l=12, r=16, t=40, b=40))
            fig.update_yaxes(automargin=True)
            ertele.append(fig)
            fig2 = go.Figure(go.Heatmap(z=adj_df.values, x=adj_df.columns, y=adj_df.index, zmid=0, zmin=-4, zmax=4,
                                        colorscale=[[0, "#e57373"], [0.5, "#18223A"], [1, "#81c784"]],
                                        text=adj_df.round(1).values, texttemplate="%{text}", textfont=dict(color="#F3F3F4"),
                                        colorbar=dict(title="z", tickfont=dict(color="#A4A7AA"), thickness=12)))
            fig2.update_layout(**{**LAYOUT, "height": max(240, 70 + 40 * len(adj_df)),
                                  "title": dict(text="Düzeltilmiş standart artıklar (|z| > 1,96 anlamlı sapma)", font=dict(size=12, color="#D6D7DA"))})
            fig2.update_layout(margin=dict(l=12, r=16, t=40, b=40))
            fig2.update_yaxes(automargin=True)
            ertele.append(fig2)
            results_export["Capraz_Tablo"] = ct.reset_index()
            results_export["Duz_Artiklar"] = adj_df.round(3).reset_index()

        elif test_h == "F-Testi (Varyans Eşitliği)":
            f_stat = a.var() / b.var()
            df1, df2 = len(a) - 1, len(b) - 1
            p_val = 2 * min(stats.f.cdf(f_stat, df1, df2), 1 - stats.f.cdf(f_stat, df1, df2))
            df_res = pd.DataFrame([{"Grup 1": a_ad, "Varyans 1": round(a.var(), 4), "Grup 2": b_ad, "Varyans 2": round(b.var(), 4),
                                    "F": round(f_stat, 4), "sd": f"({df1}, {df2})", "p-value": round(p_val, 4), "Karar": karar(p_val)}])
            ret = p_val <= alpha
            kart = dict(baslik="F testi (varyans eşitliği)",
                        durum=f"{a_ad} ve {b_ad} varyansları karşılaştırıldı.",
                        bulgular=[f"Varyans oranı F({df1}, {df2}) = {f_stat:.3f}, {A.pe(p_val)}; standart sapmalar {a.std():.3f} ve {b.std():.3f}."],
                        sonuc="**Varyanslar farklıdır.**" if ret else "**Varyansların eşit olduğu reddedilemedi.**",
                        oneri=["F testi normallikten sapmalara çok duyarlıdır; dağılımlar normal değilse Levene testini esas alın.",
                               "Ortalamaları karşılaştırırken Welch t-testini kullanmak varyans eşitliği sorununu baştan ortadan kaldırır."],
                        rapor=f"İki grubun varyansları {'anlamlı düzeyde farklı bulunmuştur' if ret else 'arasında anlamlı fark bulunmamıştır'}, F({df1}, {df2}) = {A.tr(f_stat)}, {A.p_tr(p_val)}.")
            kutu(gruplar)

        elif test_h == "Levene Testi (Varyans Homojenliği)":
            g = list(gruplar.values())
            w_stat, p_val = stats.levene(*g, center="median")
            df_res = pd.DataFrame([{"Gruplar": ", ".join(map(str, gruplar)), "W": round(w_stat, 4), "sd": f"({len(g) - 1}, {sum(map(len, g)) - len(g)})",
                                    "p-value": round(p_val, 4), "Karar": karar(p_val)}])
            ret = p_val <= alpha
            kart = dict(baslik="Levene testi (Brown-Forsythe)",
                        durum=f"{len(g)} grubun varyans homojenliği sınandı.",
                        bulgular=[f"W = {w_stat:.3f}, {A.pe(p_val)}.", "Standart sapmalar: " + ", ".join(f"{k} {v.std():.3f}" for k, v in gruplar.items()) + "."],
                        sonuc="**Varyanslar homojen değildir.**" if ret else "**Varyansların homojen olduğu reddedilemedi.**",
                        oneri="Ortalama karşılaştırmasında Welch t-testi / Welch ANOVA kullanın." if ret else "Klasik t-testi ve ANOVA için varyans homojenliği varsayımı sağlanıyor.",
                        rapor=f"Levene testi varyansların {'homojen olmadığını' if ret else 'homojen olduğunu'} göstermiştir, W({len(g) - 1}, {sum(map(len, g)) - len(g)}) = {A.tr(w_stat)}, {A.p_tr(p_val)}.")
            fig = go.Figure()
            for i_, (ad_, x_) in enumerate(gruplar.items()):
                fig.add_trace(go.Box(y=x_.values, name=str(ad_), marker_color=PALETTE[i_ % len(PALETTE)], boxpoints="outliers"))
            fig.update_layout(**{**LAYOUT, "height": 300, "showlegend": False})
            ertele.append(fig)

        st.dataframe(df_res, width="stretch", hide_index=True)
        if kart:
            A.yorum_karti(**kart)
        for f_ in ertele:
            A.ciz(f_)
        results_export["Sonuc"] = df_res
        excel_bytes = df_to_excel(results_export)
        st.download_button("⬇️ Excel'e Aktar", on_click="ignore", data=excel_bytes, file_name="hipotez_testi.xlsx",
                           mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")

# ═══════════════════════════════════════════════════════
# TAB 3: REGRESYON ANALİZİ
# ═══════════════════════════════════════════════════════
with tab3:
    from statsmodels.regression.linear_model import OLS, WLS
    from statsmodels.tools.tools import add_constant
    from statsmodels.stats.outliers_influence import variance_inflation_factor
    from statsmodels.stats.stattools import durbin_watson

    test_r = st.selectbox("Model Seç", ["OLS — En Küçük Kareler", "WLS — Ağırlıklı En Küçük Kareler", "Lojistik Regresyon", "Ridge / Lasso Regresyon"], key="reg_test")
    c1, c2 = st.columns(2)
    dep_var = c1.selectbox("Bağımlı Değişken (Y)", VAR_NAMES, key="reg_y")
    x_aday = [v for v in VAR_NAMES if v != dep_var]
    indep_vars = c2.multiselect("Sayısal açıklayıcılar (X)", x_aday, default=x_aday[:min(3, len(x_aday))], key="reg_x")
    kat_x = st.multiselect("Kategorik açıklayıcılar (kukla değişken olarak eklenir; ilk kategori referans)", KAT_NAMES, default=[], key="reg_kat") if KAT_NAMES else []

    if test_r == "OLS — En Küçük Kareler":
        se_tur = st.radio("Standart hatalar", ["Klasik", "Değişen varyansa dirençli (HC3)"], horizontal=True, key="reg_se")
    elif test_r == "WLS — Ağırlıklı En Küçük Kareler":
        agirlik_tur = st.radio("Ağırlıklar", ["Otomatik (FGLS: artık varyansı modellenir)", "Ağırlık sütunu"], horizontal=True, key="reg_wtur")
        if agirlik_tur == "Ağırlık sütunu":
            agirlik_sut = st.selectbox("Ağırlık sütunu (pozitif)", [v for v in VAR_NAMES if v != dep_var], key="reg_wsut")
    elif test_r == "Lojistik Regresyon":
        y_tek = df_raw[dep_var].dropna().unique()
        ikili = len(y_tek) == 2
        if ikili:
            pozitif = st.selectbox("'1' (olay) kabul edilecek değer", sorted(y_tek), index=1, key="reg_pozitif")
        else:
            st.info(f"'{dep_var}' iki değerli değil. Eşik belirleyerek ikili değişkene dönüştürün (Y ≥ eşik → 1). Mümkünse zaten 0/1 olan bir değişken kullanın.")
            esik = st.number_input("Eşik", value=float(round(df_raw[dep_var].median(), 2)), key="reg_esik")
    elif test_r == "Ridge / Lasso Regresyon":
        c1, c2 = st.columns(2)
        model_type = c1.radio("Model", ["Ridge", "Lasso"], horizontal=True, key="rl_type")
        alpha_mod = c2.radio("Düzenlileştirme katsayısı (λ)", ["Çapraz doğrulamayla seç (5 kat)", "Elle"], horizontal=True, key="rl_mod")
        if alpha_mod == "Elle":
            alpha_reg = st.select_slider("λ", options=[0.001, 0.01, 0.03, 0.1, 0.3, 1.0, 3.0, 10.0, 30.0, 100.0], value=1.0, key="rl_alpha")
    intercept = True

    run_r = st.button("▶ Modeli Çalıştır", key="run_reg")

    if run_r:
        if not indep_vars and not kat_x:
            st.error("En az bir açıklayıcı değişken seçin.")
            st.stop()
        parca = [df_raw[[dep_var] + indep_vars]]
        if kat_x:
            parca.append(pd.get_dummies(KAT[kat_x].astype("category"), drop_first=True, prefix=kat_x, prefix_sep=": ", dtype=float))
        veri_r = pd.concat(parca, axis=1).dropna()
        if test_r == "WLS — Ağırlıklı En Küçük Kareler" and agirlik_tur == "Ağırlık sütunu":
            veri_r = veri_r.join(df_raw[[agirlik_sut]].rename(columns={agirlik_sut: "__w"}), how="inner").dropna()
        Y = veri_r[dep_var]
        X = veri_r.drop(columns=[dep_var] + (["__w"] if "__w" in veri_r else []))
        X = X.loc[:, X.std() > 0]
        if len(veri_r) <= X.shape[1] + 2:
            st.error("Gözlem sayısı açıklayıcı sayısına göre çok az.")
            st.stop()
        X_const = add_constant(X, has_constant="add")
        results_export = {}

        def katsayi_tablosu(model, ad="Katsayı"):
            ci = model.conf_int()
            return pd.DataFrame({"Değişken": model.params.index, ad: model.params.values.round(4), "Std. hata": model.bse.values.round(4),
                                 "t / z": model.tvalues.values.round(4), "p-value": model.pvalues.values.round(4),
                                 "%95 GA alt": ci.iloc[:, 0].values.round(4), "%95 GA üst": ci.iloc[:, 1].values.round(4),
                                 "Anlamlı": ["✓" if p <= alpha else "✗" for p in model.pvalues]})

        def tani_satirlari(model):
            from statsmodels.stats.diagnostic import het_breuschpagan
            from statsmodels.stats.stattools import jarque_bera
            jb_p = float(jarque_bera(model.resid)[1])
            bp_p = float(het_breuschpagan(model.resid, model.model.exog)[1])
            dw = durbin_watson(model.resid)
            return pd.DataFrame([
                {"Tanı": "Artıkların normalliği (Jarque-Bera)", "Değer": f"p = {jb_p:.4f}", "Sonuç": "🟢 Normal" if jb_p > alpha else "🟡 Normal değil (büyük örneklemde genellikle sorun değil)"},
                {"Tanı": "Değişen varyans (Breusch-Pagan)", "Değer": f"p = {bp_p:.4f}", "Sonuç": "🟢 Sabit varyans" if bp_p > alpha else "🔴 Değişen varyans: HC3 standart hatalarını ya da WLS'yi kullanın"},
                {"Tanı": "Otokorelasyon (Durbin-Watson)", "Değer": f"{dw:.3f}", "Sonuç": "🟢 Yok (≈ 2)" if 1.5 <= dw <= 2.5 else "🟡 Olası otokorelasyon (zaman sırası varsa önemlidir)"},
            ])

        def tani_ozet(model):
            """Tanı tablosundan yorum kartı için kısa uyarılar üretir."""
            from statsmodels.stats.diagnostic import het_breuschpagan
            from statsmodels.stats.stattools import jarque_bera
            u = []
            try:
                if float(het_breuschpagan(model.resid, model.model.exog)[1]) <= alpha:
                    u.append("Artıklarda değişen varyans var: klasik standart hatalar yanıltıcı olabilir, 'HC3' seçeneğiyle yeniden çalıştırın ya da WLS kullanın.")
                if float(jarque_bera(model.resid)[1]) <= alpha and model.nobs < 50:
                    u.append("Artıklar normal dağılmıyor ve örneklem küçük; p-değerlerini temkinli yorumlayın.")
            except Exception:
                pass
            return u

        def katsayi_cumleleri(model, ad_y, log_odds=False):
            c_ = []
            for v, b_ in model.params.items():
                if v == "const" or model.pvalues[v] > alpha:
                    continue
                if log_odds:
                    yuzde = (np.exp(b_) - 1) * 100
                    c_.append(f"**{v}**: bir birimlik artış olayın odds'unu %{abs(yuzde):.1f} {'artırıyor' if yuzde > 0 else 'azaltıyor'} (OR = {np.exp(b_):.3f}, {A.pe(model.pvalues[v])}).")
                elif ": " in v:
                    c_.append(f"**{v}**: referans kategoriye göre {ad_y} ortalama {abs(b_):.4f} birim {'daha yüksek' if b_ > 0 else 'daha düşük'} ({A.pe(model.pvalues[v])}).")
                else:
                    c_.append(f"**{v}**: diğer değişkenler sabitken bir birimlik artış {ad_y} değişkenini ortalama {abs(b_):.4f} birim {'artırıyor' if b_ > 0 else 'azaltıyor'} ({A.pe(model.pvalues[v])}).")
            return c_

        def p_y_r(p):
            return "< 0,0001" if p < 1e-4 else f"{p:.4f}"

        def orman(model, baslik, log=False):
            prm = model.params.drop("const", errors="ignore")
            ci = model.conf_int().loc[prm.index]
            if log:
                return A.katsayi_fig(prm.index, np.exp(prm.values), np.exp(ci.iloc[:, 0].values), np.exp(ci.iloc[:, 1].values),
                                     model.pvalues.loc[prm.index].values, alpha, baslik, log=True, ref=1.0)
            return A.katsayi_fig(prm.index, prm.values, ci.iloc[:, 0].values, ci.iloc[:, 1].values, model.pvalues.loc[prm.index].values, alpha, baslik)

        if test_r == "OLS — En Küçük Kareler":
            model = OLS(Y, X_const).fit(cov_type="HC3" if se_tur.startswith("Değişen") else "nonrobust")
            c = st.columns(5)
            c[0].metric("R²", f"{model.rsquared:.4f}"); c[1].metric("Düz. R²", f"{model.rsquared_adj:.4f}")
            c[2].metric("F", f"{model.fvalue:.3f}"); c[3].metric("F p", f"{model.f_pvalue:.4f}"); c[4].metric("n", int(model.nobs))
            coef_df = katsayi_tablosu(model)
            sd_y = Y.std()
            coef_df["Standart β"] = [None if v == "const" else round(model.params[v] * X[v].std() / sd_y, 4) for v in model.params.index]
            st.subheader("Katsayılar" + (" (HC3 standart hatalar)" if se_tur.startswith("Değişen") else ""))
            st.dataframe(coef_df, width="stretch", hide_index=True)
            st.caption("Standart β: açıklayıcılar ve Y standartlaştırıldığında elde edilen katsayı; farklı ölçekteki değişkenlerin göreli etkisini karşılaştırmak için kullanılır.")
            vif_yuksek = []
            if X.shape[1] > 1:
                vif = pd.DataFrame({"Değişken": X.columns, "VIF": [variance_inflation_factor(X_const.values, i + 1) for i in range(X.shape[1])]}).round(3)
                vif["Yorum"] = vif["VIF"].apply(lambda v: "🟢 Sorun yok" if v < 5 else ("🟡 Orta" if v < 10 else "🔴 Yüksek çoklu doğrusallık"))
                vif_yuksek = vif.loc[vif["VIF"] >= 10, "Değişken"].tolist()
                st.subheader("Çoklu doğrusallık (VIF)")
                st.dataframe(vif, width="stretch", hide_index=True)
                results_export["VIF"] = vif
            st.subheader("Model tanıları")
            st.dataframe(tani_satirlari(model), width="stretch", hide_index=True)
            anl = [v for v, p in model.pvalues.items() if v != "const" and p <= alpha]
            beta = {v: abs(model.params[v] * X[v].std() / sd_y) for v in anl}
            en_etkili = max(beta, key=beta.get) if beta else None
            k_, n_ = int(model.df_model), int(model.nobs)
            A.yorum_karti(f"Çoklu doğrusal regresyon: {dep_var}",
                          durum=f"{dep_var}, {k_} açıklayıcıyla {n_} gözlem üzerinde modellendi" + (" (HC3 dirençli standart hatalar)." if se_tur.startswith("Değişen") else "."),
                          bulgular=[f"Model bir bütün olarak {'anlamlı' if model.f_pvalue <= alpha else 'anlamlı değil'} (F = {model.fvalue:.3f}, {A.pe(model.f_pvalue)}); "
                                    f"açıklayıcıların {dep_var} değişkenliğindeki açıklama payı %{model.rsquared * 100:.1f} (düzeltilmiş R² = {model.rsquared_adj:.3f})."]
                                   + katsayi_cumleleri(model, dep_var)
                                   + ([f"Anlamsız açıklayıcılar: {', '.join(v for v in X.columns if v not in anl)}."] if len(anl) < X.shape[1] else []),
                          sonuc=(f"Göreli etkisi en büyük açıklayıcı **{en_etkili}** (standart β = {beta[en_etkili]:.2f})." if en_etkili else "Hiçbir açıklayıcı tek başına anlamlı değil.")
                                + (" Açıklama gücü düşük; modele eksik kalmış önemli değişkenler olabilir." if model.rsquared < 0.2 else ""),
                          oneri=tani_ozet(model) + ([f"{', '.join(vif_yuksek)} için VIF ≥ 10: birbiriyle yüksek ilişkili açıklayıcılardan birini çıkarmayı ya da Ridge regresyonu düşünün."] if vif_yuksek else []),
                          rapor=f"{dep_var} değişkenini yordamak için kurulan çoklu doğrusal regresyon modeli {'anlamlıdır' if model.f_pvalue <= alpha else 'anlamlı değildir'}, "
                                f"F({k_}, {n_ - k_ - 1}) = {A.tr(model.fvalue)}, {A.p_tr(model.f_pvalue)}, R² = {A.tr(model.rsquared)}, düzeltilmiş R² = {A.tr(model.rsquared_adj)}. "
                                + " ".join(f"{v} değişkeni {dep_var} üzerinde {'pozitif' if model.params[v] > 0 else 'negatif'} ve anlamlı bir etkiye sahiptir (B = {A.tr(model.params[v], 3)}, β = {A.tr(model.params[v] * X[v].std() / sd_y)}, {A.p_tr(model.pvalues[v])})." for v in anl if ': ' not in v))
            A.ciz(orman(model, "Katsayılar ve %95 güven aralıkları (gri: anlamsız; sıfırı kesen aralık anlamsızdır)"))
            fig = go.Figure(go.Scatter(x=model.fittedvalues, y=Y.values, mode="markers", marker=dict(color="#CDAE7A", size=5, opacity=0.7), name="Gözlemler"))
            mn, mx = float(min(model.fittedvalues.min(), Y.min())), float(max(model.fittedvalues.max(), Y.max()))
            fig.add_trace(go.Scatter(x=[mn, mx], y=[mn, mx], mode="lines", line=dict(color="#f3b235", dash="dash"), name="45°"))
            fig.update_layout(**{**LAYOUT, "height": 300, "xaxis_title": "Tahmin", "yaxis_title": "Gerçek",
                                 "title": dict(text="Gerçek – tahmin (noktalar 45° çizgisine ne kadar yakınsa uyum o kadar iyi)", font=dict(size=12, color="#D6D7DA"))})
            fig.update_layout(margin=dict(l=48, r=16, t=40, b=40))
            st.plotly_chart(fig, width="stretch", key=_next_key())
            A.ciz(A.artik_paneli(model.fittedvalues, model.resid, "Artık tanı grafikleri"))
            st.caption("Sol üst: yatay bantta rastgele dağılım beklenir; huni biçimi değişen varyansı, eğri doğrusal olmayan ilişkiyi gösterir. "
                       "Sağ alt: kırmızı çubuklar anlamlı otokorelasyondur (yalnızca satır sırası anlamlıysa yorumlayın).")
            results_export["OLS"] = coef_df

        elif test_r == "WLS — Ağırlıklı En Küçük Kareler":
            ols = OLS(Y, X_const).fit()
            if agirlik_tur.startswith("Otomatik"):
                aux = OLS(np.log(ols.resid ** 2 + 1e-12), X_const).fit()
                w = 1 / np.exp(aux.fittedvalues)
            else:
                w = veri_r["__w"]
                if (w <= 0).any():
                    st.error("Ağırlıklar pozitif olmalıdır.")
                    st.stop()
            model = WLS(Y, X_const, weights=w).fit()
            c = st.columns(3)
            c[0].metric("R² (ağırlıklı)", f"{model.rsquared:.4f}"); c[1].metric("OLS R²", f"{ols.rsquared:.4f}"); c[2].metric("n", int(model.nobs))
            coef_df = katsayi_tablosu(model)
            karsi = pd.DataFrame({"Değişken": ols.params.index, "OLS katsayı": ols.params.values.round(4), "OLS std. hata": ols.bse.values.round(4),
                                  "WLS katsayı": model.params.values.round(4), "WLS std. hata": model.bse.values.round(4)})
            karsi["Std. hata değişimi (%)"] = ((karsi["WLS std. hata"] / karsi["OLS std. hata"] - 1) * 100).round(1)
            st.subheader("WLS katsayıları")
            st.dataframe(coef_df, width="stretch", hide_index=True)
            st.subheader("OLS ile karşılaştırma")
            st.dataframe(karsi, width="stretch", hide_index=True)
            from statsmodels.stats.diagnostic import het_breuschpagan
            bp_ols = float(het_breuschpagan(ols.resid, X_const)[1])
            daralan = karsi.loc[karsi["Değişken"] != "const", "Std. hata değişimi (%)"].lt(0).mean()
            A.yorum_karti(f"Ağırlıklı en küçük kareler: {dep_var}",
                          durum="WLS, değişen varyans durumunda gözlemlere varyanslarıyla ters orantılı ağırlık vererek daha verimli tahmin üretir. "
                                + ("Ağırlıklar OLS artıklarından tahmin edildi (uygulanabilir GLS)." if agirlik_tur.startswith("Otomatik") else "Seçilen sütun ağırlık olarak kullanıldı."),
                          bulgular=[f"OLS artıklarında Breusch-Pagan {A.pe(bp_ols)}: " + ("değişen varyans var, WLS kullanımı yerinde." if bp_ols <= alpha else "belirgin değişen varyans yok; WLS'nin getirisi sınırlı olabilir."),
                                    f"Açıklayıcıların %{daralan * 100:.0f}'inde standart hata WLS ile küçüldü (daha kesin tahmin)."] + katsayi_cumleleri(model, dep_var),
                          sonuc="Katsayı işaretleri ve büyüklükleri OLS ile benzerse sonuçlar sağlamdır; belirgin farklılık model spesifikasyonunun gözden geçirilmesi gerektiğine işaret eder.")
            A.ciz(orman(model, "WLS katsayıları ve %95 güven aralıkları"))
            A.ciz(A.artik_paneli(model.fittedvalues, model.wresid, "Ağırlıklandırılmış artıklar"))
            results_export["WLS"] = coef_df
            results_export["OLS_WLS"] = karsi

        elif test_r == "Lojistik Regresyon":
            import statsmodels.api as sm
            from sklearn.metrics import roc_auc_score, roc_curve
            Yb = (Y == pozitif).astype(int) if ikili else (Y >= esik).astype(int)
            if Yb.nunique() < 2:
                st.error("Bağımlı değişkende iki sınıf da bulunmalıdır.")
                st.stop()
            try:
                model = sm.Logit(Yb, X_const).fit(disp=0, maxiter=200)
            except Exception as e:
                st.error(f"Model tahmin edilemedi ({e}). Tam ayrışma olabilir: bir açıklayıcı sonucu kusursuz biçimde ayırıyor olabilir.")
                st.stop()
            p_hat = model.predict(X_const)
            auc = roc_auc_score(Yb, p_hat)
            dogru = ((p_hat >= 0.5).astype(int) == Yb).mean()
            c = st.columns(4)
            c[0].metric("McFadden R²", f"{model.prsquared:.4f}"); c[1].metric("AUC", f"{auc:.4f}")
            c[2].metric("Doğruluk (0,5 eşik)", f"{dogru:.3f}"); c[3].metric("Olay oranı", f"{Yb.mean():.3f}")
            coef_df = katsayi_tablosu(model, "Katsayı (log-odds)")
            coef_df["Odds oranı"] = np.exp(model.params.values).round(4)
            ci_or = np.exp(model.conf_int())
            coef_df["OR %95 GA"] = [f"[{l:.3f}; {h:.3f}]" for l, h in ci_or.values]
            try:
                me = model.get_margeff().summary_frame()
                coef_df["Marjinal etki (dP/dx)"] = [None if v == "const" else round(float(me.loc[v, "dy/dx"]), 4) for v in model.params.index]
            except Exception:
                pass
            st.subheader("Katsayılar")
            st.dataframe(coef_df, width="stretch", hide_index=True)
            st.caption("Marjinal etki: açıklayıcıdaki bir birimlik artışın olay olasılığında yarattığı ortalama değişim (yüzde puan için 100 ile çarpın).")
            km = pd.crosstab(pd.Series(Yb.values, name="Gerçek"), pd.Series((p_hat >= 0.5).astype(int).values, name="Tahmin"))
            st.markdown("**Karışıklık matrisi (0,5 eşik)**")
            st.dataframe(km, width="stretch")
            tp = int(((p_hat >= 0.5) & (Yb == 1)).sum()); fn = int(((p_hat < 0.5) & (Yb == 1)).sum())
            tn = int(((p_hat < 0.5) & (Yb == 0)).sum()); fp = int(((p_hat >= 0.5) & (Yb == 0)).sum())
            duy = tp / (tp + fn) if tp + fn else np.nan
            ozg = tn / (tn + fp) if tn + fp else np.nan
            anl = [v for v, p in model.pvalues.items() if v != "const" and p <= alpha]
            k_ = int(model.df_model)
            A.yorum_karti(f"İkili lojistik regresyon: {dep_var}",
                          durum=f"Olay ({'Y = ' + str(pozitif) if ikili else 'Y ≥ ' + str(esik)}) oranı %{Yb.mean() * 100:.1f}; {int(model.nobs)} gözlem, {k_} açıklayıcı.",
                          bulgular=[f"Model bir bütün olarak {'anlamlı' if model.llr_pvalue <= alpha else 'anlamlı değil'} (olabilirlik oranı χ²({k_}) = {model.llr:.2f}, {A.pe(model.llr_pvalue)}); McFadden R² = {model.prsquared:.3f}."]
                                   + katsayi_cumleleri(model, dep_var, log_odds=True)
                                   + [f"Ayırt edicilik AUC = {auc:.3f} ({'mükemmel' if auc >= 0.9 else 'iyi' if auc >= 0.8 else 'kabul edilebilir' if auc >= 0.7 else 'zayıf'}); 0,5 eşiğinde duyarlılık %{duy * 100:.0f}, özgüllük %{ozg * 100:.0f}."],
                          sonuc=(f"Olay olasılığını anlamlı biçimde etkileyen açıklayıcılar: {', '.join(anl)}." if anl else "Hiçbir açıklayıcı anlamlı değil."),
                          oneri=(["Olay oranı dengesiz; 0,5 yerine olay oranına yakın bir eşik daha dengeli sınıflandırma sağlayabilir."] if min(Yb.mean(), 1 - Yb.mean()) < 0.2 else [])
                                + ["AUC ve doğruluk aynı veri üzerinde hesaplandığı için iyimserdir; mümkünse ayrı bir test verisinde doğrulayın."],
                          rapor=f"İkili lojistik regresyon modeli {'anlamlıdır' if model.llr_pvalue <= alpha else 'anlamlı değildir'}, χ²({k_}) = {A.tr(model.llr)}, {A.p_tr(model.llr_pvalue)}, "
                                f"McFadden R² = {A.tr(model.prsquared)}, AUC = {A.tr(auc)}. "
                                + " ".join(f"{v} değişkenindeki bir birimlik artış olayın odds'unu {A.tr(np.exp(model.params[v]), 3)} kat {'artırmaktadır' if model.params[v] > 0 else 'değiştirmektedir'} "
                                           f"(OR %95 GA [{A.tr(ci_or.loc[v].iloc[0], 3)}; {A.tr(ci_or.loc[v].iloc[1], 3)}], {A.p_tr(model.pvalues[v])})." for v in anl))
            A.ciz(orman(model, "Odds oranları ve %95 güven aralıkları (log ölçek; 1'i kesen aralık anlamsızdır)", log=True))
            fpr, tpr, _ = roc_curve(Yb, p_hat)
            fig = go.Figure(go.Scatter(x=fpr, y=tpr, mode="lines", line=dict(color="#CDAE7A", width=2), name=f"ROC (AUC = {auc:.3f})", fill="tozeroy", fillcolor="rgba(205,174,122,0.08)"))
            fig.add_trace(go.Scatter(x=[0, 1], y=[0, 1], mode="lines", line=dict(color="#6B6E70", dash="dash"), name="Rastgele"))
            fig.update_layout(**{**LAYOUT, "height": 300, "xaxis_title": "Yanlış pozitif oranı (1 − özgüllük)", "yaxis_title": "Doğru pozitif oranı (duyarlılık)"})
            st.plotly_chart(fig, width="stretch", key=_next_key())
            fig = go.Figure()
            for sinif, renk in ((0, "#7F9CD6"), (1, "#CDAE7A")):
                fig.add_trace(go.Histogram(x=p_hat[Yb == sinif], name=f"Gerçek = {sinif}", marker_color=renk, opacity=0.65, nbinsx=25))
            fig.add_vline(x=0.5, line_color="#f3b235", line_dash="dash", annotation_text="eşik 0,5")
            fig.update_layout(**{**LAYOUT, "barmode": "overlay", "height": 280, "xaxis_title": "Tahmin edilen olasılık", "yaxis_title": "Gözlem",
                                 "title": dict(text="Sınıflara göre tahmin edilen olasılıklar (iki dağılım ne kadar ayrıksa model o kadar iyi ayırıyor)", font=dict(size=12, color="#D6D7DA"))})
            fig.update_layout(margin=dict(l=48, r=16, t=40, b=40))
            st.plotly_chart(fig, width="stretch", key=_next_key())
            results_export["Lojistik"] = coef_df

        elif test_r == "Ridge / Lasso Regresyon":
            from sklearn.linear_model import Ridge, Lasso, RidgeCV, LassoCV
            from sklearn.preprocessing import StandardScaler
            from sklearn.model_selection import cross_val_score, KFold
            Xs = StandardScaler().fit_transform(X)
            kf = KFold(5, shuffle=True, random_state=0)
            if alpha_mod.startswith("Çapraz"):
                if model_type == "Ridge":
                    m = RidgeCV(alphas=np.logspace(-3, 3, 61)).fit(Xs, Y)
                else:
                    m = LassoCV(cv=kf, random_state=0, max_iter=20000).fit(Xs, Y)
                lam = float(m.alpha_)
            else:
                lam = alpha_reg
            yap = (lambda l_: Ridge(alpha=l_)) if model_type == "Ridge" else (lambda l_: Lasso(alpha=l_, max_iter=20000))
            m = yap(lam).fit(Xs, Y)
            cv_r2 = cross_val_score(yap(lam), Xs, Y, cv=kf, scoring="r2")
            ols_cv = cross_val_score(__import__("sklearn.linear_model", fromlist=["LinearRegression"]).LinearRegression(), Xs, Y, cv=kf, scoring="r2")
            c = st.columns(4)
            c[0].metric("λ", f"{lam:.4g}"); c[1].metric("R² (eğitim)", f"{m.score(Xs, Y):.4f}")
            c[2].metric("R² (5 kat ÇD)", f"{cv_r2.mean():.4f}"); c[3].metric("OLS R² (5 kat ÇD)", f"{ols_cv.mean():.4f}")
            coef_df = pd.DataFrame({"Değişken": X.columns, "Standartlaştırılmış katsayı": m.coef_.round(4)})
            st.subheader(f"{model_type} katsayıları")
            st.dataframe(coef_df, width="stretch", hide_index=True)
            # Katsayı yolu
            lamlar = np.logspace(np.log10(max(lam / 1000, 1e-4)), np.log10(lam * 1000), 40) if model_type == "Ridge" else np.logspace(np.log10(max(lam / 100, 1e-4)), np.log10(max(lam * 100, 1.0)), 40)
            yol = np.array([yap(l_).fit(Xs, Y).coef_ for l_ in lamlar])
            fig = go.Figure()
            for j_, ad_ in enumerate(X.columns):
                fig.add_trace(go.Scatter(x=lamlar, y=yol[:, j_], mode="lines", name=str(ad_), line=dict(color=PALETTE[j_ % len(PALETTE)], width=2)))
            fig.add_vline(x=lam, line_color="#f3b235", line_dash="dash", annotation_text="seçilen λ")
            fig.update_layout(**{**LAYOUT, "height": 320, "xaxis_title": "λ (log ölçek)", "yaxis_title": "Standartlaştırılmış katsayı",
                                 "title": dict(text="Katsayı yolu: λ büyüdükçe katsayılar sıfıra doğru küçülür", font=dict(size=12, color="#D6D7DA"))})
            fig.update_xaxes(type="log")
            fig.update_layout(margin=dict(l=48, r=16, t=40, b=40))
            sifir = coef_df.loc[coef_df["Standartlaştırılmış katsayı"] == 0, "Değişken"].tolist()
            sira = coef_df.reindex(coef_df["Standartlaştırılmış katsayı"].abs().sort_values(ascending=False).index)
            A.yorum_karti(f"{model_type} regresyonu: {dep_var}",
                          durum=f"Açıklayıcılar standartlaştırıldı; λ = {lam:.4g} {'5 kat çapraz doğrulamayla seçildi' if alpha_mod.startswith('Çapraz') else 'elle belirlendi'}.",
                          bulgular=[f"Çapraz doğrulamalı R² = {cv_r2.mean():.3f} (OLS: {ols_cv.mean():.3f}). "
                                    + ("Düzenlileştirme tahmin başarısını artırdı; aşırı uyum azaldı." if cv_r2.mean() > ols_cv.mean() + 0.005 else "Düzenlileştirme tahmin başarısını belirgin biçimde değiştirmedi; OLS de yeterli olabilir."),
                                    "Göreli önem sırası: " + ", ".join(f"{r['Değişken']} ({r['Standartlaştırılmış katsayı']:+.3f})" for _, r in sira.head(6).iterrows() if r["Standartlaştırılmış katsayı"] != 0) + "."]
                                   + ([f"Lasso şu değişkenleri modelden çıkardı (katsayı = 0): {', '.join(sifir)}."] if model_type == "Lasso" and sifir else []),
                          sonuc="Katsayılar aynı ölçekte olduğu için büyüklükleri doğrudan karşılaştırılabilir. Bu yöntemler p-değeri üretmez; amaç anlamlılık testi değil, iyi genellenen bir tahmin modelidir.")
            A.ciz(fig)
            fig = go.Figure(go.Bar(x=coef_df["Değişken"], y=coef_df["Standartlaştırılmış katsayı"],
                                   marker_color=["#CDAE7A" if v >= 0 else "#e57373" for v in coef_df["Standartlaştırılmış katsayı"]]))
            fig.update_layout(**{**LAYOUT, "height": 280})
            st.plotly_chart(fig, width="stretch", key=_next_key())
            results_export[model_type] = coef_df

        if results_export:
            st.download_button("⬇️ Excel'e Aktar", on_click="ignore", data=df_to_excel(results_export), file_name="regresyon.xlsx",
                               mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")

# ═══════════════════════════════════════════════════════
# TAB 4: DAĞILIM ANALİZLERİ
# ═══════════════════════════════════════════════════════
with tab4:
    from scipy import stats as sci_stats

    test_d = st.selectbox("Test Seç", [
        "Normallik — Shapiro-Wilk",
        "Normallik — Lilliefors (Kolmogorov-Smirnov)",
        "Normallik — Jarque-Bera",
        "Normallik — Anderson-Darling",
        "Heteroskedastisite — White Testi",
        "Heteroskedastisite — Breusch-Pagan",
        "Otokorelasyon — Durbin-Watson ve Breusch-Godfrey (regresyon artıkları)",
        "Otokorelasyon — Ljung-Box (tek seri)",
        "Q-Q Grafiği",
    ], key="dist_test")

    if test_d.startswith("Normallik") or test_d == "Q-Q Grafiği":
        d_vars = st.multiselect("Değişkenler", VAR_NAMES, default=VAR_NAMES, key="dist_vars")
    elif test_d.startswith("Heteroskedastisite") or "Durbin" in test_d:
        c1, c2 = st.columns(2)
        dep_v = c1.selectbox("Bağımlı Değişken", VAR_NAMES, key="het_y")
        indep_v = c2.multiselect("Bağımsız Değişkenler", [v for v in VAR_NAMES if v != dep_v],
                                 default=[v for v in VAR_NAMES if v != dep_v][:min(2, len(VAR_NAMES) - 1)], key="het_x")
    elif "Ljung" in test_d:
        c1, c2 = st.columns(2)
        var_lb = c1.selectbox("Değişken (sıralı seri)", VAR_NAMES, key="lb_var")
        lags_lb = c2.slider("Gecikme sayısı", 1, 20, 10, key="lb_lag")

    run_d4 = st.button("▶ Testi Çalıştır", key="run_d4")

    if run_d4:
        results_export = {}
        if test_d.startswith("Normallik"):
            rows = []
            for var in d_vars:
                s = df_raw[var].dropna()
                if len(s) < 8:
                    rows.append({"Değişken": var, "Karar": "Yetersiz gözlem (n < 8)"})
                    continue
                if "Shapiro" in test_d:
                    s_ = s.sample(5000, random_state=42) if len(s) > 5000 else s
                    stat, p = sci_stats.shapiro(s_)
                    rows.append({"Değişken": var, "W": round(stat, 4), "p-value": round(p, 4), "n": len(s_), "Karar": "🟢 Normal" if p > alpha else "🔴 Normal değil"})
                elif "Lilliefors" in test_d:
                    from statsmodels.stats.diagnostic import lilliefors
                    stat, p = lilliefors(s, dist="norm")
                    rows.append({"Değişken": var, "D": round(stat, 4), "p-value": round(p, 4), "n": len(s), "Karar": "🟢 Normal" if p > alpha else "🔴 Normal değil"})
                elif "Jarque" in test_d:
                    stat, p = sci_stats.jarque_bera(s)
                    rows.append({"Değişken": var, "JB": round(stat, 4), "p-value": round(p, 4), "Çarpıklık": round(sci_stats.skew(s), 4),
                                 "Basıklık (fazla)": round(sci_stats.kurtosis(s), 4), "n": len(s), "Karar": "🟢 Normal" if p > alpha else "🔴 Normal değil"})
                else:
                    res = sci_stats.anderson(s, dist="norm")
                    seviye = list(res.significance_level)
                    hedef = min(seviye, key=lambda v: abs(v - alpha * 100))
                    kr = res.critical_values[seviye.index(hedef)]
                    rows.append({"Değişken": var, "A²": round(res.statistic, 4), f"Kritik (%{hedef:g})": round(kr, 4), "n": len(s),
                                 "Karar": "🟢 Normal" if res.statistic < kr else "🔴 Normal değil"})
            df_res = pd.DataFrame(rows)
            st.subheader(test_d.replace("Normallik — ", "") + " Normallik Testi")
            st.caption(f"H0: Dağılım normaldir  |  α = {alpha}" + ("  |  Lilliefors: ortalama ve standart sapma veriden tahmin edildiği için düzeltilmiş KS testi" if "Lilliefors" in test_d else ""))
            st.dataframe(df_res, width="stretch", hide_index=True)
            results_export["Normallik"] = df_res
            normal = [r["Değişken"] for r in rows if "🟢" in str(r.get("Karar", ""))]
            degil = [r["Değişken"] for r in rows if "🔴" in str(r.get("Karar", ""))]
            buyuk = [v for v in degil if len(df_raw[v].dropna()) >= 200]
            test_ad = test_d.replace("Normallik — ", "")
            ayrinti = []
            for v in degil:
                s_ = df_raw[v].dropna()
                c_, k_ = sci_stats.skew(s_), sci_stats.kurtosis(s_)
                ayrinti.append(f"**{v}**: {A.carpiklik_sinifi(c_)}" + (f", {'sivri (kalın kuyruklu)' if k_ > 1 else 'basık'} dağılım (fazla basıklık {k_:.2f})" if abs(k_) > 1 else "") + ".")
            A.yorum_karti(f"Normallik değerlendirmesi ({test_ad})",
                          durum=f"{len(rows)} değişkenin normal dağılıma uygunluğu sınandı (H₀: dağılım normaldir, α = {alpha}).",
                          bulgular=([f"Normal kabul edilenler: {', '.join(normal)}."] if normal else []) + ayrinti,
                          sonuc=(f"{len(degil)} değişken normal dağılmıyor." if degil else "Tüm değişkenler normal dağılım varsayımını karşılıyor."),
                          oneri=([f"Normal olmayan değişkenlerde parametrik olmayan testleri (Mann-Whitney, Kruskal-Wallis, Spearman) kullanın ya da log / karekök dönüşümü deneyin."] if degil else [])
                                + ([f"{', '.join(buyuk)} için n ≥ 200: bu büyüklükte küçük sapmalar bile anlamlı çıkar; karar için aşağıdaki grafiklere ve çarpıklık/basıklık değerlerine bakın (|çarpıklık| < 1 ve |basıklık| < 2 genellikle yeterlidir)."] if buyuk else []),
                          rapor=" ".join(f"{r['Değişken']} değişkeninin dağılımı {test_ad} testine göre {'normaldir' if '🟢' in str(r.get('Karar', '')) else 'normal değildir'}"
                                         + (f" ({A.p_tr(r['p-value'])})" if r.get('p-value') is not None and 'p-value' in r else "") + "." for r in rows if "Karar" in r and "Yetersiz" not in str(r["Karar"])))
            for v in d_vars[:8]:
                if len(df_raw[v].dropna()) < 8:
                    continue
                c1_, c2_ = st.columns(2)
                with c1_:
                    A.ciz(A.hist_normal(df_raw[v], v))
                with c2_:
                    A.ciz(A.qq_fig(df_raw[v], v))

        elif test_d.startswith("Heteroskedastisite") or "Durbin" in test_d:
            from statsmodels.regression.linear_model import OLS
            from statsmodels.tools.tools import add_constant
            from statsmodels.stats.diagnostic import het_white, het_breuschpagan, acorr_breusch_godfrey
            from statsmodels.stats.stattools import durbin_watson
            if not indep_v:
                st.error("En az bir bağımsız değişken seçin.")
                st.stop()
            idx = df_raw[[dep_v] + indep_v].dropna().index
            Y2, X2 = df_raw.loc[idx, dep_v], add_constant(df_raw.loc[idx, indep_v])
            fit = OLS(Y2, X2).fit()
            if "White" in test_d or "Breusch-Pagan" in test_d:
                lm, lm_p, f, f_p = het_white(fit.resid, X2) if "White" in test_d else het_breuschpagan(fit.resid, X2)
                df_res = pd.DataFrame([{"Test": "White" if "White" in test_d else "Breusch-Pagan", "LM": round(lm, 4), "LM p": round(lm_p, 4),
                                        "F": round(f, 4), "F p": round(f_p, 4), "Karar": "🔴 Değişen varyans var" if lm_p <= alpha else "🟢 Sabit varyans"}])
                st.subheader(df_res["Test"][0] + " Değişen Varyans Testi")
                st.caption(f"H0: Artıkların varyansı sabittir  |  Model: {dep_v} ~ {' + '.join(indep_v)}  |  α = {alpha}")
                st.dataframe(df_res, width="stretch", hide_index=True)
                # Hangi açıklayıcı değişen varyansı sürüklüyor: |artık| ile korelasyon
                surukle = []
                for v in indep_v:
                    r_, pp_ = sci_stats.spearmanr(df_raw.loc[idx, v], np.abs(fit.resid))
                    if pp_ <= alpha:
                        surukle.append(f"{v} (rₛ = {r_:.2f})")
                ad_t = df_res["Test"][0]
                A.yorum_karti(f"Değişen varyans ({ad_t})",
                              durum=f"{dep_v} ~ {' + '.join(indep_v)} modelinin artıklarında varyansın sabit olup olmadığı sınandı (H₀: sabit varyans).",
                              bulgular=[f"LM = {lm:.3f}, p = {lm_p:.4f}; F = {f:.3f}, p = {f_p:.4f}."]
                                       + ([f"Artıkların büyüklüğü şu açıklayıcılarla birlikte artıyor/azalıyor: {', '.join(surukle)}."] if surukle else []),
                              sonuc="**Değişen varyans var**: katsayı tahminleri yansız kalır ama klasik standart hatalar ve p-değerleri güvenilir değildir." if lm_p <= alpha
                                    else "**Değişen varyans bulunamadı**: klasik standart hatalar kullanılabilir.",
                              oneri=["Regresyon sekmesinde 'Değişen varyansa dirençli (HC3)' standart hataları seçin ya da WLS modelini kullanın.",
                                     "Sağa çarpık bağımlı değişkenlerde log dönüşümü değişen varyansı çoğu zaman giderir."] if lm_p <= alpha else None,
                              rapor=f"{ad_t} testi sonucunda artıklarda {'değişen varyans bulunmuştur' if lm_p <= alpha else 'değişen varyans bulunmamıştır'}, LM = {A.tr(lm)}, {A.p_tr(lm_p)}.")
                A.ciz(A.artik_paneli(fit.fittedvalues, fit.resid, "Artık tanı grafikleri (sol üst: huni biçimi değişen varyansa işaret eder)"))
            else:
                dw = durbin_watson(fit.resid)
                bg = acorr_breusch_godfrey(fit, nlags=min(4, max(1, len(idx) // 10)))
                df_res = pd.DataFrame([{"Test": "Durbin-Watson", "İstatistik": round(dw, 4), "p-value": None, "Karar": "🟢 ≈ 2: otokorelasyon yok" if 1.5 <= dw <= 2.5 else ("🔴 Pozitif otokorelasyon" if dw < 1.5 else "🔴 Negatif otokorelasyon")},
                                       {"Test": f"Breusch-Godfrey ({min(4, max(1, len(idx) // 10))} gecikme)", "İstatistik": round(bg[0], 4), "p-value": round(bg[1], 4), "Karar": "🔴 Otokorelasyon var" if bg[1] <= alpha else "🟢 Otokorelasyon yok"}])
                st.subheader("Artıklarda Otokorelasyon")
                st.caption(f"Model: {dep_v} ~ {' + '.join(indep_v)}  |  Gözlemler satır sırasına göre ele alınır  |  α = {alpha}")
                st.dataframe(df_res, width="stretch", hide_index=True)
                otok = bg[1] <= alpha
                A.yorum_karti("Artıklarda otokorelasyon",
                              durum=f"{dep_v} ~ {' + '.join(indep_v)} modelinin artıklarında ardışık bağımlılık sınandı. Gözlemler satır sırasına göre ele alınır.",
                              bulgular=[f"Durbin-Watson = {dw:.3f} (≈ 2 ise otokorelasyon yok; < 1,5 pozitif, > 2,5 negatif).",
                                        f"Breusch-Godfrey LM = {bg[0]:.3f}, p = {bg[1]:.4f}."],
                              sonuc="**Artıklarda otokorelasyon var**: standart hatalar olduğundan küçük, p-değerleri olduğundan anlamlı görünebilir." if otok else "**Otokorelasyon bulunamadı.**",
                              oneri=["Zaman serisiyse gecikmeli bağımlı değişken eklemeyi ya da Newey-West (HAC) standart hatalarını (Ekonometrik Test Paketi) değerlendirin."] if otok else None,
                              uyari="Kesit verisinde (ör. anket) satır sırası anlamlı değilse bu test yorumlanmamalıdır.",
                              rapor=f"Breusch-Godfrey testi artıklarda {'otokorelasyon bulunduğunu' if otok else 'otokorelasyon bulunmadığını'} göstermiştir, LM = {A.tr(bg[0])}, {A.p_tr(bg[1])}; Durbin-Watson = {A.tr(dw)}.")
                A.ciz(A.acf_pacf_fig(fit.resid, "Artıklar", min(20, len(idx) // 4)))
            results_export["Test"] = df_res

        elif "Ljung" in test_d:
            from statsmodels.stats.diagnostic import acorr_ljungbox
            s = df_raw[var_lb].dropna()
            res_lb = acorr_ljungbox(s, lags=min(lags_lb, len(s) // 2), return_df=True).reset_index()
            res_lb.columns = ["Gecikme", "Q", "p-value"]
            res_lb["Karar"] = res_lb["p-value"].apply(lambda p: "🔴 Otokorelasyon var" if p <= alpha else "🟢 Yok")
            res_lb = res_lb.round(4)
            st.subheader(f"Ljung-Box Testi — {var_lb}")
            st.caption("H0: Belirtilen gecikmeye kadar otokorelasyon yoktur  |  Gözlemler satır sırasına göre ele alınır")
            st.dataframe(res_lb, width="stretch", hide_index=True)
            anl_acf = A.anlamli_gecikmeler(s, min(lags_lb, len(s) // 2 - 1))
            anl_pacf = A.anlamli_gecikmeler(s, min(lags_lb, len(s) // 2 - 1), pacf=True)
            ilk = res_lb[res_lb["p-value"] <= alpha]
            A.yorum_karti(f"Ljung-Box otokorelasyon testi: {var_lb}",
                          durum=f"{var_lb} serisinde {int(res_lb['Gecikme'].max())} gecikmeye kadar otokorelasyon sınandı (n = {len(s)}).",
                          bulgular=[(f"Otokorelasyon ilk kez {int(ilk['Gecikme'].iloc[0])}. gecikmede anlamlı hale geliyor; {len(ilk)} / {len(res_lb)} gecikmede H₀ reddedildi." if len(ilk) else "Hiçbir gecikmede anlamlı otokorelasyon yok."),
                                    f"ACF'de anlamlı gecikmeler: {', '.join(map(str, anl_acf)) or 'yok'}; PACF'de: {', '.join(map(str, anl_pacf)) or 'yok'}."],
                          sonuc="**Seri geçmiş değerleriyle ilişkili** (beyaz gürültü değil)." if len(ilk) else "**Seri beyaz gürültüye benziyor**: geçmiş değerler bugünü açıklamıyor.",
                          oneri=([f"PACF {max(anl_pacf[:3])}. gecikmeden sonra kesiliyorsa AR({max(anl_pacf[:3])}) yapısı düşünülebilir; ACF'nin yavaş sönümlenmesi durağan olmamaya işaret eder (Ekonometrik Test Paketi'nde ADF/KPSS ile sınayın)."] if len(ilk) and anl_pacf else None))
            A.ciz(A.acf_pacf_fig(s, var_lb, min(lags_lb * 2, len(s) // 2 - 1)))
            fig = go.Figure(go.Bar(x=res_lb["Gecikme"], y=res_lb["p-value"], marker_color=["#e57373" if p <= alpha else "#CDAE7A" for p in res_lb["p-value"]]))
            fig.add_hline(y=alpha, line_color="#f3b235", line_dash="dash", annotation_text=f"α = {alpha}")
            fig.update_layout(**{**LAYOUT, "height": 260, "xaxis_title": "Gecikme", "yaxis_title": "p-değeri"})
            st.plotly_chart(fig, width="stretch", key=_next_key())
            results_export["LjungBox"] = res_lb

        elif test_d == "Q-Q Grafiği":
            st.subheader("Q-Q Grafikleri (normal dağılım)")
            cols_qq = st.columns(min(3, max(1, len(d_vars))))
            for i, var in enumerate(d_vars):
                s = df_raw[var].dropna()
                (osm, osr), (slope, icpt, _) = sci_stats.probplot(s)
                fig = go.Figure(go.Scatter(x=osm, y=osr, mode="markers", marker=dict(color="#CDAE7A", size=4, opacity=0.7)))
                fig.add_trace(go.Scatter(x=[osm[0], osm[-1]], y=slope * np.array([osm[0], osm[-1]]) + icpt, mode="lines", line=dict(color="#f3b235", dash="dash")))
                fig.update_layout(**{**LAYOUT, "height": 240, "title": dict(text=var, font=dict(size=11, color="#A4A7AA")), "showlegend": False,
                                     "xaxis_title": "Teorik kantil", "yaxis_title": "Örneklem kantili", "margin": dict(l=40, r=8, t=40, b=32)})
                with cols_qq[i % len(cols_qq)]:
                    st.plotly_chart(fig, width="stretch", key=_next_key())
            st.caption("Noktalar kesikli çizgiye ne kadar yakınsa dağılım normale o kadar yakındır.")

        if results_export:
            st.download_button("⬇️ Excel'e Aktar", on_click="ignore", data=df_to_excel(results_export), file_name="dagilim_analizleri.xlsx",
                               mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")

st.markdown(alt_bilgi_html(), unsafe_allow_html=True)
