(function () {
  "use strict";

  var STATE = {
    data: window.__DASHBOARD_DATA__ || null,
    activeLedgerId: null,
    activeTab: "overview",
    activeSideTab: "exit_reasons",
    yearlyMode: "calendar",
    showBenchmark: true,
    bannerDismissed: false,
    customBanner: null,
    tradesFilter: {
      search: "",
      reason: "ALL",
      outcome: "ALL",
      sortBy: "exit_date",
      sortDir: "desc",
      expandedTradeId: null
    },
    signalsFilter: {
      action: "ALL",
      search: "",
      date: "ALL"
    },
    watchlistFilter: {
      onlyPassing: false,
      search: ""
    }
  };

  var inrFmt = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  var inrIntFmt = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0
  });

  function escapeHtml(val) {
    if (val === null || val === undefined) return "";
    return String(val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtInr(val, showPlus) {
    var num = Number(val);
    if (!Number.isFinite(num)) return "—";
    var absStr = inrFmt.format(Math.abs(num));
    if (num < 0) return "-₹" + absStr;
    if (showPlus && num > 0) return "+₹" + absStr;
    return "₹" + absStr;
  }

  function fmtCompactInr(val) {
    var num = Number(val);
    if (!Number.isFinite(num)) return "—";
    var abs = Math.abs(num);
    var sign = num < 0 ? "-" : "";
    if (abs >= 1e7) return sign + "₹" + (abs / 1e7).toFixed(2) + "Cr";
    if (abs >= 1e5) return sign + "₹" + (abs / 1e5).toFixed(2) + "L";
    if (abs >= 1e3) return sign + "₹" + (abs / 1e3).toFixed(1) + "K";
    return sign + "₹" + inrIntFmt.format(abs);
  }

  function fmtPct(val, showPlus) {
    var num = Number(val);
    if (!Number.isFinite(num)) return "—";
    var sign = showPlus && num > 0 ? "+" : "";
    return sign + num.toFixed(2) + "%";
  }

  function clsSign(val) {
    var num = Number(val);
    if (!Number.isFinite(num) || num === 0) return "muted";
    return num > 0 ? "pos" : "neg";
  }

  function exitReasonPillClass(reason) {
    var r = String(reason || "").toUpperCase();
    if (r.indexOf("TP") === 0 || r === "RATCHET_SL_PROFIT") return "pill-green";
    if (r.indexOf("TRAIL") === 0 || r.indexOf("EOD_TRAIL") === 0 || r.indexOf("LIQUID") === 0 || r.indexOf("RED_TRAIL") === 0 || r.indexOf("RATCHET_SL_TRAIL") === 0) return "pill-blue";
    if (r.indexOf("ROTATION") === 0 || r.indexOf("REBALANCE") === 0) return "pill-purple";
    if (r.indexOf("MAX_HOLD") === 0 || r.indexOf("RED_MODEL") === 0 || r.indexOf("RED_2OF4") === 0 || r.indexOf("RED_RANK") === 0 || r.indexOf("RED_SMA") === 0 || r === "RANK_EXIT" || r === "RANK_MISSING") return "pill-amber";
    if (r.indexOf("SL") === 0 || r.indexOf("EOD_SL") === 0 || r.indexOf("INITIAL_SL") === 0 || r === "RATCHET_SL_GAP" || r.indexOf("RED_CATASTROPHE") === 0 || r.indexOf("CATASTROPHE_SL") === 0 || r === "NEWS_VETO_EXIT" || r.indexOf("RED_FLOOR") === 0 || r.indexOf("RED_NEWS") === 0 || r.indexOf("RED_FUND") === 0) return "pill-red";
    return "pill-neutral";
  }

  function signalActionPillClass(action) {
    var a = String(action || "").toUpperCase();
    if (a.indexOf("OPENED") === 0) return "pill-green";
    if (a.indexOf("DRY_RUN") === 0 || a.indexOf("KEPT") === 0 || a.indexOf("LIQUID") === 0) return "pill-blue";
    if (a.indexOf("REBALANCE") === 0) return "pill-purple";
    if (a.indexOf("SKIPPED_LLM_VETO") === 0) return "pill-red";
    if (
      a.indexOf("SKIPPED_SECTOR") === 0 ||
      a.indexOf("SKIPPED_NO_SLOT") === 0 ||
      a.indexOf("SKIPPED_DAILY_BUY") === 0 ||
      a.indexOf("SKIPPED_MACRO") === 0 ||
      a.indexOf("SKIPPED_MAX_SLOTS") === 0 ||
      a.indexOf("SKIPPED_SL_COOLDOWN") === 0 ||
      a.indexOf("SKIPPED_NEWS_VETO") === 0 ||
      a.indexOf("SKIPPED_UNPROFITABLE") === 0 ||
      a.indexOf("SKIPPED_LOW_CASH") === 0
    ) {
      return "pill-amber";
    }
    return "pill-neutral";
  }

  function getActiveLedger() {
    if (!STATE.data || !STATE.data.ledgers) return null;
    var id = STATE.activeLedgerId || STATE.data.default_ledger_id || "paper_trading";
    return STATE.data.ledgers[id] || null;
  }

  function ledgerThemeClass(id) {
    if (id === "live_gtt") return "actual";
    if (id === "paper_trading") return "paper";
    return "holdout";
  }

  function renderTopBar() {
    var modeEl = document.getElementById("execModeBadge");
    var genEl = document.getElementById("generatedAt");
    var switcherEl = document.getElementById("ledgerSwitcher");
    var shellEl = document.querySelector(".app-shell");

    if (!STATE.data) {
      genEl.textContent = "No bundle loaded";
      switcherEl.innerHTML = "";
      return;
    }

    var mode = String(STATE.data.execution_mode || "paper").toLowerCase();
    modeEl.textContent = mode === "gtt" ? "LIVE KITE GTT" : "PAPER MODE";
    modeEl.className = "mode-pill " + (mode === "gtt" ? "mode-gtt" : "mode-paper");
    genEl.textContent = STATE.data.generated_at_ist || "—";

    var order = [
      "paper_trading",
      "live_gtt",
      "core_satellite_1yr",
      "swing_ml_1yr",
      "red_signal_swing_1yr",
      "red_signal_ml_1yr",
      "red_signal_ml_4yr",
      "red_ml_vol_sl_1yr",
      "red_ml_vol_sl_4yr",
      "red_ml_vol_ratchet15_pct_1yr",
      "red_ml_vol_ratchet15_pct_4yr",
      "hybrid_model_fy_reset",
      "test_1cr_4pillar_3yr",
      "test_1cr_red_ml_3yr",
      "test_1cr_merged_3yr",
      "test_1cr_hybrid_sl_3yr",
      "test_1cr_hybrid_native_3yr",
      "test_1cr_hybrid_sl_fy_reset"
    ];
    var ledgers = STATE.data.ledgers || {};
    var keys = Object.keys(ledgers);
    keys.sort(function (a, b) {
      var ia = order.indexOf(a);
      var ib = order.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });

    var activeId = STATE.activeLedgerId || STATE.data.default_ledger_id || "paper_trading";
    if (shellEl) {
      shellEl.className = "app-shell view-" + ledgerThemeClass(activeId);
    }

    var secondarySet = {
      core_satellite_1yr: true,
      swing_ml_1yr: true,
      red_signal_swing_1yr: true,
      red_signal_ml_1yr: true,
      red_signal_ml_4yr: true,
      red_ml_vol_sl_1yr: true,
      red_ml_vol_sl_4yr: true,
      red_ml_vol_ratchet15_pct_1yr: true,
      red_ml_vol_ratchet15_pct_4yr: true,
      hybrid_model_fy_reset: true,
      test_1cr_4pillar_3yr: true,
      test_1cr_red_ml_3yr: true,
      test_1cr_merged_3yr: true,
      test_1cr_hybrid_sl_3yr: true,
      test_1cr_hybrid_native_3yr: true,
      test_1cr_hybrid_sl_fy_reset: true
    };
    var primaryKeys = keys.filter(function (id) {
      return !secondarySet[id];
    });
    var secondaryKeys = keys.filter(function (id) {
      return Boolean(secondarySet[id]);
    });

    function buildTabHtml(id) {
      var l = ledgers[id];
      var isActive = id === activeId;
      var theme = ledgerThemeClass(id);
      var isEnvActive =
        (mode === "paper" && id === "paper_trading") ||
        (mode === "gtt" && id === "live_gtt");
      var envBadge = isEnvActive
        ? '<span class="ptab-env-badge ' +
          (mode === "gtt" ? "pill-amber" : "pill-green") +
          '">ACTIVE (.env)</span>'
        : "";
      var s = l.summary || {};
      var periodBadge =
        l.initialized && s.period_label
          ? '<span class="pill pill-neutral" style="font-size:10px;padding:1px 6px">' + escapeHtml(s.period_label) + "</span>"
          : "";
      var subLeft = l.initialized
        ? escapeHtml(s.total_trades || 0) + " trades · " + escapeHtml(s.open_positions_count || 0) + " open"
        : "0 trades · Empty";
      var subRight = l.initialized
        ? '<span class="' + clsSign(s.total_return_pct) + '">' + fmtPct(s.total_return_pct, true) + "</span>"
        : '<span class="muted">Not initialized</span>';

      return (
        '<button type="button" role="tab" aria-selected="' +
        (isActive ? "true" : "false") +
        '" class="ptab-btn ptab-' +
        theme +
        (isActive ? " active" : "") +
        '" data-ledger-id="' +
        escapeHtml(id) +
        '">' +
        '<div class="ptab-head">' +
        '<span class="ptab-title-wrap"><span class="ptab-dot" aria-hidden="true"></span><span>' +
        escapeHtml(l.label || id) +
        "</span></span>" +
        (envBadge || periodBadge) +
        "</div>" +
        '<div class="ptab-sub"><span>' +
        subLeft +
        "</span>" +
        subRight +
        "</div>" +
        "</button>"
      );
    }

    var html = primaryKeys.map(buildTabHtml).join("");
    if (secondaryKeys.length && primaryKeys.length) {
      html += '<div class="ptab-divider" aria-hidden="true"></div>' + secondaryKeys.map(buildTabHtml).join("");
    } else if (secondaryKeys.length) {
      html += secondaryKeys.map(buildTabHtml).join("");
    }
    switcherEl.innerHTML = html;
  }

  function renderBanner(ledger) {
    var bannerEl = document.getElementById("statusBanner");
    if (STATE.customBanner) {
      bannerEl.className = "banner " + (STATE.customBanner.kind || "");
      bannerEl.innerHTML =
        "<div>" +
        STATE.customBanner.html +
        '</div><button type="button" class="banner-close" id="closeBannerBtn" aria-label="Dismiss">&times;</button>';
      return;
    }

    if (!STATE.data) {
      bannerEl.className = "banner banner-warn";
      bannerEl.innerHTML =
        "<div><strong>Dashboard data not found.</strong> Run <code>.venv/bin/python dashboard.py build</code> from the workspace root and reload this page.</div>";
      return;
    }

    if (ledger && !ledger.initialized && !STATE.bannerDismissed) {
      var cmd =
        ledger.id === "holdout_replay"
          ? ".venv/bin/python model.py replay-holdout --from 2026-07-01"
          : ledger.id === "live_gtt"
          ? "ORDER_EXECUTION_MODE=gtt .venv/bin/python paper_trade.py init"
          : ".venv/bin/python paper_trade.py init && .venv/bin/python paper_trade.py step";

      bannerEl.className = "banner banner-warn";
      bannerEl.innerHTML =
        "<div><strong>" +
        escapeHtml(ledger.label) +
        " is not initialized yet</strong> (<code>" +
        escapeHtml(ledger.dir) +
        "</code>). Run <code>" +
        escapeHtml(cmd) +
        '</code> then rebuild the dashboard.</div><button type="button" class="banner-close" id="closeBannerBtn" aria-label="Dismiss">&times;</button>';
      return;
    }

    bannerEl.className = "banner hidden";
    bannerEl.innerHTML = "";
  }

  function renderBalanceStrip(ledger) {
    var el = document.getElementById("balanceStrip");
    if (!el) return;
    if (!ledger) {
      el.innerHTML = "";
      return;
    }
    var s = ledger.summary || {};
    var capLimit = Number(s.capital_limit || s.initial_capital || 0);
    var deployedPct = Math.max(0, Math.min(100, Number(s.deployed_pct || 0)));
    var cashPct = Math.max(0, Math.min(100, Number(s.cash_pct !== undefined ? s.cash_pct : (100 - deployedPct))));

    var cards = [
      {
        cls: "bal-card",
        label: "Currently Invested (Holdings)",
        badge:
          '<span class="pill pill-blue">' +
          escapeHtml(s.open_positions_count || 0) +
          " / " +
          escapeHtml(s.max_open_positions || 0) +
          " stocks</span>",
        value: fmtInr(s.invested_value || 0),
        subLeft: "Cost Basis " + fmtInr(s.invested_cost_basis || s.invested_value || 0),
        subRight: deployedPct.toFixed(1) + "% of equity"
      },
      {
        cls: "bal-card",
        label: "Available Cash",
        badge: '<span class="pill pill-green">' + cashPct.toFixed(1) + "% free</span>",
        value: fmtInr(s.cash || 0),
        subLeft: "Limit " + fmtInr(capLimit),
        subRight: "Ready to deploy"
      },
      {
        cls: "bal-card",
        label: "Total Profit / Loss (P&L)",
        badge:
          '<span class="pill ' +
          (Number(s.total_return_pct || 0) >= 0 ? "pill-green" : "pill-red") +
          '">' +
          fmtPct(s.total_return_pct || 0, true) +
          "</span>",
        value: '<span class="' + clsSign(s.net_pnl) + '">' + fmtInr(s.net_pnl || 0, true) + "</span>",
        subLeft: "Realized " + fmtInr(s.realized_pnl || 0, true),
        subRight: "Open " + fmtInr(s.unrealized_pnl || 0, true)
      },
      {
        cls: "bal-card bal-equity",
        label: "Total Equity (= Invested + Cash)",
        badge:
          '<span class="pill pill-neutral">' +
          escapeHtml(s.period_label || s.policy_name || "no policy") +
          "</span>",
        value: fmtInr(s.total_equity || 0),
        subLeft: "Started " + fmtInr(s.initial_capital || 0),
        subRight: s.period_display
          ? "Period: " + escapeHtml(s.period_display)
          : (s.last_replayed_date ? "As of " + escapeHtml(s.last_replayed_date) : "Unstarted")
      }
    ];

    var splitBar =
      '<div class="capital-split">' +
      '<div class="capital-split-meta num">' +
      '<span><span class="dot-inline" style="background:var(--blue)"></span>Invested: <strong>' +
      fmtInr(s.invested_value || 0) +
      "</strong> (" +
      deployedPct.toFixed(1) +
      "%) &nbsp;+&nbsp; <span class=\"dot-inline\" style=\"background:var(--green)\"></span>Cash: <strong>" +
      fmtInr(s.cash || 0) +
      "</strong> (" +
      cashPct.toFixed(1) +
      "%)</span>" +
      '<span>' +
      (s.period_display ? 'Trade Period: <strong>' + escapeHtml(s.period_display) + "</strong> &nbsp;|&nbsp; " : "") +
      'Total Equity: <strong>' +
      fmtInr(s.total_equity || 0) +
      "</strong> &nbsp;|&nbsp; P&amp;L: <strong class=\"" +
      clsSign(s.net_pnl) +
      '">' +
      fmtInr(s.net_pnl || 0, true) +
      "</strong></span>" +
      "</div>" +
      '<div class="capital-split-bar">' +
      '<div class="cap-seg-invested" style="width:' +
      deployedPct.toFixed(1) +
      '%"></div>' +
      '<div class="cap-seg-cash" style="width:' +
      cashPct.toFixed(1) +
      '%"></div>' +
      "</div>" +
      "</div>";

    el.innerHTML =
      '<div class="balance-grid">' +
      cards
        .map(function (c) {
          return (
            '<article class="' +
            c.cls +
            '">' +
            '<div class="kpi-top"><span class="bal-label">' +
            escapeHtml(c.label) +
            "</span>" +
            c.badge +
            "</div>" +
            '<div class="bal-value num">' +
            c.value +
            "</div>" +
            '<div class="bal-sub num"><span>' +
            c.subLeft +
            "</span><span>" +
            c.subRight +
            "</span></div>" +
            "</article>"
          );
        })
        .join("") +
      "</div>" +
      splitBar;
  }

  function renderKpis(ledger) {
    var el = document.getElementById("kpiStrip");
    if (!ledger) {
      el.innerHTML = "";
      return;
    }
    var s = ledger.summary;
    var pfDisplay =
      s.profit_factor === null
        ? "∞"
        : Number.isFinite(Number(s.profit_factor))
        ? Number(s.profit_factor).toFixed(2)
        : "0.00";

    var cards = [
      {
        label: "Win Rate & Profit Factor",
        value:
          Number(s.win_rate_pct || 0).toFixed(1) +
          '% <span class="muted" style="font-size:13px">PF ' +
          escapeHtml(pfDisplay) +
          "</span>",
        badge:
          '<span class="pill pill-neutral">' +
          escapeHtml(s.total_trades) +
          " closed</span>",
        sub: '<span class="pos">Avg Win ' + fmtCompactInr(s.avg_win_pnl) + "</span>",
        subRight: '<span class="neg">Avg Loss ' + fmtCompactInr(s.avg_loss_pnl) + "</span>"
      },
      {
        label: "Single-Trade Stop-Loss Guard",
        value:
          '<span class="' +
          clsSign(s.worst_trade_return_pct) +
          '">' +
          fmtPct(s.worst_trade_return_pct || 0, false) +
          '</span> <span class="muted" style="font-size:13px">worst trade</span>',
        badge:
          '<span class="pill pill-green">Best ' + fmtPct(s.best_trade_return_pct || 0, true) + "</span>",
        sub: "Worst ₹ " + fmtInr(s.worst_trade_pnl || 0, true),
        subRight: "Best ₹ " + fmtInr(s.best_trade_pnl || 0, true)
      },
      {
        label: "Risk & Drawdown",
        value:
          '<span class="' +
          clsSign(s.sharpe_ratio) +
          '">' +
          Number(s.sharpe_ratio || 0).toFixed(2) +
          '</span> <span class="muted" style="font-size:13px">Sharpe</span>',
        badge:
          '<span class="pill pill-red">Max DD ' + fmtPct(s.max_drawdown_pct, false) + "</span>",
        sub: "Current DD " + fmtPct(s.current_drawdown_pct, false),
        subRight: '<span class="pos">' + s.winning_trades + "W</span> / <span class=\"neg\">" + s.losing_trades + "L</span>"
      },
      {
        label: "Charges & Hold Time",
        value: fmtInr(s.total_charges),
        badge: '<span class="pill pill-neutral">' + Number(s.avg_hold_days || 0).toFixed(1) + "d avg</span>",
        sub: "Gross P&L " + fmtInr(s.gross_pnl_total, true),
        subRight: "Avg Ret " + fmtPct(s.avg_return_pct, true)
      }
    ];

    el.innerHTML = cards
      .map(function (c) {
        return (
          '<article class="kpi-card">' +
          '<div class="kpi-top"><span class="kpi-label">' +
          escapeHtml(c.label) +
          "</span>" +
          (c.badge || "") +
          "</div>" +
          '<div class="kpi-value num">' +
          c.value +
          "</div>" +
          '<div class="kpi-sub num"><span>' +
          c.sub +
          "</span><span>" +
          (c.subRight || "") +
          "</span></div>" +
          "</article>"
        );
      })
      .join("");
  }

  function showTooltip(evt, html) {
    var tip = document.getElementById("chartTooltip");
    tip.innerHTML = html;
    tip.classList.remove("hidden");
    var pad = 14;
    var x = evt.clientX + pad;
    var y = evt.clientY + pad;
    var rect = tip.getBoundingClientRect();
    if (x + rect.width > window.innerWidth - 8) x = evt.clientX - rect.width - pad;
    if (y + rect.height > window.innerHeight - 8) y = evt.clientY - rect.height - pad;
    tip.style.left = Math.max(8, x) + "px";
    tip.style.top = Math.max(8, y) + "px";
  }

  function hideTooltip() {
    var tip = document.getElementById("chartTooltip");
    tip.classList.add("hidden");
  }

  function renderEquityChart(ledger) {
    var wrap = document.getElementById("equityChartWrap");
    var subEl = document.getElementById("equityChartSubtitle");
    var series = (ledger && ledger.equity_series) || [];

    if (!series.length) {
      subEl.textContent = "No daily equity snapshots recorded yet";
      wrap.innerHTML = '<div class="empty-state"><h3>No Equity Curve Yet</h3><p>Equity points appear once daily replay or paper trading runs.</p></div>';
      return;
    }

    var firstDate = series[0].date;
    var lastDate = series[series.length - 1].date;
    var pLabel = (ledger.summary && ledger.summary.period_label) ? ledger.summary.period_label + " · " : "";
    subEl.textContent = pLabel + series.length + " trading days (" + firstDate + " → " + lastDate + ")";

    var W = 780;
    var H = 268;
    var M = { top: 18, right: 18, bottom: 28, left: 66 };
    var PW = W - M.left - M.right;
    var PH = H - M.top - M.bottom;

    var values = [];
    series.forEach(function (pt) {
      values.push(Number(pt.total_equity));
      if (STATE.showBenchmark && pt.nifty50_equity !== null && pt.nifty50_equity !== undefined) {
        values.push(Number(pt.nifty50_equity));
      }
    });

    var minV = Math.min.apply(null, values);
    var maxV = Math.max.apply(null, values);
    if (Math.abs(maxV - minV) < 1e-6) {
      minV = minV * 0.99;
      maxV = maxV * 1.01 + 1;
    } else {
      var pad = (maxV - minV) * 0.1;
      minV -= pad;
      maxV += pad;
    }

    function xPos(i) {
      if (series.length <= 1) return M.left + PW / 2;
      return M.left + (i / (series.length - 1)) * PW;
    }

    function yPos(v) {
      return M.top + (1 - (v - minV) / (maxV - minV)) * PH;
    }

    var gridHtml = "";
    for (var g = 0; g <= 4; g++) {
      var val = minV + ((maxV - minV) * g) / 4;
      var gy = yPos(val).toFixed(1);
      gridHtml +=
        '<line x1="' + M.left + '" y1="' + gy + '" x2="' + (W - M.right) + '" y2="' + gy + '" stroke="#1e2d45" stroke-dasharray="3,3" />' +
        '<text x="' + (M.left - 8) + '" y="' + (Number(gy) + 4).toFixed(1) + '" text-anchor="end" fill="#7f92ad" font-size="11" font-family="monospace">' +
        escapeHtml(fmtCompactInr(val)) +
        "</text>";
    }

    var tickIndices = series.length === 1 ? [0] : [0, Math.floor((series.length - 1) / 2), series.length - 1];
    var xTicksHtml = tickIndices
      .map(function (idx) {
        var anchor = idx === 0 ? "start" : idx === series.length - 1 ? "end" : "middle";
        return (
          '<text x="' +
          xPos(idx).toFixed(1) +
          '" y="' +
          (H - 6) +
          '" text-anchor="' +
          anchor +
          '" fill="#7f92ad" font-size="11" font-family="monospace">' +
          escapeHtml(series[idx].date) +
          "</text>"
        );
      })
      .join("");

    var eqCoords = series.map(function (pt, idx) {
      return [xPos(idx), yPos(Number(pt.total_equity))];
    });

    var linePath = eqCoords
      .map(function (c, i) {
        return (i === 0 ? "M" : "L") + c[0].toFixed(2) + " " + c[1].toFixed(2);
      })
      .join(" ");

    var areaPath =
      linePath +
      " L" +
      eqCoords[eqCoords.length - 1][0].toFixed(2) +
      " " +
      (M.top + PH).toFixed(2) +
      " L" +
      eqCoords[0][0].toFixed(2) +
      " " +
      (M.top + PH).toFixed(2) +
      " Z";

    var niftyPath = "";
    if (STATE.showBenchmark) {
      var started = false;
      series.forEach(function (pt, idx) {
        if (pt.nifty50_equity !== null && pt.nifty50_equity !== undefined) {
          niftyPath += (started ? " L" : "M") + xPos(idx).toFixed(2) + " " + yPos(Number(pt.nifty50_equity)).toFixed(2);
          started = true;
        }
      });
    }

    var singleDot =
      series.length === 1
        ? '<circle cx="' + eqCoords[0][0].toFixed(2) + '" cy="' + eqCoords[0][1].toFixed(2) + '" r="4.5" fill="#38bdf8" />'
        : "";

    wrap.innerHTML =
      '<svg viewBox="0 0 ' +
      W +
      " " +
      H +
      '" class="chart-svg" id="equitySvg">' +
      "<defs>" +
      '<linearGradient id="eqGrad" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#38bdf8" stop-opacity="0.32" />' +
      '<stop offset="100%" stop-color="#38bdf8" stop-opacity="0.01" />' +
      "</linearGradient>" +
      "</defs>" +
      gridHtml +
      xTicksHtml +
      (series.length > 1 ? '<path d="' + areaPath + '" fill="url(#eqGrad)" />' : "") +
      (niftyPath
        ? '<path d="' + niftyPath + '" fill="none" stroke="#f59e0b" stroke-width="1.8" stroke-dasharray="5,4" opacity="0.9" />'
        : "") +
      (series.length > 1 ? '<path d="' + linePath + '" fill="none" stroke="#38bdf8" stroke-width="2.3" />' : "") +
      singleDot +
      '<line id="eqCrosshair" x1="0" y1="' + M.top + '" x2="0" y2="' + (M.top + PH) + '" stroke="#94a3b8" stroke-width="1" stroke-dasharray="3,3" visibility="hidden" />' +
      '<circle id="eqFocusDot" cx="0" cy="0" r="4.5" fill="#38bdf8" stroke="#0b111b" stroke-width="2" visibility="hidden" />' +
      '<rect id="eqHitBox" x="' + M.left + '" y="' + M.top + '" width="' + PW + '" height="' + PH + '" fill="transparent" />' +
      "</svg>";

    var svg = document.getElementById("equitySvg");
    var hit = document.getElementById("eqHitBox");
    var cross = document.getElementById("eqCrosshair");
    var dot = document.getElementById("eqFocusDot");

    hit.addEventListener("mousemove", function (evt) {
      var rect = svg.getBoundingClientRect();
      var relX = ((evt.clientX - rect.left) / rect.width) * W;
      var frac = series.length <= 1 ? 0 : (relX - M.left) / PW;
      var idx = Math.max(0, Math.min(series.length - 1, Math.round(frac * (series.length - 1))));
      var pt = series[idx];
      var cx = xPos(idx);
      var cy = yPos(Number(pt.total_equity));
      cross.setAttribute("x1", cx.toFixed(1));
      cross.setAttribute("x2", cx.toFixed(1));
      cross.setAttribute("visibility", "visible");
      dot.setAttribute("cx", cx.toFixed(1));
      dot.setAttribute("cy", cy.toFixed(1));
      dot.setAttribute("visibility", "visible");

      var niftyLine =
        pt.nifty50_equity !== null && pt.nifty50_equity !== undefined
          ? '<div class="tooltip-row"><span class="warn">NIFTY 50</span><span class="num">' +
            fmtInr(pt.nifty50_equity) +
            " (" +
            fmtPct(pt.nifty50_return_pct, true) +
            ")</span></div>"
          : "";

      showTooltip(
        evt,
        '<div class="tooltip-date">' +
          escapeHtml(pt.date) +
          "</div>" +
          '<div class="tooltip-row"><span>Equity</span><span class="num">' +
          fmtInr(pt.total_equity) +
          " (" +
          fmtPct(pt.return_pct, true) +
          ")</span></div>" +
          niftyLine +
          '<div class="tooltip-row"><span class="muted">Drawdown</span><span class="neg num">' +
          fmtPct(pt.drawdown_pct, false) +
          "</span></div>" +
          '<div class="tooltip-row"><span class="muted">Open Slots</span><span class="num">' +
          escapeHtml(pt.open_positions) +
          "</span></div>"
      );
    });

    hit.addEventListener("mouseleave", function () {
      cross.setAttribute("visibility", "hidden");
      dot.setAttribute("visibility", "hidden");
      hideTooltip();
    });
  }

  function renderDrawdownChart(ledger) {
    var wrap = document.getElementById("ddChartWrap");
    var subEl = document.getElementById("ddChartSubtitle");
    var series = (ledger && ledger.equity_series) || [];
    if (!series.length) {
      subEl.textContent = "No drawdown history";
      wrap.innerHTML = '<div class="empty-state" style="padding:20px"><p>Waiting for equity history.</p></div>';
      return;
    }

    var minDD = Math.min.apply(
      null,
      series.map(function (p) {
        return Number(p.drawdown_pct || 0);
      })
    );
    subEl.textContent = "Max Drawdown: " + fmtPct(minDD, false);

    var W = 420;
    var H = 132;
    var M = { top: 10, right: 12, bottom: 20, left: 48 };
    var PW = W - M.left - M.right;
    var PH = H - M.top - M.bottom;
    var floorDD = Math.min(-0.5, minDD * 1.15);

    function xPos(i) {
      if (series.length <= 1) return M.left + PW / 2;
      return M.left + (i / (series.length - 1)) * PW;
    }

    function yPos(dd) {
      return M.top + (dd / floorDD) * PH;
    }

    var coords = series.map(function (p, i) {
      return [xPos(i), yPos(Math.min(0, Number(p.drawdown_pct || 0)))];
    });

    var linePath = coords
      .map(function (c, i) {
        return (i === 0 ? "M" : "L") + c[0].toFixed(2) + " " + c[1].toFixed(2);
      })
      .join(" ");
    var areaPath =
      "M" +
      coords[0][0].toFixed(2) +
      " " +
      M.top +
      " " +
      coords
        .map(function (c) {
          return "L" + c[0].toFixed(2) + " " + c[1].toFixed(2);
        })
        .join(" ") +
      " L" +
      coords[coords.length - 1][0].toFixed(2) +
      " " +
      M.top +
      " Z";

    wrap.innerHTML =
      '<svg viewBox="0 0 ' +
      W +
      " " +
      H +
      '" class="chart-svg">' +
      '<line x1="' + M.left + '" y1="' + M.top + '" x2="' + (W - M.right) + '" y2="' + M.top + '" stroke="#24344d" />' +
      '<line x1="' + M.left + '" y1="' + (M.top + PH) + '" x2="' + (W - M.right) + '" y2="' + (M.top + PH) + '" stroke="#1e2d45" stroke-dasharray="3,3" />' +
      '<text x="' + (M.left - 6) + '" y="' + (M.top + 4) + '" text-anchor="end" fill="#7f92ad" font-size="10" font-family="monospace">0%</text>' +
      '<text x="' + (M.left - 6) + '" y="' + (M.top + PH + 4) + '" text-anchor="end" fill="#7f92ad" font-size="10" font-family="monospace">' +
      floorDD.toFixed(1) +
      "%</text>" +
      (series.length > 1 ? '<path d="' + areaPath + '" fill="rgba(244,63,94,0.22)" />' : "") +
      (series.length > 1 ? '<path d="' + linePath + '" fill="none" stroke="#f43f5e" stroke-width="1.8" />' : "") +
      "</svg>";
  }

  function renderSideBreakdown(ledger) {
    var body = document.getElementById("sideBreakdownBody");
    var tabs = document.querySelectorAll("#sideBreakdownTabs .mini-tab");
    tabs.forEach(function (t) {
      t.classList.toggle("active", t.getAttribute("data-side-tab") === STATE.activeSideTab);
    });

    if (!ledger || !ledger.breakdowns) {
      body.innerHTML = '<div class="muted">No breakdown data</div>';
      return;
    }

    var key = STATE.activeSideTab;
    var rows = ledger.breakdowns[key] || [];
    if (!rows.length) {
      body.innerHTML = '<div class="muted" style="padding:12px 0">No closed trades recorded yet.</div>';
      return;
    }

    if (key === "exit_reasons") {
      var maxCnt = Math.max.apply(
        null,
        rows.map(function (r) {
          return r.count || 0;
        })
      ) || 1;
      body.innerHTML = rows
        .slice(0, 6)
        .map(function (r) {
          var w = Math.max(4, (r.count / maxCnt) * 100);
          return (
            '<div class="bar-row">' +
            '<div class="bar-meta">' +
            '<span class="pill ' + exitReasonPillClass(r.reason) + '">' + escapeHtml(r.reason) + "</span>" +
            '<span class="num"><span class="' + clsSign(r.net_pnl) + '">' + fmtInr(r.net_pnl, true) + '</span> <span class="muted">(' + r.count + " · " + r.win_rate_pct + "%W)</span></span>" +
            "</div>" +
            '<div class="bar-track"><div class="' + (r.net_pnl >= 0 ? "bar-fill-pos" : "bar-fill-neg") + '" style="width:' + w.toFixed(1) + '%"></div></div>' +
            "</div>"
          );
        })
        .join("");
      return;
    }

    var labelKey = key === "monthly_pnl" ? "month" : "symbol";
    var maxAbs =
      Math.max.apply(
        null,
        rows.map(function (r) {
          return Math.abs(r.net_pnl || 0);
        })
      ) || 1;

    body.innerHTML = rows
      .slice(0, 6)
      .map(function (r) {
        var w = Math.max(4, (Math.abs(r.net_pnl || 0) / maxAbs) * 100);
        return (
          '<div class="bar-row">' +
          '<div class="bar-meta">' +
          '<span class="mono"><strong>' + escapeHtml(r[labelKey]) + "</strong></span>" +
          '<span class="num"><span class="' + clsSign(r.net_pnl) + '">' + fmtInr(r.net_pnl, true) + '</span> <span class="muted">(' + r.trades + "T · " + r.win_rate_pct + "%W)</span></span>" +
          "</div>" +
          '<div class="bar-track"><div class="' + (r.net_pnl >= 0 ? "bar-fill-pos" : "bar-fill-neg") + '" style="width:' + w.toFixed(1) + '%"></div></div>' +
          "</div>"
        );
      })
      .join("");
  }

  function renderOverviewTab(ledger) {
    var el = document.getElementById("tabPanelOverview");
    if (!ledger) {
      el.innerHTML = "";
      return;
    }
    var positions = ledger.open_positions || [];
    var posHtml = "";
    if (!positions.length) {
      posHtml =
        '<div class="empty-state"><h3>No Open Positions</h3><p>Currently holding 100% cash (' +
        fmtInr(ledger.summary.cash) +
        ") waiting for qualifying signals.</p></div>";
    } else {
      posHtml =
        '<div class="table-wrap"><table><thead><tr>' +
        "<th>Symbol</th><th>Qty</th><th>Entry Date</th><th class=\"td-right\">Invested ₹</th><th class=\"td-right\">Market Val ₹</th><th class=\"td-right\">Entry ₹</th><th class=\"td-right\">Last Close</th>" +
        '<th class="td-right">Unrealized P&amp;L</th><th>SL / TP Range</th><th>Held</th><th>Mode / IDs</th><th>Rationale</th>' +
        "</tr></thead><tbody>" +
        positions
          .map(function (p) {
            var slOnly = !(Number(p.tp_price) > 0);
            var slPx = Number(p.current_sl_price || 0);
            var peakPx = Number(p.running_peak_price || p.last_close || p.entry_price || 0);
            var lastPx = Number(p.last_close || 0);
            var progPct = Number(p.sl_tp_progress_pct || 50);
            if (slOnly && peakPx > slPx + 1e-6) {
              progPct = ((lastPx - slPx) / (peakPx - slPx)) * 100;
            }
            progPct = Math.max(0, Math.min(100, progPct));
            var rangeLabels = slOnly
              ? "<span>SL " + slPx.toFixed(1) + "</span><span>Peak " + peakPx.toFixed(1) + "</span>"
              : "<span>SL " + slPx.toFixed(1) + "</span><span>TP " + Number(p.tp_price).toFixed(1) + "</span>";
            return (
              "<tr>" +
              "<td><strong>" + escapeHtml(p.symbol) + "</strong></td>" +
              '<td class="num">' + escapeHtml(p.qty) + "</td>" +
              '<td class="mono">' + escapeHtml(p.entry_date) + "</td>" +
              '<td class="td-right num">' + fmtInr(p.allocated_capital) + "</td>" +
              '<td class="td-right num">' + fmtInr(p.market_value) + "</td>" +
              '<td class="td-right num">' + fmtInr(p.entry_price) + "</td>" +
              '<td class="td-right num">' + fmtInr(p.last_close) + "</td>" +
              '<td class="td-right num ' + clsSign(p.unrealized_pnl) + '">' + fmtInr(p.unrealized_pnl, true) + " (" + fmtPct(p.unrealized_return_pct, true) + ")</td>" +
              '<td><div class="sltp-bar"><div class="sltp-track"><div class="sltp-dot" style="left:' +
              progPct.toFixed(1) +
              '%"></div></div><div class="sltp-labels">' +
              rangeLabels +
              "</div>" +
              (slOnly ? '<div class="muted" style="font-size:10px;text-align:center">No TP · SL Only</div>' : "") +
              "</div></td>" +
              '<td class="num">' + escapeHtml(p.days_held) + "d</td>" +
              '<td class="mono">' + escapeHtml((p.execution_mode || "paper").toUpperCase()) + (p.gtt_id ? " · " + escapeHtml(p.gtt_id) : "") + "</td>" +
              '<td style="max-width:260px;white-space:normal">' + escapeHtml(p.rationale) + "</td>" +
              "</tr>"
            );
          })
          .join("") +
        "</tbody></table></div>";
    }

    var symbols = (ledger.breakdowns && ledger.breakdowns.by_symbol) || [];
    var months = (ledger.breakdowns && ledger.breakdowns.monthly_pnl) || [];

    var symTable = !symbols.length
      ? '<div class="empty-state"><p>No per-symbol closed trade history yet.</p></div>'
      : '<div class="table-wrap"><table><thead><tr><th>Symbol</th><th class="td-right">Trades</th><th class="td-right">Win %</th><th class="td-right">Avg Hold</th><th class="td-right">Net P&amp;L</th></tr></thead><tbody>' +
        symbols
          .map(function (s) {
            return (
              "<tr><td><strong>" +
              escapeHtml(s.symbol) +
              '</strong></td><td class="td-right num">' +
              s.trades +
              '</td><td class="td-right num">' +
              s.win_rate_pct.toFixed(1) +
              '%</td><td class="td-right num">' +
              s.avg_hold_days.toFixed(1) +
              'd</td><td class="td-right num ' +
              clsSign(s.net_pnl) +
              '">' +
              fmtInr(s.net_pnl, true) +
              "</td></tr>"
            );
          })
          .join("") +
        "</tbody></table></div>";

    var monTable = !months.length
      ? '<div class="empty-state"><p>No monthly P&amp;L breakdown yet.</p></div>'
      : '<div class="table-wrap"><table><thead><tr><th>Month</th><th class="td-right">Trades</th><th class="td-right">Wins</th><th class="td-right">Charges</th><th class="td-right">Net P&amp;L</th></tr></thead><tbody>' +
        months
          .map(function (m) {
            return (
              '<tr><td class="mono">' +
              escapeHtml(m.month) +
              '</td><td class="td-right num">' +
              m.trades +
              '</td><td class="td-right num">' +
              m.wins +
              '</td><td class="td-right num">' +
              fmtInr(m.charges) +
              '</td><td class="td-right num ' +
              clsSign(m.net_pnl) +
              '">' +
              fmtInr(m.net_pnl, true) +
              "</td></tr>"
            );
          })
          .join("") +
        "</tbody></table></div>";

    el.innerHTML =
      '<div class="toolbar"><h3 style="margin:0">Open Positions (' +
      positions.length +
      " / " +
      escapeHtml(ledger.summary.max_open_positions) +
      ")</h3></div>" +
      posHtml +
      '<div class="two-col"><div><h3 style="margin:0 0 10px">Per-Symbol P&amp;L</h3>' +
      symTable +
      '</div><div><h3 style="margin:0 0 10px">Monthly Realized P&amp;L</h3>' +
      monTable +
      "</div></div>";
  }

  function getFilteredTrades(ledger) {
    var all = (ledger && ledger.closed_trades) || [];
    var f = STATE.tradesFilter;
    var q = f.search.trim().toLowerCase();

    var filtered = all.filter(function (t) {
      if (q && t.symbol.toLowerCase().indexOf(q) === -1 && String(t.rationale || "").toLowerCase().indexOf(q) === -1) {
        return false;
      }
      if (f.reason !== "ALL" && t.exit_reason !== f.reason) return false;
      if (f.outcome === "WIN" && !(t.net_pnl > 0)) return false;
      if (f.outcome === "LOSS" && !(t.net_pnl <= 0)) return false;
      return true;
    });

    var dir = f.sortDir === "asc" ? 1 : -1;
    var key = f.sortBy;
    filtered.sort(function (a, b) {
      var va = a[key];
      var vb = b[key];
      if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
      return String(va || "").localeCompare(String(vb || "")) * dir;
    });
    return filtered;
  }

  function exportTradesCsv(trades, ledgerId) {
    var cols = [
      "trade_id",
      "symbol",
      "signal_date",
      "entry_date",
      "entry_time",
      "exit_date",
      "exit_time",
      "qty",
      "entry_price",
      "exit_price",
      "exit_reason",
      "holding_days",
      "gross_pnl",
      "est_indian_charges",
      "net_pnl",
      "net_return_pct",
      "prob_win",
      "pred_net_return_pct",
      "rationale"
    ];
    var lines = [cols.join(",")];
    trades.forEach(function (t) {
      lines.push(
        cols
          .map(function (c) {
            var s = String(t[c] === undefined || t[c] === null ? "" : t[c]).replace(/"/g, '""');
            return '"' + s + '"';
          })
          .join(",")
      );
    });
    var blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = ledgerId + "_closed_trades.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function renderTradesTab(ledger) {
    var el = document.getElementById("tabPanelTrades");
    if (!ledger) {
      el.innerHTML = "";
      return;
    }
    var allTrades = ledger.closed_trades || [];
    var reasons = Array.from(
      new Set(
        allTrades.map(function (t) {
          return t.exit_reason;
        })
      )
    ).sort();

    var filtered = getFilteredTrades(ledger);
    var f = STATE.tradesFilter;

    function thSort(colKey, title, extraClass) {
      var arrow = f.sortBy === colKey ? (f.sortDir === "asc" ? " ▲" : " ▼") : "";
      return (
        '<th class="sortable ' +
        (extraClass || "") +
        '" data-sort="' +
        colKey +
        '">' +
        escapeHtml(title) +
        arrow +
        "</th>"
      );
    }

    var tableHtml = !filtered.length
      ? '<div class="empty-state"><h3>No Matching Closed Trades</h3><p>' +
        (allTrades.length ? "Try clearing your search or filters." : "Closed trades will appear here after positions exit.") +
        "</p></div>"
      : '<div class="table-wrap"><table><thead><tr>' +
        "<th>#</th>" +
        thSort("symbol", "Symbol") +
        thSort("entry_date", "Entry") +
        thSort("exit_date", "Exit") +
        thSort("qty", "Qty", "td-right") +
        thSort("allocated_capital", "Invested ₹", "td-right") +
        thSort("entry_price", "Entry ₹", "td-right") +
        thSort("exit_price", "Exit ₹", "td-right") +
        thSort("initial_sl_price", "Stop-Loss ₹", "td-right") +
        thSort("est_indian_charges", "Charges", "td-right") +
        thSort("net_pnl", "Net P&L", "td-right") +
        thSort("net_return_pct", "Ret %", "td-right") +
        thSort("holding_days", "Hold", "td-right") +
        thSort("exit_reason", "Exit Reason") +
        '<th class="td-right">P(Win) / Pred</th><th>Details</th>' +
        "</tr></thead><tbody>" +
        filtered
          .map(function (t, idx) {
            var tid = String(t.trade_id || idx);
            var expanded = f.expandedTradeId === tid;
            var slText =
              Math.abs(Number(t.final_sl_price) - Number(t.initial_sl_price)) >= 0.05
                ? fmtInr(t.initial_sl_price) + " → " + fmtInr(t.final_sl_price)
                : fmtInr(t.initial_sl_price);
            var mainRow =
              "<tr>" +
              '<td class="mono muted">' + (idx + 1) + "</td>" +
              "<td><strong>" + escapeHtml(t.symbol) + "</strong></td>" +
              '<td class="mono">' + escapeHtml(t.entry_date) + "</td>" +
              '<td class="mono">' + escapeHtml(t.exit_date) + "</td>" +
              '<td class="td-right num">' + escapeHtml(t.qty) + "</td>" +
              '<td class="td-right num">' + fmtInr(t.allocated_capital) + "</td>" +
              '<td class="td-right num">' + fmtInr(t.entry_price) + "</td>" +
              '<td class="td-right num">' + fmtInr(t.exit_price) + "</td>" +
              '<td class="td-right num muted">' + slText + "</td>" +
              '<td class="td-right num muted">' + fmtInr(t.est_indian_charges) + "</td>" +
              '<td class="td-right num ' + clsSign(t.net_pnl) + '"><strong>' + fmtInr(t.net_pnl, true) + "</strong></td>" +
              '<td class="td-right num ' + clsSign(t.net_return_pct) + '">' + fmtPct(t.net_return_pct, true) + "</td>" +
              '<td class="td-right num">' + escapeHtml(t.holding_days) + "d</td>" +
              '<td><span class="pill ' + exitReasonPillClass(t.exit_reason) + '">' + escapeHtml(t.exit_reason) + "</span></td>" +
              '<td class="td-right num">' + (Number(t.prob_win) * 100).toFixed(1) + "% / " + fmtPct(t.pred_net_return_pct, true) + "</td>" +
              '<td><button type="button" class="btn" style="padding:3px 8px;font-size:11px" data-expand-trade="' + escapeHtml(tid) + '">' + (expanded ? "Hide" : "Why") + "</button></td>" +
              "</tr>";
            if (!expanded) return mainRow;
            return (
              mainRow +
              '<tr class="rationale-row"><td colspan="16">' +
              "<strong>Trade ID:</strong> <span class=\"mono\">" + escapeHtml(tid) + "</span>" +
              " &nbsp;|&nbsp; <strong>Signal:</strong> " + escapeHtml(t.signal_date) +
              " &nbsp;|&nbsp; <strong>Gross P&amp;L:</strong> " + fmtInr(t.gross_pnl, true) +
              " &nbsp;|&nbsp; <strong>TP:</strong> " + (Number(t.tp_price) > 0 ? fmtInr(t.tp_price) : "— (SL Only)") +
              " &nbsp;|&nbsp; <strong>Rationale:</strong> " + escapeHtml(t.rationale || "—") +
              "</td></tr>"
            );
          })
          .join("") +
        "</tbody></table></div>";

    var s = ledger.summary || {};
    var periodPill = s.period_display
      ? '<span class="pill pill-blue">Period: ' + escapeHtml(s.period_display) + "</span>"
      : "";
    el.innerHTML =
      '<div class="toolbar">' +
      '<div class="toolbar-group">' +
      '<input id="tradeSearchInput" class="input" type="search" placeholder="Search symbol or rationale..." value="' + escapeHtml(f.search) + '" />' +
      '<select id="tradeReasonSelect" class="select"><option value="ALL">All Exit Reasons</option>' +
      reasons
        .map(function (r) {
          return '<option value="' + escapeHtml(r) + '"' + (f.reason === r ? " selected" : "") + ">" + escapeHtml(r) + "</option>";
        })
        .join("") +
      "</select>" +
      '<select id="tradeOutcomeSelect" class="select">' +
      '<option value="ALL"' + (f.outcome === "ALL" ? " selected" : "") + ">All Outcomes</option>" +
      '<option value="WIN"' + (f.outcome === "WIN" ? " selected" : "") + ">Winners Only</option>" +
      '<option value="LOSS"' + (f.outcome === "LOSS" ? " selected" : "") + ">Losers Only</option>" +
      "</select>" +
      "</div>" +
      '<div class="toolbar-group">' +
      periodPill +
      '<span class="muted">Showing ' + filtered.length + " of " + allTrades.length + "</span>" +
      '<button id="exportCsvBtn" type="button" class="btn">Export CSV</button>' +
      "</div>" +
      "</div>" +
      tableHtml;
  }

  function renderSignalsTab(ledger) {
    var el = document.getElementById("tabPanelSignals");
    if (!ledger || !ledger.signals) {
      el.innerHTML = "";
      return;
    }
    var sig = ledger.signals;
    var counts = sig.action_counts || {};
    var recent = sig.recent || [];
    var f = STATE.signalsFilter;

    var pillsHtml =
      '<button type="button" class="filter-pill ' +
      (f.action === "ALL" ? "active" : "") +
      '" data-sig-action="ALL">ALL (' +
      escapeHtml(sig.total_rows || 0) +
      ")</button>" +
      Object.keys(counts)
        .sort(function (a, b) {
          return counts[b] - counts[a];
        })
        .map(function (act) {
          return (
            '<button type="button" class="filter-pill ' +
            (f.action === act ? "active" : "") +
            '" data-sig-action="' +
            escapeHtml(act) +
            '">' +
            escapeHtml(act) +
            " (" +
            escapeHtml(counts[act]) +
            ")</button>"
          );
        })
        .join("");

    var dates = Array.from(
      new Set(
        recent.map(function (r) {
          return r.signal_date;
        })
      )
    )
      .filter(Boolean)
      .sort()
      .reverse();

    var q = f.search.trim().toLowerCase();
    var filtered = recent.filter(function (r) {
      if (f.action !== "ALL" && r.action !== f.action) return false;
      if (f.date !== "ALL" && r.signal_date !== f.date) return false;
      if (q && r.symbol.toLowerCase().indexOf(q) === -1) return false;
      return true;
    });

    var tableHtml = !filtered.length
      ? '<div class="empty-state"><h3>No Signals Found</h3><p>Signal rows from <code>signals.parquet</code> (latest 5 days + all opened signals) appear here.</p></div>'
      : '<div class="table-wrap"><table><thead><tr>' +
        "<th>Signal Date</th><th>Target Entry</th><th>Symbol</th><th class=\"td-right\">Close ₹</th>" +
        '<th class="td-right">P(Win)</th><th class="td-right">Pred Net</th><th>Action</th>' +
        "</tr></thead><tbody>" +
        filtered
          .slice(0, 200)
          .map(function (r) {
            return (
              "<tr>" +
              '<td class="mono">' + escapeHtml(r.signal_date) + "</td>" +
              '<td class="mono">' + escapeHtml(r.target_entry_date) + "</td>" +
              "<td><strong>" + escapeHtml(r.symbol) + "</strong></td>" +
              '<td class="td-right num">' + fmtInr(r.close) + "</td>" +
              '<td class="td-right num">' + (Number(r.prob_win) * 100).toFixed(1) + "%</td>" +
              '<td class="td-right num ' + clsSign(r.pred_net_return_pct) + '">' + fmtPct(r.pred_net_return_pct, true) + "</td>" +
              '<td><span class="pill ' + signalActionPillClass(r.action) + '">' + escapeHtml(r.action) + "</span></td>" +
              "</tr>"
            );
          })
          .join("") +
        "</tbody></table></div>";

    el.innerHTML =
      '<div class="filter-pills">' +
      pillsHtml +
      "</div>" +
      '<div class="toolbar">' +
      '<div class="toolbar-group">' +
      '<input id="sigSearchInput" class="input" type="search" placeholder="Filter symbol..." value="' + escapeHtml(f.search) + '" />' +
      '<select id="sigDateSelect" class="select"><option value="ALL">Recent &amp; Opened Dates</option>' +
      dates
        .map(function (d) {
          return '<option value="' + escapeHtml(d) + '"' + (f.date === d ? " selected" : "") + ">" + escapeHtml(d) + "</option>";
        })
        .join("") +
      "</select>" +
      "</div>" +
      '<span class="muted">Showing ' + Math.min(filtered.length, 200) + " of " + filtered.length + " loaded rows (total in ledger: " + escapeHtml(sig.total_rows || 0) + ")</span>" +
      "</div>" +
      tableHtml;
  }

  function renderWatchlistTab() {
    var el = document.getElementById("tabPanelWatchlist");
    var pred = STATE.data && STATE.data.latest_predictions;
    if (!pred || !pred.candidates || !pred.candidates.length) {
      el.innerHTML =
        '<div class="empty-state"><h3>No Latest Predictions</h3><p>Run <code>.venv/bin/python dashboard.py build</code> (without <code>--skip-predictions</code>) after training to score the 51-stock watchlist.</p></div>';
      return;
    }

    var wf = STATE.watchlistFilter;
    var q = wf.search.trim().toLowerCase();
    var filtered = pred.candidates.filter(function (c) {
      if (wf.onlyPassing && !c.passes_threshold) return false;
      if (q && c.symbol.toLowerCase().indexOf(q) === -1 && String(c.sector_name || "").toLowerCase().indexOf(q) === -1) {
        return false;
      }
      return true;
    });

    el.innerHTML =
      '<div class="toolbar">' +
      '<div class="toolbar-group">' +
      '<input id="watchSearchInput" class="input" type="search" placeholder="Search symbol or sector..." value="' + escapeHtml(wf.search) + '" />' +
      '<label class="toggle-control"><input id="watchOnlyPassing" type="checkbox"' + (wf.onlyPassing ? " checked" : "") + " /><span>Passing Thresholds Only (" + escapeHtml(pred.passing_count) + ")</span></label>" +
      "</div>" +
      '<div class="muted mono">As of ' +
      escapeHtml(pred.as_of_date) +
      " | Min P(Win)=" +
      (Number(pred.min_prob_win) * 100).toFixed(0) +
      "% | Min PredNet=" +
      fmtPct(pred.min_pred_net_return_pct, true) +
      "</div>" +
      "</div>" +
      '<div class="table-wrap"><table><thead><tr>' +
      "<th>#</th><th>Symbol</th><th>Sector</th><th class=\"td-right\">Close ₹</th><th class=\"td-right\">ATR 14d</th>" +
      '<th class="td-right">P(Win)</th><th class="td-right">Pred Net</th><th class="td-right">Alpha</th>' +
      '<th class="td-right">Planned SL</th><th class="td-right">Planned TP</th><th class="td-right">News</th><th>Status</th>' +
      "</tr></thead><tbody>" +
      filtered
        .map(function (c, i) {
          var newsVal = c.pre_open_news_score !== null && c.pre_open_news_score !== undefined ? c.pre_open_news_score : c.comp_news_score;
          return (
            "<tr>" +
            '<td class="mono muted">' + (i + 1) + "</td>" +
            "<td><strong>" + escapeHtml(c.symbol) + "</strong></td>" +
            "<td>" + escapeHtml(c.sector_name || "—") + "</td>" +
            '<td class="td-right num">' + fmtInr(c.close) + "</td>" +
            '<td class="td-right num">' + Number(c.atr_14d_pct || 0).toFixed(2) + "%</td>" +
            '<td class="td-right num">' + (Number(c.prob_win) * 100).toFixed(1) + "%</td>" +
            '<td class="td-right num ' + clsSign(c.pred_net_return_pct) + '">' + fmtPct(c.pred_net_return_pct, true) + "</td>" +
            '<td class="td-right num ' + clsSign(c.alpha_score_pct) + '">' + fmtPct(c.alpha_score_pct, true) + "</td>" +
            '<td class="td-right num neg">' + fmtInr(c.est_sl_price) + " (" + Number(c.planned_sl_pct).toFixed(1) + "%)</td>" +
            '<td class="td-right num pos">' + fmtInr(c.est_tp_price) + " (+" + Number(c.planned_tp_pct).toFixed(1) + "%)</td>" +
            '<td class="td-right num">' + (newsVal !== null && newsVal !== undefined ? Number(newsVal).toFixed(2) : "—") + "</td>" +
            "<td>" +
            (c.passes_threshold ? '<span class="pill pill-green">SIGNAL</span>' : '<span class="pill pill-neutral">WATCH</span>') +
            "</td>" +
            "</tr>"
          );
        })
        .join("") +
      "</tbody></table></div>";
  }

  function renderModelTab() {
    var el = document.getElementById("tabPanelModel");
    var rep = STATE.data && STATE.data.model_report;
    if (!rep) {
      el.innerHTML =
        '<div class="empty-state"><h3>No Model Training Report</h3><p>Run <code>.venv/bin/python model.py train --policy fixed_2_0pct</code> to generate <code>models/training_report.json</code>.</p></div>';
      return;
    }

    var tuned = rep.tuned_thresholds || {};
    var ho = rep.holdout_2026h2 || {};
    var bms = ho.benchmarks || {};
    var abl = rep.ablation || [];
    var topFeats = (rep.top_20_features || []).slice(0, 15);
    var maxImp =
      Math.max.apply(
        null,
        topFeats.map(function (f) {
          return Number(f.importance || 0);
        })
      ) || 1;

    var ablHtml =
      '<div class="table-wrap"><table><thead><tr>' +
      "<th>Ablation Stage</th><th class=\"td-right\">Feats</th><th class=\"td-right\">Mean AUC</th><th class=\"td-right\">Rank IC</th>" +
      '<th class="td-right">Top−Bot</th><th class="td-right">CV Ret %</th><th class="td-right">Sharpe</th><th class="td-right">Max DD</th><th class="td-right">Trades</th>' +
      "</tr></thead><tbody>" +
      abl
        .map(function (a) {
          return (
            "<tr>" +
            "<td><strong>" + escapeHtml(a.name) + "</strong></td>" +
            '<td class="td-right num">' + a.feature_count + "</td>" +
            '<td class="td-right num">' + Number(a.mean_auc).toFixed(4) + "</td>" +
            '<td class="td-right num">' + Number(a.mean_rank_ic).toFixed(4) + "</td>" +
            '<td class="td-right num ' + clsSign(a.mean_top_minus_bot_pct) + '">' + fmtPct(a.mean_top_minus_bot_pct, true) + "</td>" +
            '<td class="td-right num ' + clsSign(a.portfolio_return_pct) + '">' + fmtPct(a.portfolio_return_pct, true) + "</td>" +
            '<td class="td-right num">' + Number(a.sharpe_ratio).toFixed(2) + "</td>" +
            '<td class="td-right num neg">' + fmtPct(a.max_drawdown_pct, false) + "</td>" +
            '<td class="td-right num">' + a.total_trades + "</td>" +
            "</tr>"
          );
        })
        .join("") +
      "</tbody></table></div>";

    var featsHtml = topFeats
      .map(function (f) {
        var w = Math.max(4, (Number(f.importance || 0) / maxImp) * 100);
        return (
          '<div class="bar-row">' +
          '<div class="bar-meta"><span class="mono">' + escapeHtml(f.feature) + '</span><span class="num muted">' + Number(f.importance).toFixed(2) + "%</span></div>" +
          '<div class="bar-track"><div class="bar-fill-blue" style="width:' + w.toFixed(1) + '%"></div></div>' +
          "</div>"
        );
      })
      .join("");

    var holdoutCard = ho.evaluated
      ? '<div class="card"><h3 style="margin:0 0 10px">Holdout Evaluation (' +
        escapeHtml(ho.start_date) +
        " → " +
        escapeHtml(ho.end_date) +
        ")</h3>" +
        '<div class="breakdown-list">' +
        '<div class="bar-meta"><span>Model Return / Sharpe</span><span class="num ' + clsSign(ho.portfolio_return_pct) + '">' + fmtPct(ho.portfolio_return_pct, true) + " (Sharpe " + Number(ho.portfolio_sharpe || 0).toFixed(2) + ")</span></div>" +
        '<div class="bar-meta"><span>+0.20% Slippage Stress</span><span class="num">' + fmtPct((ho.stress_0_20pct_slippage || {}).portfolio_return_pct, true) + "</span></div>" +
        '<div class="bar-meta"><span>NIFTY 50 Benchmark</span><span class="num pos">' + fmtPct(bms.nifty50_return_pct, true) + " (Sharpe " + Number(bms.nifty50_sharpe || 0).toFixed(2) + ")</span></div>" +
        '<div class="bar-meta"><span>Equal-Weight 51 Benchmark</span><span class="num pos">' + fmtPct(bms.equal_weight_return_pct, true) + " (Sharpe " + Number(bms.equal_weight_sharpe || 0).toFixed(2) + ")</span></div>" +
        '<div class="bar-meta"><span>Ensemble AUC / Linear AUC</span><span class="num">' + Number(ho.roc_auc || 0).toFixed(4) + " / " + Number(ho.linear_roc_auc || 0).toFixed(4) + "</span></div>" +
        '<div class="bar-meta"><span>Holdout Trades / Win Rate</span><span class="num">' + escapeHtml(ho.portfolio_trades || 0) + " (" + Number(ho.portfolio_win_rate_pct || 0).toFixed(1) + "%)</span></div>" +
        "</div></div>"
      : '<div class="card"><p class="muted">Production mode enabled — holdout period included in training.</p></div>';

    el.innerHTML =
      '<div class="info-grid">' +
      '<div class="info-box"><div class="info-box-label">Exit Policy</div><div class="info-box-val mono">' + escapeHtml(rep.policy_name || "—") + "</div></div>" +
      '<div class="info-box"><div class="info-box-label">Backends</div><div class="info-box-val mono">' + escapeHtml((rep.backends_active || []).join(", ")) + "</div></div>" +
      '<div class="info-box"><div class="info-box-label">Trained Through</div><div class="info-box-val mono">' + escapeHtml(rep.trained_through_date || "—") + " (" + inrIntFmt.format(rep.total_labeled_rows || 0) + " rows)</div></div>" +
      '<div class="info-box"><div class="info-box-label">Tuned Thresholds</div><div class="info-box-val mono">P≥' + (Number(tuned.min_prob_win || 0) * 100).toFixed(0) + "% · Net≥" + (Number(tuned.min_pred_net_return || 0) * 100).toFixed(2) + "%</div></div>" +
      "</div>" +
      '<h3 style="margin:0 0 10px">4-Way Pillar Ablation (Walk-Forward CV)</h3>' +
      ablHtml +
      '<div class="two-col">' +
      holdoutCard +
      '<div class="card"><h3 style="margin:0 0 10px">Top 15 CatBoost Features</h3><div class="breakdown-list">' +
      featsHtml +
      "</div></div>" +
      "</div>";
  }

  function renderRankerTab() {
    var el = document.getElementById("tabPanelRanker");
    if (!el) return;
    var rep = STATE.data && STATE.data.ranker_report;
    var bake = STATE.data && STATE.data.ranker_bakeoff;
    if (!rep && !bake) {
      el.innerHTML =
        '<div class="empty-state"><h3>No Cross-Sectional Ranker Data</h3><p>Run <code>.venv/bin/python model.py train-ranker</code> and <code>.venv/bin/python research/ranker_bakeoff.py</code>, then rebuild dashboard.</p></div>';
      return;
    }

    var variants = (bake && bake.variants) || [];
    var cvBms = (bake && bake.cv_benchmarks) || (rep && rep.cv_benchmarks) || {};
    var hoBms = (bake && bake.ho_benchmarks) || (rep && rep.holdout_2026h2 && rep.holdout_2026h2.benchmarks) || {};
    var portParams = (rep && rep.portfolio_params) || { n_slots: 15, entry_pct: 0.15, exit_pct: 0.4, rebalance_every_n_days: 5 };

    var bestCv = null;
    var bestHo = null;
    variants.forEach(function (v) {
      if (!bestCv || Number((v.cv_bt || {}).sharpe_ratio || -99) > Number((bestCv.cv_bt || {}).sharpe_ratio || -99)) {
        bestCv = v;
      }
      if (!bestHo || Number((v.ho_bt || {}).total_return_pct || -99) > Number((bestHo.ho_bt || {}).total_return_pct || -99)) {
        bestHo = v;
      }
    });

    var bakeRowsHtml = variants
      .map(function (v) {
        var ci = v.cv_ic || {};
        var cb = v.cv_bt || {};
        var hi = v.ho_ic || {};
        var hb = v.ho_bt || {};
        var isWinner = v.name === "H60_Ensemble" || v.name === "Blend_All3";
        return (
          "<tr" + (isWinner ? ' style="background:rgba(16,185,129,0.06)"' : "") + ">" +
          "<td><strong class=\"mono\">" + escapeHtml(v.name) + "</strong></td>" +
          '<td class="td-right num ' + clsSign(ci.mean_ic) + '">' + (Number(ci.mean_ic) >= 0 ? "+" : "") + Number(ci.mean_ic || 0).toFixed(4) + "</td>" +
          '<td class="td-right num ' + clsSign(ci.icir) + '">' + (Number(ci.icir) >= 0 ? "+" : "") + Number(ci.icir || 0).toFixed(3) + "</td>" +
          '<td class="td-right num ' + clsSign(cb.total_return_pct) + '">' + fmtPct(cb.total_return_pct, true) + "</td>" +
          '<td class="td-right num">' + Number(cb.sharpe_ratio || 0).toFixed(2) + "</td>" +
          '<td class="td-right num neg">' + fmtPct(cb.max_drawdown_pct, false) + "</td>" +
          '<td class="td-right num">' + Number(cb.annual_turnover_x || 0).toFixed(2) + "×</td>" +
          '<td class="td-right num ' + clsSign(hi.mean_ic) + '">' + (Number(hi.mean_ic) >= 0 ? "+" : "") + Number(hi.mean_ic || 0).toFixed(4) + "</td>" +
          '<td class="td-right num ' + clsSign(hb.total_return_pct) + '">' + fmtPct(hb.total_return_pct, true) + "</td>" +
          '<td class="td-right num">' + Number(hb.sharpe_ratio || 0).toFixed(2) + "</td>" +
          '<td class="td-right num neg">' + fmtPct(hb.max_drawdown_pct, false) + "</td>" +
          '<td class="td-right num">' + Number(hb.win_rate_pct || 0).toFixed(1) + "% (" + Number(hb.profit_factor || 0).toFixed(2) + ")</td>" +
          "</tr>"
        );
      })
      .join("");

    var bmRowsHtml =
      '<tr style="border-top:2px solid var(--border)">' +
      '<td><span class="muted">NIFTY 50 (Price)</span></td>' +
      '<td class="td-right muted">—</td><td class="td-right muted">—</td>' +
      '<td class="td-right num ' + clsSign(cvBms.nifty50_return_pct) + '">' + fmtPct(cvBms.nifty50_return_pct, true) + "</td>" +
      '<td class="td-right num">' + Number(cvBms.nifty50_sharpe || 0).toFixed(2) + "</td>" +
      '<td class="td-right muted">—</td><td class="td-right muted">—</td><td class="td-right muted">—</td>' +
      '<td class="td-right num ' + clsSign(hoBms.nifty50_return_pct) + '">' + fmtPct(hoBms.nifty50_return_pct, true) + "</td>" +
      '<td class="td-right num">' + Number(hoBms.nifty50_sharpe || 0).toFixed(2) + "</td>" +
      '<td class="td-right muted">—</td><td class="td-right muted">—</td>' +
      "</tr>" +
      "<tr>" +
      '<td><span class="muted">Equal-Weight 100 (Gross)</span></td>' +
      '<td class="td-right muted">—</td><td class="td-right muted">—</td>' +
      '<td class="td-right num ' + clsSign(cvBms.equal_weight_return_pct) + '">' + fmtPct(cvBms.equal_weight_return_pct, true) + "</td>" +
      '<td class="td-right num">' + Number(cvBms.equal_weight_sharpe || 0).toFixed(2) + "</td>" +
      '<td class="td-right muted">—</td><td class="td-right muted">0×</td><td class="td-right muted">—</td>' +
      '<td class="td-right num ' + clsSign(hoBms.equal_weight_return_pct) + '">' + fmtPct(hoBms.equal_weight_return_pct, true) + "</td>" +
      '<td class="td-right num">' + Number(hoBms.equal_weight_sharpe || 0).toFixed(2) + "</td>" +
      '<td class="td-right muted">—</td><td class="td-right muted">—</td>' +
      "</tr>";

    var bakeTableHtml = variants.length
      ? '<div class="table-wrap"><table><thead><tr>' +
        '<th>Model / Horizon</th><th class="td-right">CV IC</th><th class="td-right">CV ICIR</th>' +
        '<th class="td-right">CV 3-Yr</th><th class="td-right">CV Sharpe</th><th class="td-right">CV DD</th><th class="td-right">Turn/yr</th>' +
        '<th class="td-right">HO IC</th><th class="td-right">HO Ret</th><th class="td-right">HO Sharpe</th><th class="td-right">HO DD</th><th class="td-right">HO WR (PF)</th>' +
        "</tr></thead><tbody>" +
        bakeRowsHtml +
        bmRowsHtml +
        "</tbody></table></div>"
      : '<div class="card"><p class="muted">Run <code>.venv/bin/python research/ranker_bakeoff.py</code> to view multi-horizon bakeoff table.</p></div>';

    var hyKeys = ["2023H2", "2024H1", "2024H2", "2025H1", "2025H2", "2026H1"];
    var hyModels = variants.filter(function (v) {
      return v.name === "H60_Ensemble" || v.name === "Blend_All3" || v.name === "H20_Full_Ensemble" || v.name === "H20_Ridge_CatBoost" || v.name === "H05_Ensemble";
    });
    var hyHtml = hyModels.length
      ? '<h3 style="margin:18px 0 10px">Half-Year Walk-Forward Consistency (2023H2–2026H1 CV + 2026H2 Holdout)</h3>' +
        '<div class="table-wrap"><table><thead><tr><th>Model</th>' +
        hyKeys.map(function (k) { return '<th class="td-right">' + k + "</th>"; }).join("") +
        '<th class="td-right">2026H2 HO</th><th class="td-right">Cost/yr</th></tr></thead><tbody>' +
        hyModels
          .map(function (v) {
            var hy = (v.cv_bt && v.cv_bt.half_year_returns) || {};
            var cells = hyKeys
              .map(function (k) {
                var r = hy[k] ? hy[k].return_pct : null;
                return '<td class="td-right num ' + clsSign(r) + '">' + fmtPct(r, true) + "</td>";
              })
              .join("");
            var hoR = (v.ho_bt || {}).total_return_pct;
            var cost = (v.cv_bt || {}).cost_drag_pct_per_yr;
            return (
              "<tr><td class=\"mono\"><strong>" + escapeHtml(v.name) + "</strong></td>" +
              cells +
              '<td class="td-right num ' + clsSign(hoR) + '">' + fmtPct(hoR, true) + "</td>" +
              '<td class="td-right num">' + Number(cost || 0).toFixed(2) + "%</td></tr>"
            );
          })
          .join("") +
        "</tbody></table></div>"
      : "";

    var winComp = (rep && rep.window_comparison) || {};
    var oofs = (rep && rep.cv_oof_backtests) || {};
    var winCard = rep
      ? '<div class="card"><h3 style="margin:0 0 10px">H=' + escapeHtml(rep.horizon_days || 20) + "d Purged CV &amp; Rebalance Sensitivity</h3>" +
        '<div class="breakdown-list">' +
        Object.keys(winComp)
          .map(function (m) {
            var ens = (winComp[m] || {}).oof_ensemble || {};
            return (
              '<div class="bar-meta"><span>Window: <strong class="mono">' + escapeHtml(m) +
              '</strong></span><span class="num pos">IC ' + (Number(ens.mean_ic || 0) >= 0 ? "+" : "") + Number(ens.mean_ic || 0).toFixed(4) +
              " (ICIR " + Number(ens.icir || 0).toFixed(3) + ")</span></div>"
            );
          })
          .join("") +
        '<div style="border-top:1px solid var(--border);margin:6px 0"></div>' +
        Object.keys(oofs)
          .map(function (lbl) {
            var bt = oofs[lbl] || {};
            return (
              '<div class="bar-meta"><span class="mono">' + escapeHtml(lbl) +
              '</span><span class="num ' + clsSign(bt.total_return_pct) + '">' +
              fmtPct(bt.total_return_pct, true) + " · Sh " + Number(bt.sharpe_ratio || 0).toFixed(2) +
              " · DD " + fmtPct(bt.max_drawdown_pct, false) + " (" + Number(bt.annual_turnover_x || 0).toFixed(2) + "×)</span></div>"
            );
          })
          .join("") +
        "</div></div>"
      : '<div class="card"><p class="muted">No H=20d ranker report found.</p></div>';

    var topFeats = ((rep && rep.top_20_features) || []).slice(0, 15);
    var maxImp =
      Math.max.apply(
        null,
        topFeats.map(function (f) {
          return Number(f.importance || 0);
        })
      ) || 1;
    var featsHtml = topFeats
      .map(function (f) {
        var w = Math.max(4, (Number(f.importance || 0) / maxImp) * 100);
        return (
          '<div class="bar-row">' +
          '<div class="bar-meta"><span class="mono">' + escapeHtml(f.feature) + '</span><span class="num muted">' + Number(f.importance).toFixed(2) + "%</span></div>" +
          '<div class="bar-track"><div class="bar-fill-blue" style="width:' + w.toFixed(1) + '%"></div></div>' +
          "</div>"
        );
      })
      .join("");

    el.innerHTML =
      '<div class="info-grid">' +
      '<div class="info-box"><div class="info-box-label">Ranker Backends</div><div class="info-box-val mono">' + escapeHtml(((rep && rep.backends_active) || ["ridge_gauss", "hist_gbdt", "catboost_yetirank"]).join(", ")) + "</div></div>" +
      '<div class="info-box"><div class="info-box-label">Features / Purge</div><div class="info-box-val mono">' + escapeHtml((rep && rep.feature_count) || "—") + " feats · H+" + escapeHtml((rep && rep.embargo_trading_days) || 15) + "d embargo</div></div>" +
      '<div class="info-box"><div class="info-box-label">Banded Portfolio</div><div class="info-box-val mono">' + escapeHtml(portParams.n_slots) + " slots · Buy≤" + (Number(portParams.entry_pct) * 100).toFixed(0) + "% / Sell>" + (Number(portParams.exit_pct) * 100).toFixed(0) + "%</div></div>" +
      '<div class="info-box"><div class="info-box-label">Best CV / Best Holdout</div><div class="info-box-val mono">' +
      (bestCv ? escapeHtml(bestCv.name) + " (Sh " + Number(bestCv.cv_bt.sharpe_ratio).toFixed(2) + ")" : "—") +
      " · " +
      (bestHo ? escapeHtml(bestHo.name) + " (" + fmtPct(bestHo.ho_bt.total_return_pct, true) + ")" : "—") +
      "</div></div>" +
      "</div>" +
      '<h3 style="margin:0 0 10px">Multi-Horizon &amp; Model-Family Bakeoff (100 Stocks + NSE F&amp;O, Zerodha + 5 bps, 0% Cash Yield)</h3>' +
      bakeTableHtml +
      hyHtml +
      '<div class="two-col" style="margin-top:16px">' +
      winCard +
      '<div class="card"><h3 style="margin:0 0 10px">Top 15 Ranker Features (Incl. F&amp;O &amp; Sector-Neutral)</h3><div class="breakdown-list">' +
      (featsHtml || '<p class="muted">No feature importances available.</p>') +
      "</div></div>" +
      "</div>";
  }

  function renderResearchTable(title, subtitle, rows, yearCols, showHoldoutCol, holdoutColLabel) {
    if (!rows || !rows.length) return "";
    var hdrYears = (yearCols || []).map(function (y) {
      return '<th class="td-right">' + escapeHtml(y) + "</th>";
    }).join("");
    var hoHdr = showHoldoutCol ? '<th class="td-right">' + escapeHtml(holdoutColLabel || "1Y") + "</th>" : "";

    var bodyHtml = rows
      .map(function (item) {
        var name = item.name;
        var s = item.data || {};
        var f = s.full || {};
        var byYear = s.by_year || {};
        var isBench = item.isBenchmark;
        var isBest = item.isHighlight;

        var yearCells = (yearCols || [])
          .map(function (y) {
            var v = byYear[String(y)];
            if (v === undefined || v === null) return '<td class="td-right num muted">—</td>';
            return '<td class="td-right num ' + clsSign(v) + '">' + fmtPct(v, true) + "</td>";
          })
          .join("");

        var hoVal = s.window_1y ? s.window_1y.total_ret_pct : (s.holdout_2026H2 ? s.holdout_2026H2.total_ret_pct : null);
        var hoCell = showHoldoutCol
          ? '<td class="td-right num ' +
            (hoVal !== null && hoVal !== undefined ? clsSign(hoVal) : "muted") +
            '">' +
            (hoVal !== null && hoVal !== undefined ? fmtPct(hoVal, true) : "—") +
            "</td>"
          : "";

        var tradesStr = isBench
          ? "—"
          : escapeHtml(s.closed_trades || 0) + (s.open_at_end ? " (+" + escapeHtml(s.open_at_end) + ")" : "");
        var wrStr = isBench ? "—" : Number(s.win_rate_pct || 0).toFixed(1) + "%";
        var payoffStr = isBench ? "—" : Number(s.payoff_ratio || 0).toFixed(2) + "×";
        var holdStr = isBench ? "—" : Number(s.avg_hold_days || 0).toFixed(1) + "d";
        var turnStr = isBench ? "—" : Number(s.annual_turnover_x || 0).toFixed(2) + "×";
        var costStr = isBench ? "—" : Number(s.cost_drag_pct_per_yr || 0).toFixed(2) + "%";

        var reasonsObj = s.exit_reasons || {};
        var reasonsStr = isBench
          ? "Benchmark"
          : Object.keys(reasonsObj)
              .slice(0, 3)
              .map(function (k) {
                return '<span class="pill ' + exitReasonPillClass(k) + '" style="margin:1px 2px">' + escapeHtml(k) + ": " + reasonsObj[k] + "</span>";
              })
              .join("");

        var rowCls = isBench ? ' style="background:rgba(148,163,184,0.06)"' : isBest ? ' style="background:rgba(16,185,129,0.08)"' : "";
        return (
          "<tr" + rowCls + ">" +
          "<td><strong class=\"mono\">" + escapeHtml(name) + "</strong></td>" +
          '<td class="td-right num ' + clsSign(f.total_ret_pct) + '">' + fmtPct(f.total_ret_pct, true) + "</td>" +
          '<td class="td-right num ' + clsSign(f.cagr_pct) + '">' + fmtPct(f.cagr_pct, true) + "</td>" +
          '<td class="td-right num ' + clsSign(f.sharpe) + '">' + Number(f.sharpe || 0).toFixed(2) + "</td>" +
          '<td class="td-right num neg">' + fmtPct(f.max_dd_pct, false) + "</td>" +
          '<td class="td-right num">' + tradesStr + "</td>" +
          '<td class="td-right num">' + wrStr + "</td>" +
          '<td class="td-right num">' + payoffStr + "</td>" +
          '<td class="td-right num">' + holdStr + "</td>" +
          '<td class="td-right num">' + turnStr + "</td>" +
          '<td class="td-right num">' + costStr + "</td>" +
          yearCells +
          hoCell +
          "<td>" + reasonsStr + "</td>" +
          "</tr>"
        );
      })
      .join("");

    return (
      '<div class="card" style="margin-bottom:16px">' +
      '<div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;margin-bottom:10px">' +
      '<div><h3 style="margin:0">' + escapeHtml(title) + '</h3>' +
      '<p class="card-subtitle" style="margin:2px 0 0">' + escapeHtml(subtitle) + "</p></div>" +
      "</div>" +
      '<div class="table-wrap"><table><thead><tr>' +
      "<th>Variant</th><th class=\"td-right\">Total Ret</th><th class=\"td-right\">CAGR</th>" +
      '<th class="td-right">Sharpe</th><th class="td-right">Max DD</th><th class="td-right">Trades</th>' +
      '<th class="td-right">Win %</th><th class="td-right">W/L</th><th class="td-right">Avg Hold</th>' +
      '<th class="td-right">Turnover</th><th class="td-right">Cost/yr</th>' +
      hdrYears +
      hoHdr +
      "<th>Exit Reasons</th>" +
      "</tr></thead><tbody>" +
      bodyHtml +
      "</tbody></table></div></div>"
    );
  }

  function renderResearchTab() {
    var el = document.getElementById("tabPanelResearch");
    if (!el) return;
    var res = STATE.data && STATE.data.red_signal_research;
    if (!res) {
      el.innerHTML =
        '<div class="empty-state"><h3>No Red-Signal Research Data</h3><p>Run <code>.venv/bin/python research/red_signal_exit_backtest.py</code> then <code>.venv/bin/python dashboard.py build</code>.</p></div>';
      return;
    }

    var cfg = res.config || {};
    var grpB = res.group_b_ml || {};
    var grpA = res.group_a_factor || {};
    var part2 = res.part2_swing_1y || res.part2_swing_holdout || {};

    var bestMl = grpB.ml_red_model_neg_2d || {};
    var best2of4 = grpB.ml_red_composite_2of4 || {};
    var swBase = part2.swing_baseline_15d || {};
    var swRed = part2.swing_red_model_only || {};

    var summaryStrip =
      '<div class="info-grid">' +
      '<div class="info-box"><div class="info-box-label">4-Yr ML Red-Signal (ml_red_model_neg_2d)</div><div class="info-box-val num pos">' +
      fmtPct((bestMl.full || {}).total_ret_pct, true) +
      " · CAGR " +
      fmtPct((bestMl.full || {}).cagr_pct, true) +
      " (Sh " +
      Number((bestMl.full || {}).sharpe || 0).toFixed(2) +
      ")</div></div>" +
      '<div class="info-box"><div class="info-box-label">4-Yr Patient 2-of-4 ML (ml_red_composite_2of4)</div><div class="info-box-val num pos">' +
      fmtPct((best2of4.full || {}).total_ret_pct, true) +
      " · CAGR " +
      fmtPct((best2of4.full || {}).cagr_pct, true) +
      " · 1Y: " +
      fmtPct((best2of4.window_1y || {}).total_ret_pct, true) +
      "</div></div>" +
      '<div class="info-box"><div class="info-box-label">1-Yr Frozen Swing (15d vs Red-Only)</div><div class="info-box-val num"><span class="' + clsSign((swBase.full || {}).total_ret_pct) + '">' +
      fmtPct((swBase.full || {}).total_ret_pct, true) +
      '</span> → <span class="' + clsSign((swRed.full || {}).total_ret_pct) + '">' +
      fmtPct((swRed.full || {}).total_ret_pct, true) +
      "</span></div></div>" +
      '<div class="info-box"><div class="info-box-label">4-Yr Cost Drag &amp; Hold Shift (ML 15d SL/TP → Red)</div><div class="info-box-val num">' +
      Number((grpB.ml_deadline_15d_sl_tp || {}).cost_drag_pct_per_yr || 0).toFixed(2) +
      "% → " +
      Number(bestMl.cost_drag_pct_per_yr || 0).toFixed(2) +
      "%/yr · " +
      Number((grpB.ml_deadline_15d_sl_tp || {}).avg_hold_days || 0).toFixed(1) +
      "d → " +
      Number(bestMl.avg_hold_days || 0).toFixed(1) +
      "d</div></div>" +
      "</div>";

    var noteBanner =
      '<div class="banner banner-warn" style="margin-bottom:14px">' +
      "<div><strong>Survivorship Bias &amp; Period Caveat (" +
      escapeHtml(cfg.universe || 100) +
      " current Nifty-100 symbols · " +
      escapeHtml(cfg.slippage_bps || 5) +
      " bps slippage):</strong> " +
      escapeHtml(cfg.note || "") +
      (cfg.frozen_swing_note ? " " + escapeHtml(cfg.frozen_swing_note) : "") +
      " Use the top ledger tabs <strong>Red-Signal Swing (1 Yr)</strong> and <strong>Red-Signal ML (4 Yr)</strong> to inspect every individual trade and equity curve.</div>" +
      "</div>";

    var part2BenchN = res.NIFTY50_1y || res.NIFTY50_holdout;
    var part2BenchE = res.EqualWeight_1y || res.EqualWeight_holdout;
    var part2Rows = [
      { name: "NIFTY50_1y", data: part2BenchN, isBenchmark: true },
      { name: "EqualWeight_1y (gross)", data: part2BenchE, isBenchmark: true }
    ].concat(
      Object.keys(part2).map(function (k) {
        return { name: k, data: part2[k], isHighlight: k === "swing_red_model_only" };
      })
    );

    var grpBRows = [
      { name: "NIFTY50_2023plus", data: res.NIFTY50_2023plus, isBenchmark: true },
      { name: "EqualWeight_2023plus (gross)", data: res.EqualWeight_2023plus, isBenchmark: true }
    ].concat(
      Object.keys(grpB).map(function (k) {
        return {
          name: k,
          data: grpB[k],
          isHighlight: k === "ml_red_model_neg_2d" || k === "ml_red_composite_2of4"
        };
      })
    );

    var grpARows = [
      { name: "NIFTY50_2022plus", data: res.NIFTY50_2022plus, isBenchmark: true },
      { name: "EqualWeight_2022plus (gross)", data: res.EqualWeight_2022plus, isBenchmark: true }
    ].concat(
      Object.keys(grpA).map(function (k) {
        return {
          name: k,
          data: grpA[k],
          isHighlight: k === "factor_red_composite_2of4" || k === "factor_red_composite_2of4_no_reg"
        };
      })
    );

    el.innerHTML =
      summaryStrip +
      noteBanner +
      renderResearchTable(
        "Part 2: Frozen Swing Ensemble — 1 Yr (" + (cfg.one_year_start || "2025-12-09") + " → " + (cfg.end || "2026-12-08") + ")",
        "1 Yr period · 10 slots · top-5 / day · min P(Win) 0.22 · min score 0.6 · full Zerodha costs + 5 bps slippage (Dec 2025–Jun 2026 overlaps training)",
        part2Rows,
        [],
        false
      ) +
      renderResearchTable(
        "Part 1B: Walk-Forward ML Ranker — 4 Yr (" + (cfg.start_ml || "2023-01-02") + " → " + (cfg.end || "2026-12-08") + ")",
        "4 Yr period · 15 slots · top-10 rank entry · quarterly retrain · identical entries across all exit modes",
        grpBRows,
        [2023, 2024, 2025, 2026],
        true,
        "1Y"
      ) +
      renderResearchTable(
        "Part 1A: Multi-Factor Composite — 5 Yr (" + (cfg.start_factor || "2022-01-03") + " → " + (cfg.end || "2026-12-08") + ")",
        "5 Yr period · 15 slots · top-10 rank entry · fixed 50% mom / 25% low-vol / 25% quality · identical entries across all exit modes",
        grpARows,
        [2022, 2023, 2024, 2025, 2026],
        true,
        "1Y"
      );
  }

  function renderRedMlVolSlTab() {
    var el = document.getElementById("tabPanelRedMlVolSl");
    if (!el) return;
    var rm = STATE.data && STATE.data.red_ml_vol_sl;
    if (!rm) {
      el.innerHTML =
        '<div class="empty-state"><h3>No Merged Red-ML + Vol Data</h3><p>Run <code>.venv/bin/python research/red_signal_vol_sl_backtest.py</code> then <code>.venv/bin/python dashboard.py build</code>.</p></div>';
      return;
    }

    var cfg = rm.config || {};
    var bm4 = rm.benchmarks_4yr || {};
    var bm1 = rm.benchmarks_1y || rm.benchmarks_6m || {};
    var wf = rm.walk_forward_4yr || {};
    var w1 = rm.window_1y || rm.holdout_6m || {};
    var primaryKey = cfg.primary_variant_key || "ml_vol_red_only";

    var priWf = wf[primaryKey] || {};
    var priWfFull = priWf.full || {};
    var baseWf = wf.baseline_red_ml_only || {};
    var baseWfFull = baseWf.full || {};
    var pri1y = w1[primaryKey] || {};
    var pri1yFull = pri1y.full || {};
    var nifty1yObj = bm1.NIFTY50_1Y || bm1.NIFTY50_6M || {};
    var eqw1yObj = bm1.EqualWeight_1Y || bm1.EqualWeight_6M || {};
    var nifty1y = nifty1yObj.full || {};

    var retDelta = Number(priWfFull.total_ret_pct || 0) - Number(baseWfFull.total_ret_pct || 0);
    var ddDelta = Number(priWfFull.max_dd_pct || 0) - Number(baseWfFull.max_dd_pct || 0);
    var exitsObj = priWf.exit_reasons || {};
    var redFlipCnt = Number(exitsObj.RED_MODEL_FLIP || 0);
    var catExitCnt = Number(exitsObj.RED_CATASTROPHE_12 || (Number(priWf.closed_trades || 0) - redFlipCnt));

    var summaryStrip =
      '<div class="info-grid">' +
      '<div class="info-box"><div class="info-box-label">Primary Merged 4-Yr (' + escapeHtml(primaryKey) + ')</div><div class="info-box-val num ' + clsSign(priWfFull.total_ret_pct) + '">' +
      fmtPct(priWfFull.total_ret_pct, true) + " · CAGR " + fmtPct(priWfFull.cagr_pct, true) +
      " · Sh " + Number(priWfFull.sharpe || 0).toFixed(2) + " · DD " + fmtPct(priWfFull.max_dd_pct, false) +
      "</div></div>" +
      '<div class="info-box"><div class="info-box-label">4-Yr Delta vs Pure Red-Signal ML (0% Cash)</div><div class="info-box-val num">' +
      '<span class="' + clsSign(retDelta) + '">Ret ' + fmtPct(retDelta, true) + '</span> · ' +
      '<span class="' + clsSign(ddDelta) + '">MaxDD ' + fmtPct(ddDelta, true) + " pts</span>" +
      "</div></div>" +
      '<div class="info-box"><div class="info-box-label">1-Yr Return vs NIFTY 50 (' + fmtPct(nifty1y.total_ret_pct, true) + ')</div><div class="info-box-val num">' +
      '<span class="' + clsSign(pri1yFull.total_ret_pct) + '">' + fmtPct(pri1yFull.total_ret_pct, true) + "</span>" +
      " · Sh " + Number(pri1yFull.sharpe || 0).toFixed(2) + " · DD " + fmtPct(pri1yFull.max_dd_pct, false) +
      "</div></div>" +
      '<div class="info-box"><div class="info-box-label">4-Yr Exit Mix (2-Day Red-Signal vs -12% Floor)</div><div class="info-box-val num">' +
      escapeHtml(redFlipCnt) + " Red-Flips · " + escapeHtml(catExitCnt) + " -12% Floors · " +
      Number(priWf.avg_hold_days || 0).toFixed(1) + "d avg" +
      "</div></div>" +
      "</div>";

    var blueprintCard =
      '<div class="card" style="margin-bottom:14px">' +
      '<div class="card-header" style="margin-bottom:8px"><div><h3 style="margin:0">Merged Blueprint: Red-Signal ML + Volume Surge + 2-Day Red-Signal Exit</h3>' +
      '<p class="card-subtitle">Primary variant <strong>' + escapeHtml(primaryKey) + '</strong> · 2-consecutive-day negative ML exit + -12% EOD catastrophe floor · 0% idle cash yield · Zerodha CNC delivery costs + ' +
      escapeHtml(cfg.slippage_bps || 5) + " bps slippage</p></div></div>" +
      '<div class="two-col" style="margin-top:6px">' +
      '<div><strong style="font-size:12px;color:#93c5fd">Merged Entry Gates (EOD t → Open t+1)</strong>' +
      '<ul style="margin:6px 0 0 18px;padding:0;font-size:12.5px">' +
      '<li style="margin:3px 0"><strong>ml_vol_gate (Primary)</strong>: Top-15 ML rank, ML score &gt; 0, AND Volume Surge (<code>vol_zscore_20d &gt; 0</code> or <code>vol_rel_20d &gt; 1.0</code>).</li>' +
      '<li style="margin:3px 0"><strong>ml_4p_gate</strong>: Positive ML score AND all 4 Vol+Sector+PE+Today pillars passing.</li>' +
      '<li style="margin:3px 0"><strong>blended_vol_gate</strong>: 50/50 z-scored (ML + 4-Pillar) rank &le; 15 + Volume Surge + ML &gt; 0.</li>' +
      "</ul></div>" +
      '<div><strong style="font-size:12px;color:#86efac">2-Day Red-Signal Exit &amp; Ledgers</strong>' +
      '<ul style="margin:6px 0 0 18px;padding:0;font-size:12.5px">' +
      '<li style="margin:3px 0"><strong>2-Day Red-Signal Exit</strong>: Sells at next open after 2 consecutive negative ML score days (<code>RED_MODEL_FLIP</code>).</li>' +
      '<li style="margin:3px 0"><strong>Catastrophe Floor</strong>: Exits at next open if EOD close falls &le; -12% below entry (<code>RED_CATASTROPHE_12</code>).</li>' +
      '</ul><p class="muted" style="margin:6px 0 0;font-size:12px">Inspect every trade and equity curve in the top ledger tabs <strong>Red-ML + Vol (1 Yr)</strong>, <strong>Red-ML + Vol (4 Yr)</strong>, <strong>Red-ML + Vol Increasing SL (1 Yr)</strong>, and <strong>Red-ML + Vol Increasing SL (4 Yr)</strong>.</p></div>' +
      "</div></div>";

    var noteBanner =
      '<div class="banner banner-warn" style="margin-bottom:14px">' +
      "<div><strong>Survivorship &amp; Cash-Yield Transparency:</strong> " + escapeHtml(cfg.note || "") + "</div>" +
      "</div>";

    var wfRows = [
      { name: "NIFTY50_4YR", data: bm4.NIFTY50_4YR, isBenchmark: true },
      { name: "EqualWeight_4YR (gross)", data: bm4.EqualWeight_4YR, isBenchmark: true }
    ].concat(
      Object.keys(wf).map(function (k) {
        return {
          name: k,
          data: wf[k],
          isHighlight:
            k === primaryKey ||
            k === "baseline_red_ml_only" ||
            k === "ml_vol_red_only" ||
            k === "ml_vol_red_ratchet15_pct" ||
            k === "ml_vol_red_ratchet15_pct_eod"
        };
      })
    );

    var y1Rows = [
      { name: "NIFTY50_1Y", data: nifty1yObj, isBenchmark: true },
      { name: "EqualWeight_1Y (gross)", data: eqw1yObj, isBenchmark: true }
    ].concat(
      Object.keys(w1).map(function (k) {
        return {
          name: k,
          data: w1[k],
          isHighlight:
            k === primaryKey ||
            k === "ml_vol_red_only" ||
            k === "ml_vol_red_ratchet15_pct" ||
            k === "ml_vol_red_ratchet15_pct_eod"
        };
      })
    );

    var wl = rm.latest_watchlist || [];
    var wlHtml = wl.length
      ? '<div class="table-wrap"><table><thead><tr>' +
        "<th>Symbol</th><th>Sector</th><th class=\"td-right\">Close</th><th class=\"td-right\">Floor (-12%)</th>" +
        '<th class="td-right">ML Score</th><th class="td-right">ML Rank</th><th class="td-right">Vol Z / Rel</th>' +
        '<th class="td-right">Blend</th><th>Vol Gate</th><th>4P Gate</th>' +
        "</tr></thead><tbody>" +
        wl
          .map(function (w) {
            var floor12 = w.catastrophe_sl_12pct !== undefined ? w.catastrophe_sl_12pct : (Number(w.close || 0) * 0.88);
            return (
              "<tr><td><strong>" + escapeHtml(w.symbol) + "</strong></td>" +
              '<td class="muted">' + escapeHtml(w.sector_name) + "</td>" +
              '<td class="td-right num">' + fmtInr(w.close) + "</td>" +
              '<td class="td-right num muted">' + fmtInr(floor12) + "</td>" +
              '<td class="td-right num ' + clsSign(w.ml_score) + '">' + Number(w.ml_score || 0).toFixed(4) + "</td>" +
              '<td class="td-right num">#' + escapeHtml(w.ml_rank) + "</td>" +
              '<td class="td-right num">' + Number(w.vol_zscore_20d || 0).toFixed(2) + " (" + Number(w.vol_rel_20d || 1).toFixed(2) + "x)</td>" +
              '<td class="td-right num ' + clsSign(w.blended_score) + '">' + Number(w.blended_score || 0).toFixed(2) + "</td>" +
              '<td><span class="pill ' + (w.passes_merged_vol_gate ? "pill-green" : (w.vol_ok ? "pill-blue" : "pill-neutral")) + '">' +
              (w.passes_merged_vol_gate ? "PASS" : (w.vol_ok ? "VOL OK" : "LOW VOL")) + "</span></td>" +
              '<td><span class="pill ' + (w.eligible_4p ? "pill-green" : "pill-neutral") + '">' +
              (w.eligible_4p ? "4P PASS" : "FILTERED") + "</span></td></tr>"
            );
          })
          .join("") +
        "</tbody></table></div>"
      : '<p class="muted">No watchlist candidates available.</p>';

    el.innerHTML =
      summaryStrip +
      blueprintCard +
      noteBanner +
      renderResearchTable(
        "Walk-Forward OOS — 4 Yr (" + (cfg.wf_start || "2023-01-02") + " → " + (cfg.end_date || "2026-12-08") + ")",
        "4 Yr period · Quarterly walk-forward ML + Volume/4P entry gates + 2-Day Red-Signal & alternative exit variants (15 slots · max 3/sector · 5 bps slip)",
        wfRows,
        [2023, 2024, 2025, 2026],
        true,
        "1Y"
      ) +
      renderResearchTable(
        "1-Year OOS Window — 1 Yr (" + (cfg.one_year_start || "2025-12-09") + " → " + (cfg.end_date || "2026-12-08") + ")",
        "1 Yr period · Fresh ₹10L portfolio starting 2025-12-09 · Strictly OOS quarterly walk-forward ML",
        y1Rows,
        [],
        false
      ) +
      '<div class="card"><h3 style="margin:0 0 4px">Latest Merged Watchlist (' + escapeHtml(rm.latest_watchlist_date || "—") + ')</h3>' +
      '<p class="card-subtitle" style="margin:0 0 10px">' +
      escapeHtml(rm.latest_vol_gate_count || 0) + " stocks pass ML Top-15 + Volume Surge gate · " +
      escapeHtml(rm.latest_4p_gate_count || 0) + " stocks pass ML&gt;0 + Full 4-Pillar gate</p>" +
      wlHtml + "</div>";
  }

  function renderHybridPerfTable(title, subtitle, rows, yearCols, highlightKey) {
    if (!rows || !rows.length) return "";
    var hdrYears = (yearCols || []).map(function (y) {
      return '<th class="td-right">' + escapeHtml(y) + "</th>";
    }).join("");

    var bodyHtml = rows
      .map(function (item) {
        var name = item.name;
        var m = item.data || {};
        var isBench = item.isBenchmark;
        var isBest = name === highlightKey;
        var rowCls = isBench ? ' style="background:rgba(148,163,184,0.06)"' : isBest ? ' style="background:rgba(16,185,129,0.08)"' : "";

        var postCagrStr = isBench ? "—" : fmtPct(m.post_tax_cagr_pct, true);
        var ltcgStr = isBench ? "—" : Number(m.ltcg_trade_share_pct || 0).toFixed(1) + "%";
        var stressStr = isBench ? "—" : fmtPct(m.stress_15bps_return_pct, true);
        var turnStr = isBench ? "—" : Number(m.annual_turnover_x || 0).toFixed(2) + "×";
        var holdStr = isBench ? "—" : Number(m.avg_hold_days || 0).toFixed(1) + "d";
        var wrStr = isBench ? "—" : Number(m.win_rate_pct || 0).toFixed(1) + "%";
        var byYear = m.by_year || {};
        var yearCells = (yearCols || []).map(function (y) {
          var v = byYear[String(y)];
          if (v === undefined || v === null) return '<td class="td-right num muted">—</td>';
          return '<td class="td-right num ' + clsSign(v) + '">' + fmtPct(v, true) + "</td>";
        }).join("");

        return (
          "<tr" + rowCls + ">" +
          '<td><strong class="mono">' + escapeHtml(name) + "</strong>" + (isBest ? ' <span class="pill pill-green" style="margin-left:4px">PRIMARY</span>' : "") + "</td>" +
          '<td class="td-right num ' + clsSign(m.total_return_pct) + '">' + fmtPct(m.total_return_pct, true) + "</td>" +
          '<td class="td-right num ' + clsSign(m.cagr_pct) + '">' + fmtPct(m.cagr_pct, true) + "</td>" +
          '<td class="td-right num ' + clsSign(m.post_tax_cagr_pct) + '">' + postCagrStr + "</td>" +
          '<td class="td-right num ' + clsSign(m.sharpe_ratio) + '">' + Number(m.sharpe_ratio || 0).toFixed(2) + "</td>" +
          '<td class="td-right num neg">' + fmtPct(m.max_drawdown_pct, false) + "</td>" +
          '<td class="td-right num">' + stressStr + "</td>" +
          '<td class="td-right num">' + wrStr + "</td>" +
          '<td class="td-right num">' + holdStr + "</td>" +
          '<td class="td-right num">' + turnStr + "</td>" +
          '<td class="td-right num">' + ltcgStr + "</td>" +
          yearCells +
          "</tr>"
        );
      })
      .join("");

    return (
      '<div class="card" style="margin-bottom:16px">' +
      '<div style="margin-bottom:10px"><h3 style="margin:0">' + escapeHtml(title) + "</h3>" +
      '<p class="card-subtitle" style="margin:2px 0 0">' + escapeHtml(subtitle) + "</p></div>" +
      '<div class="table-wrap"><table><thead><tr>' +
      '<th>Variant</th><th class="td-right">Total Ret</th><th class="td-right">Pre-Tax CAGR</th>' +
      '<th class="td-right">Post-Tax CAGR</th><th class="td-right">Sharpe</th><th class="td-right">Max DD</th>' +
      '<th class="td-right">15bps Stress</th><th class="td-right">Win %</th><th class="td-right">Avg Hold</th>' +
      '<th class="td-right">Turnover</th><th class="td-right">LTCG %</th>' +
      hdrYears +
      "</tr></thead><tbody>" + bodyHtml + "</tbody></table></div></div>"
    );
  }

  function renderHybridModelTab() {
    var el = document.getElementById("tabPanelHybridModel");
    if (!el) return;
    var hm = STATE.data && STATE.data.hybrid_model;
    if (!hm) {
      el.innerHTML =
        '<div class="empty-state"><h3>No Hybrid Model Data</h3><p>Run <code>.venv/bin/python research/hybrid_model_backtest.py</code> then <code>.venv/bin/python dashboard.py build</code>.</p></div>';
      return;
    }

    var cfg = hm.config || {};
    var priKey = cfg.primary_variant_key || "hybrid_v4_red2d_exit";
    var wfMap = hm.walk_forward_3_5yr || {};
    var y1Map = hm.window_1y || {};
    var bmWf = hm.benchmarks_wf || {};
    var bm1y = hm.benchmarks_1y || {};
    var priWf = wfMap[priKey] || {};
    var pri1y = y1Map[priKey] || {};
    var baseWf = wfMap.baseline_h20_ranker || {};
    var cashSens = hm.primary_6p5_cash_sensitivity || {};
    var csWf = cashSens.wf_3_5yr || {};
    var cs1y = cashSens.window_1y || {};

    var summaryStrip =
      '<div class="info-grid">' +
      '<div class="info-box"><div class="info-box-label">Primary Hybrid 3.5-Yr WF (' + escapeHtml(priKey) + ')</div><div class="info-box-val num ' + clsSign(priWf.total_return_pct) + '">' +
      fmtPct(priWf.total_return_pct, true) + " · Post-Tax CAGR " + fmtPct(priWf.post_tax_cagr_pct, true) +
      " · Sh " + Number(priWf.sharpe_ratio || 0).toFixed(2) + " · DD " + fmtPct(priWf.max_drawdown_pct, false) +
      "</div></div>" +
      '<div class="info-box"><div class="info-box-label">Fresh 1-Yr OOS vs NIFTY (' + fmtPct(bm1y.nifty50_return_pct, true) + ')</div><div class="info-box-val num ' + clsSign(pri1y.total_return_pct) + '">' +
      fmtPct(pri1y.total_return_pct, true) + " · Sh " + Number(pri1y.sharpe_ratio || 0).toFixed(2) +
      " · DD " + fmtPct(pri1y.max_drawdown_pct, false) + " (15bps: " + fmtPct(pri1y.stress_15bps_return_pct, true) + ")" +
      "</div></div>" +
      '<div class="info-box"><div class="info-box-label">Delta vs Baseline H20 Ranker (3.5-Yr)</div><div class="info-box-val num">' +
      '<span class="pos">' + fmtPct(Number(priWf.total_return_pct || 0) - Number(baseWf.total_return_pct || 0), true) + " ret</span> · " +
      '<span class="pos">Sh +' + (Number(priWf.sharpe_ratio || 0) - Number(baseWf.sharpe_ratio || 0)).toFixed(2) + "</span> · " +
      "Turn " + Number(priWf.annual_turnover_x || 0).toFixed(2) + "×" +
      "</div></div>" +
      '<div class="info-box"><div class="info-box-label">LIQUIDCASE 6.5% Cash Sensitivity</div><div class="info-box-val num pos">' +
      "3.5Y: " + fmtPct(csWf.total_return_pct, true) + " (Sh " + Number(csWf.sharpe_ratio || 0).toFixed(2) + ") · " +
      "1Y: " + fmtPct(cs1y.total_return_pct, true) +
      "</div></div>" +
      "</div>";

    var dd = hm.dos_and_donts || {};
    var dosHtml = (dd.dos || []).map(function (d) {
      return '<li style="margin:6px 0"><strong>' + escapeHtml(d.rule) + '</strong><br><span class="muted" style="font-size:12px">' + escapeHtml(d.evidence) + " · <em>Hybrid:</em> " + escapeHtml(d.hybrid_impl) + "</span></li>";
    }).join("");
    var dontsHtml = (dd.donts || []).map(function (d) {
      return '<li style="margin:6px 0"><strong>' + escapeHtml(d.rule) + '</strong><br><span class="muted" style="font-size:12px">' + escapeHtml(d.evidence) + " · <em>Avoided:</em> " + escapeHtml(d.hybrid_avoidance) + "</span></li>";
    }).join("");

    var dosDontsCard =
      '<div class="card" style="margin-bottom:14px">' +
      '<div class="card-header" style="margin-bottom:8px"><div><h3 style="margin:0">Empirical Do\'s &amp; Don\'ts Blueprint (Built Into Hybrid Model)</h3>' +
      '<p class="card-subtitle">Zero-peeking primary selection: ' + escapeHtml(cfg.selection_rule || "") + " · " + escapeHtml(cfg.feature_count || 87) + " relational/F&amp;O/fundamental features · 0 macro cols in trees</p></div></div>" +
      '<div class="two-col" style="margin-top:6px">' +
      '<div><strong style="font-size:12.5px;color:#86efac">PROVEN DO\'s</strong><ul style="margin:6px 0 0 18px;padding:0;font-size:12.5px">' + dosHtml + "</ul></div>" +
      '<div><strong style="font-size:12.5px;color:#fca5a5">PROVEN DON\'Ts</strong><ul style="margin:6px 0 0 18px;padding:0;font-size:12.5px">' + dontsHtml + "</ul></div>" +
      "</div></div>";

    var wfRows = [
      { name: "NIFTY 50 (Price)", data: { total_return_pct: bmWf.nifty50_return_pct, cagr_pct: bmWf.nifty50_cagr_pct, sharpe_ratio: bmWf.nifty50_sharpe, max_drawdown_pct: bmWf.nifty50_max_drawdown_pct || -15.77 }, isBenchmark: true },
      { name: "Equal-Weight 100 (Gross)", data: { total_return_pct: bmWf.equal_weight_return_pct, cagr_pct: bmWf.equal_weight_cagr_pct, sharpe_ratio: bmWf.equal_weight_sharpe, max_drawdown_pct: bmWf.equal_weight_max_drawdown_pct || -19.71 }, isBenchmark: true }
    ].concat(Object.keys(wfMap).map(function (k) { return { name: k, data: wfMap[k] }; }));

    var y1Rows = [
      { name: "NIFTY 50 (Price)", data: { total_return_pct: bm1y.nifty50_return_pct, cagr_pct: bm1y.nifty50_cagr_pct, sharpe_ratio: bm1y.nifty50_sharpe, max_drawdown_pct: bm1y.nifty50_max_drawdown_pct || -15.56 }, isBenchmark: true },
      { name: "Equal-Weight 100 (Gross)", data: { total_return_pct: bm1y.equal_weight_return_pct, cagr_pct: bm1y.equal_weight_cagr_pct, sharpe_ratio: bm1y.equal_weight_sharpe, max_drawdown_pct: bm1y.equal_weight_max_drawdown_pct || -12.80 }, isBenchmark: true }
    ].concat(Object.keys(y1Map).map(function (k) { return { name: k, data: y1Map[k] }; }));

    var icMap = hm.ic_summary || {};
    var icHtml = Object.keys(icMap).length
      ? '<div class="card"><h3 style="margin:0 0 8px">Walk-Forward Rank IC (Multi-Horizon Validation)</h3>' +
        '<div class="table-wrap"><table><thead><tr><th>Signal</th><th class="td-right">3.5Y 20d IC</th><th class="td-right">3.5Y 60d IC</th><th class="td-right">1Y 20d IC</th><th class="td-right">1Y 60d IC</th></tr></thead><tbody>' +
        Object.keys(icMap).map(function (k) {
          var row = icMap[k] || {};
          var w20 = row.wf_3_5yr_20d || {};
          var w60 = row.wf_3_5yr_60d || {};
          var y20 = row.oos_1yr_20d || {};
          var y60 = row.oos_1yr_60d || {};
          return "<tr><td class=\"mono\"><strong>" + escapeHtml(row.label || k) + "</strong></td>" +
            '<td class="td-right num ' + clsSign(w20.mean_ic) + '">' + Number(w20.mean_ic || 0).toFixed(4) + "</td>" +
            '<td class="td-right num ' + clsSign(w60.mean_ic) + '">' + Number(w60.mean_ic || 0).toFixed(4) + "</td>" +
            '<td class="td-right num ' + clsSign(y20.mean_ic) + '">' + Number(y20.mean_ic || 0).toFixed(4) + "</td>" +
            '<td class="td-right num ' + clsSign(y60.mean_ic) + '">' + Number(y60.mean_ic || 0).toFixed(4) + "</td></tr>";
        }).join("") +
        "</tbody></table></div></div>"
      : "";

    var drv = (hm.feature_drivers || []).slice(0, 14);
    var drvHtml = drv.length
      ? '<div class="card"><h3 style="margin:0 0 8px">Top Hybrid Feature Drivers (H20/H60/H120 Production Model)</h3>' +
        '<div class="table-wrap"><table><thead><tr><th>Feature</th><th class="td-right">Ridge Sign Wt %</th><th class="td-right">Tree Imp %</th></tr></thead><tbody>' +
        drv.map(function (f) {
          return "<tr><td class=\"mono\">" + escapeHtml(f.feature) + "</td>" +
            '<td class="td-right num ' + clsSign(f.ridge_signed_weight_pct) + '">' + (Number(f.ridge_signed_weight_pct) >= 0 ? "+" : "") + Number(f.ridge_signed_weight_pct || 0).toFixed(2) + "%</td>" +
            '<td class="td-right num">' + Number(f.tree_importance_pct || 0).toFixed(2) + "%</td></tr>";
        }).join("") +
        "</tbody></table></div></div>"
      : "";

    var wl = hm.latest_watchlist || [];
    var wlHtml = wl.length
      ? '<div class="table-wrap"><table><thead><tr>' +
        '<th>#</th><th>Symbol</th><th>Sector</th><th class="td-right">Close</th><th class="td-right">Floor (-12%)</th>' +
        '<th class="td-right">Hybrid</th><th class="td-right">H20 / H60 / H120</th><th class="td-right">Vol Z / Deliv</th><th>Signal</th>' +
        "</tr></thead><tbody>" +
        wl.slice(0, 25).map(function (w) {
          var sigCls = w.signal_action === "BUY_TOP15_VOL_OK" ? "pill-green" : (w.signal_action === "NEWS_VETO" ? "pill-red" : "pill-blue");
          return "<tr><td class=\"num muted\">" + escapeHtml(w.rank) + "</td>" +
            "<td><strong>" + escapeHtml(w.symbol) + "</strong></td>" +
            '<td class="muted">' + escapeHtml(w.sector_name) + "</td>" +
            '<td class="td-right num">' + fmtInr(w.close) + "</td>" +
            '<td class="td-right num muted">' + fmtInr(w.floor_12pct) + "</td>" +
            '<td class="td-right num ' + clsSign(w.hybrid_score) + '">' + Number(w.hybrid_score || 0).toFixed(3) + "</td>" +
            '<td class="td-right num mono">' + Number(w.z_h20 || 0).toFixed(2) + " / " + Number(w.z_h60 || 0).toFixed(2) + " / " + Number(w.z_h120 || 0).toFixed(2) + "</td>" +
            '<td class="td-right num">' + Number(w.vol_zscore_20d || 0).toFixed(2) + " / " + Number(w.delivery_surge_20d || 1).toFixed(2) + "x</td>" +
            '<td><span class="pill ' + sigCls + '">' + escapeHtml(w.signal_action) + "</span></td></tr>";
        }).join("") +
        "</tbody></table></div>"
      : '<p class="muted">No watchlist candidates available.</p>';

    el.innerHTML =
      summaryStrip +
      dosDontsCard +
      '<div class="banner banner-warn" style="margin-bottom:14px"><div><strong>Methodology &amp; Transparency:</strong> ' +
      escapeHtml(cfg.costs || "") + " · " + escapeHtml(cfg.note || "") +
      " Inspect individual trades in the top ledger tabs <strong>Hybrid Model (1 Yr)</strong> and <strong>Hybrid Model (3.5 Yr)</strong>.</div></div>" +
      renderHybridPerfTable(
        "Walk-Forward OOS — 3.5 Yr (" + (cfg.wf_start || "2023-07-03") + " → " + (cfg.end_date || "2026-12-08") + ")",
        "0% cash yield base · 7 expanding purged folds · 15 slots · max 3/sector · 5 bps base vs 15 bps stress + post-tax CAGR",
        wfRows,
        [2023, 2024, 2025, 2026],
        priKey
      ) +
      renderHybridPerfTable(
        "Untouched 1-Year OOS Window — 1 Yr (" + (cfg.one_year_start || "2025-12-09") + " → " + (cfg.end_date || "2026-12-08") + ")",
        "1 Yr period · Fresh ₹10L portfolio starting 2025-12-09 · 0% cash yield base · strictly OOS walk-forward scores",
        y1Rows,
        [],
        priKey
      ) +
      '<div class="two-col" style="margin-bottom:16px">' + icHtml + drvHtml + "</div>" +
      '<div class="card"><h3 style="margin:0 0 4px">Latest Hybrid Production Watchlist (' + escapeHtml(hm.latest_watchlist_date || "—") + ")</h3>" +
      '<p class="card-subtitle" style="margin:0 0 10px">Scored by purged production H20+H60+H120 ensemble (Ridge + HistGBDT + CatBoost)</p>' +
      wlHtml + "</div>";
  }

  function renderHybridFyResetBarChart(fys) {
    if (!fys || !fys.length) return "";
    var W = 760;
    var H = 260;
    var padL = 62;
    var padR = 24;
    var padT = 28;
    var padB = 46;
    var innerW = W - padL - padR;
    var innerH = H - padT - padB;

    var vals = [0];
    fys.forEach(function (r) {
      vals.push(Number(r.profit_rs || 0));
      vals.push(Number(r.nifty50_profit_rs || 0));
    });
    var minV = Math.min.apply(null, vals);
    var maxV = Math.max.apply(null, vals);
    if (maxV <= minV) {
      maxV = minV + 100000;
    }
    var span = (maxV - minV) * 1.15;
    var yMax = maxV + span * 0.08;
    var yMin = Math.min(0, minV - span * 0.05);
    var range = Math.max(1, yMax - yMin);
    function yPos(v) {
      return padT + ((yMax - v) / range) * innerH;
    }
    var zeroY = yPos(0);

    var groupW = innerW / fys.length;
    var barW = Math.min(44, Math.max(18, groupW * 0.28));
    var gap = Math.max(6, barW * 0.25);

    var gridHtml = "";
    var ticks = 4;
    for (var ti = 0; ti <= ticks; ti++) {
      var tv = yMin + (range * ti) / ticks;
      var ty = yPos(tv);
      gridHtml +=
        '<line x1="' + padL + '" y1="' + ty.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + ty.toFixed(1) + '" stroke="rgba(148,163,184,0.16)" stroke-dasharray="3,3" />' +
        '<text x="' + (padL - 8) + '" y="' + (ty + 4).toFixed(1) + '" text-anchor="end" fill="#94a3b8" font-size="10.5">' + escapeHtml(fmtCompactInr(tv)) + "</text>";
    }
    gridHtml += '<line x1="' + padL + '" y1="' + zeroY.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + zeroY.toFixed(1) + '" stroke="rgba(148,163,184,0.5)" stroke-width="1.2" />';

    var barsHtml = fys
      .map(function (r, idx) {
        var cx = padL + groupW * (idx + 0.5);
        var hVal = Number(r.profit_rs || 0);
        var nVal = Number(r.nifty50_profit_rs || 0);

        var hx = cx - barW - gap / 2;
        var hyTop = hVal >= 0 ? yPos(hVal) : zeroY;
        var hh = Math.max(2, Math.abs(yPos(hVal) - zeroY));
        var hColor = hVal >= 0 ? "#22c55e" : "#ef4444";
        var hLblY = hVal >= 0 ? hyTop - 5 : hyTop + hh + 12;

        var nx = cx + gap / 2;
        var nyTop = nVal >= 0 ? yPos(nVal) : zeroY;
        var nh = Math.max(2, Math.abs(yPos(nVal) - zeroY));
        var nColor = nVal >= 0 ? "#60a5fa" : "#f59e0b";
        var nLblY = nVal >= 0 ? nyTop - 5 : nyTop + nh + 12;

        return (
          '<rect x="' + hx.toFixed(1) + '" y="' + hyTop.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + hh.toFixed(1) + '" rx="4" fill="' + hColor + '" opacity="0.92" />' +
          '<text x="' + (hx + barW / 2).toFixed(1) + '" y="' + hLblY.toFixed(1) + '" text-anchor="middle" fill="' + (hVal >= 0 ? "#86efac" : "#fca5a5") + '" font-size="10.5" font-weight="600">' +
          escapeHtml(fmtCompactInr(hVal)) + " (" + fmtPct(r.return_pct, true) + ")</text>" +
          '<rect x="' + nx.toFixed(1) + '" y="' + nyTop.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + nh.toFixed(1) + '" rx="4" fill="' + nColor + '" opacity="0.78" />' +
          '<text x="' + (nx + barW / 2).toFixed(1) + '" y="' + nLblY.toFixed(1) + '" text-anchor="middle" fill="#93c5fd" font-size="10">' +
          escapeHtml(fmtCompactInr(nVal)) + "</text>" +
          '<text x="' + cx.toFixed(1) + '" y="' + (H - 18) + '" text-anchor="middle" fill="#e2e8f0" font-size="11.5" font-weight="600">' + escapeHtml(r.fy_label) + "</text>" +
          '<text x="' + cx.toFixed(1) + '" y="' + (H - 5) + '" text-anchor="middle" fill="#94a3b8" font-size="9.5">' + escapeHtml(r.is_completed ? "Withdrawn" : "YTD") + "</text>"
        );
      })
      .join("");

    return (
      '<div class="card" style="margin-bottom:16px">' +
      '<div class="card-header" style="margin-bottom:6px"><div><h3 style="margin:0">Annual Profit Comparison (₹10L Invested Each FY)</h3>' +
      '<p class="card-subtitle">Green: Hybrid Model FY Profit · Blue: NIFTY 50 Same-FY ₹10L Profit</p></div></div>' +
      '<svg viewBox="0 0 ' + W + " " + H + '" style="width:100%;height:auto;max-height:280px;display:block">' +
      gridHtml +
      barsHtml +
      "</svg></div>"
    );
  }

  function renderHybridFyResetTab() {
    var el = document.getElementById("tabPanelHybridFyReset");
    if (!el) return;
    var hr = STATE.data && STATE.data.hybrid_model_fy_reset;
    if (!hr || !(hr.financial_years || []).length) {
      el.innerHTML =
        '<div class="empty-state"><h3>No Hybrid FY-Reset Data</h3><p>Run <code>.venv/bin/python research/hybrid_model_fy_reset.py</code> then <code>.venv/bin/python dashboard.py build</code>.</p></div>';
      return;
    }

    var cfg = hr.config || {};
    var tot = hr.totals || {};
    var fys = hr.financial_years || [];
    var sweep = hr.continuous_sweep_comparison || [];

    var summaryStrip =
      '<div class="info-grid">' +
      '<div class="info-box"><div class="info-box-label">Total Pre-Tax FY Profits (' + escapeHtml(tot.financial_year_count || fys.length) + ' FYs @ ₹10L/FY)</div><div class="info-box-val num ' + clsSign(tot.total_profit_rs) + '">' +
      fmtInr(tot.total_profit_rs, true) + " (" + fmtPct(tot.total_return_on_10l_pct, true) + ")" +
      "</div></div>" +
      '<div class="info-box"><div class="info-box-label">Total Post-Tax Take-Home (Est. Tax ' + fmtCompactInr(tot.total_tax_rs) + ')</div><div class="info-box-val num ' + clsSign(tot.total_post_tax_profit_rs) + '">' +
      fmtInr(tot.total_post_tax_profit_rs, true) + " (" + fmtPct(tot.total_post_tax_return_on_10l_pct, true) + ")" +
      "</div></div>" +
      '<div class="info-box"><div class="info-box-label">Avg Profit / FY &amp; Winning FYs</div><div class="info-box-val num ' + clsSign(tot.avg_profit_per_fy_rs) + '">' +
      fmtInr(tot.avg_profit_per_fy_rs, true) + "/FY · " + escapeHtml(tot.winning_fy_count || 0) + "/" + escapeHtml(tot.financial_year_count || fys.length) + " FYs +" +
      "</div></div>" +
      '<div class="info-box"><div class="info-box-label">NIFTY 50 Same-FY ₹10L &amp; Excess Alpha</div><div class="info-box-val num">' +
      "NIFTY " + fmtCompactInr(tot.total_nifty50_profit_rs) + ' · <span class="' + clsSign(tot.total_alpha_rs) + '">Alpha ' + fmtInr(tot.total_alpha_rs, true) + "</span>" +
      "</div></div>" +
      "</div>";

    var ruleBanner =
      '<div class="banner banner-warn" style="margin-bottom:14px">' +
      "<div><strong>Separate FY-Reset Rule (Existing Hybrid Ledgers Untouched):</strong> " +
      escapeHtml(cfg.reset_rule || "") + " " + escapeHtml(cfg.note || "") +
      " Inspect the combined equity &amp; every trade in the top ledger tab <strong>Hybrid FY-Reset (₹10L/FY)</strong>.</div></div>";

    var barChart = renderHybridFyResetBarChart(fys);

    var fyTableRows = fys
      .map(function (r) {
        var statusCls = r.is_completed ? "pill-green" : "pill-blue";
        var statusTxt = r.is_completed ? "Profit Withdrawn" : "In Progress (YTD)";
        var partialTag = r.is_partial_start ? ' <span class="muted" style="font-size:11px">(partial)</span>' : "";
        return (
          "<tr>" +
          "<td><strong>" + escapeHtml(r.fy_label) + "</strong>" + partialTag + "</td>" +
          '<td class="mono" style="font-size:12px">' + escapeHtml(r.start_date) + " → " + escapeHtml(r.end_date) + ' <span class="muted">(' + escapeHtml(r.trading_days) + "d)</span></td>" +
          '<td class="td-right num">' + fmtInr(r.starting_capital_rs) + "</td>" +
          '<td class="td-right num">' + fmtInr(r.ending_equity_rs) + "</td>" +
          '<td class="td-right num ' + clsSign(r.profit_rs) + '"><strong>' + fmtInr(r.profit_rs, true) + "</strong></td>" +
          '<td class="td-right num ' + clsSign(r.return_pct) + '">' + fmtPct(r.return_pct, true) + "</td>" +
          '<td class="td-right num muted">' + fmtInr(r.est_tax_rs) + "</td>" +
          '<td class="td-right num ' + clsSign(r.post_tax_profit_rs) + '">' + fmtInr(r.post_tax_profit_rs, true) + "</td>" +
          '<td class="td-right num neg">' + fmtPct(r.max_drawdown_pct, false) + "</td>" +
          '<td class="td-right num">' + escapeHtml(r.closed_trades) + " (" + Number(r.win_rate_pct || 0).toFixed(0) + "%)</td>" +
          '<td class="td-right num ' + clsSign(r.nifty50_profit_rs) + '">' + fmtCompactInr(r.nifty50_profit_rs) + " (" + fmtPct(r.nifty50_return_pct, true) + ")</td>" +
          '<td><span class="pill ' + statusCls + '">' + statusTxt + "</span></td>" +
          "</tr>"
        );
      })
      .join("");

    var fyTableCard =
      '<div class="card" style="margin-bottom:16px">' +
      '<div class="card-header" style="margin-bottom:8px"><div><h3 style="margin:0">Financial-Year Profit Breakdown (₹10,00,000 Fresh Capital Per FY)</h3>' +
      '<p class="card-subtitle">Each completed FY liquidates remaining holdings at final close (with slippage + Zerodha CNC charges), sweeps profits out, and restarts April 1 with ₹10L.</p></div></div>' +
      '<div class="table-wrap"><table><thead><tr>' +
      "<th>Financial Year</th><th>Period</th><th class=\"td-right\">Start Cap</th><th class=\"td-right\">Ending Value</th>" +
      '<th class="td-right">FY Profit (₹)</th><th class="td-right">FY Return</th><th class="td-right">Est. Tax</th>' +
      '<th class="td-right">Post-Tax Profit</th><th class="td-right">Max DD</th><th class="td-right">Trades (WR)</th>' +
      '<th class="td-right">NIFTY 50 (₹10L)</th><th>Status</th>' +
      "</tr></thead><tbody>" +
      fyTableRows +
      "</tbody><tfoot><tr style=\"font-weight:700;background:rgba(148,163,184,0.08)\">" +
      "<td>TOTAL (" + escapeHtml(tot.financial_year_count || fys.length) + " FYs)</td>" +
      '<td class="muted">' + escapeHtml(cfg.start_date || "") + " → " + escapeHtml(cfg.end_date || "") + "</td>" +
      '<td class="td-right num">' + fmtInr(tot.capital_deployed_per_fy_rs || 1000000) + " / FY</td>" +
      '<td class="td-right num">—</td>' +
      '<td class="td-right num ' + clsSign(tot.total_profit_rs) + '">' + fmtInr(tot.total_profit_rs, true) + "</td>" +
      '<td class="td-right num ' + clsSign(tot.total_return_on_10l_pct) + '">' + fmtPct(tot.total_return_on_10l_pct, true) + "</td>" +
      '<td class="td-right num muted">' + fmtInr(tot.total_tax_rs) + "</td>" +
      '<td class="td-right num ' + clsSign(tot.total_post_tax_profit_rs) + '">' + fmtInr(tot.total_post_tax_profit_rs, true) + "</td>" +
      '<td class="td-right num neg">' + fmtPct(tot.combined_max_drawdown_pct, false) + "</td>" +
      '<td class="td-right num">—</td>' +
      '<td class="td-right num ' + clsSign(tot.total_nifty50_profit_rs) + '">' + fmtInr(tot.total_nifty50_profit_rs, true) + " (" + fmtPct(tot.total_nifty50_return_on_10l_pct, true) + ")</td>" +
      '<td><span class="pill pill-purple">Cumulative</span></td>' +
      "</tr></tfoot></table></div></div>";

    var sweepCard = "";
    if (sweep.length) {
      var sweepTotFresh = sweep.reduce(function (acc, r) { return acc + Number(r.fresh_reset_profit_rs || 0); }, 0);
      var sweepTotCont = sweep.reduce(function (acc, r) { return acc + Number(r.continuous_sweep_profit_rs || 0); }, 0);
      sweepCard =
        '<div class="card" style="margin-bottom:16px">' +
        '<div class="card-header" style="margin-bottom:8px"><div><h3 style="margin:0">Fresh-Start Liquidation vs Continuous Profit-Sweep</h3>' +
        '<p class="card-subtitle">Compares resetting to cash on Mar 31 (this tab) vs sweeping excess profit from the uninterrupted compounded Hybrid portfolio (<code>hybrid_model_wf</code>) each Mar 31.</p></div></div>' +
        '<div class="table-wrap"><table><thead><tr>' +
        '<th>FY</th><th class="td-right">Fresh Reset Profit (₹)</th><th class="td-right">Fresh Ret %</th>' +
        '<th class="td-right">Continuous Sweep Profit (₹)</th><th class="td-right">Sweep Ret %</th><th class="td-right">Difference (Fresh − Sweep)</th>' +
        "</tr></thead><tbody>" +
        sweep
          .map(function (s) {
            return (
              "<tr><td><strong>" + escapeHtml(s.fy_label) + "</strong></td>" +
              '<td class="td-right num ' + clsSign(s.fresh_reset_profit_rs) + '">' + fmtInr(s.fresh_reset_profit_rs, true) + "</td>" +
              '<td class="td-right num ' + clsSign(s.fresh_reset_return_pct) + '">' + fmtPct(s.fresh_reset_return_pct, true) + "</td>" +
              '<td class="td-right num ' + clsSign(s.continuous_sweep_profit_rs) + '">' + fmtInr(s.continuous_sweep_profit_rs, true) + "</td>" +
              '<td class="td-right num ' + clsSign(s.continuous_sweep_return_pct) + '">' + fmtPct(s.continuous_sweep_return_pct, true) + "</td>" +
              '<td class="td-right num ' + clsSign(s.diff_rs) + '">' + fmtInr(s.diff_rs, true) + "</td></tr>"
            );
          })
          .join("") +
        '</tbody><tfoot><tr style="font-weight:700;background:rgba(148,163,184,0.08)">' +
        "<td>TOTAL</td>" +
        '<td class="td-right num ' + clsSign(sweepTotFresh) + '">' + fmtInr(sweepTotFresh, true) + "</td>" +
        '<td class="td-right num">—</td>' +
        '<td class="td-right num ' + clsSign(sweepTotCont) + '">' + fmtInr(sweepTotCont, true) + "</td>" +
        '<td class="td-right num">—</td>' +
        '<td class="td-right num ' + clsSign(sweepTotFresh - sweepTotCont) + '">' + fmtInr(sweepTotFresh - sweepTotCont, true) + "</td>" +
        "</tr></tfoot></table></div></div>";
    }

    var contribHtml = fys
      .map(function (r) {
        var wins = (r.top_winners || [])
          .map(function (w) {
            return '<li style="margin:2px 0"><strong>' + escapeHtml(w.symbol) + '</strong> <span class="pos num">' + fmtInr(w.net_pnl, true) + " (" + fmtPct(w.net_return_pct, true) + ')</span> <span class="muted" style="font-size:11px">[' + escapeHtml(w.exit_reason) + "]</span></li>";
          })
          .join("");
        var losses = (r.top_losers || [])
          .map(function (w) {
            return '<li style="margin:2px 0"><strong>' + escapeHtml(w.symbol) + '</strong> <span class="neg num">' + fmtInr(w.net_pnl, true) + " (" + fmtPct(w.net_return_pct, true) + ')</span> <span class="muted" style="font-size:11px">[' + escapeHtml(w.exit_reason) + "]</span></li>";
          })
          .join("");
        return (
          '<div class="card"><h4 style="margin:0 0 6px">' + escapeHtml(r.fy_label) + ' Top Contributors</h4>' +
          '<div class="two-col" style="font-size:12px">' +
          '<div><strong style="color:#86efac">Winners</strong><ul style="margin:4px 0 0 16px;padding:0">' + (wins || '<li class="muted">None</li>') + "</ul></div>" +
          '<div><strong style="color:#fca5a5">Losers</strong><ul style="margin:4px 0 0 16px;padding:0">' + (losses || '<li class="muted">None</li>') + "</ul></div>" +
          "</div></div>"
        );
      })
      .join("");

    el.innerHTML =
      summaryStrip +
      ruleBanner +
      barChart +
      fyTableCard +
      sweepCard +
      '<div class="two-col" style="margin-bottom:16px">' + contribHtml + "</div>";
  }

  function renderTesting1CrTab() {
    var el = document.getElementById("tabPanelTesting1Cr");
    if (!el) return;
    var d1 = STATE.data && STATE.data.dynamic_1cr_3yr;
    if (!d1 || !d1.variants) {
      el.innerHTML =
        '<div class="empty-state"><h3>No ₹1 Cr 3-Year Dynamic Testing Data</h3><p>Run <code>.venv/bin/python research/dynamic_1cr_3yr_backtest.py</code> then <code>.venv/bin/python dashboard.py build</code>.</p></div>';
      return;
    }

    var cfg = d1.config || {};
    var bm = d1.benchmarks || {};
    var winners = d1.group_winners || {};
    var vars = d1.variants || {};
    var dvf = d1.dynamic_vs_flat || {};
    var stress = d1.stress_15bps || {};

    var w4pKey = winners["4_pillar"] || "four_pillar_ml_dyn25_sl15";
    var wRedKey = winners["red_ml"] || "red_ml_vol_dyn25_sl15";
    var wMrgKey = winners["merged"] || "red_4p_blend_dyn25_sl15";
    var wHybSlKey = winners["hybrid_sl"] || "";
    var wHybNatKey = winners["hybrid_native"] || "";

    var w4p = vars[w4pKey] || {};
    var wRed = vars[wRedKey] || {};
    var wMrg = vars[wMrgKey] || {};
    var wHybSl = wHybSlKey ? (vars[wHybSlKey] || {}) : null;
    var wHybNat = wHybNatKey ? (vars[wHybNatKey] || {}) : null;
    var n3 = (bm.NIFTY50_3YR && bm.NIFTY50_3YR.full) || {};
    var ew3 = (bm.EqualWeight_3YR && bm.EqualWeight_3YR.full) || {};

    function kpiBox(label, obj, keyLabel) {
      var f = obj.full || {};
      return (
        '<div class="info-box">' +
        '<div class="info-box-label">' + escapeHtml(label) + (keyLabel ? ' <span class="muted">(' + escapeHtml(keyLabel) + ")</span>" : "") + "</div>" +
        '<div class="info-box-val num ' + clsSign(f.total_ret_pct) + '">' +
        fmtCompactInr(f.final_equity) + " (" + fmtPct(f.total_ret_pct, true) + ")" +
        "</div>" +
        '<div class="muted" style="font-size:11.5px;margin-top:4px">' +
        "CAGR " + fmtPct(f.cagr_pct, true) +
        (obj.post_tax_cagr_pct !== undefined ? " · Post-Tax " + fmtPct(obj.post_tax_cagr_pct, true) : "") +
        " · Sh " + Number(f.sharpe || 0).toFixed(2) +
        " · DD " + fmtPct(f.max_dd_pct, false) +
        (obj.avg_open_positions !== undefined ? " · " + Number(obj.avg_open_positions || 0).toFixed(1) + " avg / " + escapeHtml(obj.max_open_positions_held || 0) + " max stks" : "") +
        "</div></div>"
      );
    }

    var summaryStrip =
      '<div class="info-grid">' +
      (wHybSl ? kpiBox("Best Hybrid Dyn + Inc SL (₹1 Cr)", wHybSl, wHybSlKey) : "") +
      (wHybNat ? kpiBox("Best Hybrid Dyn + Native Exit (₹1 Cr)", wHybNat, wHybNatKey) : "") +
      kpiBox("Best 4-Pillar Dyn SL (₹1 Cr)", w4p, w4pKey) +
      kpiBox("Best Red-ML Dyn SL (₹1 Cr)", wRed, wRedKey) +
      kpiBox("Best Merged Red+4P Dyn SL (₹1 Cr)", wMrg, wMrgKey) +
      '<div class="info-box">' +
      '<div class="info-box-label">3-Year ₹1 Cr Benchmarks</div>' +
      '<div class="info-box-val num">NIFTY ' + fmtCompactInr(n3.final_equity) + " (" + fmtPct(n3.total_ret_pct, true) + ")</div>" +
      '<div class="muted" style="font-size:11.5px;margin-top:4px">' +
      "EW-100 " + fmtCompactInr(ew3.final_equity) + " (" + fmtPct(ew3.total_ret_pct, true) + ")" +
      " · NIFTY Sh " + Number(n3.sharpe || 0).toFixed(2) + " · DD " + fmtPct(n3.max_dd_pct, false) +
      "</div></div>" +
      "</div>";

    var ledgersInfo = d1.ledgers || {};
    var quickList = [];
    if (ledgersInfo.hybrid_sl) quickList.push(ledgersInfo.hybrid_sl);
    if (ledgersInfo.hybrid_native) quickList.push(ledgersInfo.hybrid_native);
    quickList.push(ledgersInfo.four_pillar || { id: "test_1cr_4pillar_3yr", label: "1Cr 4-Pillar Dyn SL (3 Yr)" });
    quickList.push(ledgersInfo.red_ml || { id: "test_1cr_red_ml_3yr", label: "1Cr Red-ML Dyn SL (3 Yr)" });
    quickList.push(ledgersInfo.merged || { id: "test_1cr_merged_3yr", label: "1Cr Red+4P Dyn SL (3 Yr)" });
    var quickBtns = quickList
      .map(function (l) {
        return (
          '<button type="button" class="btn btn-secondary" style="margin-right:8px;margin-top:6px;font-size:12px" data-ledger-id="' +
          escapeHtml(l.id) + '">' +
          "Open Ledger: " + escapeHtml(l.label) +
          "</button>"
        );
      })
      .join("");

    var blueprintCard =
      '<div class="card" style="margin-bottom:14px">' +
      '<div class="card-header" style="margin-bottom:8px"><div><h3 style="margin:0">₹1 Crore Dynamic-Sizing 3-Year Test (' +
      escapeHtml(cfg.start_date || "2023-12-09") + " → " + escapeHtml(cfg.end_date || "2026-12-08") + ')</h3>' +
      '<p class="card-subtitle">' + escapeHtml(cfg.trading_days || 0) + " trading days · " + escapeHtml(cfg.universe || 100) +
      " stocks · 0% idle cash yield · Zerodha CNC delivery charges + " + escapeHtml(cfg.slippage_bps || 5) +
      " bps slippage · Indian STCG/LTCG tax</p></div></div>" +
      '<div class="two-col" style="margin-top:6px">' +
      '<div><strong style="font-size:12px;color:#93c5fd">Dynamic Per-Stock Sizing (&gt;10 Stocks)</strong>' +
      '<p style="margin:6px 0 0;font-size:12.5px">' + escapeHtml(cfg.sizing_rule || "") + "</p></div>" +
      '<div><strong style="font-size:12px;color:#86efac">Updating Stop-Loss &amp; Interactive Ledgers</strong>' +
      '<p style="margin:6px 0 0;font-size:12.5px">' + escapeHtml(cfg.stop_loss_rule || "") + "</p>" +
      '<div style="margin-top:6px">' + quickBtns + "</div></div>" +
      "</div></div>";

    // Dynamic (>10 Stocks) vs Flat (₹10L x 10) Comparison
    function dvfRowHtml(title, item) {
      if (!item || !item.dynamic || !item.flat) return "";
      var dyn = item.dynamic;
      var fl = item.flat;
      var dl = item.delta || {};
      return (
        "<tr>" +
        "<td><strong>" + escapeHtml(title) + '</strong><div class="muted" style="font-size:11px">' +
        escapeHtml(item.dynamic_variant) + " vs " + escapeHtml(item.flat_variant) + "</div></td>" +
        '<td class="td-right num ' + clsSign(dl.profit_delta_rs) + '"><strong>' + fmtCompactInr(dl.profit_delta_rs) + "</strong></td>" +
        '<td class="td-right num ' + clsSign(dl.return_delta_pct) + '">' + fmtPct(dl.return_delta_pct, true) + "</td>" +
        '<td class="td-right num ' + clsSign(dl.post_tax_cagr_delta_pct) + '">' + fmtPct(dl.post_tax_cagr_delta_pct, true) + "</td>" +
        '<td class="td-right num ' + clsSign(dl.sharpe_delta) + '">' + (Number(dl.sharpe_delta || 0) >= 0 ? "+" : "") + Number(dl.sharpe_delta || 0).toFixed(3) + "</td>" +
        '<td class="td-right num ' + clsSign(dl.max_dd_delta_pct) + '">' + fmtPct(dl.max_dd_delta_pct, true) + " pts</td>" +
        '<td class="td-right num">' + Number(fl.avg_open_positions || 0).toFixed(1) + "/" + escapeHtml(fl.max_open_positions_held || 0) +
        " → <strong>" + Number(dyn.avg_open_positions || 0).toFixed(1) + "/" + escapeHtml(dyn.max_open_positions_held || 0) + "</strong></td>" +
        '<td class="td-right num">' + Number(fl.avg_deployed_pct || 0).toFixed(1) + "% → <strong>" + Number(dyn.avg_deployed_pct || 0).toFixed(1) + "%</strong></td>" +
        "</tr>"
      );
    }

    var dvfCard =
      '<div class="card" style="margin-bottom:16px">' +
      '<div class="card-header" style="margin-bottom:8px"><div><h3 style="margin:0">Dynamic (&gt;10 Stocks) vs Flat (₹10L × 10) Impact on ₹1 Cr</h3>' +
      '<p class="card-subtitle">Exact delta of dynamic conviction/ATR sizing + wider stock breadth vs capping at 10 equal ₹10L slots.</p></div></div>' +
      '<div class="table-wrap"><table><thead><tr>' +
      "<th>Strategy</th><th class=\"td-right\">Profit Δ (₹)</th><th class=\"td-right\">3Y Ret Δ</th>" +
      '<th class="td-right">Post-Tax CAGR Δ</th><th class="td-right">Sharpe Δ</th><th class="td-right">Max DD Δ</th>' +
      '<th class="td-right">Avg/Max Stocks</th><th class="td-right">Avg Deployed %</th>' +
      "</tr></thead><tbody>" +
      dvfRowHtml("Hybrid + Increasing 15% SL", dvf.hybrid_sl) +
      dvfRowHtml("Hybrid + Native Exit", dvf.hybrid_native) +
      dvfRowHtml("4-Pillar + Increasing 15% SL", dvf.four_pillar) +
      dvfRowHtml("Red-ML + Vol + Increasing 15% SL", dvf.red_ml) +
      "</tbody></table></div></div>";

    var ive = d1.intraday_vs_eod_sl || {};
    var iveKeys = Object.keys(ive);
    var iveCard = "";
    if (iveKeys.length) {
      var iveRows = iveKeys
        .map(function (k) {
          var row = ive[k];
          var intr = row.intraday || {};
          var eod = row.eod || {};
          return (
            "<tr>" +
            "<td><strong>" + escapeHtml(row.label || k) + '</strong><div class="muted" style="font-size:11px">' +
            escapeHtml(row.intraday_variant) + " vs " + escapeHtml(row.eod_variant) + "</div></td>" +
            '<td class="td-right num ' + clsSign(intr.total_ret_pct) + '">' + fmtPct(intr.total_ret_pct, true) + " (Sh " + Number(intr.sharpe || 0).toFixed(2) + ")</td>" +
            '<td class="td-right num ' + clsSign(eod.total_ret_pct) + '">' + fmtPct(eod.total_ret_pct, true) + " (Sh " + Number(eod.sharpe || 0).toFixed(2) + ")</td>" +
            '<td class="td-right num neg">' + fmtPct(intr.max_dd_pct, false) + " vs " + fmtPct(eod.max_dd_pct, false) + "</td>" +
            '<td class="td-right num neg"><strong>' + fmtPct(intr.worst_trade_pct, false) + "</strong> vs " + fmtPct(eod.worst_trade_pct, false) + "</td>" +
            '<td class="td-right num"><strong>' + escapeHtml(intr.trades_worse_than_15_5pct || 0) + "</strong> (gaps: " + escapeHtml(intr.gap_sl_exits || 0) + ") vs " + escapeHtml(eod.trades_worse_than_15_5pct || 0) + "</td>" +
            "</tr>"
          );
        })
        .join("");
      iveCard =
        '<div class="card" style="margin-bottom:16px">' +
        '<div class="card-header" style="margin-bottom:8px"><div><h3 style="margin:0">Intraday GTT vs EOD Stop-Loss Tail-Risk Check</h3>' +
        '<p class="card-subtitle">All exported <strong>Dyn SL</strong> ledgers now enforce live Intraday GTT stops (<code>ratchet_pct</code>). Remaining losses &lt;-15.5% under Intraday GTT are solely overnight gap-downs / lower circuits.</p></div></div>' +
        '<div class="table-wrap"><table><thead><tr>' +
        '<th>Strategy</th><th class="td-right">Intraday GTT (3Y / Sh)</th><th class="td-right">EOD Close (3Y / Sh)</th>' +
        '<th class="td-right">Max DD (GTT vs EOD)</th><th class="td-right">Worst Trade (GTT vs EOD)</th><th class="td-right">Trades &lt;-15.5% (GTT vs EOD)</th>' +
        "</tr></thead><tbody>" + iveRows + "</tbody></table></div></div>";
    }

    // Full 3-Year ₹1 Cr Table
    function groupPill(group, isBase) {
      if (isBase) return '<span class="pill pill-neutral">FLAT 10×10</span>';
      if (group === "hybrid_sl") return '<span class="pill pill-green">HYBRID SL</span>';
      if (group === "hybrid_native") return '<span class="pill pill-purple">HYBRID NATIVE</span>';
      if (group === "4_pillar") return '<span class="pill pill-blue">4-PILLAR</span>';
      if (group === "red_ml") return '<span class="pill pill-amber">RED-ML</span>';
      if (group === "merged") return '<span class="pill pill-purple">MERGED</span>';
      return '<span class="pill pill-neutral">BENCH</span>';
    }

    var yearCols = [2024, 2025, 2026];
    var yearHeaders = yearCols.map(function (y) { return '<th class="td-right">' + y + "</th>"; }).join("");

    var tableRows = [
      { name: "NIFTY50_3YR", data: bm.NIFTY50_3YR, isBench: true },
      { name: "EqualWeight_3YR (gross)", data: bm.EqualWeight_3YR, isBench: true }
    ].concat(
      Object.keys(vars).map(function (k) {
        return {
          name: k,
          data: vars[k],
          isBench: false,
          isWinner: k === w4pKey || k === wRedKey || k === wMrgKey || (wHybSlKey && k === wHybSlKey) || (wHybNatKey && k === wHybNatKey)
        };
      })
    );

    var tableBody = tableRows
      .map(function (item) {
        var m = item.data || {};
        var f = m.full || {};
        var byY = m.by_year || {};
        var rowStyle = item.isBench
          ? ' style="background:rgba(148,163,184,0.06)"'
          : item.isWinner
            ? ' style="background:rgba(16,185,129,0.08)"'
            : "";
        var yCells = yearCols
          .map(function (y) {
            var v = byY[String(y)];
            if (v === undefined || v === null) return '<td class="td-right num muted">—</td>';
            return '<td class="td-right num ' + clsSign(v) + '">' + fmtPct(v, true) + "</td>";
          })
          .join("");
        var allocStr = item.isBench
          ? "—"
          : (Number(m.alloc_min_rs || 0) / 1e5).toFixed(1) + " / " +
            (Number(m.alloc_median_rs || 0) / 1e5).toFixed(1) + " / " +
            (Number(m.alloc_max_rs || 0) / 1e5).toFixed(1) + "L";
        var stksStr = item.isBench
          ? "—"
          : Number(m.avg_open_positions || 0).toFixed(1) + " / " + escapeHtml(m.max_open_positions_held || 0);
        return (
          "<tr" + rowStyle + ">" +
          '<td><strong class="mono">' + escapeHtml(item.name) + "</strong>" +
          (item.isWinner ? ' <span class="pill pill-green" style="margin-left:4px">WINNER</span>' : "") + "</td>" +
          "<td>" + groupPill(item.isBench ? "bench" : m.group, Boolean(m.is_baseline)) + "</td>" +
          '<td class="td-right num">' + fmtCompactInr(f.final_equity) + "</td>" +
          '<td class="td-right num ' + clsSign(f.net_profit_rs) + '">' + fmtCompactInr(f.net_profit_rs) + "</td>" +
          '<td class="td-right num ' + clsSign(f.total_ret_pct) + '">' + fmtPct(f.total_ret_pct, true) + "</td>" +
          '<td class="td-right num ' + clsSign(f.cagr_pct) + '">' + fmtPct(f.cagr_pct, true) + "</td>" +
          '<td class="td-right num">' + (item.isBench ? "—" : fmtPct(m.post_tax_cagr_pct, true)) + "</td>" +
          '<td class="td-right num ' + clsSign(f.sharpe) + '">' + Number(f.sharpe || 0).toFixed(2) + "</td>" +
          '<td class="td-right num neg">' + fmtPct(f.max_dd_pct, false) + "</td>" +
          '<td class="td-right num">' + stksStr + "</td>" +
          '<td class="td-right num">' + (item.isBench ? "—" : Number(m.pct_days_gt_10_stocks || 0).toFixed(0) + "%") + "</td>" +
          '<td class="td-right num" style="white-space:nowrap">' + allocStr + "</td>" +
          '<td class="td-right num">' + (item.isBench ? "—" : Number(m.avg_deployed_pct || 0).toFixed(1) + "%") + "</td>" +
          '<td class="td-right num">' + (item.isBench ? "—" : Number(m.win_rate_pct || 0).toFixed(1) + "%") + "</td>" +
          '<td class="td-right num neg">' + (item.isBench ? "—" : fmtPct(m.worst_trade_pct, false)) + "</td>" +
          '<td class="td-right num">' + (item.isBench ? "—" : escapeHtml(m.trades_worse_than_15_5pct || 0)) + "</td>" +
          '<td class="td-right num">' + (item.isBench ? "—" : escapeHtml(m.closed_trades || 0)) + "</td>" +
          yCells +
          "</tr>"
        );
      })
      .join("");

    var stressHtml = Object.keys(stress)
      .map(function (grp) {
        var st = stress[grp];
        var sf = (st && st.full) || {};
        return (
          '<span style="margin-right:16px"><strong>' + escapeHtml(grp) + " (" + escapeHtml(st.variant) + "):</strong> " +
          fmtPct(sf.total_ret_pct, true) + " (Sh " + Number(sf.sharpe || 0).toFixed(2) + ")</span>"
        );
      })
      .join("");

    var fullTableCard =
      '<div class="card" style="margin-bottom:16px">' +
      '<div class="card-header" style="margin-bottom:8px"><div><h3 style="margin:0">All 3-Year ₹1 Cr Variants Comparison</h3>' +
      '<p class="card-subtitle">Alloc shows Min / Median / Max ₹ Lakhs per opened position. Group winners include 15 bps slippage stress below.</p></div></div>' +
      '<div class="table-wrap"><table><thead><tr>' +
      "<th>Variant</th><th>Group</th><th class=\"td-right\">Final Eq</th><th class=\"td-right\">Net Profit</th>" +
      '<th class="td-right">3Y Ret</th><th class="td-right">CAGR</th><th class="td-right">Post-Tax</th>' +
      '<th class="td-right">Sharpe</th><th class="td-right">Max DD</th><th class="td-right">Avg/Max Stks</th>' +
      '<th class="td-right">Days &gt;10</th><th class="td-right">Alloc Min/Med/Max</th><th class="td-right">Deployed</th>' +
      '<th class="td-right">WR</th><th class="td-right">Worst Tr</th><th class="td-right">&lt;-15.5%</th><th class="td-right">Trades</th>' + yearHeaders +
      "</tr></thead><tbody>" + tableBody + "</tbody></table></div>" +
      (stressHtml ? '<div class="muted" style="font-size:12px;margin-top:10px"><strong>15 bps Stress Test:</strong> ' + stressHtml + "</div>" : "") +
      "</div>";

    // Latest ₹1 Cr Dynamic Stock Allocation Watchlist
    var wl = d1.latest_watchlist || [];
    var wlHtml = wl.length
      ? '<div class="table-wrap"><table><thead><tr>' +
        "<th>Symbol</th><th>Sector</th><th class=\"td-right\">Close</th><th class=\"td-right\">Init SL (-15%)</th>" +
        '<th class="td-right">ATR %</th><th class="td-right">Conv Z</th><th>Tier</th>' +
        '<th class="td-right">Rec. Alloc (₹ / %)</th><th class="td-right">Est. Qty</th><th>Qualifies</th>' +
        "</tr></thead><tbody>" +
        wl
          .map(function (w) {
            var tierCls = w.sizing_tier === "HIGH" ? "pill-green" : (w.sizing_tier === "STANDARD" ? "pill-blue" : "pill-neutral");
            var stratTags = (w.strategies || [])
              .map(function (s) {
                var pCls = s === "Hybrid" ? "pill-green" : (s === "4P" ? "pill-blue" : "pill-amber");
                return '<span class="pill ' + pCls + '" style="margin-right:4px">' + escapeHtml(s) + "</span>";
              })
              .join("");
            return (
              "<tr><td><strong>" + escapeHtml(w.symbol) + "</strong></td>" +
              '<td class="muted">' + escapeHtml(w.sector_name) + "</td>" +
              '<td class="td-right num">' + fmtInr(w.close) + "</td>" +
              '<td class="td-right num muted">' + fmtInr(w.initial_sl_15pct) + "</td>" +
              '<td class="td-right num">' + Number(w.atr_pct || 0).toFixed(2) + "%</td>" +
              '<td class="td-right num ' + clsSign(w.conviction_z) + '">' + (Number(w.conviction_z || 0) >= 0 ? "+" : "") + Number(w.conviction_z || 0).toFixed(2) + "</td>" +
              '<td><span class="pill ' + tierCls + '">' + escapeHtml(w.sizing_tier) + "</span></td>" +
              '<td class="td-right num"><strong>' + fmtCompactInr(w.recommended_alloc_rs) + "</strong> (" + Number(w.recommended_alloc_pct || 0).toFixed(2) + "%)</td>" +
              '<td class="td-right num">' + inrIntFmt.format(Number(w.est_qty || 0)) + "</td>" +
              "<td>" + (stratTags || '<span class="muted">—</span>') + "</td></tr>"
            );
          })
          .join("") +
        "</tbody></table></div>"
      : '<p class="muted">No watchlist candidates available.</p>';

    var noteBanner =
      '<div class="banner banner-warn" style="margin-bottom:14px">' +
      "<div><strong>Transparency Note:</strong> " + escapeHtml(cfg.note || "") + "</div></div>";

    el.innerHTML =
      summaryStrip +
      blueprintCard +
      noteBanner +
      dvfCard +
      iveCard +
      fullTableCard +
      '<div class="card"><h3 style="margin:0 0 4px">Latest ₹1 Cr Dynamic Allocation Watchlist (' + escapeHtml(d1.latest_watchlist_date || "—") + ')</h3>' +
      '<p class="card-subtitle" style="margin:0 0 10px">' +
      (d1.latest_hybrid_eligible_count !== undefined ? escapeHtml(d1.latest_hybrid_eligible_count) + " stocks pass Hybrid Top-25 · " : "") +
      escapeHtml(d1.latest_4p_eligible_count || 0) + " stocks pass 4-Pillar · " +
      escapeHtml(d1.latest_red_vol_eligible_count || 0) + " stocks pass Red-ML Top-25 + Volume Surge</p>" +
      wlHtml + "</div>";
  }

  function renderYearlyPnlBarChart(rows) {
    if (!rows || !rows.length) return "";
    var w = 780;
    var h = 220;
    var padL = 68;
    var padR = 20;
    var padT = 30;
    var padB = 34;
    var innerW = w - padL - padR;
    var innerH = h - padT - padB;
    var maxAbs = Math.max.apply(
      null,
      rows.map(function (r) { return Math.abs(Number(r.mtm_pnl || 0)); }).concat([1])
    );
    var hasNeg = rows.some(function (r) { return Number(r.mtm_pnl || 0) < 0; });
    var hasPos = rows.some(function (r) { return Number(r.mtm_pnl || 0) > 0; });
    var zeroY;
    var posScale;
    var negScale;
    if (hasPos && hasNeg) {
      zeroY = padT + innerH * 0.55;
      posScale = (innerH * 0.55) / maxAbs;
      negScale = (innerH * 0.45) / maxAbs;
    } else if (hasNeg) {
      zeroY = padT;
      posScale = 0;
      negScale = innerH / maxAbs;
    } else {
      zeroY = padT + innerH;
      posScale = innerH / maxAbs;
      negScale = 0;
    }

    var slotW = innerW / rows.length;
    var barW = Math.min(92, slotW * 0.58);
    var barsHtml = rows
      .map(function (r, idx) {
        var val = Number(r.mtm_pnl || 0);
        var x = padL + idx * slotW + (slotW - barW) / 2;
        var isPos = val >= 0;
        var barH = Math.max(3, Math.abs(val) * (isPos ? posScale : negScale));
        var y = isPos ? zeroY - barH : zeroY;
        var color = isPos ? "#10b981" : "#ef4444";
        var labelY = isPos ? y - 7 : y + barH + 13;
        var subLabelY = isPos ? zeroY + 15 : padT + innerH + 16;
        var retStr = fmtPct(r.return_pct, true);
        return (
          "<g>" +
          '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + barH.toFixed(1) + '" rx="4" fill="' + color + '" fill-opacity="0.88" />' +
          '<text x="' + (x + barW / 2).toFixed(1) + '" y="' + labelY.toFixed(1) + '" text-anchor="middle" fill="' + (isPos ? "#6ee7b7" : "#fca5a5") + '" font-size="11.5" font-weight="600">' + escapeHtml(fmtCompactInr(val)) + " (" + escapeHtml(retStr) + ")</text>" +
          '<text x="' + (x + barW / 2).toFixed(1) + '" y="' + Math.max(h - 8, subLabelY).toFixed(1) + '" text-anchor="middle" fill="#cbd5e1" font-size="12" font-weight="600">' + escapeHtml(r.year) + "</text>" +
          "</g>"
        );
      })
      .join("");

    return (
      '<div class="card" style="margin-bottom:16px">' +
      '<div class="card-header" style="margin-bottom:6px"><div><h3 style="margin:0">Mark-to-Market Profit &amp; Loss by Year</h3>' +
      '<p class="card-subtitle">Net equity change (including unrealized MTM on open positions) and return % per period.</p></div></div>' +
      '<svg viewBox="0 0 ' + w + " " + h + '" style="width:100%;max-height:240px;display:block">' +
      '<line x1="' + padL + '" y1="' + zeroY.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + zeroY.toFixed(1) + '" stroke="#475569" stroke-width="1.2" />' +
      '<text x="' + (padL - 8) + '" y="' + (zeroY + 4).toFixed(1) + '" text-anchor="end" fill="#94a3b8" font-size="11">₹0</text>' +
      barsHtml +
      "</svg></div>"
    );
  }

  function renderYearlyPnlTab(ledger) {
    var el = document.getElementById("tabPanelYearlyPnl");
    if (!el) return;
    if (!ledger || !ledger.initialized) {
      el.innerHTML =
        '<div class="empty-state"><h3>No Initialized Ledger Selected</h3><p>Pick a strategy ledger at the top (e.g., <strong>1Cr Hybrid Dyn SL (3 Yr)</strong>) to inspect its year-wise profits and losses.</p></div>';
      return;
    }

    var mode = STATE.yearlyMode === "fy" ? "fy" : "calendar";
    var breakdowns = ledger.breakdowns || {};
    var rows = mode === "fy" ? (breakdowns.fy_pnl || []) : (breakdowns.yearly_pnl || []);
    var modeLabel = mode === "fy" ? "Indian Financial Year (Apr–Mar)" : "Calendar Year (Jan–Dec)";

    var toggleBar =
      '<div class="card" style="margin-bottom:14px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px">' +
      "<div><h3 style=\"margin:0\">Year-Wise Profits &amp; Losses — " + escapeHtml(ledger.label || ledger.id) + "</h3>" +
      '<p class="card-subtitle" style="margin:2px 0 0">' + escapeHtml(modeLabel) + " · Initial Capital " + fmtCompactInr(ledger.summary.initial_capital) + " · " + escapeHtml(ledger.summary.period_display || "") + "</p></div>" +
      '<div class="mini-tabs">' +
      '<button type="button" class="mini-tab ' + (mode === "calendar" ? "active" : "") + '" data-yearly-mode="calendar">Calendar Year (Jan–Dec)</button>' +
      '<button type="button" class="mini-tab ' + (mode === "fy" ? "active" : "") + '" data-yearly-mode="fy">Financial Year (Apr–Mar)</button>' +
      "</div></div>";

    if (!rows.length) {
      el.innerHTML = toggleBar + '<div class="empty-state"><h3>No Year-Wise Data Yet</h3><p>Run <code>.venv/bin/python dashboard.py build</code> to compute year-wise breakdowns.</p></div>';
      return;
    }

    var totMtm = rows.reduce(function (a, r) { return a + Number(r.mtm_pnl || 0); }, 0);
    var totReal = rows.reduce(function (a, r) { return a + Number(r.realized_net_pnl || 0); }, 0);
    var totGrossWin = rows.reduce(function (a, r) { return a + Number(r.gross_profit_rs || 0); }, 0);
    var totGrossLoss = rows.reduce(function (a, r) { return a + Number(r.gross_loss_rs || 0); }, 0);
    var totCharges = rows.reduce(function (a, r) { return a + Number(r.charges_rs || 0); }, 0);
    var totTrades = rows.reduce(function (a, r) { return a + Number(r.closed_trades || 0); }, 0);
    var totWins = rows.reduce(function (a, r) { return a + Number(r.winning_trades || 0); }, 0);
    var posYears = rows.filter(function (r) { return Number(r.mtm_pnl || 0) > 0; }).length;
    var bestYr = rows.reduce(function (b, r) { return (!b || Number(r.mtm_pnl) > Number(b.mtm_pnl)) ? r : b; }, null);
    var worstYr = rows.reduce(function (w, r) { return (!w || Number(r.mtm_pnl) < Number(w.mtm_pnl)) ? r : w; }, null);
    var initCap = Number(ledger.summary.initial_capital || 0);
    var totRetPct = initCap > 0 ? (totMtm / initCap) * 100 : 0;

    var kpiStrip =
      '<div class="info-grid">' +
      '<div class="info-box"><div class="info-box-label">Total Multi-Year MTM P&amp;L (' + rows.length + ' periods)</div><div class="info-box-val num ' + clsSign(totMtm) + '">' +
      fmtInr(totMtm, true) + " (" + fmtPct(totRetPct, true) + ")</div></div>" +
      '<div class="info-box"><div class="info-box-label">Realized Closed-Trade P&amp;L (Charges ' + fmtCompactInr(totCharges) + ')</div><div class="info-box-val num ' + clsSign(totReal) + '">' +
      fmtInr(totReal, true) + " · " + totTrades + " trades (" + (totTrades ? ((totWins / totTrades) * 100).toFixed(1) : "0.0") + "% WR)</div></div>" +
      '<div class="info-box"><div class="info-box-label">Profitable Periods</div><div class="info-box-val num">' +
      posYears + " / " + rows.length + ' <span class="muted">(' + escapeHtml(mode === "fy" ? "FY" : "CY") + ")</span></div></div>" +
      '<div class="info-box"><div class="info-box-label">Best / Worst Period</div><div class="info-box-val num" style="font-size:13px">' +
      (bestYr ? '<span class="' + clsSign(bestYr.mtm_pnl) + '">' + escapeHtml(bestYr.year) + " " + fmtCompactInr(bestYr.mtm_pnl) + "</span>" : "—") +
      " / " +
      (worstYr ? '<span class="' + clsSign(worstYr.mtm_pnl) + '">' + escapeHtml(worstYr.year) + " " + fmtCompactInr(worstYr.mtm_pnl) + "</span>" : "—") +
      "</div></div></div>";

    var chartHtml = renderYearlyPnlBarChart(rows);

    var tableRowsHtml = rows
      .map(function (r) {
        var bt = r.best_trade ? escapeHtml(r.best_trade.symbol) + ' <span class="pos">' + fmtCompactInr(r.best_trade.net_pnl) + "</span>" : "—";
        var wt = r.worst_trade ? escapeHtml(r.worst_trade.symbol) + ' <span class="neg">' + fmtCompactInr(r.worst_trade.net_pnl) + "</span>" : "—";
        return (
          "<tr>" +
          "<td><strong>" + escapeHtml(r.year) + "</strong></td>" +
          '<td class="mono" style="font-size:11.5px;white-space:nowrap">' + escapeHtml(r.start_date) + " → " + escapeHtml(r.end_date) + ' <span class="muted">(' + escapeHtml(r.trading_days) + "d)</span></td>" +
          '<td class="td-right num">' + fmtCompactInr(r.start_equity) + "</td>" +
          '<td class="td-right num">' + fmtCompactInr(r.end_equity) + "</td>" +
          '<td class="td-right num ' + clsSign(r.mtm_pnl) + '"><strong>' + fmtInr(r.mtm_pnl, true) + "</strong></td>" +
          '<td class="td-right num ' + clsSign(r.return_pct) + '"><strong>' + fmtPct(r.return_pct, true) + "</strong></td>" +
          '<td class="td-right num ' + clsSign(r.realized_net_pnl) + '">' + fmtInr(r.realized_net_pnl, true) + "</td>" +
          '<td class="td-right num" style="white-space:nowrap"><span class="pos">' + fmtCompactInr(r.gross_profit_rs) + '</span> / <span class="neg">' + fmtCompactInr(r.gross_loss_rs) + "</span></td>" +
          '<td class="td-right num muted">' + fmtCompactInr(r.charges_rs) + "</td>" +
          '<td class="td-right num" style="white-space:nowrap">' + escapeHtml(r.closed_trades) + " (" + escapeHtml(r.winning_trades) + "W/" + escapeHtml(r.losing_trades) + "L · " + Number(r.win_rate_pct || 0).toFixed(0) + "%)</td>" +
          '<td class="td-right num neg">' + fmtPct(r.max_drawdown_pct, false) + "</td>" +
          '<td class="td-right num" style="white-space:nowrap">' + fmtPct(r.nifty50_return_pct, true) + ' <span class="' + clsSign(r.alpha_pct) + '">(' + fmtPct(r.alpha_pct, true) + ")</span></td>" +
          '<td style="font-size:11.5px;white-space:nowrap">' + bt + "</td>" +
          '<td style="font-size:11.5px;white-space:nowrap">' + wt + "</td>" +
          "</tr>"
        );
      })
      .join("");

    var detailCard =
      '<div class="card" style="margin-bottom:16px">' +
      '<div class="card-header" style="margin-bottom:8px"><div><h3 style="margin:0">' + escapeHtml(ledger.label || ledger.id) + " — " + escapeHtml(modeLabel) + " Breakdown</h3>" +
      '<p class="card-subtitle">MTM P&amp;L is exact equity change (Start → End); Realized P&amp;L sums closed trades exiting inside that year/FY.</p></div></div>' +
      '<div class="table-wrap"><table><thead><tr>' +
      "<th>" + (mode === "fy" ? "FY" : "Year") + "</th><th>Period</th><th class=\"td-right\">Start Eq</th><th class=\"td-right\">End Eq</th>" +
      '<th class="td-right">MTM P&amp;L (₹)</th><th class="td-right">Return</th><th class="td-right">Realized P&amp;L</th>' +
      '<th class="td-right">Wins / Losses</th><th class="td-right">Charges</th><th class="td-right">Trades (W/L)</th>' +
      '<th class="td-right">Max DD</th><th class="td-right">NIFTY (Alpha)</th><th>Best Trade</th><th>Worst Trade</th>' +
      "</tr></thead><tbody>" + tableRowsHtml + "</tbody>" +
      '<tfoot><tr style="font-weight:700;background:rgba(148,163,184,0.08)">' +
      "<td>TOTAL</td>" +
      '<td class="muted">' + escapeHtml(ledger.summary.period_start || "") + " → " + escapeHtml(ledger.summary.period_end || "") + "</td>" +
      '<td class="td-right num">' + fmtCompactInr(initCap) + "</td>" +
      '<td class="td-right num">' + fmtCompactInr(ledger.summary.total_equity) + "</td>" +
      '<td class="td-right num ' + clsSign(totMtm) + '">' + fmtInr(totMtm, true) + "</td>" +
      '<td class="td-right num ' + clsSign(totRetPct) + '">' + fmtPct(totRetPct, true) + "</td>" +
      '<td class="td-right num ' + clsSign(totReal) + '">' + fmtInr(totReal, true) + "</td>" +
      '<td class="td-right num" style="white-space:nowrap"><span class="pos">' + fmtCompactInr(totGrossWin) + '</span> / <span class="neg">' + fmtCompactInr(totGrossLoss) + "</span></td>" +
      '<td class="td-right num muted">' + fmtCompactInr(totCharges) + "</td>" +
      '<td class="td-right num">' + totTrades + " (" + (totTrades ? ((totWins / totTrades) * 100).toFixed(0) : "0") + "%)</td>" +
      '<td class="td-right num neg">' + fmtPct(ledger.summary.max_drawdown_pct, false) + "</td>" +
      '<td class="td-right num">—</td><td colspan="2" class="muted">Open positions MTM included in Total MTM P&amp;L</td>' +
      "</tr></tfoot></table></div></div>";

    // Side-by-side Year-Wise P&L Comparison Matrix across all ₹1 Cr 3-Year strategies
    var compareIds = [
      "test_1cr_hybrid_native_3yr",
      "test_1cr_hybrid_sl_3yr",
      "test_1cr_hybrid_sl_fy_reset",
      "test_1cr_4pillar_3yr",
      "test_1cr_red_ml_3yr",
      "test_1cr_merged_3yr"
    ];
    var allLedgers = (STATE.data && STATE.data.ledgers) || {};
    var compLedgers = compareIds
      .map(function (id) { return allLedgers[id]; })
      .filter(function (l) { return l && l.initialized; });

    var matrixCard = "";
    if (compLedgers.length) {
      var yearSet = {};
      compLedgers.forEach(function (l) {
        var b = l.breakdowns || {};
        var arr = mode === "fy" ? (b.fy_pnl || []) : (b.yearly_pnl || []);
        arr.forEach(function (r) { yearSet[r.year] = true; });
      });
      var yrs = Object.keys(yearSet).sort();
      var yrHdrs = yrs.map(function (y) { return '<th class="td-right">' + escapeHtml(y) + " (₹ / %)</th>"; }).join("");
      var mRows = compLedgers
        .map(function (l) {
          var isCur = l.id === ledger.id;
          var b = l.breakdowns || {};
          var arr = mode === "fy" ? (b.fy_pnl || []) : (b.yearly_pnl || []);
          var byYr = {};
          arr.forEach(function (r) { byYr[r.year] = r; });
          var cells = yrs
            .map(function (y) {
              var r = byYr[y];
              if (!r) return '<td class="td-right muted">—</td>';
              return (
                '<td class="td-right num ' + clsSign(r.mtm_pnl) + '" style="white-space:nowrap">' +
                "<strong>" + fmtCompactInr(r.mtm_pnl) + "</strong><br/><span style=\"font-size:11px\">" + fmtPct(r.return_pct, true) + "</span></td>"
              );
            })
            .join("");
          var netPnl = Number(l.summary.net_pnl || 0);
          var retPct = Number(l.summary.total_return_pct || 0);
          return (
            '<tr' + (isCur ? ' style="background:rgba(59,130,246,0.10)"' : "") + ">" +
            '<td><button type="button" class="btn btn-secondary" style="padding:4px 8px;font-size:12px" data-ledger-id="' + escapeHtml(l.id) + '">' + escapeHtml(l.label || l.id) + "</button></td>" +
            cells +
            '<td class="td-right num ' + clsSign(netPnl) + '" style="white-space:nowrap"><strong>' + fmtCompactInr(netPnl) + "</strong><br/><span style=\"font-size:11px\">" + fmtPct(retPct, true) + "</span></td>" +
            '<td class="td-right num">' + fmtCompactInr(l.summary.total_equity) + "</td>" +
            "</tr>"
          );
        })
        .join("");

      matrixCard =
        '<div class="card">' +
        '<div class="card-header" style="margin-bottom:8px"><div><h3 style="margin:0">All ₹1 Cr 3-Year Strategies — ' + escapeHtml(modeLabel) + " P&amp;L Matrix</h3>" +
        '<p class="card-subtitle">Click any strategy button to load its full year-by-year breakdown above.</p></div></div>' +
        '<div class="table-wrap"><table><thead><tr>' +
        "<th>Strategy (₹1 Cr)</th>" + yrHdrs + '<th class="td-right">Total 3-Yr P&amp;L</th><th class="td-right">Final Equity</th>' +
        "</tr></thead><tbody>" + mRows + "</tbody></table></div></div>";
    }

    el.innerHTML = toggleBar + kpiStrip + chartHtml + detailCard + matrixCard;
  }

  function renderHybrid1CrFyResetTab() {
    var el = document.getElementById("tabPanelHybrid1CrFyReset");
    if (!el) return;
    var hr = STATE.data && STATE.data.hybrid_1cr_dyn_sl_fy_reset;
    if (!hr || !(hr.financial_years || []).length) {
      el.innerHTML =
        '<div class="empty-state"><h3>No 1Cr Hybrid SL FY-Reset Data</h3><p>Run <code>.venv/bin/python research/hybrid_1cr_dyn_sl_fy_reset.py</code> then <code>.venv/bin/python dashboard.py build</code>.</p></div>';
      return;
    }

    var cfg = hr.config || {};
    var tot = hr.totals || {};
    var fys = hr.financial_years || [];
    var sweep = hr.continuous_sweep_comparison || [];

    var summaryStrip =
      '<div class="info-grid">' +
      '<div class="info-box"><div class="info-box-label">Total Pre-Tax FY Profits (' + escapeHtml(tot.financial_year_count || fys.length) + ' FYs @ ₹1Cr/FY)</div><div class="info-box-val num ' + clsSign(tot.total_profit_rs) + '">' +
      fmtCompactInr(tot.total_profit_rs) + " (" + fmtPct(tot.total_return_on_1cr_pct, true) + ")" +
      "</div></div>" +
      '<div class="info-box"><div class="info-box-label">Total Post-Tax Take-Home (Est. Tax ' + fmtCompactInr(tot.total_tax_rs) + ')</div><div class="info-box-val num ' + clsSign(tot.total_post_tax_profit_rs) + '">' +
      fmtCompactInr(tot.total_post_tax_profit_rs) + " (" + fmtPct(tot.total_post_tax_return_on_1cr_pct, true) + ")" +
      "</div></div>" +
      '<div class="info-box"><div class="info-box-label">Avg Profit / FY &amp; Winning FYs</div><div class="info-box-val num ' + clsSign(tot.avg_profit_per_fy_rs) + '">' +
      fmtCompactInr(tot.avg_profit_per_fy_rs) + "/FY · " + escapeHtml(tot.winning_fy_count || 0) + "/" + escapeHtml(tot.financial_year_count || fys.length) + " FYs +" +
      "</div></div>" +
      '<div class="info-box"><div class="info-box-label">NIFTY 50 Same-FY ₹1Cr &amp; Excess Alpha</div><div class="info-box-val num">' +
      "NIFTY " + fmtCompactInr(tot.total_nifty50_profit_rs) + ' · <span class="' + clsSign(tot.total_alpha_rs) + '">Alpha ' + fmtCompactInr(tot.total_alpha_rs) + "</span>" +
      "</div></div>" +
      "</div>";

    var ruleBanner =
      '<div class="banner banner-warn" style="margin-bottom:14px">' +
      "<div><strong>Separate ₹1Cr/FY Reset Rule (Intraday GTT 15% Increasing SL):</strong> " +
      escapeHtml(cfg.reset_rule || "") + " " + escapeHtml(cfg.note || "") +
      ' <div style="margin-top:8px"><button type="button" class="btn btn-secondary" style="font-size:12px" data-ledger-id="test_1cr_hybrid_sl_fy_reset">Open Ledger: 1Cr Hybrid SL FY-Reset (₹1Cr/FY)</button></div>' +
      "</div></div>";

    var barChart = renderHybridFyResetBarChart(fys);

    var fyTableRows = fys
      .map(function (r) {
        var statusCls = r.is_completed ? "pill-green" : "pill-blue";
        var statusTxt = r.is_completed ? "Profit Withdrawn" : "In Progress (YTD)";
        var partialTag = r.is_partial_start ? ' <span class="muted" style="font-size:11px">(partial)</span>' : "";
        return (
          "<tr>" +
          "<td><strong>" + escapeHtml(r.fy_label) + "</strong>" + partialTag + "</td>" +
          '<td class="mono" style="font-size:12px;white-space:nowrap">' + escapeHtml(r.start_date) + " → " + escapeHtml(r.end_date) + ' <span class="muted">(' + escapeHtml(r.trading_days) + "d)</span></td>" +
          '<td class="td-right num">' + fmtCompactInr(r.starting_capital_rs) + "</td>" +
          '<td class="td-right num">' + fmtCompactInr(r.ending_equity_rs) + "</td>" +
          '<td class="td-right num ' + clsSign(r.profit_rs) + '"><strong>' + fmtCompactInr(r.profit_rs) + "</strong></td>" +
          '<td class="td-right num ' + clsSign(r.return_pct) + '">' + fmtPct(r.return_pct, true) + "</td>" +
          '<td class="td-right num muted">' + fmtCompactInr(r.est_tax_rs) + "</td>" +
          '<td class="td-right num ' + clsSign(r.post_tax_profit_rs) + '">' + fmtCompactInr(r.post_tax_profit_rs) + "</td>" +
          '<td class="td-right num neg">' + fmtPct(r.max_drawdown_pct, false) + "</td>" +
          '<td class="td-right num">' + Number(r.avg_open_positions || 0).toFixed(1) + "/" + escapeHtml(r.max_open_positions_held || 0) + "</td>" +
          '<td class="td-right num neg">' + fmtPct(r.worst_trade_pct, false) + "</td>" +
          '<td class="td-right num">' + escapeHtml(r.closed_trades) + " (" + Number(r.win_rate_pct || 0).toFixed(0) + "%)</td>" +
          '<td class="td-right num ' + clsSign(r.nifty50_profit_rs) + '">' + fmtCompactInr(r.nifty50_profit_rs) + " (" + fmtPct(r.nifty50_return_pct, true) + ")</td>" +
          '<td><span class="pill ' + statusCls + '">' + statusTxt + "</span></td>" +
          "</tr>"
        );
      })
      .join("");

    var fyTableCard =
      '<div class="card" style="margin-bottom:16px">' +
      '<div class="card-header" style="margin-bottom:8px"><div><h3 style="margin:0">Financial-Year Profit Breakdown (₹1,00,00,000 Fresh Capital Per FY)</h3>' +
      '<p class="card-subtitle">Each completed FY liquidates remaining holdings at final close (with 5 bps slippage + Zerodha CNC charges), sweeps profits out, and restarts April 1 with ₹1 Cr.</p></div></div>' +
      '<div class="table-wrap"><table><thead><tr>' +
      "<th>FY</th><th>Period</th><th class=\"td-right\">Start Cap</th><th class=\"td-right\">Ending Val</th>" +
      '<th class="td-right">FY Profit</th><th class="td-right">FY Ret</th><th class="td-right">Est. Tax</th>' +
      '<th class="td-right">Post-Tax</th><th class="td-right">Max DD</th><th class="td-right">Avg/Max Stks</th>' +
      '<th class="td-right">Worst Tr</th><th class="td-right">Trades (WR)</th><th class="td-right">NIFTY 50 (₹1Cr)</th><th>Status</th>' +
      "</tr></thead><tbody>" + fyTableRows +
      '</tbody><tfoot><tr style="font-weight:700;background:rgba(148,163,184,0.08)">' +
      "<td>TOTAL (" + escapeHtml(tot.financial_year_count || fys.length) + " FYs)</td>" +
      '<td class="muted">' + escapeHtml(cfg.start_date || "") + " → " + escapeHtml(cfg.end_date || "") + "</td>" +
      '<td class="td-right num">₹1.00Cr / FY</td>' +
      '<td class="td-right num">—</td>' +
      '<td class="td-right num ' + clsSign(tot.total_profit_rs) + '">' + fmtCompactInr(tot.total_profit_rs) + "</td>" +
      '<td class="td-right num ' + clsSign(tot.total_return_on_1cr_pct) + '">' + fmtPct(tot.total_return_on_1cr_pct, true) + "</td>" +
      '<td class="td-right num muted">' + fmtCompactInr(tot.total_tax_rs) + "</td>" +
      '<td class="td-right num ' + clsSign(tot.total_post_tax_profit_rs) + '">' + fmtCompactInr(tot.total_post_tax_profit_rs) + "</td>" +
      '<td class="td-right num neg">' + fmtPct(tot.combined_max_drawdown_pct, false) + "</td>" +
      '<td class="td-right num">—</td><td class="td-right num">—</td><td class="td-right num">—</td>' +
      '<td class="td-right num ' + clsSign(tot.total_nifty50_profit_rs) + '">' + fmtCompactInr(tot.total_nifty50_profit_rs) + " (" + fmtPct(tot.total_nifty50_return_on_1cr_pct, true) + ")</td>" +
      '<td><span class="pill pill-purple">Cumulative</span></td>' +
      "</tr></tfoot></table></div></div>";

    var sweepCard = "";
    if (sweep.length) {
      var sweepTotFresh = sweep.reduce(function (acc, r) { return acc + Number(r.fresh_reset_profit_rs || 0); }, 0);
      var sweepTotCont = sweep.reduce(function (acc, r) { return acc + Number(r.continuous_sweep_profit_rs || 0); }, 0);
      sweepCard =
        '<div class="card" style="margin-bottom:16px">' +
        '<div class="card-header" style="margin-bottom:8px"><div><h3 style="margin:0">Fresh-Start Reset vs Continuous Profit-Sweep (1Cr Hybrid Dyn SL)</h3>' +
        '<p class="card-subtitle">Compares resetting to cash every Mar 31 vs sweeping excess profit above ₹1 Cr from the uninterrupted compounded ledger (<code>test_1cr_hybrid_sl_3yr</code>).</p></div></div>' +
        '<div class="table-wrap"><table><thead><tr>' +
        '<th>FY</th><th class="td-right">Fresh Reset Profit</th><th class="td-right">Fresh Ret %</th>' +
        '<th class="td-right">Continuous Sweep Profit</th><th class="td-right">Sweep Ret %</th><th class="td-right">Diff (Fresh − Sweep)</th>' +
        "</tr></thead><tbody>" +
        sweep
          .map(function (s) {
            return (
              "<tr><td><strong>" + escapeHtml(s.fy_label) + "</strong></td>" +
              '<td class="td-right num ' + clsSign(s.fresh_reset_profit_rs) + '">' + fmtCompactInr(s.fresh_reset_profit_rs) + "</td>" +
              '<td class="td-right num ' + clsSign(s.fresh_reset_return_pct) + '">' + fmtPct(s.fresh_reset_return_pct, true) + "</td>" +
              '<td class="td-right num ' + clsSign(s.continuous_sweep_profit_rs) + '">' + fmtCompactInr(s.continuous_sweep_profit_rs) + "</td>" +
              '<td class="td-right num ' + clsSign(s.continuous_sweep_return_pct) + '">' + fmtPct(s.continuous_sweep_return_pct, true) + "</td>" +
              '<td class="td-right num ' + clsSign(s.diff_rs) + '">' + fmtCompactInr(s.diff_rs) + "</td></tr>"
            );
          })
          .join("") +
        '</tbody><tfoot><tr style="font-weight:700;background:rgba(148,163,184,0.08)">' +
        "<td>TOTAL</td>" +
        '<td class="td-right num ' + clsSign(sweepTotFresh) + '">' + fmtCompactInr(sweepTotFresh) + "</td>" +
        '<td class="td-right num">—</td>' +
        '<td class="td-right num ' + clsSign(sweepTotCont) + '">' + fmtCompactInr(sweepTotCont) + "</td>" +
        '<td class="td-right num">—</td>' +
        '<td class="td-right num ' + clsSign(sweepTotFresh - sweepTotCont) + '">' + fmtCompactInr(sweepTotFresh - sweepTotCont) + "</td>" +
        "</tr></tfoot></table></div></div>";
    }

    var contribHtml = fys
      .map(function (r) {
        var wins = (r.top_winners || [])
          .map(function (w) {
            return '<li style="margin:2px 0"><strong>' + escapeHtml(w.symbol) + '</strong> <span class="pos num">' + fmtCompactInr(w.net_pnl) + " (" + fmtPct(w.net_return_pct, true) + ')</span> <span class="muted" style="font-size:11px">[' + escapeHtml(w.exit_reason) + "]</span></li>";
          })
          .join("");
        var losses = (r.top_losers || [])
          .map(function (w) {
            return '<li style="margin:2px 0"><strong>' + escapeHtml(w.symbol) + '</strong> <span class="neg num">' + fmtCompactInr(w.net_pnl) + " (" + fmtPct(w.net_return_pct, true) + ')</span> <span class="muted" style="font-size:11px">[' + escapeHtml(w.exit_reason) + "]</span></li>";
          })
          .join("");
        return (
          '<div class="card"><h4 style="margin:0 0 6px">' + escapeHtml(r.fy_label) + " Top Contributors</h4>" +
          '<div class="two-col" style="font-size:12px">' +
          '<div><strong style="color:#86efac">Winners</strong><ul style="margin:4px 0 0 16px;padding:0">' + (wins || '<li class="muted">None</li>') + "</ul></div>" +
          '<div><strong style="color:#fca5a5">Losers</strong><ul style="margin:4px 0 0 16px;padding:0">' + (losses || '<li class="muted">None</li>') + "</ul></div>" +
          "</div></div>"
        );
      })
      .join("");

    el.innerHTML =
      summaryStrip +
      ruleBanner +
      barChart +
      fyTableCard +
      sweepCard +
      '<div class="two-col" style="margin-bottom:16px">' + contribHtml + "</div>";
  }

  function renderTabs(ledger) {
    var tradesCount = ledger ? ledger.summary.total_trades : 0;
    var sigCount = ledger && ledger.signals ? ledger.signals.total_rows : 0;
    var watchCount =
      STATE.data && STATE.data.latest_predictions ? STATE.data.latest_predictions.passing_count || 0 : 0;

    document.getElementById("tabBadgeTrades").textContent = String(tradesCount);
    document.getElementById("tabBadgeSignals").textContent = String(sigCount);
    document.getElementById("tabBadgeWatchlist").textContent = String(watchCount);

    var mapping = {
      overview: "tabPanelOverview",
      trades: "tabPanelTrades",
      signals: "tabPanelSignals",
      watchlist: "tabPanelWatchlist",
      model: "tabPanelModel",
      ranker: "tabPanelRanker",
      research: "tabPanelResearch",
      red_ml_vol_sl: "tabPanelRedMlVolSl",
      hybrid_model: "tabPanelHybridModel",
      hybrid_fy_reset: "tabPanelHybridFyReset",
      testing_1cr: "tabPanelTesting1Cr",
      yearly_pnl: "tabPanelYearlyPnl",
      hybrid_1cr_fy_reset: "tabPanelHybrid1CrFyReset"
    };

    document.querySelectorAll("#workspaceTabs .tab-btn").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === STATE.activeTab);
    });

    Object.keys(mapping).forEach(function (key) {
      document.getElementById(mapping[key]).classList.toggle("active", key === STATE.activeTab);
    });

    renderOverviewTab(ledger);
    renderTradesTab(ledger);
    renderSignalsTab(ledger);
    renderWatchlistTab();
    renderModelTab();
    renderRankerTab();
    renderResearchTab();
    renderRedMlVolSlTab();
    renderHybridModelTab();
    renderHybridFyResetTab();
    renderTesting1CrTab();
    renderYearlyPnlTab(ledger);
    renderHybrid1CrFyResetTab();
  }

  function renderAll() {
    if (STATE.data && !STATE.urlParamsApplied) {
      STATE.urlParamsApplied = true;
      try {
        var params = new URLSearchParams(window.location.search || "");
        var qLedger = params.get("ledger");
        var qTab = params.get("tab");
        if (qLedger && STATE.data.ledgers && STATE.data.ledgers[qLedger]) {
          STATE.activeLedgerId = qLedger;
        }
        if (qTab && document.querySelector('#workspaceTabs .tab-btn[data-tab="' + qTab + '"]')) {
          STATE.activeTab = qTab;
        }
      } catch (_err) {
        /* ignore malformed query string */
      }
    }
    if (STATE.data && !STATE.activeLedgerId) {
      var host = (window.location && window.location.hostname) || "";
      var ledgersMap = STATE.data.ledgers || {};
      if (host.endsWith(".github.io") && ledgersMap.hybrid_model_wf && ledgersMap.hybrid_model_wf.initialized) {
        STATE.activeLedgerId = "hybrid_model_wf";
      } else {
        STATE.activeLedgerId = STATE.data.default_ledger_id || "paper_trading";
      }
    }
    var ledger = getActiveLedger();
    renderTopBar();
    renderBanner(ledger);
    renderBalanceStrip(ledger);
    renderKpis(ledger);
    renderEquityChart(ledger);
    renderDrawdownChart(ledger);
    renderSideBreakdown(ledger);
    renderTabs(ledger);
  }

  function handleRefresh() {
    var host = (window.location && window.location.hostname) || "";
    var isStaticHost = Boolean(host && host.endsWith(".github.io"));
    if (isStaticHost) {
      var genAt = (STATE.data && STATE.data.generated_at_ist) || "—";
      STATE.customBanner = {
        kind: "",
        html: "<strong>Static GitHub Pages snapshot</strong> — generated at " + escapeHtml(genAt) + ". Reload browser to fetch latest published build."
      };
      renderBanner(getActiveLedger());
      return;
    }

    var isHttp = window.location.protocol === "http:" || window.location.protocol === "https:";
    if (!isHttp) {
      STATE.customBanner = {
        kind: "",
        html: "<strong>Static file:// mode:</strong> Run <code>.venv/bin/python dashboard.py build</code> (or <code>.venv/bin/python dashboard.py serve</code> for live one-click refresh) and reload."
      };
      renderBanner(getActiveLedger());
      return;
    }

    var btn = document.getElementById("refreshBtn");
    btn.disabled = true;
    btn.textContent = "Refreshing...";
    fetch("/api/refresh", { method: "POST" })
      .then(function (resp) {
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        return resp.json();
      })
      .then(function (freshData) {
        STATE.data = freshData;
        STATE.customBanner = {
          kind: "banner-ok",
          html: "<strong>Data refreshed</strong> from local Parquet &amp; JSON ledgers at " + escapeHtml(freshData.generated_at_ist) + "."
        };
        renderAll();
      })
      .catch(function (err) {
        STATE.customBanner = {
          kind: "banner-warn",
          html: "<strong>Refresh failed:</strong> " + escapeHtml(err.message)
        };
        renderBanner(getActiveLedger());
      })
      .finally(function () {
        btn.disabled = false;
        btn.textContent = "Refresh";
      });
  }

  document.addEventListener("click", function (evt) {
    var ledgerBtn = evt.target.closest("[data-ledger-id]");
    if (ledgerBtn) {
      STATE.activeLedgerId = ledgerBtn.getAttribute("data-ledger-id");
      STATE.bannerDismissed = false;
      STATE.customBanner = null;
      STATE.tradesFilter.expandedTradeId = null;
      renderAll();
      return;
    }

    var tabBtn = evt.target.closest("[data-tab]");
    if (tabBtn) {
      STATE.activeTab = tabBtn.getAttribute("data-tab");
      renderTabs(getActiveLedger());
      return;
    }

    var sideBtn = evt.target.closest("[data-side-tab]");
    if (sideBtn) {
      STATE.activeSideTab = sideBtn.getAttribute("data-side-tab");
      renderSideBreakdown(getActiveLedger());
      return;
    }

    var yrBtn = evt.target.closest("[data-yearly-mode]");
    if (yrBtn) {
      STATE.yearlyMode = yrBtn.getAttribute("data-yearly-mode") === "fy" ? "fy" : "calendar";
      renderYearlyPnlTab(getActiveLedger());
      return;
    }

    if (evt.target.id === "refreshBtn") {
      handleRefresh();
      return;
    }

    if (evt.target.id === "closeBannerBtn") {
      STATE.bannerDismissed = true;
      STATE.customBanner = null;
      renderBanner(getActiveLedger());
      return;
    }

    var sortTh = evt.target.closest("[data-sort]");
    if (sortTh) {
      var col = sortTh.getAttribute("data-sort");
      if (STATE.tradesFilter.sortBy === col) {
        STATE.tradesFilter.sortDir = STATE.tradesFilter.sortDir === "asc" ? "desc" : "asc";
      } else {
        STATE.tradesFilter.sortBy = col;
        STATE.tradesFilter.sortDir = "desc";
      }
      renderTradesTab(getActiveLedger());
      return;
    }

    var expandBtn = evt.target.closest("[data-expand-trade]");
    if (expandBtn) {
      var tid = expandBtn.getAttribute("data-expand-trade");
      STATE.tradesFilter.expandedTradeId = STATE.tradesFilter.expandedTradeId === tid ? null : tid;
      renderTradesTab(getActiveLedger());
      return;
    }

    if (evt.target.id === "exportCsvBtn") {
      var l = getActiveLedger();
      exportTradesCsv(getFilteredTrades(l), l ? l.id : "portfolio");
      return;
    }

    var sigPill = evt.target.closest("[data-sig-action]");
    if (sigPill) {
      STATE.signalsFilter.action = sigPill.getAttribute("data-sig-action");
      renderSignalsTab(getActiveLedger());
    }
  });

  document.addEventListener("input", function (evt) {
    if (evt.target.id === "tradeSearchInput") {
      STATE.tradesFilter.search = evt.target.value;
      var pos = evt.target.selectionStart;
      renderTradesTab(getActiveLedger());
      var newInput = document.getElementById("tradeSearchInput");
      if (newInput) {
        newInput.focus();
        newInput.setSelectionRange(pos, pos);
      }
      return;
    }
    if (evt.target.id === "sigSearchInput") {
      STATE.signalsFilter.search = evt.target.value;
      var sPos = evt.target.selectionStart;
      renderSignalsTab(getActiveLedger());
      var sNew = document.getElementById("sigSearchInput");
      if (sNew) {
        sNew.focus();
        sNew.setSelectionRange(sPos, sPos);
      }
      return;
    }
    if (evt.target.id === "watchSearchInput") {
      STATE.watchlistFilter.search = evt.target.value;
      var wPos = evt.target.selectionStart;
      renderWatchlistTab();
      var wNew = document.getElementById("watchSearchInput");
      if (wNew) {
        wNew.focus();
        wNew.setSelectionRange(wPos, wPos);
      }
    }
  });

  document.addEventListener("change", function (evt) {
    if (evt.target.id === "toggleBenchmark") {
      STATE.showBenchmark = evt.target.checked;
      renderEquityChart(getActiveLedger());
      return;
    }
    if (evt.target.id === "tradeReasonSelect") {
      STATE.tradesFilter.reason = evt.target.value;
      renderTradesTab(getActiveLedger());
      return;
    }
    if (evt.target.id === "tradeOutcomeSelect") {
      STATE.tradesFilter.outcome = evt.target.value;
      renderTradesTab(getActiveLedger());
      return;
    }
    if (evt.target.id === "sigDateSelect") {
      STATE.signalsFilter.date = evt.target.value;
      renderSignalsTab(getActiveLedger());
      return;
    }
    if (evt.target.id === "watchOnlyPassing") {
      STATE.watchlistFilter.onlyPassing = evt.target.checked;
      renderWatchlistTab();
    }
  });

  renderAll();
})();
