"""Ortak yorum kartı ve tanı grafikleri — İstatistik ve Ekonometrik Test Paketleri.

Kaynak: araclar/ortak/analiz.py (her paketin app/ klasörüne kopyalanır).
© 2027 Mustafa Sabri Doğruyol — msabridogruyol.com
"""
import html

import numpy as np
import pandas as pd
import plotly.graph_objects as go
import streamlit as st
from plotly.subplots import make_subplots
from scipy import stats

ALTIN, MAVI, YESIL, KIRMIZI, AMBER, GRI = "#CDAE7A", "#7F9CD6", "#81c784", "#e57373", "#f3b235", "#6B6E70"
PALET = [ALTIN, MAVI, YESIL, AMBER, "#d264c8", "#e67832", "#4dd0e1", "#aed581"]

_SAYAC = {"n": 0}


def _anahtar():
    _SAYAC["n"] += 1
    return f"analiz_{_SAYAC['n']}"


# ─────────────────────────── biçim ───────────────────────────
def tr(x, n=2):
    """Sayıyı Türkçe ondalık virgülle yazar (raporlama cümleleri için)."""
    try:
        x = float(x)
    except (TypeError, ValueError):
        return str(x)
    if not np.isfinite(x):
        return "—"
    return f"{x:,.{n}f}".replace(",", "X").replace(".", ",").replace("X", ".")


def p_tr(p):
    """APA biçiminde p: p < ,001 / p = ,034."""
    try:
        p = float(p)
    except (TypeError, ValueError):
        return "p = —"
    if p < 0.001:
        return "p < ,001"
    return "p = " + f"{p:.3f}".lstrip("0").replace(".", ",")


def pe(p):
    """Yorum metni için p: 'p < 0.0001' ya da 'p = 0.0123'."""
    try:
        p = float(p)
    except (TypeError, ValueError):
        return "p = —"
    return "p < 0.0001" if p < 1e-4 else f"p = {p:.4f}"


def tema(fig, yukseklik=300, **kw):
    fig.update_layout(
        paper_bgcolor="#0E1526", plot_bgcolor="#121B30",
        font=dict(family="Inter, sans-serif", color="#F3F3F4", size=11),
        legend=dict(bgcolor="#18223A", bordercolor="rgba(176,141,87,0.2)", borderwidth=1, font=dict(size=10, color="#D6D7DA")),
        margin=dict(l=48, r=16, t=36, b=40), height=yukseklik, **kw,
    )
    fig.update_xaxes(gridcolor="rgba(176,141,87,0.07)", linecolor="rgba(176,141,87,0.18)", tickfont=dict(size=10, color="#A4A7AA"),
                     zerolinecolor="rgba(176,141,87,0.18)")
    fig.update_yaxes(gridcolor="rgba(176,141,87,0.07)", linecolor="rgba(176,141,87,0.18)", tickfont=dict(size=10, color="#A4A7AA"),
                     zerolinecolor="rgba(176,141,87,0.18)")
    fig.update_annotations(font=dict(size=11, color="#A4A7AA"))
    fig.update_layout(title_x=0.01, title_xanchor="left")
    return fig


def ciz(fig):
    st.plotly_chart(fig, width="stretch", key=_anahtar(),
                    config={"displaylogo": False, "toImageButtonOptions": {"format": "png", "scale": 2}})


# ─────────────────────────── yorum kartı ───────────────────────────
_CSS = """
<style>
.yk{border:1px solid rgba(176,141,87,.28);border-left:3px solid #CDAE7A;border-radius:8px;background:#121B30;padding:14px 18px;margin:10px 0 16px}
.yk h4{margin:0 0 10px;font-size:1rem;color:#F3F3F4}
.yk .yk-s{display:grid;grid-template-columns:7.5em 1fr;gap:6px 14px;font-size:.92rem;line-height:1.5}
.yk .yk-e{color:#CDAE7A;font-weight:600}
.yk ul{margin:0;padding-left:1.1em}.yk li{margin:2px 0}
.yk .yk-u{margin-top:10px;padding:8px 10px;border-radius:6px;background:rgba(243,178,53,.08);color:#f3d08a;font-size:.88rem}
@media (max-width:640px){.yk .yk-s{grid-template-columns:1fr}.yk .yk-e{margin-top:6px}}
</style>
"""


def _md(s):
    """Basit **kalın** desteğiyle HTML'e güvenli dönüşüm."""
    s = html.escape(str(s), quote=False)
    parca = s.split("**")
    return "".join(f"<b>{p}</b>" if i % 2 else p for i, p in enumerate(parca))


def _blok(icerik):
    if isinstance(icerik, (list, tuple)):
        icerik = [i for i in icerik if i]
        if not icerik:
            return ""
        if len(icerik) == 1:
            return _md(icerik[0])
        return "<ul>" + "".join(f"<li>{_md(i)}</li>" for i in icerik) + "</ul>"
    return _md(icerik)


def yorum_karti(baslik, durum=None, bulgular=None, sonuc=None, oneri=None, rapor=None, uyari=None):
    """Durum → Bulgular → Sonuç → Öneri yapısında yorum; isteğe bağlı raporlama cümlesi."""
    satir = []
    for etiket, icerik in (("Durum", durum), ("Bulgular", bulgular), ("Sonuç", sonuc), ("Öneri", oneri)):
        b = _blok(icerik) if icerik else ""
        if b:
            satir.append(f'<div class="yk-e">{etiket}</div><div>{b}</div>')
    u = f'<div class="yk-u">⚠️ {_blok(uyari)}</div>' if uyari else ""
    st.markdown(_CSS + f'<div class="yk"><h4>📝 {_md(baslik)}</h4><div class="yk-s">{"".join(satir)}</div>{u}</div>',
                unsafe_allow_html=True)
    if rapor:
        with st.expander("✍️ Raporlama cümlesi (tez/makale için kopyalanabilir)"):
            st.code(rapor, language=None, wrap_lines=True)


# ─────────────────────────── grafikler ───────────────────────────
def hist_normal(s, ad, renk=ALTIN, yukseklik=240):
    """Histogram + aynı ortalama/std. sapmalı normal eğri + ortalama/medyan çizgileri."""
    s = pd.Series(s).dropna().astype(float)
    fig = go.Figure(go.Histogram(x=s, nbinsx=min(30, max(8, int(np.sqrt(len(s))) + 1)), histnorm="probability density",
                                 marker_color=renk, marker_line_color="#0E1526", marker_line_width=1, opacity=0.8, name="Veri"))
    if len(s) > 2 and s.std() > 0:
        xx = np.linspace(s.min(), s.max(), 200)
        fig.add_trace(go.Scatter(x=xx, y=stats.norm.pdf(xx, s.mean(), s.std()), mode="lines", line=dict(color=AMBER, width=2), name="Normal eğri"))
    fig.add_vline(x=s.mean(), line_color="#F3F3F4", line_dash="dash", line_width=1)
    fig.add_vline(x=s.median(), line_color=MAVI, line_dash="dot", line_width=1)
    tema(fig, yukseklik, showlegend=False, title=dict(text=f"{ad}  <span style='font-size:10px;color:#A4A7AA'>— ortalama · · · medyan</span>",
                                                       font=dict(size=12, color="#D6D7DA")))
    fig.update_layout(margin=dict(l=36, r=8, t=40, b=32))
    return fig


def qq_fig(s, ad, yukseklik=240):
    s = pd.Series(s).dropna().astype(float)
    (osm, osr), (egim, kes, _) = stats.probplot(s)
    fig = go.Figure(go.Scatter(x=osm, y=osr, mode="markers", marker=dict(color=ALTIN, size=4, opacity=0.75), name="Gözlem"))
    fig.add_trace(go.Scatter(x=[osm[0], osm[-1]], y=egim * np.array([osm[0], osm[-1]]) + kes, mode="lines",
                             line=dict(color=AMBER, dash="dash"), name="Normal"))
    tema(fig, yukseklik, showlegend=False, title=dict(text=f"{ad} — Q-Q", font=dict(size=12, color="#D6D7DA")),
         xaxis_title="Teorik kantil", yaxis_title="Örneklem kantili")
    fig.update_layout(margin=dict(l=44, r=8, t=40, b=36))
    return fig


def artik_paneli(tahmin, artik, baslik="Artık tanıları", sirali=False):
    """2×2: artık–tahmin, Q-Q, histogram, artıkların ACF'si (ya da sıraya göre)."""
    tahmin = np.asarray(tahmin, dtype=float)
    artik = np.asarray(artik, dtype=float)
    ok = np.isfinite(tahmin) & np.isfinite(artik)
    tahmin, artik = tahmin[ok], artik[ok]
    fig = make_subplots(rows=2, cols=2, horizontal_spacing=0.1, vertical_spacing=0.16,
                        subplot_titles=("Artık – tahmin (desen olmamalı)", "Normal Q-Q (çizgiye yakın olmalı)",
                                        "Artık dağılımı", "Artıkların otokorelasyonu (ACF)"))
    fig.add_trace(go.Scatter(x=tahmin, y=artik, mode="markers", marker=dict(color=ALTIN, size=4, opacity=0.6)), 1, 1)
    if len(artik) > 10:
        sira = np.argsort(tahmin)
        pencere = max(5, len(artik) // 10)
        duz = pd.Series(artik[sira]).rolling(pencere, center=True, min_periods=3).mean()
        fig.add_trace(go.Scatter(x=tahmin[sira], y=duz, mode="lines", line=dict(color=AMBER, width=2)), 1, 1)
    fig.add_hline(y=0, line_color=GRI, line_dash="dash", row=1, col=1)
    (osm, osr), (egim, kes, _) = stats.probplot(artik)
    fig.add_trace(go.Scatter(x=osm, y=osr, mode="markers", marker=dict(color=ALTIN, size=4, opacity=0.7)), 1, 2)
    fig.add_trace(go.Scatter(x=[osm[0], osm[-1]], y=egim * np.array([osm[0], osm[-1]]) + kes, mode="lines",
                             line=dict(color=AMBER, dash="dash")), 1, 2)
    fig.add_trace(go.Histogram(x=artik, histnorm="probability density", marker_color=MAVI, opacity=0.8,
                               nbinsx=min(30, max(8, int(np.sqrt(len(artik))) + 1))), 2, 1)
    if artik.std() > 0:
        xx = np.linspace(artik.min(), artik.max(), 200)
        fig.add_trace(go.Scatter(x=xx, y=stats.norm.pdf(xx, artik.mean(), artik.std()), mode="lines", line=dict(color=AMBER, width=2)), 2, 1)
    acf_ciz(fig, artik, min(20, max(2, len(artik) // 4)), satir=2, sutun=2)
    tema(fig, 520, showlegend=False, title=dict(text=baslik, font=dict(size=13, color="#D6D7DA")))
    fig.update_layout(margin=dict(l=44, r=16, t=64, b=36))
    return fig


def acf_ciz(fig, s, gecikme, satir=None, sutun=None, pacf=False, renk=ALTIN):
    from statsmodels.tsa.stattools import acf as _acf, pacf as _pacf
    s = np.asarray(pd.Series(s).dropna(), dtype=float)
    gecikme = int(max(1, min(gecikme, len(s) // 2 - 1)))
    try:
        d = _pacf(s, nlags=gecikme, method="ywm") if pacf else _acf(s, nlags=gecikme, fft=True)
    except Exception:
        return
    x = np.arange(1, len(d))
    y = d[1:]
    sinir = 1.96 / np.sqrt(len(s))
    kw = dict(row=satir, col=sutun) if satir else {}
    renkler = [KIRMIZI if abs(v) > sinir else renk for v in y]
    fig.add_trace(go.Bar(x=x, y=y, marker_color=renkler, width=0.35, hovertemplate="Gecikme %{x}: %{y:.3f}<extra></extra>"), **kw)
    for v in (sinir, -sinir):
        fig.add_hline(y=v, line_color=AMBER, line_dash="dot", line_width=1, **kw)
    fig.add_hline(y=0, line_color=GRI, line_width=1, **kw)


def acf_pacf_fig(s, ad, gecikme=20, yukseklik=260):
    fig = make_subplots(rows=1, cols=2, horizontal_spacing=0.1,
                        subplot_titles=(f"{ad} — ACF", f"{ad} — PACF"))
    acf_ciz(fig, s, gecikme, 1, 1)
    acf_ciz(fig, s, gecikme, 1, 2, pacf=True, renk=MAVI)
    tema(fig, yukseklik, showlegend=False)
    fig.update_layout(margin=dict(l=40, r=12, t=40, b=32))
    return fig


def anlamli_gecikmeler(s, gecikme=12, pacf=False):
    from statsmodels.tsa.stattools import acf as _acf, pacf as _pacf
    s = np.asarray(pd.Series(s).dropna(), dtype=float)
    gecikme = int(max(1, min(gecikme, len(s) // 2 - 1)))
    d = (_pacf(s, nlags=gecikme, method="ywm") if pacf else _acf(s, nlags=gecikme, fft=True))[1:]
    sinir = 1.96 / np.sqrt(len(s))
    return [i + 1 for i, v in enumerate(d) if abs(v) > sinir]


def katsayi_fig(adlar, katsayi, alt, ust, p=None, alpha=0.05, baslik="Katsayılar ve %95 güven aralıkları", log=False, ref=0.0):
    """Orman (forest) grafiği: nokta tahmini + güven aralığı; anlamlılar altın, diğerleri gri."""
    adlar = [str(a) for a in adlar]
    katsayi, alt, ust = (np.asarray(v, dtype=float) for v in (katsayi, alt, ust))
    renk = [ALTIN if (p is None or pp <= alpha) else GRI for pp in (p if p is not None else [0] * len(adlar))]
    fig = go.Figure(go.Scatter(
        x=katsayi, y=adlar, mode="markers",
        marker=dict(color=renk, size=10, line=dict(color="#0E1526", width=1)),
        error_x=dict(type="data", symmetric=False, array=ust - katsayi, arrayminus=katsayi - alt, color="rgba(205,174,122,0.6)", thickness=2),
        hovertemplate="%{y}: %{x:.4f}<extra></extra>"))
    fig.add_vline(x=ref, line_color=AMBER, line_dash="dash", line_width=1)
    tema(fig, max(220, 60 + 34 * len(adlar)), showlegend=False, title=dict(text=baslik, font=dict(size=12, color="#D6D7DA")))
    fig.update_yaxes(autorange="reversed")
    if log:
        fig.update_xaxes(type="log")
    fig.update_layout(margin=dict(l=12, r=16, t=40, b=36))
    fig.update_yaxes(automargin=True)
    return fig


def ortalama_ga_fig(gruplar, guven=0.95, baslik="Grup ortalamaları ve %95 güven aralıkları"):
    """Her grup: tek tek gözlemler (soluk) + ortalama ve t-tabanlı güven aralığı."""
    fig = go.Figure()
    rng = np.random.default_rng(0)
    for i, (ad, s) in enumerate(gruplar.items()):
        s = pd.Series(s).dropna().astype(float)
        n = len(s)
        if n == 0:
            continue
        renk = PALET[i % len(PALET)]
        oynat = rng.uniform(-0.18, 0.18, n) if n <= 600 else None
        if oynat is not None:
            fig.add_trace(go.Scatter(x=i + oynat, y=s, mode="markers", marker=dict(color=renk, size=4, opacity=0.25), hoverinfo="skip"))
        m = s.mean()
        yar = stats.t.ppf((1 + guven) / 2, n - 1) * s.std(ddof=1) / np.sqrt(n) if n > 1 else 0
        fig.add_trace(go.Scatter(x=[i], y=[m], mode="markers", marker=dict(color=renk, size=13, symbol="diamond", line=dict(color="#F3F3F4", width=1)),
                                 error_y=dict(type="data", array=[yar], color=renk, thickness=2.5, width=10),
                                 hovertemplate=f"{ad}<br>ortalama {m:.4f}<br>%95 GA [{m - yar:.4f}; {m + yar:.4f}]<br>n = {n}<extra></extra>"))
    tema(fig, 320, showlegend=False, title=dict(text=baslik, font=dict(size=12, color="#D6D7DA")))
    fig.update_xaxes(tickmode="array", tickvals=list(range(len(gruplar))), ticktext=[str(k) for k in gruplar])
    return fig


def ga_ortalama(s, guven=0.95):
    s = pd.Series(s).dropna().astype(float)
    n = len(s)
    yar = stats.t.ppf((1 + guven) / 2, n - 1) * s.std(ddof=1) / np.sqrt(n) if n > 1 else np.nan
    return s.mean() - yar, s.mean() + yar


def carpiklik_sinifi(c):
    a = abs(c)
    yon = "sağa" if c > 0 else "sola"
    if a < 0.5:
        return "yaklaşık simetrik"
    return f"{'orta düzeyde' if a < 1 else 'belirgin biçimde'} {yon} çarpık"


def aykiri_say(s):
    s = pd.Series(s).dropna()
    q1, q3 = s.quantile([0.25, 0.75])
    iqr = q3 - q1
    return int(((s < q1 - 1.5 * iqr) | (s > q3 + 1.5 * iqr)).sum()), q1 - 1.5 * iqr, q3 + 1.5 * iqr


def kor_gucu(r):
    a = abs(r)
    g = "çok zayıf" if a < 0.2 else "zayıf" if a < 0.4 else "orta" if a < 0.6 else "güçlü" if a < 0.8 else "çok güçlü"
    return f"{g} {'pozitif' if r > 0 else 'negatif'}"
