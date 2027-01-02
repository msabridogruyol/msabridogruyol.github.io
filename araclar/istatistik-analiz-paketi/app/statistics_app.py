import warnings
import numpy as np
import pandas as pd
import streamlit as st
from ortak import ornek_veri, alt_bilgi_html, tasima_notu
from veri import veri_paneli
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
                    ws.write(r+2, c, df.iloc[r,c], fmt_n)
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
    t1_grup = st.selectbox("Gruplara göre özet (isteğe bağlı)", ["(yok)"] + KAT_NAMES, key="t1_grup") if KAT_NAMES else "(yok)"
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

        # Korelasyon matrisi
        corr = df_raw.corr().round(3)
        fig_corr = go.Figure(data=go.Heatmap(
            z=corr.values, x=corr.columns.tolist(), y=corr.columns.tolist(),
            colorscale=[[0,"#0E1526"],[0.5,"#3A4D7A"],[1,"#CDAE7A"]],
            zmid=0,
            text=corr.values, texttemplate="%{text}",
            textfont=dict(size=11, color="#F3F3F4"),
            hovertemplate="%{y} × %{x}: %{z:.3f}<extra></extra>",
            showscale=True,
            colorbar=dict(tickfont=dict(color="#A4A7AA",size=10),
                         outlinecolor="rgba(176,141,87,0.2)",outlinewidth=1,thickness=12),
        ))
        fig_corr.update_layout(**{**LAYOUT, "height":350})
        st.subheader("Korelasyon Matrisi")
        st.plotly_chart(fig_corr, width="stretch", key=_next_key())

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
        st.plotly_chart(fig_box, width="stretch", key=_next_key())

        # Histogramlar
        st.subheader("Histogramlar")
        cols = st.columns(min(3, len(VAR_NAMES)))
        for i, var in enumerate(VAR_NAMES):
            s = df_raw[var].dropna()
            fig_h = go.Figure(go.Histogram(
                x=s.values, nbinsx=20,
                marker_color=PALETTE[i % len(PALETTE)],
                marker_line_color="#0E1526", marker_line_width=1,
                opacity=0.85,
            ))
            fig_h.update_layout(**{**LAYOUT, "height":220,
                "title":dict(text=var, font=dict(size=12, color="#A4A7AA")),
                "margin":dict(l=32,r=8,t=40,b=32)})
            with cols[i % len(cols)]:
                st.plotly_chart(fig_h, width="stretch", key=_next_key())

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

    def kutu(gr):
        fig = go.Figure()
        for i, (ad, s) in enumerate(gr.items()):
            fig.add_trace(go.Box(y=s.values, name=str(ad), marker_color=PALETTE[i % len(PALETTE)], boxmean=True))
        fig.update_layout(**{**LAYOUT, "height": 300})
        st.plotly_chart(fig, width="stretch", key=_next_key())

    def p_y(p):
        return "< 0,0001" if p < 1e-4 else f"{p:.4f}"

    def yorum(satirlar):
        st.markdown("**Yorum:** " + " ".join(satirlar))

    if run_h:
        ret = None
        if test_h in IKI | COK:
            gruplar = {k: v for k, v in (gruplar or {}).items() if len(v) >= 2}
            gerek = 2 if test_h in IKI else 2
            if len(gruplar) < gerek:
                st.error("Karşılaştırma için her birinde en az 2 gözlem olan en az iki grup seçin.")
                st.stop()
            ozet = pd.DataFrame([{"Grup": k, "n": len(v), "Ortalama": round(v.mean(), 4), "Medyan": round(v.median(), 4),
                                  "Std. sapma": round(v.std(), 4)} for k, v in gruplar.items()])
            st.dataframe(ozet, width="stretch", hide_index=True)
            (a_ad, a), (b_ad, b) = list(gruplar.items())[:2]

        if test_h == "Tek Örneklem t-Testi":
            s = df_raw[var_h].dropna()
            t_stat, p_val = stats.ttest_1samp(s, popmean=mu0, alternative=alt)
            d = (s.mean() - mu0) / s.std()
            df_res = pd.DataFrame([{"Değişken": var_h, "μ₀": mu0, "Ortalama": round(s.mean(), 4), "t": round(t_stat, 4),
                                    "sd": len(s) - 1, "p-value": round(p_val, 4), "Cohen d": round(d, 3), "n": len(s), "Karar": karar(p_val)}])
            ret = p_val <= alpha
            yorum([f"{var_h} ortalaması ({s.mean():.4f}) μ₀ = {mu0} ile karşılaştırıldı (t = {t_stat:.3f}, p = {p_y(p_val)}).",
                   "Fark istatistiksel olarak anlamlıdır." if ret else "Anlamlı fark bulunamadı.",
                   f"Etki büyüklüğü Cohen d = {d:.2f} ({etki_d(d)})."])

        elif test_h == "Bağımsız İki Örneklem t-Testi (Welch)":
            t_stat, p_val = stats.ttest_ind(a, b, equal_var=False, alternative=alt)
            d = (a.mean() - b.mean()) / np.sqrt((a.var() + b.var()) / 2)
            df_res = pd.DataFrame([{"Grup 1": a_ad, "Grup 2": b_ad, "Fark": round(a.mean() - b.mean(), 4), "t (Welch)": round(t_stat, 4),
                                    "p-value": round(p_val, 4), "Cohen d": round(d, 3), "Karar": karar(p_val)}])
            ret = p_val <= alpha
            yorum([f"{a_ad} ortalaması {a.mean():.4f}, {b_ad} ortalaması {b.mean():.4f}.",
                   "Ortalamalar arasındaki fark anlamlıdır" if ret else "Ortalamalar arasında anlamlı fark bulunamadı",
                   f"(t = {t_stat:.3f}, p = {p_y(p_val)}). Etki büyüklüğü d = {d:.2f} ({etki_d(d)}). Welch testi varyansların eşit olmasını gerektirmez."])
            kutu(gruplar)

        elif test_h in ESLI:
            v1, v2, s1, s2 = esli
            fark = s2 - s1
            if test_h.startswith("Bağımlı"):
                t_stat, p_val = stats.ttest_rel(s2, s1, alternative=alt)
                dz = fark.mean() / fark.std()
                df_res = pd.DataFrame([{"Birinci": v1, "İkinci": v2, "Ortalama fark (2 − 1)": round(fark.mean(), 4), "t": round(t_stat, 4),
                                        "sd": len(fark) - 1, "p-value": round(p_val, 4), "Cohen dz": round(dz, 3), "n": len(fark), "Karar": karar(p_val)}])
                ret = p_val <= alpha
                yorum([f"{len(fark)} eşleştirilmiş gözlemde ortalama değişim {fark.mean():.4f}.",
                       "Değişim istatistiksel olarak anlamlıdır" if ret else "Anlamlı değişim bulunamadı",
                       f"(t = {t_stat:.3f}, p = {p_y(p_val)}); etki büyüklüğü dz = {dz:.2f} ({etki_d(dz)})."])
            else:
                w_stat, p_val = stats.wilcoxon(s2, s1, alternative=alt)
                df_res = pd.DataFrame([{"Birinci": v1, "İkinci": v2, "Medyan fark (2 − 1)": round(fark.median(), 4), "W": round(w_stat, 4),
                                        "p-value": round(p_val, 4), "n": len(fark), "Karar": karar(p_val)}])
                ret = p_val <= alpha
                yorum([f"Eşleştirilmiş ölçümlerde medyan değişim {fark.median():.4f}.",
                       "Değişim anlamlıdır" if ret else "Anlamlı değişim bulunamadı", f"(W = {w_stat:.1f}, p = {p_y(p_val)})."])
            kutu({v1: s1, v2: s2})

        elif test_h == "Tek Yönlü ANOVA":
            from statsmodels.stats.oneway import anova_oneway
            g = list(gruplar.values())
            f_stat, p_val = stats.f_oneway(*g)
            w = anova_oneway(g, use_var="unequal")
            tum = pd.concat(g)
            eta2 = sum(len(x) * (x.mean() - tum.mean()) ** 2 for x in g) / ((tum - tum.mean()) ** 2).sum()
            lev_p = stats.levene(*g).pvalue
            df_res = pd.DataFrame([
                {"Test": "Klasik ANOVA (eşit varyans)", "F": round(f_stat, 4), "p-value": round(p_val, 4), "η²": round(eta2, 3), "Karar": karar(p_val)},
                {"Test": "Welch ANOVA (eşit olmayan varyans)", "F": round(float(w.statistic), 4), "p-value": round(float(w.pvalue), 4), "η²": None, "Karar": karar(float(w.pvalue))},
            ])
            esas = float(w.pvalue) if lev_p <= alpha else p_val
            ret = esas <= alpha
            satirlar = []
            ikili = list(combinations(gruplar.items(), 2))
            for (n1, x1), (n2, x2) in ikili:
                tt, pp = stats.ttest_ind(x1, x2, equal_var=False)
                satirlar.append({"Grup 1": n1, "Grup 2": n2, "Fark": round(x1.mean() - x2.mean(), 4), "t": round(tt, 4),
                                 "p": round(pp, 4), "p (Holm)": None})
            if satirlar:
                from statsmodels.stats.multitest import multipletests
                holm = multipletests([s["p"] for s in satirlar], method="holm")[1]
                for s, h in zip(satirlar, holm):
                    s["p (Holm)"] = round(h, 4)
                    s["Karar"] = karar(h)
            yorum([f"Varyans homojenliği (Levene) p = {p_y(lev_p)}; bu yüzden {'Welch ANOVA' if lev_p <= alpha else 'klasik ANOVA'} esas alındı.",
                   "En az bir grup ortalaması diğerlerinden farklıdır." if ret else "Grup ortalamaları arasında anlamlı fark bulunamadı.",
                   f"η² = {eta2:.3f}: gruplar arası farklar toplam değişkenliğin %{eta2 * 100:.1f} kadarını açıklıyor."])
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
            yorum(["Grupların dağılımları (sıra ortalamaları) arasında anlamlı fark vardır" if ret else "Gruplar arasında anlamlı fark bulunamadı",
                   f"(H = {h_stat:.3f}, p = {p_y(p_val)}, ε² = {eps2:.3f})."])
            kutu(gruplar)

        elif test_h == "Mann-Whitney U Testi":
            u_stat, p_val = stats.mannwhitneyu(a, b, alternative=alt)
            r_rb = 1 - 2 * u_stat / (len(a) * len(b))
            df_res = pd.DataFrame([{"Grup 1": a_ad, "Grup 2": b_ad, "Medyan 1": round(a.median(), 4), "Medyan 2": round(b.median(), 4),
                                    "U": round(u_stat, 2), "p-value": round(p_val, 4), "Sıra-çift serisel r": round(-r_rb, 3), "Karar": karar(p_val)}])
            ret = p_val <= alpha
            yorum(["İki grubun dağılımları anlamlı biçimde farklıdır" if ret else "İki grup arasında anlamlı fark bulunamadı",
                   f"(U = {u_stat:.1f}, p = {p_y(p_val)}). Etki büyüklüğü r = {-r_rb:.2f}."])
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
            yorum([f"{k1} ile {k2} arasında {'anlamlı bir ilişki vardır' if ret else 'anlamlı bir ilişki bulunamadı'} (χ² = {chi2_stat:.3f}, p = {p_y(p_val)}).",
                   f"İlişkinin gücü Cramér V = {v_cr:.2f}."])
            if az > 0.2:
                st.warning(f"Beklenen frekansı 5'in altında olan hücre oranı %{az * 100:.0f}; ki-kare yaklaşımı güvenilir olmayabilir. Kategorileri birleştirmeyi düşünün.")
            results_export["Capraz_Tablo"] = ct.reset_index()

        elif test_h == "F-Testi (Varyans Eşitliği)":
            f_stat = a.var() / b.var()
            df1, df2 = len(a) - 1, len(b) - 1
            p_val = 2 * min(stats.f.cdf(f_stat, df1, df2), 1 - stats.f.cdf(f_stat, df1, df2))
            df_res = pd.DataFrame([{"Grup 1": a_ad, "Varyans 1": round(a.var(), 4), "Grup 2": b_ad, "Varyans 2": round(b.var(), 4),
                                    "F": round(f_stat, 4), "sd": f"({df1}, {df2})", "p-value": round(p_val, 4), "Karar": karar(p_val)}])
            ret = p_val <= alpha
            yorum(["Varyanslar anlamlı biçimde farklıdır" if ret else "Varyansların eşit olduğu reddedilemedi", f"(F = {f_stat:.3f}, p = {p_y(p_val)}).",
                   "F testi normalliğe duyarlıdır; dağılımlar normal değilse Levene testini tercih edin."])

        elif test_h == "Levene Testi (Varyans Homojenliği)":
            g = list(gruplar.values())
            w_stat, p_val = stats.levene(*g, center="median")
            df_res = pd.DataFrame([{"Gruplar": ", ".join(map(str, gruplar)), "W": round(w_stat, 4), "p-value": round(p_val, 4), "Karar": karar(p_val)}])
            ret = p_val <= alpha
            yorum(["Varyanslar homojen değildir" if ret else "Varyansların homojen olduğu reddedilemedi",
                   f"(W = {w_stat:.3f}, p = {p_y(p_val)}). Medyan merkezli (Brown-Forsythe) sürüm kullanıldı; normallikten sapmalara dayanıklıdır."])
            kutu(gruplar)

        st.dataframe(df_res, width="stretch", hide_index=True)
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

        if test_r == "OLS — En Küçük Kareler":
            model = OLS(Y, X_const).fit(cov_type="HC3" if se_tur.startswith("Değişen") else "nonrobust")
            c = st.columns(5)
            c[0].metric("R²", f"{model.rsquared:.4f}"); c[1].metric("Düz. R²", f"{model.rsquared_adj:.4f}")
            c[2].metric("F", f"{model.fvalue:.3f}"); c[3].metric("F p", f"{model.f_pvalue:.4f}"); c[4].metric("n", int(model.nobs))
            coef_df = katsayi_tablosu(model)
            st.subheader("Katsayılar" + (" (HC3 standart hatalar)" if se_tur.startswith("Değişen") else ""))
            st.dataframe(coef_df, width="stretch", hide_index=True)
            if X.shape[1] > 1:
                vif = pd.DataFrame({"Değişken": X.columns, "VIF": [variance_inflation_factor(X_const.values, i + 1) for i in range(X.shape[1])]}).round(3)
                vif["Yorum"] = vif["VIF"].apply(lambda v: "🟢 Sorun yok" if v < 5 else ("🟡 Orta" if v < 10 else "🔴 Yüksek çoklu doğrusallık"))
                st.subheader("Çoklu doğrusallık (VIF)")
                st.dataframe(vif, width="stretch", hide_index=True)
            st.subheader("Model tanıları")
            st.dataframe(tani_satirlari(model), width="stretch", hide_index=True)
            anl = [v for v, p in model.pvalues.items() if v != "const" and p <= alpha]
            st.markdown(f"**Yorum:** Model, {dep_var} değişkenliğinin %{model.rsquared * 100:.1f} kadarını açıklıyor (F p = {model.f_pvalue:.4f}). "
                        + (f"Anlamlı açıklayıcılar: {', '.join(anl)}. " if anl else "Hiçbir açıklayıcı tek başına anlamlı değil. ")
                        + "Katsayılar, diğer değişkenler sabitken açıklayıcıdaki bir birimlik artışın Y'deki ortalama değişimini gösterir.")
            fig = go.Figure(go.Scatter(x=model.fittedvalues, y=Y.values, mode="markers", marker=dict(color="#CDAE7A", size=5, opacity=0.7), name="Gözlemler"))
            mn, mx = float(min(model.fittedvalues.min(), Y.min())), float(max(model.fittedvalues.max(), Y.max()))
            fig.add_trace(go.Scatter(x=[mn, mx], y=[mn, mx], mode="lines", line=dict(color="#f3b235", dash="dash"), name="45°"))
            fig.update_layout(**{**LAYOUT, "height": 300, "xaxis_title": "Tahmin", "yaxis_title": "Gerçek"})
            st.plotly_chart(fig, width="stretch", key=_next_key())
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
            st.subheader("WLS katsayıları")
            st.dataframe(coef_df, width="stretch", hide_index=True)
            st.subheader("OLS ile karşılaştırma")
            st.dataframe(karsi, width="stretch", hide_index=True)
            st.markdown("**Yorum:** WLS, değişen varyans durumunda daha verimli tahmin verir. "
                        + ("Ağırlıklar, OLS artıklarının karesinin logaritması açıklayıcılara regres edilerek tahmin edildi (uygulanabilir GLS)." if agirlik_tur.startswith("Otomatik") else "Seçilen sütun ağırlık olarak kullanıldı."))
            results_export["WLS"] = coef_df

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
            st.subheader("Katsayılar")
            st.dataframe(coef_df, width="stretch", hide_index=True)
            km = pd.crosstab(pd.Series(Yb.values, name="Gerçek"), pd.Series((p_hat >= 0.5).astype(int).values, name="Tahmin"))
            st.markdown("**Karışıklık matrisi (0,5 eşik)**")
            st.dataframe(km, width="stretch")
            fpr, tpr, _ = roc_curve(Yb, p_hat)
            fig = go.Figure(go.Scatter(x=fpr, y=tpr, mode="lines", line=dict(color="#CDAE7A", width=2), name=f"ROC (AUC = {auc:.3f})"))
            fig.add_trace(go.Scatter(x=[0, 1], y=[0, 1], mode="lines", line=dict(color="#6B6E70", dash="dash"), name="Rastgele"))
            fig.update_layout(**{**LAYOUT, "height": 300, "xaxis_title": "Yanlış pozitif oranı", "yaxis_title": "Doğru pozitif oranı"})
            st.plotly_chart(fig, width="stretch", key=_next_key())
            anl = [v for v, p in model.pvalues.items() if v != "const" and p <= alpha]
            st.markdown("**Yorum:** " + (f"Anlamlı açıklayıcılar: {', '.join(anl)}. " if anl else "Hiçbir açıklayıcı anlamlı değil. ")
                        + "Odds oranı 1'den büyükse açıklayıcıdaki bir birimlik artış olayın odds'unu o kat artırır. "
                        + f"AUC = {auc:.2f} {'(iyi ayırt edicilik)' if auc >= 0.8 else '(orta)' if auc >= 0.7 else '(zayıf)'}; değerler aynı veri üzerinde hesaplandığı için iyimser olabilir.")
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
            m = (Ridge(alpha=lam) if model_type == "Ridge" else Lasso(alpha=lam, max_iter=20000)).fit(Xs, Y)
            cv_r2 = cross_val_score(Ridge(alpha=lam) if model_type == "Ridge" else Lasso(alpha=lam, max_iter=20000), Xs, Y, cv=kf, scoring="r2")
            c = st.columns(3)
            c[0].metric("λ", f"{lam:.4g}"); c[1].metric("R² (eğitim)", f"{m.score(Xs, Y):.4f}"); c[2].metric("R² (5 kat çapraz doğrulama)", f"{cv_r2.mean():.4f}")
            coef_df = pd.DataFrame({"Değişken": X.columns, "Standartlaştırılmış katsayı": m.coef_.round(4)})
            st.subheader(f"{model_type} katsayıları")
            st.dataframe(coef_df, width="stretch", hide_index=True)
            fig = go.Figure(go.Bar(x=coef_df["Değişken"], y=coef_df["Standartlaştırılmış katsayı"],
                                   marker_color=["#CDAE7A" if v >= 0 else "#e57373" for v in coef_df["Standartlaştırılmış katsayı"]]))
            fig.update_layout(**{**LAYOUT, "height": 280})
            st.plotly_chart(fig, width="stretch", key=_next_key())
            sifir = coef_df.loc[coef_df["Standartlaştırılmış katsayı"] == 0, "Değişken"].tolist()
            st.markdown("**Yorum:** Katsayılar standartlaştırılmış açıklayıcılara göredir; büyüklükleri karşılaştırılabilir. "
                        + (f"Lasso şu değişkenleri modelden çıkardı: {', '.join(sifir)}. " if model_type == "Lasso" and sifir else "")
                        + "Bu yöntemler katsayıları küçülterek aşırı uyumu azaltır; p-değeri üretmez.")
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
            st.caption("Not: Büyük örneklemlerde küçük sapmalar bile anlamlı çıkar; Q-Q grafiğiyle birlikte değerlendirin.")
            results_export["Normallik"] = df_res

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
                st.markdown("**Yorum:** " + ("Değişen varyans var; regresyonda HC3 standart hatalarını ya da WLS'yi kullanın." if lm_p <= alpha else "Değişen varyans bulunamadı; klasik standart hatalar kullanılabilir."))
                fig = go.Figure(go.Scatter(x=fit.fittedvalues, y=fit.resid ** 2, mode="markers", marker=dict(color="#CDAE7A", size=5, opacity=0.6)))
                fig.update_layout(**{**LAYOUT, "height": 260, "xaxis_title": "Tahmin", "yaxis_title": "Artık²"})
                st.plotly_chart(fig, width="stretch", key=_next_key())
            else:
                dw = durbin_watson(fit.resid)
                bg = acorr_breusch_godfrey(fit, nlags=min(4, max(1, len(idx) // 10)))
                df_res = pd.DataFrame([{"Test": "Durbin-Watson", "İstatistik": round(dw, 4), "p-value": None, "Karar": "🟢 ≈ 2: otokorelasyon yok" if 1.5 <= dw <= 2.5 else ("🔴 Pozitif otokorelasyon" if dw < 1.5 else "🔴 Negatif otokorelasyon")},
                                       {"Test": f"Breusch-Godfrey ({min(4, max(1, len(idx) // 10))} gecikme)", "İstatistik": round(bg[0], 4), "p-value": round(bg[1], 4), "Karar": "🔴 Otokorelasyon var" if bg[1] <= alpha else "🟢 Otokorelasyon yok"}])
                st.subheader("Artıklarda Otokorelasyon")
                st.caption(f"Model: {dep_v} ~ {' + '.join(indep_v)}  |  Gözlemler satır sırasına göre ele alınır  |  α = {alpha}")
                st.dataframe(df_res, width="stretch", hide_index=True)
                st.markdown("**Yorum:** Durbin-Watson için 1,5–2,5 aralığı pratik bir kuraldır; karar için Breusch-Godfrey p-değerini esas alın. Kesit verisinde satır sırası anlamlı değilse bu test yorumlanmamalıdır.")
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
