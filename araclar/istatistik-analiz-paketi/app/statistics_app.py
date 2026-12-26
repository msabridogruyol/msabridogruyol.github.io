import warnings
import numpy as np
import pandas as pd
import streamlit as st
from ortak import dosya_oku, ornek_veri, alt_bilgi_html, tasima_notu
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

    st.markdown("**Veri Yükle**")
    uploaded = st.file_uploader("Excel veya CSV dosyası", type=["xlsx", "xls", "csv"],
                                label_visibility="collapsed")
    if st.button("Örnek veriyle dene", key="ornek_yan", width="stretch",
                 help="Yapay olarak üretilmiş örnek veriyle uygulamayı deneyin."):
        st.session_state["ornek"] = True
    st.markdown("---")
    alpha = st.selectbox("Anlamlılık Düzeyi (α)", [0.01, 0.05, 0.10], index=1)
    st.markdown("""
    <div style="font-size:11px;color:#6B6E70;line-height:1.8;margin-top:8px;">
        <div style="color:#CDAE7A;font-size:10px;letter-spacing:2px;margin-bottom:8px;">KULLANIM</div>
        1. Excel/CSV dosyasını yükle ya da örnek veriyi aç<br>
        2. Sekme seç<br>
        3. Değişken ve test seç<br>
        4. ▶ Çalıştır butonuna bas
    </div>
    """, unsafe_allow_html=True)

# ─────────────────────────────────────────
# VERİ YÜKLEME
# ─────────────────────────────────────────
if uploaded is not None:
    st.session_state["ornek"] = False
if uploaded is None and not st.session_state.get("ornek"):
    st.markdown("**İstatistik Analiz Paketi**, verinizde tanımlayıcı istatistik, hipotez testleri, regresyon ve dağılım analizlerini çalıştırır ve sonuçları otomatik olarak yorumlar.")
    st.info("Dosya biçimi: 1. sütun gözlem numarası ya da adı, diğer sütunlar sayısal değişkenler. Excel (.xlsx) veya CSV.")
    if st.button("Örnek veriyle dene", key="ornek_ana", type="primary"):
        st.session_state["ornek"] = True
        st.rerun()
    st.caption("Örnek veri yapay olarak üretilmiştir; gerçek istatistik değildir.")
    st.markdown(alt_bilgi_html(), unsafe_allow_html=True)
    st.stop()

try:
    if uploaded is not None:
        df_raw = dosya_oku(uploaded)
        VERI_ADI = uploaded.name
    else:
        df_raw = ornek_veri()
        VERI_ADI = "Örnek veri (yapay)"
    if df_raw.empty:
        st.error("Dosyada sayısal sütun bulunamadı.")
        st.stop()
except Exception as e:
    st.error(f"Dosya okunamadı: {e}")
    st.stop()

VARIABLES = {col: df_raw[col] for col in df_raw.columns}
VAR_NAMES = list(VARIABLES.keys())

with st.sidebar:
    st.markdown("---")
    st.markdown(f"**Yüklenen:** `{VERI_ADI}`")
    st.markdown(f"**Gözlem:** {len(df_raw)}  |  **Değişken:** {len(VAR_NAMES)}")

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
        st.download_button("⬇️ Excel'e Aktar", data=excel_bytes,
                           file_name="tanimlayici_istatistik.xlsx",
                           mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")

# ═══════════════════════════════════════════════════════
# TAB 2: HİPOTEZ TESTLERİ
# ═══════════════════════════════════════════════════════
with tab2:
    from scipy import stats

    test_h = st.selectbox("Test Seç", [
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
    ], key="hyp_test")

    results_export = {}

    if test_h == "Tek Örneklem t-Testi":
        col1, col2 = st.columns(2)
        with col1: var_h = st.selectbox("Değişken", VAR_NAMES, key="h1v")
        with col2: mu0   = st.number_input("Sıfır hipotezi ortalaması (μ₀)", value=0.0)
        alt = st.selectbox("Alternatif", ["two-sided","less","greater"], key="h1alt")
        if st.button("▶ Çalıştır", key="run_h1"):
            s = df_raw[var_h].dropna()
            t_stat, p_val = stats.ttest_1samp(s, popmean=mu0, alternative=alt)
            col1,col2,col3,col4 = st.columns(4)
            col1.metric("t-istatistiği", f"{t_stat:.4f}")
            col2.metric("p-value", f"{p_val:.4f}")
            col3.metric("n", len(s))
            col4.metric("Karar", karar(p_val).replace("🟢","✓").replace("🔴","✗"))
            st.markdown(f"""
**Yorum:** Örneklem ortalaması ({s.mean():.4f}), μ₀={mu0} ile karşılaştırılmıştır.
{'H₀ reddedilmiştir' if p_val<=alpha else 'H₀ reddedilememiştir'} (t={t_stat:.4f}, p={p_val:.4f}, α={alpha}).
""")
            df_res = pd.DataFrame([{"Değişken":var_h,"μ₀":mu0,"Ort.":round(s.mean(),4),
                "t-stat":round(t_stat,4),"p-value":round(p_val,4),"n":len(s),"Karar":karar(p_val)}])
            st.dataframe(df_res, width="stretch", hide_index=True)
            results_export["t_tek"] = df_res

    elif test_h == "Bağımsız İki Örneklem t-Testi (Welch)":
        col1, col2 = st.columns(2)
        with col1: var1 = st.selectbox("Grup 1", VAR_NAMES, key="h2v1")
        with col2: var2 = st.selectbox("Grup 2", [v for v in VAR_NAMES if v!=var1], key="h2v2")
        alt2 = st.selectbox("Alternatif", ["two-sided","less","greater"], key="h2alt")
        if st.button("▶ Çalıştır", key="run_h2"):
            s1, s2 = df_raw[var1].dropna(), df_raw[var2].dropna()
            t_stat, p_val = stats.ttest_ind(s1, s2, equal_var=False, alternative=alt2)
            col1,col2,col3,col4 = st.columns(4)
            col1.metric("t-istatistiği", f"{t_stat:.4f}")
            col2.metric("p-value", f"{p_val:.4f}")
            col3.metric(f"n₁={len(s1)}, n₂={len(s2)}", "")
            col4.metric("Karar", karar(p_val).replace("🟢","✓").replace("🔴","✗"))
            st.markdown(f"""
**Yorum:** {var1} ortalaması ({s1.mean():.4f}) ile {var2} ortalaması ({s2.mean():.4f}) karşılaştırılmıştır.
{'H₀ reddedilmiştir — ortalamalar istatistiksel olarak farklıdır.' if p_val<=alpha else 'H₀ reddedilememiştir — ortalamalar arasında anlamlı fark bulunamamıştır.'}
""")
            df_res = pd.DataFrame([{"Grup 1":var1,"Ort.1":round(s1.mean(),4),
                "Grup 2":var2,"Ort.2":round(s2.mean(),4),
                "t-stat":round(t_stat,4),"p-value":round(p_val,4),"Karar":karar(p_val)}])
            st.dataframe(df_res, width="stretch", hide_index=True)

            # Grafik
            fig = go.Figure()
            for i,(nm,sr) in enumerate([(var1,s1),(var2,s2)]):
                fig.add_trace(go.Box(y=sr.values, name=nm,
                    marker_color=PALETTE[i], boxmean=True))
            fig.update_layout(**{**LAYOUT,"height":300})
            st.plotly_chart(fig, width="stretch", key=_next_key())
            results_export["t_bağımsız"] = df_res

    elif test_h == "Bağımlı İki Örneklem t-Testi (Eşleştirilmiş)":
        col1, col2 = st.columns(2)
        with col1: var1 = st.selectbox("Önce", VAR_NAMES, key="h3v1")
        with col2: var2 = st.selectbox("Sonra", [v for v in VAR_NAMES if v!=var1], key="h3v2")
        if st.button("▶ Çalıştır", key="run_h3"):
            idx = df_raw[var1].dropna().index.intersection(df_raw[var2].dropna().index)
            s1, s2 = df_raw[var1].loc[idx], df_raw[var2].loc[idx]
            t_stat, p_val = stats.ttest_rel(s1, s2)
            fark = s2 - s1
            col1,col2,col3 = st.columns(3)
            col1.metric("t-istatistiği", f"{t_stat:.4f}")
            col2.metric("p-value", f"{p_val:.4f}")
            col3.metric("Ort. Fark", f"{fark.mean():.4f}")
            st.markdown(f"""
**Yorum:** Eşleştirilmiş gözlemler için ortalama fark {fark.mean():.4f} olarak hesaplanmıştır.
{'H₀ reddedilmiştir — iki ölçüm arasında anlamlı fark vardır.' if p_val<=alpha else 'H₀ reddedilememiştir — iki ölçüm arasında anlamlı fark bulunamamıştır.'}
""")
            df_res = pd.DataFrame([{"Önce":var1,"Sonra":var2,"Ort.Fark":round(fark.mean(),4),
                "t-stat":round(t_stat,4),"p-value":round(p_val,4),"n":len(s1),"Karar":karar(p_val)}])
            st.dataframe(df_res, width="stretch", hide_index=True)
            results_export["t_bağımlı"] = df_res

    elif test_h == "Tek Yönlü ANOVA":
        selected_anova = st.multiselect("Gruplar (en az 3)", VAR_NAMES,
                                         default=VAR_NAMES[:min(3,len(VAR_NAMES))], key="anova_v")
        if st.button("▶ Çalıştır", key="run_anova"):
            if len(selected_anova) < 2:
                st.error("En az 2 grup seçin.")
            else:
                groups = [df_raw[v].dropna().values for v in selected_anova]
                f_stat, p_val = stats.f_oneway(*groups)
                col1,col2,col3 = st.columns(3)
                col1.metric("F-istatistiği", f"{f_stat:.4f}")
                col2.metric("p-value", f"{p_val:.4f}")
                col3.metric("Grup Sayısı", len(selected_anova))
                st.markdown(f"""
**Yorum:** {len(selected_anova)} grup arasında F={f_stat:.4f}, p={p_val:.4f} bulunmuştur.
{'H₀ reddedilmiştir — en az bir grup ortalaması diğerlerinden farklıdır.' if p_val<=alpha else 'H₀ reddedilememiştir — grup ortalamaları arasında anlamlı fark bulunamamıştır.'}
""")
                # Post-hoc (Tukey benzeri — ikili t-test Bonferroni düzeltmeli)
                rows = []
                pairs_list = list(combinations(selected_anova, 2))
                for g1, g2 in pairs_list:
                    t, p = stats.ttest_ind(df_raw[g1].dropna(), df_raw[g2].dropna(), equal_var=False)
                    p_adj = min(p * len(pairs_list), 1.0)
                    rows.append({"Grup 1":g1, "Grup 2":g2,
                        "t-stat":round(t,4), "p-value":round(p,4),
                        "p (Bonferroni)":round(p_adj,4),
                        "Karar":karar(p_adj)})
                df_res = pd.DataFrame(rows)
                st.subheader("Post-Hoc (Bonferroni Düzeltmeli)")
                st.dataframe(df_res, width="stretch", hide_index=True)

                fig = go.Figure()
                for i, var in enumerate(selected_anova):
                    fig.add_trace(go.Box(y=df_raw[var].dropna().values, name=var,
                        marker_color=PALETTE[i % len(PALETTE)], boxmean=True))
                fig.update_layout(**{**LAYOUT, "height":300})
                st.plotly_chart(fig, width="stretch", key=_next_key())
                results_export["ANOVA"] = df_res

    elif test_h == "Kruskal-Wallis (Parametrik Olmayan ANOVA)":
        selected_kw = st.multiselect("Gruplar (en az 2)", VAR_NAMES,
                                      default=VAR_NAMES[:min(3,len(VAR_NAMES))], key="kw_v")
        if st.button("▶ Çalıştır", key="run_kw"):
            if len(selected_kw) < 2:
                st.error("En az 2 grup seçin.")
            else:
                groups = [df_raw[v].dropna().values for v in selected_kw]
                h_stat, p_val = stats.kruskal(*groups)
                col1,col2 = st.columns(2)
                col1.metric("H-istatistiği", f"{h_stat:.4f}")
                col2.metric("p-value", f"{p_val:.4f}")
                st.markdown(f"""
**Yorum:** Kruskal-Wallis H={h_stat:.4f}, p={p_val:.4f}.
{'H₀ reddedilmiştir — dağılımlar arasında anlamlı fark vardır.' if p_val<=alpha else 'H₀ reddedilememiştir.'}
""")
                df_res = pd.DataFrame([{"Gruplar":", ".join(selected_kw),
                    "H-stat":round(h_stat,4),"p-value":round(p_val,4),"Karar":karar(p_val)}])
                st.dataframe(df_res, width="stretch", hide_index=True)
                results_export["KruskalWallis"] = df_res

    elif test_h == "Mann-Whitney U Testi":
        col1, col2 = st.columns(2)
        with col1: var1 = st.selectbox("Grup 1", VAR_NAMES, key="mw1")
        with col2: var2 = st.selectbox("Grup 2", [v for v in VAR_NAMES if v!=var1], key="mw2")
        if st.button("▶ Çalıştır", key="run_mw"):
            s1, s2 = df_raw[var1].dropna(), df_raw[var2].dropna()
            u_stat, p_val = stats.mannwhitneyu(s1, s2, alternative="two-sided")
            col1,col2,col3 = st.columns(3)
            col1.metric("U-istatistiği", f"{u_stat:.4f}")
            col2.metric("p-value", f"{p_val:.4f}")
            col3.metric("Karar", karar(p_val).replace("🟢","✓").replace("🔴","✗"))
            df_res = pd.DataFrame([{"Grup 1":var1,"Grup 2":var2,
                "U-stat":round(u_stat,4),"p-value":round(p_val,4),"Karar":karar(p_val)}])
            st.dataframe(df_res, width="stretch", hide_index=True)
            results_export["MannWhitney"] = df_res

    elif test_h == "Wilcoxon İşaret Sıralaması":
        col1, col2 = st.columns(2)
        with col1: var1 = st.selectbox("Değişken 1", VAR_NAMES, key="wc1")
        with col2: var2 = st.selectbox("Değişken 2", [v for v in VAR_NAMES if v!=var1], key="wc2")
        if st.button("▶ Çalıştır", key="run_wc"):
            idx = df_raw[var1].dropna().index.intersection(df_raw[var2].dropna().index)
            s1, s2 = df_raw[var1].loc[idx], df_raw[var2].loc[idx]
            w_stat, p_val = stats.wilcoxon(s1, s2)
            col1,col2 = st.columns(2)
            col1.metric("W-istatistiği", f"{w_stat:.4f}")
            col2.metric("p-value", f"{p_val:.4f}")
            df_res = pd.DataFrame([{"Değişken 1":var1,"Değişken 2":var2,
                "W-stat":round(w_stat,4),"p-value":round(p_val,4),"Karar":karar(p_val)}])
            st.dataframe(df_res, width="stretch", hide_index=True)
            results_export["Wilcoxon"] = df_res

    elif test_h == "Ki-Kare Bağımsızlık Testi":
        st.info("Ki-kare için kategorik değişkenler gereklidir. Sayısal değişkenler 5 eşit aralığa bölünecektir.")
        col1, col2 = st.columns(2)
        with col1: var1 = st.selectbox("Değişken 1", VAR_NAMES, key="chi1")
        with col2: var2 = st.selectbox("Değişken 2", [v for v in VAR_NAMES if v!=var1], key="chi2")
        if st.button("▶ Çalıştır", key="run_chi"):
            s1 = pd.cut(df_raw[var1].dropna(), bins=5, labels=False)
            s2 = pd.cut(df_raw[var2].dropna(), bins=5, labels=False)
            idx = s1.dropna().index.intersection(s2.dropna().index)
            ct = pd.crosstab(s1.loc[idx], s2.loc[idx])
            chi2_stat, p_val, dof, _ = stats.chi2_contingency(ct)
            col1,col2,col3 = st.columns(3)
            col1.metric("χ²-istatistiği", f"{chi2_stat:.4f}")
            col2.metric("p-value", f"{p_val:.4f}")
            col3.metric("df", dof)
            df_res = pd.DataFrame([{"Değişken 1":var1,"Değişken 2":var2,
                "χ²":round(chi2_stat,4),"p-value":round(p_val,4),"df":dof,"Karar":karar(p_val)}])
            st.dataframe(df_res, width="stretch", hide_index=True)
            results_export["KiKare"] = df_res

    elif test_h == "F-Testi (Varyans Eşitliği)":
        col1, col2 = st.columns(2)
        with col1: var1 = st.selectbox("Grup 1", VAR_NAMES, key="fv1")
        with col2: var2 = st.selectbox("Grup 2", [v for v in VAR_NAMES if v!=var1], key="fv2")
        if st.button("▶ Çalıştır", key="run_fv"):
            s1, s2 = df_raw[var1].dropna(), df_raw[var2].dropna()
            f_stat = s1.var() / s2.var()
            df1, df2 = len(s1)-1, len(s2)-1
            p_val = 2 * min(stats.f.cdf(f_stat,df1,df2), 1-stats.f.cdf(f_stat,df1,df2))
            col1,col2,col3,col4 = st.columns(4)
            col1.metric("F-istatistiği", f"{f_stat:.4f}")
            col2.metric("p-value", f"{p_val:.4f}")
            col3.metric("Var(1)", f"{s1.var():.4f}")
            col4.metric("Var(2)", f"{s2.var():.4f}")
            df_res = pd.DataFrame([{"Grup 1":var1,"Var.1":round(s1.var(),4),
                "Grup 2":var2,"Var.2":round(s2.var(),4),
                "F-stat":round(f_stat,4),"p-value":round(p_val,4),"Karar":karar(p_val)}])
            st.dataframe(df_res, width="stretch", hide_index=True)
            results_export["F_varyans"] = df_res

    elif test_h == "Levene Testi (Varyans Homojenliği)":
        selected_lev = st.multiselect("Gruplar", VAR_NAMES,
                                       default=VAR_NAMES[:min(3,len(VAR_NAMES))], key="lev_v")
        if st.button("▶ Çalıştır", key="run_lev"):
            if len(selected_lev) < 2:
                st.error("En az 2 grup seçin.")
            else:
                groups = [df_raw[v].dropna().values for v in selected_lev]
                w_stat, p_val = stats.levene(*groups)
                col1,col2 = st.columns(2)
                col1.metric("W-istatistiği", f"{w_stat:.4f}")
                col2.metric("p-value", f"{p_val:.4f}")
                st.markdown(f"""
**Yorum:** Levene W={w_stat:.4f}, p={p_val:.4f}.
{'H₀ reddedilmiştir — varyanslar homojen değildir.' if p_val<=alpha else 'H₀ reddedilememiştir — varyanslar homojendir.'}
""")
                df_res = pd.DataFrame([{"Gruplar":", ".join(selected_lev),
                    "W-stat":round(w_stat,4),"p-value":round(p_val,4),"Karar":karar(p_val)}])
                st.dataframe(df_res, width="stretch", hide_index=True)
                results_export["Levene"] = df_res

    if results_export:
        excel_bytes = df_to_excel(results_export)
        st.download_button("⬇️ Excel'e Aktar", data=excel_bytes,
                           file_name="hipotez_testleri.xlsx",
                           mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")

# ═══════════════════════════════════════════════════════
# TAB 3: REGRESYON ANALİZİ
# ═══════════════════════════════════════════════════════
with tab3:
    from statsmodels.regression.linear_model import OLS, WLS
    from statsmodels.tools.tools import add_constant
    from statsmodels.stats.outliers_influence import variance_inflation_factor
    from statsmodels.stats.stattools import durbin_watson
    from scipy import stats as sci_stats

    test_r = st.selectbox("Model Seç", [
        "OLS — En Küçük Kareler",
        "WLS — Ağırlıklı En Küçük Kareler",
        "Lojistik Regresyon",
        "Ridge / Lasso Regresyon",
    ], key="reg_test")

    dep_var = st.selectbox("Bağımlı Değişken (Y)", VAR_NAMES, key="reg_y")
    indep_vars = st.multiselect("Bağımsız Değişkenler (X)",
                                 [v for v in VAR_NAMES if v != dep_var],
                                 default=[v for v in VAR_NAMES if v != dep_var][:min(3,len(VAR_NAMES)-1)],
                                 key="reg_x")
    intercept = st.checkbox("Sabit terim (intercept)", value=True)

    run_r = st.button("▶ Modeli Çalıştır", key="run_reg")

    if run_r:
        if not indep_vars:
            st.error("En az 1 bağımsız değişken seçin.")
        else:
            results_export = {}
            idx = df_raw[[dep_var]+indep_vars].dropna().index
            Y = df_raw[dep_var].loc[idx]
            X = df_raw[indep_vars].loc[idx]
            X_const = add_constant(X) if intercept else X

            if test_r == "OLS — En Küçük Kareler":
                with st.spinner("OLS tahmin ediliyor..."):
                    model = OLS(Y, X_const).fit()

                # Metrik kartlar
                col1,col2,col3,col4,col5 = st.columns(5)
                col1.metric("R²", f"{model.rsquared:.4f}")
                col2.metric("Düz. R²", f"{model.rsquared_adj:.4f}")
                col3.metric("F-stat", f"{model.fvalue:.4f}")
                col4.metric("F p-value", f"{model.f_pvalue:.4f}")
                col5.metric("Durbin-Watson", f"{durbin_watson(model.resid):.4f}")

                # Katsayı tablosu
                coef_df = pd.DataFrame({
                    "Değişken": model.params.index,
                    "Katsayı":  model.params.values.round(4),
                    "Std.Hata": model.bse.values.round(4),
                    "t-stat":   model.tvalues.values.round(4),
                    "p-value":  model.pvalues.values.round(4),
                    "CI %95 Alt": model.conf_int()[0].values.round(4),
                    "CI %95 Üst": model.conf_int()[1].values.round(4),
                    "Anlamlı": ["✓" if p<=alpha else "✗" for p in model.pvalues],
                })
                st.subheader("Katsayı Tablosu")
                st.dataframe(coef_df, width="stretch", hide_index=True)

                # VIF
                if len(indep_vars) > 1:
                    vif_data = pd.DataFrame({
                        "Değişken": indep_vars,
                        "VIF": [variance_inflation_factor(X_const.values, i+1)
                                for i in range(len(indep_vars))]
                    }).round(3)
                    vif_data["Yorum"] = vif_data["VIF"].apply(
                        lambda v: "🟢 Sorun Yok" if v<5 else ("🟡 Orta" if v<10 else "🔴 Yüksek Çoklu Doğrusallık"))
                    st.subheader("VIF (Varyans Enflasyon Faktörü)")
                    st.dataframe(vif_data, width="stretch", hide_index=True)

                # Gerçek vs Tahmin grafiği
                fig_rv = go.Figure()
                fig_rv.add_trace(go.Scatter(x=model.fittedvalues, y=Y.values,
                    mode="markers", marker=dict(color="#CDAE7A",size=5,opacity=0.7),
                    name="Gözlemler",
                    hovertemplate="Tahmin: %{x:.3f}<br>Gerçek: %{y:.3f}<extra></extra>"))
                mn, mx = min(model.fittedvalues.min(), Y.min()), max(model.fittedvalues.max(), Y.max())
                fig_rv.add_trace(go.Scatter(x=[mn,mx], y=[mn,mx],
                    mode="lines", line=dict(color="#f3b235",dash="dash",width=1.5), name="45° Çizgisi"))
                fig_rv.update_layout(**{**LAYOUT,"height":320,
                    "xaxis_title":"Tahmin Edilen","yaxis_title":"Gerçek"})
                st.subheader("Gerçek vs Tahmin")
                st.plotly_chart(fig_rv, width="stretch", key=_next_key())

                # Artık grafiği
                fig_res = go.Figure()
                fig_res.add_trace(go.Scatter(x=model.fittedvalues, y=model.resid,
                    mode="markers", marker=dict(color="#3A4D7A",size=5,opacity=0.7), name="Artıklar"))
                fig_res.add_hline(y=0, line_color="rgba(176,141,87,0.4)", line_dash="dash")
                fig_res.update_layout(**{**LAYOUT,"height":250,
                    "xaxis_title":"Tahmin Edilen","yaxis_title":"Artık"})
                st.subheader("Artık Grafiği")
                st.plotly_chart(fig_res, width="stretch", key=_next_key())

                results_export["OLS_Katsayılar"] = coef_df

            elif test_r == "Ridge / Lasso Regresyon":
                from sklearn.linear_model import Ridge, Lasso
                from sklearn.preprocessing import StandardScaler
                from sklearn.metrics import r2_score

                model_type = st.radio("Model", ["Ridge","Lasso"], horizontal=True, key="rl_type")
                alpha_reg  = st.slider("Alpha (regularizasyon)", 0.001, 10.0, 1.0, key="rl_alpha")

                scaler = StandardScaler()
                X_scaled = scaler.fit_transform(X)

                if model_type == "Ridge":
                    reg_model = Ridge(alpha=alpha_reg)
                else:
                    reg_model = Lasso(alpha=alpha_reg)

                reg_model.fit(X_scaled, Y)
                y_pred  = reg_model.predict(X_scaled)
                r2      = r2_score(Y, y_pred)

                col1,col2 = st.columns(2)
                col1.metric("R²", f"{r2:.4f}")
                col2.metric("Alpha", alpha_reg)

                coef_df = pd.DataFrame({
                    "Değişken": indep_vars,
                    "Katsayı (Std.)": reg_model.coef_.round(4),
                })
                st.subheader(f"{model_type} Katsayıları (Standardize)")
                st.dataframe(coef_df, width="stretch", hide_index=True)

                fig_c = go.Figure(go.Bar(
                    x=coef_df["Değişken"], y=coef_df["Katsayı (Std.)"],
                    marker_color=["#CDAE7A" if v>=0 else "#e57373" for v in coef_df["Katsayı (Std.)"]],
                    marker_line_color="rgba(176,141,87,0.3)", marker_line_width=1,
                ))
                fig_c.update_layout(**{**LAYOUT,"height":280})
                st.plotly_chart(fig_c, width="stretch", key=_next_key())
                results_export[f"{model_type}_Katsayılar"] = coef_df

            elif test_r == "Lojistik Regresyon":
                from sklearn.linear_model import LogisticRegression
                from sklearn.metrics import classification_report, confusion_matrix, roc_auc_score, roc_curve
                from sklearn.preprocessing import StandardScaler

                st.info("Lojistik regresyon için bağımlı değişken ikili (0/1) olmalıdır. Medyan bölünmesi uygulanır.")
                Y_bin = (Y >= Y.median()).astype(int)

                scaler = StandardScaler()
                X_scaled = scaler.fit_transform(X)
                lr = LogisticRegression(max_iter=1000)
                lr.fit(X_scaled, Y_bin)
                y_pred  = lr.predict(X_scaled)
                y_proba = lr.predict_proba(X_scaled)[:,1]
                auc     = roc_auc_score(Y_bin, y_proba)

                col1,col2 = st.columns(2)
                col1.metric("AUC-ROC", f"{auc:.4f}")
                col2.metric("Doğruluk", f"{(y_pred==Y_bin).mean():.4f}")

                coef_df = pd.DataFrame({"Değişken":indep_vars, "Katsayı":lr.coef_[0].round(4)})
                st.subheader("Katsayılar")
                st.dataframe(coef_df, width="stretch", hide_index=True)

                # ROC eğrisi
                fpr, tpr, _ = roc_curve(Y_bin, y_proba)
                fig_roc = go.Figure()
                fig_roc.add_trace(go.Scatter(x=fpr, y=tpr, mode="lines",
                    line=dict(color="#CDAE7A",width=2), name=f"ROC (AUC={auc:.3f})"))
                fig_roc.add_trace(go.Scatter(x=[0,1], y=[0,1], mode="lines",
                    line=dict(color="#6B6E70",dash="dash"), name="Rastgele"))
                fig_roc.update_layout(**{**LAYOUT,"height":300,
                    "xaxis_title":"FPR","yaxis_title":"TPR"})
                st.subheader("ROC Eğrisi")
                st.plotly_chart(fig_roc, width="stretch", key=_next_key())
                results_export["Lojistik_Katsayılar"] = coef_df

            if results_export:
                excel_bytes = df_to_excel(results_export)
                st.download_button("⬇️ Excel'e Aktar", data=excel_bytes,
                                   file_name="regresyon.xlsx",
                                   mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")

# ═══════════════════════════════════════════════════════
# TAB 4: DAĞILIM ANALİZLERİ
# ═══════════════════════════════════════════════════════
with tab4:
    from scipy import stats as sci_stats

    test_d = st.selectbox("Test Seç", [
        "Normallik — Shapiro-Wilk",
        "Normallik — Kolmogorov-Smirnov",
        "Normallik — Jarque-Bera",
        "Normallik — Anderson-Darling",
        "Heteroskedastisite — White Testi",
        "Heteroskedastisite — Breusch-Pagan",
        "Otokorelasyon — Durbin-Watson",
        "Otokorelasyon — Ljung-Box",
        "Q-Q Grafiği",
    ], key="dist_test")

    run_d4 = st.button("▶ Testi Çalıştır", key="run_d4")

    if run_d4:
        results_export = {}

        if test_d == "Normallik — Shapiro-Wilk":
            rows = []
            for var in VAR_NAMES:
                s = df_raw[var].dropna()
                if len(s) > 5000:
                    s = s.sample(5000, random_state=42)
                stat, p = sci_stats.shapiro(s)
                rows.append({"Değişken":var, "W-stat":round(stat,4),
                    "p-value":round(p,4), "n":len(s),
                    "Karar": "🟢 Normal" if p>alpha else "🔴 Normal Değil"})
            df_res = pd.DataFrame(rows)
            st.subheader("Shapiro-Wilk Normallik Testi")
            st.caption(f"H0: Dağılım normaldir  |  α = {alpha}")
            st.dataframe(df_res, width="stretch", hide_index=True)
            results_export["ShapiroWilk"] = df_res

        elif test_d == "Normallik — Kolmogorov-Smirnov":
            rows = []
            for var in VAR_NAMES:
                s = df_raw[var].dropna()
                s_std = (s - s.mean()) / s.std()
                stat, p = sci_stats.kstest(s_std, "norm")
                rows.append({"Değişken":var, "KS-stat":round(stat,4),
                    "p-value":round(p,4), "n":len(s),
                    "Karar": "🟢 Normal" if p>alpha else "🔴 Normal Değil"})
            df_res = pd.DataFrame(rows)
            st.subheader("Kolmogorov-Smirnov Normallik Testi")
            st.caption(f"H0: Dağılım normaldir  |  α = {alpha}")
            st.dataframe(df_res, width="stretch", hide_index=True)
            results_export["KS"] = df_res

        elif test_d == "Normallik — Jarque-Bera":
            rows = []
            for var in VAR_NAMES:
                s = df_raw[var].dropna()
                stat, p = sci_stats.jarque_bera(s)
                rows.append({"Değişken":var, "JB-stat":round(stat,4),
                    "p-value":round(p,4), "Çarpıklık":round(sci_stats.skew(s),4),
                    "Basıklık":round(sci_stats.kurtosis(s),4),
                    "Karar": "🟢 Normal" if p>alpha else "🔴 Normal Değil"})
            df_res = pd.DataFrame(rows)
            st.subheader("Jarque-Bera Normallik Testi")
            st.caption(f"H0: Dağılım normaldir  |  α = {alpha}")
            st.dataframe(df_res, width="stretch", hide_index=True)
            results_export["JarqueBera"] = df_res

        elif test_d == "Normallik — Anderson-Darling":
            rows = []
            for var in VAR_NAMES:
                s = df_raw[var].dropna()
                res = sci_stats.anderson(s, dist="norm")
                sig_idx = list(res.significance_level).index(5.0) if 5.0 in res.significance_level else 2
                rows.append({"Değişken":var, "A²-stat":round(res.statistic,4),
                    "Krit.%5":round(res.critical_values[sig_idx],4),
                    "Karar": "🟢 Normal" if res.statistic<res.critical_values[sig_idx] else "🔴 Normal Değil"})
            df_res = pd.DataFrame(rows)
            st.subheader("Anderson-Darling Normallik Testi")
            st.caption("H0: Dağılım normaldir")
            st.dataframe(df_res, width="stretch", hide_index=True)
            results_export["AndersonDarling"] = df_res

        elif test_d in ("Heteroskedastisite — White Testi","Heteroskedastisite — Breusch-Pagan"):
            from statsmodels.regression.linear_model import OLS
            from statsmodels.tools.tools import add_constant
            from statsmodels.stats.diagnostic import het_white, het_breuschpagan

            dep_v  = st.selectbox("Bağımlı Değişken", VAR_NAMES, key="het_y")
            indep_v = st.multiselect("Bağımsız Değişkenler", [v for v in VAR_NAMES if v!=dep_v],
                                      default=[v for v in VAR_NAMES if v!=dep_v][:min(2,len(VAR_NAMES)-1)],
                                      key="het_x")
            if not indep_v:
                st.warning("Bağımsız değişken seçin.")
            else:
                idx = df_raw[[dep_v]+indep_v].dropna().index
                Y2  = df_raw[dep_v].loc[idx]
                X2  = add_constant(df_raw[indep_v].loc[idx])
                fit = OLS(Y2, X2).fit()

                rows = []
                if "White" in test_d:
                    try:
                        lm, lm_p, f, f_p = het_white(fit.resid, X2)
                        rows.append({"Test":"White","LM-stat":round(lm,4),"LM p-value":round(lm_p,4),
                            "F-stat":round(f,4),"F p-value":round(f_p,4),
                            "Karar":"🔴 Heteroskedastik" if lm_p<=alpha else "🟢 Homoskedastik"})
                    except Exception as e:
                        st.error(f"White testi hatası: {e}")
                else:
                    try:
                        lm, lm_p, f, f_p = het_breuschpagan(fit.resid, X2)
                        rows.append({"Test":"Breusch-Pagan","LM-stat":round(lm,4),"LM p-value":round(lm_p,4),
                            "F-stat":round(f,4),"F p-value":round(f_p,4),
                            "Karar":"🔴 Heteroskedastik" if lm_p<=alpha else "🟢 Homoskedastik"})
                    except Exception as e:
                        st.error(f"BP testi hatası: {e}")

                if rows:
                    df_res = pd.DataFrame(rows)
                    st.subheader(f"{'White' if 'White' in test_d else 'Breusch-Pagan'} Heteroskedastisite Testi")
                    st.caption("H0: Artıklar homoskedastiktir (sabit varyans)")
                    st.dataframe(df_res, width="stretch", hide_index=True)

                    # Artık vs Tahmin
                    fig_r = go.Figure(go.Scatter(x=fit.fittedvalues, y=fit.resid**2,
                        mode="markers", marker=dict(color="#CDAE7A",size=5,opacity=0.6)))
                    fig_r.add_hline(y=0, line_color="rgba(176,141,87,0.3)", line_dash="dash")
                    fig_r.update_layout(**{**LAYOUT,"height":260,
                        "xaxis_title":"Tahmin Edilen","yaxis_title":"Artık²"})
                    st.plotly_chart(fig_r, width="stretch", key=_next_key())
                    results_export["Heteroskedastisite"] = df_res

        elif test_d == "Otokorelasyon — Durbin-Watson":
            from statsmodels.stats.stattools import durbin_watson
            from statsmodels.regression.linear_model import OLS
            from statsmodels.tools.tools import add_constant

            rows = []
            for var in VAR_NAMES:
                s = df_raw[var].dropna()
                X_t = add_constant(np.arange(len(s)))
                fit = OLS(s.values, X_t).fit()
                dw = durbin_watson(fit.resid)
                rows.append({"Değişken":var, "DW İstatistiği":round(dw,4),
                    "Yorum": "🟢 Otokorelasyon Yok (≈2)" if 1.5<=dw<=2.5
                             else ("🔴 Pozitif Otokorelasyon (<1.5)" if dw<1.5
                             else "🔴 Negatif Otokorelasyon (>2.5)")})
            df_res = pd.DataFrame(rows)
            st.subheader("Durbin-Watson Otokorelasyon Testi")
            st.caption("DW ≈ 2 → Otokorelasyon yok  |  DW < 1.5 → Pozitif  |  DW > 2.5 → Negatif")
            st.dataframe(df_res, width="stretch", hide_index=True)
            results_export["DurbinWatson"] = df_res

        elif test_d == "Otokorelasyon — Ljung-Box":
            from statsmodels.stats.diagnostic import acorr_ljungbox
            var_lb = st.selectbox("Değişken", VAR_NAMES, key="lb_var")
            lags_lb = st.slider("Gecikme Sayısı", 1, 20, 10, key="lb_lag")
            s = df_raw[var_lb].dropna()
            res_lb = acorr_ljungbox(s, lags=lags_lb, return_df=True)
            res_lb.index.name = "Lag"
            res_lb = res_lb.reset_index()
            res_lb.columns = ["Lag","LB-stat","p-value"]
            res_lb["Karar"] = res_lb["p-value"].apply(
                lambda p: "🔴 Otokorelasyon Var" if p<=alpha else "🟢 Otokorelasyon Yok")
            res_lb = res_lb.round(4)
            st.subheader(f"Ljung-Box Testi — {var_lb}")
            st.caption("H0: Belirtilen gecikmeye kadar otokorelasyon yoktur")
            st.dataframe(res_lb, width="stretch", hide_index=True)

            fig_lb = go.Figure(go.Bar(
                x=res_lb["Lag"], y=res_lb["p-value"],
                marker_color=["#e57373" if p<=alpha else "#CDAE7A" for p in res_lb["p-value"]],
                name="p-value"
            ))
            fig_lb.add_hline(y=alpha, line_color="#f3b235", line_dash="dash",
                             annotation_text=f"α={alpha}", annotation_font=dict(color="#f3b235",size=10))
            fig_lb.update_layout(**{**LAYOUT,"height":260,"xaxis_title":"Lag","yaxis_title":"p-value"})
            st.plotly_chart(fig_lb, width="stretch", key=_next_key())
            results_export["LjungBox"] = res_lb

        elif test_d == "Q-Q Grafiği":
            st.subheader("Q-Q Grafikleri (Normal Dağılım)")
            cols_qq = st.columns(min(3, len(VAR_NAMES)))
            for i, var in enumerate(VAR_NAMES):
                s = df_raw[var].dropna()
                (osm, osr), (slope, intercept, _) = sci_stats.probplot(s)
                fig_qq = go.Figure()
                fig_qq.add_trace(go.Scatter(x=osm, y=osr, mode="markers",
                    marker=dict(color="#CDAE7A",size=4,opacity=0.7), name="Gözlemler"))
                line_y = slope * np.array([osm[0], osm[-1]]) + intercept
                fig_qq.add_trace(go.Scatter(x=[osm[0],osm[-1]], y=line_y,
                    mode="lines", line=dict(color="#f3b235",dash="dash",width=1.5), name="Normal"))
                fig_qq.update_layout(**{**LAYOUT,"height":240,
                    "title":dict(text=var, font=dict(size=11,color="#A4A7AA")),
                    "xaxis_title":"Teorik Kantiller","yaxis_title":"Örneklem Kantilleri",
                    "margin":dict(l=40,r=8,t=40,b=32),"showlegend":False})
                with cols_qq[i % len(cols_qq)]:
                    st.plotly_chart(fig_qq, width="stretch", key=_next_key())

        if results_export:
            excel_bytes = df_to_excel(results_export)
            st.download_button("⬇️ Excel'e Aktar", data=excel_bytes,
                               file_name="dagilim_analizleri.xlsx",
                               mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")

st.markdown(alt_bilgi_html(), unsafe_allow_html=True)
