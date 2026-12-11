// serverRoomScript.js — Self-hosted, zero-dependency 3D isometric Server Room
// script served at GET /assets/server-room.js (CSP scriptSrc: 'self' compliant).
//
// Features:
// - Official Meeticulous mascots (Pal, Rupy, Ankur, Tara) patrolling generic
//   service domains (Database, Calendar API, Payments, Ledger & Payouts,
//   Messaging, Web App CDN, Security & Access, Core API & AI) without exposing
//   third-party vendor names.
// - Single center computer styled in Meeticulous brand tokens (Burgundy #960D32,
//   Rose #E0506F, Marigold #F6C35A) by default, shifting into the seated mascot's
//   color while they sit and type their report (one agent at a time).
// - Polls real /health (uptime) and /ready (DB reachability) every 30s.
// - Smooth obstacle avoidance, 360-degree directional 3D mascot orientation,
//   mobile-responsive scaling, and prefers-reduced-motion support.

const SERVER_ROOM_JS = `(function () {
  var canvas = document.getElementById('room');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var alertWrap = document.getElementById('alertWrap');
  var alertCard = document.getElementById('alertCard');
  var alertAvatar = document.getElementById('alertAvatar');
  var alertTitle = document.getElementById('alertTitle');
  var alertDesc = document.getElementById('alertDesc');
  var alertClose = document.getElementById('alertClose');

  var reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // Official Meeticulous Brand Tokens (design-system/BRAND_RULES.md)
  var MT = {
    maroon:     '#960D32',
    maroonDark: '#7A0A28',
    rose:       '#E0506F',
    pink:       '#FF9FB0',
    marigold:   '#F6C35A',
    cream:      '#FBF5F3',
    ink:        '#2B0A14'
  };

  // Live telemetry state (populated from /health and /ready)
  var live = {
    uptimeText: 'online',
    dbOk: true,
    commit: ''
  };

  function fmtUptime(sec) {
    var s = Math.max(0, Math.floor(Number(sec) || 0));
    var d = Math.floor(s / 86400);
    var h = Math.floor((s % 86400) / 3600);
    var m = Math.floor((s % 3600) / 60);
    if (d) return d + 'd ' + h + 'h';
    if (h) return h + 'h ' + m + 'm';
    return m + 'm';
  }

  function pollHealth() {
    if (document.hidden) return; // no DB-touching /ready polls from background tabs
    try {
      fetch('/health', { headers: { Accept: 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) {
          if (!data) return;
          if (typeof data.uptime === 'number') live.uptimeText = fmtUptime(data.uptime);
          if (data.commit) live.commit = String(data.commit).slice(0, 7);
        })
        .catch(function () {});

      fetch('/ready', { headers: { Accept: 'application/json' } })
        .then(function (r) { live.dbOk = r.ok; })
        .catch(function () { live.dbOk = false; });
    } catch (e) {}
  }

  var W = 0, H = 0, DPR = 1;
  var t = 0;
  var duckBounce = 0;

  var panX = 0, panY = 0, targetPanX = 0, targetPanY = 0;
  var zoom = 1.0, targetZoom = 1.0;
  var dragging = false, dStartX = 0, dStartY = 0, pStartX = 0, pStartY = 0, moved = 0;
  var hitTargets = [];

  // Single-agent lock for the one center computer
  var deskOccupantId = null;

  function getBaseScale() {
    var mobileBoost = W < 640 ? 1.15 : 1.0;
    return Math.min(W / 23.0, H / 13.5) * zoom * mobileBoost;
  }

  function iso(wx, wy, wz) {
    if (wz === undefined) wz = 0;
    var s = getBaseScale();
    var sx = W * 0.50 + panX + (wx - wy) * s * 0.866;
    var sy = H * 0.52 + panY + (wx + wy) * s * 0.46 - wz * s * 0.92;
    return { x: sx, y: sy, s: s, depth: wx + wy + wz * 0.001 };
  }

  function screenToIso(fx, fy) {
    var s = Math.min(W / 23.0, H / 13.5);
    var spreadX = W < 640 ? W * 0.46 : W * 0.415;
    var spreadY = H < 640 ? H * 0.36 : H * 0.375;
    var dx = fx * spreadX;
    var dy = fy * spreadY;
    var U = dx / (s * 0.866);
    var V = dy / (s * 0.46);
    return { x: (U + V) / 2, y: (V - U) / 2 };
  }

  var P = {};
  function computePerimeter() {
    P = {
      arcade:   screenToIso(-0.88, -0.66),
      duck:     screenToIso(-0.42, -0.78),
      db:       screenToIso( 0.02, -0.74),
      calendar: screenToIso( 0.46, -0.76),
      chai:     screenToIso( 0.98, -0.70),
      comms:    screenToIso(-0.86,  0.04),
      payments: screenToIso( 0.98, -0.14),
      vault:    screenToIso( 1.00,  0.40),
      security: screenToIso(-0.54,  0.90),
      cluster:  screenToIso( 0.34,  0.96),
      cat:      screenToIso( 1.04,  0.96)
    };
  }

  var INK = '#070a14';

  function drawIsoBox(x, y, z, dx, dy, dz, topC, leftC, rightC, strokeC, lw) {
    if (strokeC === undefined) strokeC = INK;
    if (lw === undefined) lw = 1.3;
    var p000 = iso(x, y, z);
    var p100 = iso(x + dx, y, z);
    var p110 = iso(x + dx, y + dy, z);
    var p010 = iso(x, y + dy, z);
    var p001 = iso(x, y, z + dz);
    var p101 = iso(x + dx, y, z + dz);
    var p111 = iso(x + dx, y + dy, z + dz);
    var p011 = iso(x, y + dy, z + dz);

    ctx.beginPath();
    ctx.moveTo(p010.x, p010.y); ctx.lineTo(p110.x, p110.y); ctx.lineTo(p111.x, p111.y); ctx.lineTo(p011.x, p011.y);
    ctx.closePath();
    ctx.fillStyle = leftC; ctx.fill();
    if (strokeC) { ctx.strokeStyle = strokeC; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }

    ctx.beginPath();
    ctx.moveTo(p100.x, p100.y); ctx.lineTo(p110.x, p110.y); ctx.lineTo(p111.x, p111.y); ctx.lineTo(p101.x, p101.y);
    ctx.closePath();
    ctx.fillStyle = rightC; ctx.fill();
    if (strokeC) { ctx.strokeStyle = strokeC; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }

    ctx.beginPath();
    ctx.moveTo(p001.x, p001.y); ctx.lineTo(p101.x, p101.y); ctx.lineTo(p111.x, p111.y); ctx.lineTo(p011.x, p011.y);
    ctx.closePath();
    ctx.fillStyle = topC; ctx.fill();
    if (strokeC) { ctx.strokeStyle = strokeC; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
  }

  function drawIsoCylinder(cx, cy, z0, r, h, bodyC, topC, sideHighlightC, alpha) {
    if (alpha === undefined) alpha = 1;
    var bot = iso(cx, cy, z0);
    var top = iso(cx, cy, z0 + h);
    var rx = r * bot.s * 0.866;
    var ry = r * bot.s * 0.46;

    ctx.save();
    ctx.globalAlpha = alpha;
    var g = ctx.createLinearGradient(bot.x - rx, 0, bot.x + rx, 0);
    g.addColorStop(0, bodyC);
    g.addColorStop(0.35, sideHighlightC || topC);
    g.addColorStop(1, bodyC);

    ctx.beginPath();
    ctx.ellipse(bot.x, bot.y, rx, ry, 0, 0, Math.PI);
    ctx.lineTo(top.x - rx, top.y);
    ctx.ellipse(top.x, top.y, rx, ry, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(top.x, top.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = topC; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.restore();
  }

  function drawLabelBadge(wx, wy, wz, title, sub, accentColor) {
    var p = iso(wx, wy, wz);
    ctx.save();
    ctx.font = 'bold 10.5px system-ui, -apple-system, sans-serif';
    var tw1 = ctx.measureText(title).width;
    ctx.font = '500 9px system-ui, -apple-system, sans-serif';
    var tw2 = ctx.measureText(sub).width;
    var bw = Math.max(tw1, tw2) + 26;
    var bh = 29;
    var bx = p.x - bw / 2;
    var by = p.y - bh / 2;

    ctx.fillStyle = 'rgba(13,18,34,0.92)';
    ctx.strokeStyle = 'rgba(148,163,184,0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 7); ctx.fill(); ctx.stroke();

    ctx.fillStyle = accentColor;
    ctx.beginPath(); ctx.arc(bx + 10.5, by + bh / 2, 4.3, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 10.5px system-ui, -apple-system, sans-serif';
    ctx.fillText(title, bx + 19, by + 12.5);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 9px system-ui, -apple-system, sans-serif';
    ctx.fillText(sub, bx + 19, by + 23.5);
    ctx.restore();
  }

  // Inline Mascot SVG Avatars (Pal, Rupy, Ankur, Tara)
  function mascotAvatarSvg(id) {
    if (id === 'pal') {
      return '<svg width="34" height="34" viewBox="0 0 40 40" fill="none">' +
        '<ellipse cx="6" cy="18" rx="4" ry="2.2" transform="rotate(-15 6 18)" fill="#FF6B8B"/>' +
        '<ellipse cx="5.5" cy="22" rx="4" ry="2.2" fill="#FF6B8B"/>' +
        '<ellipse cx="34" cy="18" rx="4" ry="2.2" transform="rotate(15 34 18)" fill="#FF6B8B"/>' +
        '<ellipse cx="34.5" cy="22" rx="4" ry="2.2" fill="#FF6B8B"/>' +
        '<ellipse cx="19" cy="7" rx="3" ry="4.5" transform="rotate(-15 19 7)" fill="#3B82F6"/>' +
        '<rect x="8" y="9" width="24" height="24" rx="11" fill="#3B82F6"/>' +
        '<rect x="12" y="14" width="16" height="12" rx="6" fill="#F7E7C6"/>' +
        '<ellipse cx="16.5" cy="19.5" rx="1.4" ry="2.3" fill="#1e1b2e"/>' +
        '<ellipse cx="23.5" cy="19.5" rx="1.4" ry="2.3" fill="#1e1b2e"/>' +
        '<path d="M18 22.5a2 2 0 0 0 4 0Z" fill="#1e1b2e"/></svg>';
    }
    if (id === 'rupy') {
      return '<svg width="34" height="34" viewBox="0 0 40 40" fill="none">' +
        '<circle cx="12" cy="11" r="5" fill="#F7E7C6"/><circle cx="12" cy="11" r="3" fill="#F97316"/>' +
        '<circle cx="28" cy="11" r="5" fill="#F7E7C6"/><circle cx="28" cy="11" r="3" fill="#F97316"/>' +
        '<rect x="8" y="10" width="24" height="23" rx="11" fill="#F97316"/>' +
        '<rect x="12" y="15" width="16" height="12" rx="6" fill="#F7E7C6"/>' +
        '<ellipse cx="16.5" cy="20.5" rx="1.4" ry="2.3" fill="#1e1b2e"/>' +
        '<ellipse cx="23.5" cy="20.5" rx="1.4" ry="2.3" fill="#1e1b2e"/>' +
        '<path d="M18 23.5a2 2 0 0 0 4 0Z" fill="#1e1b2e"/></svg>';
    }
    if (id === 'ankur') {
      return '<svg width="34" height="34" viewBox="0 0 40 40" fill="none">' +
        '<ellipse cx="16" cy="8" rx="5" ry="2.6" transform="rotate(-25 16 8)" fill="#22c55e"/>' +
        '<ellipse cx="24" cy="8.5" rx="4.2" ry="2.2" transform="rotate(25 24 8.5)" fill="#4ade80"/>' +
        '<rect x="8" y="10" width="24" height="23" rx="11" fill="#84CC16"/>' +
        '<rect x="12" y="15" width="16" height="12" rx="6" fill="#ECFCCB"/>' +
        '<ellipse cx="16.5" cy="20.5" rx="1.4" ry="2.3" fill="#1e1b2e"/>' +
        '<ellipse cx="23.5" cy="20.5" rx="1.4" ry="2.3" fill="#1e1b2e"/>' +
        '<path d="M18 23.5a2 2 0 0 0 4 0Z" fill="#1e1b2e"/></svg>';
    }
    return '<svg width="34" height="34" viewBox="0 0 40 40" fill="none">' +
      '<polygon points="20,5 25,14 35,16 28,24 29,34 20,29 11,34 12,24 5,16 15,14" fill="#9333EA" stroke="#9333EA" stroke-width="3" stroke-linejoin="round"/>' +
      '<rect x="12" y="15" width="16" height="11" rx="5.5" fill="#F7E7C6"/>' +
      '<circle cx="16.5" cy="20.5" r="3.6" stroke="#18181b" stroke-width="1.8"/>' +
      '<circle cx="23.5" cy="20.5" r="3.6" stroke="#18181b" stroke-width="1.8"/>' +
      '<line x1="20.1" y1="20.5" x2="19.9" y2="20.5" stroke="#18181b" stroke-width="1.8"/>' +
      '<ellipse cx="16.5" cy="20.5" rx="1.1" ry="1.8" fill="#1e1b2e"/>' +
      '<ellipse cx="23.5" cy="20.5" rx="1.1" ry="1.8" fill="#1e1b2e"/></svg>';
  }

  function showAlert(agent, title, desc) {
    if (!alertWrap || !alertCard) return;
    alertWrap.style.opacity = '1';
    alertWrap.style.pointerEvents = 'auto';
    alertAvatar.innerHTML = mascotAvatarSvg(agent.id);
    alertTitle.textContent = title;
    alertDesc.textContent = desc;
    alertCard.classList.remove('toast-enter');
    void alertCard.offsetWidth;
    alertCard.classList.add('toast-enter');
  }

  if (alertClose) {
    alertClose.addEventListener('click', function () {
      alertWrap.style.opacity = '0';
      alertWrap.style.pointerEvents = 'none';
    });
  }

  function drawEndlessFloor() {
    ctx.fillStyle = '#0b0f1e';
    ctx.fillRect(0, 0, W, H);

    var activeAgent = agents.find(function (a) { return a.id === deskOccupantId && a.state === 'reporting'; });
    var c0 = iso(0, 0, 0);
    var cg = ctx.createRadialGradient(c0.x, c0.y, 12, c0.x, c0.y, Math.min(W, H) * 0.34);
    if (activeAgent) {
      cg.addColorStop(0, activeAgent.color + '30');
      cg.addColorStop(0.5, activeAgent.color + '10');
    } else {
      cg.addColorStop(0, 'rgba(150, 13, 50, 0.24)');
      cg.addColorStop(0.5, 'rgba(224, 80, 111, 0.08)');
    }
    cg.addColorStop(1, 'rgba(11, 15, 30, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.ellipse(c0.x, c0.y, Math.min(W, H) * 0.38, Math.min(W, H) * 0.22, 0, 0, Math.PI * 2); ctx.fill();

    var G = 28;
    ctx.strokeStyle = 'rgba(148,163,184,0.065)';
    ctx.lineWidth = 1;
    for (var i = -G; i <= G; i++) {
      var a = iso(i, -G, 0), b = iso(i, G, 0);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      a = iso(-G, i, 0); b = iso(G, i, 0);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }

  function registerServerHit(key, ownerId) {
    var p = iso(P[key].x, P[key].y, 1.0);
    hitTargets.push({ type: 'server', key: key, ownerId: ownerId, x: p.x, y: p.y, rad: Math.max(30, p.s * 1.35) });
  }

  function drawArcadeCabinet() {
    var x = P.arcade.x - 0.7, y = P.arcade.y - 0.6;
    drawIsoBox(x, y, 0, 1.4, 1.15, 1.1, '#ec4899', '#be185d', '#831843');
    drawIsoBox(x, y, 1.1, 1.3, 0.85, 1.35, '#a855f7', '#db2777', '#701a75');
    var s0 = iso(x + 0.14, y + 0.86, 1.28), s1 = iso(x + 1.16, y + 0.86, 1.28),
        s2 = iso(x + 1.16, y + 0.86, 2.12), s3 = iso(x + 0.14, y + 0.86, 2.12);
    ctx.beginPath(); ctx.moveTo(s0.x, s0.y); ctx.lineTo(s1.x, s1.y); ctx.lineTo(s2.x, s2.y); ctx.lineTo(s3.x, s3.y); ctx.closePath();
    ctx.fillStyle = '#090d1a'; ctx.fill(); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.4; ctx.stroke();
    var invP = iso(x + 0.64 + Math.sin(t * 4) * 0.24, y + 0.87, 1.72 + Math.cos(t * 5) * 0.1);
    ctx.fillStyle = '#4ade80'; ctx.fillRect(invP.x - 4, invP.y - 3, 8, 6);
    var joy = iso(x + 0.44, y + 1.0, 1.2);
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(joy.x, joy.y, 3.6, 0, Math.PI * 2); ctx.fill();
    drawLabelBadge(P.arcade.x, P.arcade.y, 2.95, 'Web App & CDN', 'Frontend · Edge Network', '#ec4899');
    registerServerHit('arcade', 'ankur');
  }

  function drawRubberDuckPedestal() {
    var cx = P.duck.x, cy = P.duck.y;
    drawIsoCylinder(cx, cy, 0, 0.9, 0.52, '#1e293b', '#475569', '#334155');
    var dp = iso(cx, cy, 0.88 + Math.abs(Math.sin(t * 2.5 + duckBounce * 6)) * (0.08 + duckBounce * 0.35));
    var r = dp.s * 0.5;
    ctx.save(); ctx.translate(dp.x, dp.y);
    ctx.fillStyle = '#facc15'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(0, r * 0.25, r * 0.85, r * 0.55, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.38, r * 0.48, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f97316';
    ctx.beginPath(); ctx.ellipse(-r * 0.72, -r * 0.32, r * 0.26, r * 0.13, -0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#09090b';
    ctx.fillRect(-r * 0.62, -r * 0.55, r * 0.28, r * 0.16);
    ctx.fillRect(-r * 0.28, -r * 0.55, r * 0.28, r * 0.16);
    ctx.fillRect(-r * 0.36, -r * 0.51, r * 0.12, r * 0.05);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-r * 0.56, -r * 0.52, r * 0.07, r * 0.05);
    ctx.fillRect(-r * 0.22, -r * 0.52, r * 0.07, r * 0.05);
    ctx.restore();
    drawLabelBadge(cx, cy, 2.25, 'Chief Debugger', 'Quack-Driven Dev', '#facc15');
    registerServerHit('duck', 'pal');
  }

  function drawDatabaseCorner() {
    var bx = P.db.x - 1.15, by = P.db.y - 0.95;
    drawIsoBox(bx, by, 0, 2.3, 1.9, 0.26, '#1e293b', '#0f172a', '#152036');
    drawIsoBox(bx + 0.3, by + 0.3, 0.26, 1.7, 1.35, 0.44, '#334155', '#1e293b', '#0f172a');
    var dbBody = live.dbOk ? '#1d4ed8' : '#b91c1c';
    var dbTop  = live.dbOk ? '#60a5fa' : '#f87171';
    var dbHi   = live.dbOk ? '#3b82f6' : '#ef4444';
    drawIsoCylinder(P.db.x, P.db.y, 0.7, 0.68, 1.4, dbBody, dbTop, dbHi);
    [1.16, 1.62].forEach(function (h) {
      var p = iso(P.db.x, P.db.y, h);
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 0.68 * p.s * 0.866, 0.68 * p.s * 0.46, 0, 0, Math.PI);
      ctx.strokeStyle = live.dbOk ? '#93c5fd' : '#fecaca'; ctx.lineWidth = 1.5; ctx.stroke();
    });
    var cp = iso(P.db.x, P.db.y, 2.7 + Math.sin(t * 2.5) * 0.09);
    ctx.save(); ctx.translate(cp.x, cp.y);
    ctx.fillStyle = '#e0f2fe'; ctx.strokeStyle = live.dbOk ? '#38bdf8' : '#ef4444'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(-10, 2, 9, 0, Math.PI * 2); ctx.arc(0, -4, 12, 0, Math.PI * 2); ctx.arc(11, 2, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = live.dbOk ? '#0284c7' : '#dc2626'; ctx.font = 'bold 10.5px monospace'; ctx.textAlign = 'center'; ctx.fillText(live.dbOk ? '↑↓' : '!', 0, 4);
    ctx.restore();
    drawLabelBadge(P.db.x, P.db.y, 3.55, 'Database Cluster', live.dbOk ? 'Primary DB · Auth · SG-1' : 'Reconnecting...', live.dbOk ? '#3B82F6' : '#ef4444');
    registerServerHit('db', 'pal');
  }

  function drawCalendarPillar() {
    var x = P.calendar.x - 0.8, y = P.calendar.y - 0.48;
    drawIsoBox(x, y, 0, 1.6, 0.95, 1.85, '#1e3a8a', '#1d4ed8', '#172554');
    for (var r = 0; r < 3; r++) {
      for (var c = 0; c < 3; c++) {
        var sp = iso(x + 0.28 + c * 0.44, y + 0.97, 0.42 + r * 0.44);
        var lit = ((r * 3 + c) % 2 === 0);
        ctx.fillStyle = lit ? MT.marigold : '#0f172a';
        ctx.fillRect(sp.x - 5, sp.y - 4.5, 10, 8.5);
      }
    }
    var hp = iso(P.calendar.x, P.calendar.y, 2.25 + Math.sin(t * 2.5) * 0.08);
    ctx.fillStyle = MT.maroon; ctx.beginPath(); ctx.roundRect(hp.x - 16, hp.y - 9, 32, 18, 5); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 9.5px monospace'; ctx.textAlign = 'center';
    ctx.fillText('CAL', hp.x, hp.y + 3.5); ctx.textAlign = 'left';
    drawLabelBadge(P.calendar.x, P.calendar.y, 2.95, 'Calendar API', 'Sync · Availability Slots', '#60a5fa');
    registerServerHit('calendar', 'pal');
  }

  function drawChaiCart() {
    var x = P.chai.x - 1.1, y = P.chai.y - 0.62;
    drawIsoBox(x, y, 0, 2.2, 1.25, 0.9, '#78350f', '#451a03', '#291002');
    drawIsoBox(x + 0.08, y + 0.08, 0.9, 0.12, 0.12, 1.32, '#94a3b8', '#475569', '#334155');
    drawIsoBox(x + 2.0,  y + 0.08, 0.9, 0.12, 0.12, 1.32, '#94a3b8', '#475569', '#334155');
    drawIsoBox(x - 0.1,  y - 0.05, 2.18, 2.4, 1.35, 0.22, MT.maroon, MT.rose, MT.maroonDark);
    drawIsoBox(x + 0.35, y + 0.3, 0.9, 0.65, 0.55, 0.6, MT.rose, MT.maroon, MT.maroonDark);
    drawIsoCylinder(x + 1.55, y + 0.6, 0.9, 0.28, 0.42, '#d97706', MT.marigold, '#f59e0b');
    for (var i = 0; i < 2; i++) {
      var sp = iso(x + 1.55, y + 0.6, 1.4 + ((t * 0.8 + i * 0.5) % 0.7));
      ctx.beginPath(); ctx.arc(sp.x + Math.sin(t * 4 + i * 3) * 4, sp.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fill();
    }
    drawLabelBadge(P.chai.x, P.chai.y, 3.0, 'Chai & Espresso', '24/7 Uptime Fuel', MT.marigold);
    registerServerHit('chai', 'rupy');
  }

  function drawEdgeCommsCorner() {
    var bx = P.comms.x - 1.2, by = P.comms.y - 1.5;
    drawIsoBox(bx, by, 0, 2.4, 3.0, 0.26, '#22c55e', '#15803d', '#166534');
    drawIsoBox(bx + 0.3, by + 0.4, 0.26, 1.05, 0.95, 1.75, '#334155', '#1e293b', '#0f172a');
    drawIsoBox(bx + 1.5, by + 1.1, 0.26, 0.95, 0.95, 1.4,  '#334155', '#1e293b', '#0f172a');
    drawIsoBox(bx + 0.4, by + 1.6, 0.26, 0.95, 1.15, 1.5,  '#334155', '#1e293b', '#0f172a');
    for (var r = 0; r < 5; r++) {
      var p1 = iso(bx + 0.5, by + 2.77, 0.5 + r * 0.23), p2 = iso(bx + 1.2, by + 2.77, 0.5 + r * 0.23);
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = Math.sin(t * 7 + r) > -0.2 ? '#4ade80' : '#14532d'; ctx.lineWidth = 2.2; ctx.stroke();
    }
    var dp = iso(bx + 0.85, by + 0.85, 2.4);
    ctx.save(); ctx.translate(dp.x, dp.y); ctx.rotate(Math.sin(t * 1.1) * 0.22 - 0.35);
    ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(0, 0, 19, 9.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.ellipse(0, 2, 13, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -14); ctx.stroke();
    ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.arc(0, -15, 3, 0, Math.PI * 2); ctx.fill();
    var sp = (t * 1.2) % 1;
    ctx.strokeStyle = 'rgba(74,222,128,' + (1 - sp).toFixed(2) + ')'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -15, 5 + sp * 19, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.restore();

    var gp = iso(bx + 2.0, by + 1.58, 1.66);
    ctx.save(); ctx.translate(gp.x, gp.y);
    ctx.fillStyle = 'rgba(34,197,94,0.32)'; ctx.strokeStyle = '#86efac'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, 19, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, 8.5, 19, 0, Math.PI, 0); ctx.moveTo(-17, -7); ctx.lineTo(17, -7); ctx.stroke();
    ctx.restore();
    drawLabelBadge(P.comms.x, P.comms.y, 3.2, 'Email & Messaging', 'Mail · Chat · Reminders', '#84CC16');
    registerServerHit('comms', 'ankur');
  }

  function drawPaymentsTurbine() {
    var bx = P.payments.x - 1.1, by = P.payments.y - 0.75;
    drawIsoBox(bx, by, 0, 2.2, 1.5, 0.26, '#f97316', '#9a3412', '#7c2d12');
    for (var i = 0; i < 4; i++) {
      drawIsoBox(bx + 0.18 + i * 0.46, by + 0.22, 0.26, 0.34, 1.05, 1.05, MT.marigold, '#f97316', '#9a3412');
    }
    drawLabelBadge(P.payments.x, P.payments.y, 2.15, 'Payments Server', 'Checkout · Webhooks · KYC', '#F97316');
    registerServerHit('payments', 'rupy');
  }

  function drawPayoutVault() {
    var vx = P.vault.x, vy = P.vault.y;
    drawIsoCylinder(vx, vy, 0, 0.82, 0.24, '#475569', '#94a3b8', '#64748b');
    var bob1 = Math.sin(t * 2.4) * 0.14, bob2 = Math.cos(t * 2.1) * 0.13;
    drawIsoBox(vx - 0.3, vy - 0.3, 0.42 + bob2, 0.54, 0.54, 0.54, MT.marigold, '#f59e0b', '#b45309');
    drawIsoBox(vx - 0.18, vy - 0.15, 1.32 + bob1, 0.52, 0.52, 0.52, MT.marigold, '#f97316', '#c2410c');
    drawIsoCylinder(vx, vy, 0.24, 0.75, 2.15, 'rgba(251,146,60,0.16)', 'rgba(246,195,90,0.28)', 'rgba(255,255,255,0.22)', 0.55);
    drawLabelBadge(vx, vy, 3.05, 'Ledger & Payouts', 'Settlements · Accounting', MT.marigold);
    registerServerHit('vault', 'rupy');
  }

  function drawServerCatRack() {
    var x = P.cat.x - 0.7, y = P.cat.y - 0.65;
    drawIsoBox(x, y, 0, 1.4, 1.3, 1.5, '#334155', '#1e293b', '#0f172a');
    for (var i = 0; i < 4; i++) {
      var lp = iso(x + 0.22 + i * 0.26, y + 1.32, 0.5);
      ctx.fillStyle = MT.marigold; ctx.fillRect(lp.x, lp.y, 4, 4);
    }
    var cp = iso(P.cat.x, P.cat.y, 1.66);
    var breath = Math.sin(t * 2.2) * 1.4;
    ctx.save(); ctx.translate(cp.x, cp.y);
    ctx.fillStyle = '#fb923c'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(0, 2, 16 + breath * 0.4, 10 - breath * 0.3, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(-10, -2, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-15, -7); ctx.lineTo(-17, -14); ctx.lineTo(-10, -9); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-7, -8); ctx.lineTo(-4, -14); ctx.lineTo(-3, -7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(-12, -2, 2, 0, Math.PI); ctx.stroke();
    var zy = -14 - ((t * 14) % 18);
    ctx.fillStyle = 'rgba(148,163,184,' + (1 - ((t * 14) % 18) / 18).toFixed(2) + ')';
    ctx.font = 'bold 10px monospace'; ctx.fillText('zZz', 8, zy);
    ctx.restore();
    drawLabelBadge(P.cat.x, P.cat.y, 2.65, 'Purr-sistent Cache', 'Memory · Do Not Disturb', '#fb923c');
    registerServerHit('cat', 'rupy');
  }

  function drawSecurityCorner() {
    var bx = P.security.x - 0.95, by = P.security.y - 0.55;
    drawIsoBox(bx, by, 0, 0.9, 0.85, 1.9, '#334155', '#1e293b', '#0f172a');
    drawIsoBox(bx + 1.0, by + 0.25, 0, 0.9, 0.85, 1.6, '#334155', '#1e293b', '#0f172a');
    var sp = iso(bx + 0.5, by + 1.1, 1.25);
    ctx.save(); ctx.translate(sp.x, sp.y);
    ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(18, -14); ctx.lineTo(15, 6); ctx.lineTo(0, 20); ctx.lineTo(-15, 6); ctx.lineTo(-18, -14); ctx.closePath();
    ctx.fillStyle = '#0ea5e9'; ctx.fill(); ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(-5.5, -2, 11, 9, 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -3, 3.8, Math.PI, 0); ctx.stroke();
    ctx.restore();
    drawLabelBadge(P.security.x, P.security.y, 2.6, 'Security & Access', 'WAF · Firewall · IP Guard', '#38bdf8');
    registerServerHit('security', 'tara');
  }

  function drawClusterCorner() {
    var bx = P.cluster.x - 1.6, by = P.cluster.y - 1.25;
    drawIsoBox(bx, by, 0, 3.2, 2.5, 0.26, '#9333ea', '#6b21a8', '#581c87');
    drawIsoBox(bx + 0.35, by + 0.2, 0.26, 0.82, 0.82, 2.2, '#a855f7', '#4c1d95', '#2e1065');
    drawIsoBox(bx + 1.28, by + 0.2, 0.26, 0.82, 0.82, 1.8, '#a855f7', '#4c1d95', '#2e1065');
    drawIsoBox(bx + 2.2,  by + 0.3, 0.26, 0.76, 0.76, 1.35, '#a855f7', '#4c1d95', '#2e1065');
    for (var i = 0; i < 5; i++) {
      var lp = iso(bx + 0.55, by + 1.04, 0.6 + i * 0.3);
      ctx.fillStyle = Math.sin(t * 8 + i) > 0 ? '#37d67a' : '#38bdf8';
      ctx.fillRect(lp.x, lp.y, 11, 2.4);
    }
    drawIsoCylinder(bx + 1.5, by + 2.0, 0.26, 0.56, 0.4, '#1d4ed8', '#60a5fa', '#3b82f6');
    drawLabelBadge(P.cluster.x, P.cluster.y, 2.95, 'Core API & AI', 'Analytics · Logs · Search', '#a855f7');
    registerServerHit('cluster', 'tara');
  }

  // Single center computer: Meeticulous brand by default -> seated agent's color!
  var SEAT_POS = { x: 0.0, y: 1.15 };

  function drawSingleCenterDesk() {
    var activeAgent = agents.find(function (a) { return a.id === deskOccupantId && a.state === 'reporting'; });

    var screenFill   = activeAgent ? activeAgent.color  : MT.maroon;
    var screenBezel  = activeAgent ? activeAgent.accent : MT.rose;
    var screenTop    = activeAgent ? activeAgent.shade  : MT.maroonDark;
    var barPrimary   = activeAgent ? '#ffffff'          : MT.marigold;
    var barSecondary = activeAgent ? activeAgent.accent : MT.pink;
    var rugRing      = activeAgent ? activeAgent.color  : MT.rose;
    var keyTop       = activeAgent ? activeAgent.color  : MT.rose;
    var keyLeft      = activeAgent ? activeAgent.shade  : MT.maroon;
    var mouseTop     = activeAgent ? activeAgent.accent : MT.marigold;

    var c = iso(0, 0.2, 0.01);
    ctx.beginPath(); ctx.ellipse(c.x, c.y, c.s * 2.15, c.s * 1.18, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(43, 10, 20, 0.55)';
    ctx.strokeStyle = rugRing;
    ctx.lineWidth = activeAgent ? 1.9 : 1.4;
    ctx.fill(); ctx.stroke();

    [[-0.85, -0.5], [0.72, -0.5], [-0.85, 0.42], [0.72, 0.42]].forEach(function (leg) {
      drawIsoBox(leg[0], leg[1], 0, 0.14, 0.14, 0.72, MT.maroonDark, '#3d0d1b', MT.ink);
    });
    drawIsoBox(-0.98, -0.62, 0.72, 1.96, 1.24, 0.15, '#3a1421', MT.maroonDark, MT.ink, activeAgent ? activeAgent.color : MT.rose, 1.2);

    drawIsoBox(-0.14, -0.26, 0.87, 0.28, 0.18, 0.22, screenTop, '#2b0a14', '#1a060c');
    drawIsoBox(-0.56, -0.32, 1.05, 1.12, 0.14, 0.78, screenTop, screenFill, '#200810', screenBezel, 1.7);

    for (var b = 0; b < 5; b++) {
      var bh = 0.12 + 0.24 * Math.abs(Math.sin(t * (activeAgent ? 8 : 2.6) + b * 1.1));
      var b1 = iso(-0.42 + b * 0.2, -0.17, 1.18);
      var b2 = iso(-0.42 + b * 0.2, -0.17, 1.18 + bh);
      ctx.beginPath(); ctx.moveTo(b1.x, b1.y); ctx.lineTo(b2.x, b2.y);
      ctx.strokeStyle = b % 2 === 0 ? barPrimary : barSecondary;
      ctx.lineWidth = 3.0; ctx.stroke();
    }

    drawIsoBox(-0.36, 0.16, 0.87, 0.68, 0.26, 0.05, keyTop, keyLeft, MT.ink);
    drawIsoBox( 0.44, 0.22, 0.87, 0.16, 0.20, 0.05, mouseTop, '#94a3b8', '#475569');
    drawIsoCylinder(-0.68, 0.2, 0.87, 0.11, 0.18, MT.maroonDark, MT.marigold, MT.rose);
  }

  function drawSingleChair() {
    var activeAgent = agents.find(function (a) { return a.id === deskOccupantId && a.state === 'reporting'; });
    var seatTop = activeAgent ? activeAgent.color : MT.marigold;
    var seatBody = activeAgent ? activeAgent.shade : MT.maroonDark;
    drawIsoCylinder(SEAT_POS.x, SEAT_POS.y, 0.04, 0.3, 0.1, '#2b0a14', MT.maroonDark, MT.maroon);
    drawIsoCylinder(SEAT_POS.x, SEAT_POS.y, 0.14, 0.08, 0.25, '#1a060c', MT.maroonDark, MT.maroon);
    drawIsoCylinder(SEAT_POS.x, SEAT_POS.y, 0.39, 0.36, 0.12, seatBody, seatTop, MT.rose);
  }

  // 4 Official Meeticulous Mascots mapped to generic service domains
  var agents = [
    {
      id: 'pal', name: 'Pal', color: '#3B82F6', shade: '#1D4ED8', face: '#F7E7C6', accent: '#FF6B8B',
      stops: [
        {
          key: 'db', ox: 0.2, oy: 1.95, inspectText: 'Checking database',
          alertTitle: function () { return live.dbOk ? 'Pal checked Database' : 'Pal flagged Database'; },
          reportText: function () { return live.dbOk ? 'Primary DB ready · Auth & bookings healthy' : 'Database readiness check degraded'; }
        },
        {
          key: 'calendar', ox: -0.2, oy: 1.65, inspectText: 'Syncing calendar',
          alertTitle: function () { return 'Pal synced Calendar API'; },
          reportText: function () { return 'OAuth tokens fresh · Availability slots synced'; }
        },
        {
          key: 'duck', ox: 0.55, oy: 1.45, inspectText: 'Rubber ducking',
          alertTitle: function () { return 'Pal consulted Chief Debugger'; },
          reportText: function () { return 'Booking holds & auto-complete jobs clean'; }
        }
      ],
      x: 0, y: 1.15, state: 'reporting', timer: 3.2, stopIdx: 0,
      walk: 0, jump: 0, dirX: 0.28, dirY: -0.96, targetDirX: 0.28, targetDirY: -0.96, expr: 'happy', bubble: 'Writing report'
    },
    {
      id: 'rupy', name: 'Rupy', color: '#F97316', shade: '#C2410C', face: '#F7E7C6', accent: '#FED7AA',
      stops: [
        {
          key: 'payments', ox: -1.9, oy: 0.75, inspectText: 'Checking payments',
          alertTitle: function () { return 'Rupy checked Payments Server'; },
          reportText: function () { return 'Payment webhooks 200 OK · Signatures valid'; }
        },
        {
          key: 'vault', ox: -1.6, oy: 0.35, inspectText: 'Auditing ledger',
          alertTitle: function () { return 'Rupy reconciled Payouts'; },
          reportText: function () { return 'Ledger balanced · Revenue sync ready'; }
        },
        {
          key: 'chai', ox: -0.65, oy: 1.85, inspectText: 'Grabbing chai',
          alertTitle: function () { return 'Rupy checked Settlements'; },
          reportText: function () { return 'Host payouts on schedule · Chai refilled'; }
        },
        {
          key: 'cat', ox: -1.6, oy: 0.35, inspectText: 'Checking cache cat',
          alertTitle: function () { return 'Rupy checked Cache'; },
          reportText: function () { return 'Purr-sistent cache warm · Zero failed mandates'; }
        }
      ],
      x: 4, y: -2, state: 'to_corner', timer: 0, stopIdx: 0,
      walk: 0, jump: 0, dirX: -0.6, dirY: 0.8, targetDirX: -0.6, targetDirY: 0.8, expr: 'excited', bubble: 'Checking payments'
    },
    {
      id: 'ankur', name: 'Ankur', color: '#84CC16', shade: '#4D7C0F', face: '#ECFCCB', accent: '#22C55E',
      stops: [
        {
          key: 'comms', ox: 2.15, oy: 0.35, inspectText: 'Checking mail server',
          alertTitle: function () { return 'Ankur checked Email Server'; },
          reportText: function () { return 'Email, campaign & chat queues clear · 0 bounces'; }
        },
        {
          key: 'arcade', ox: 1.55, oy: 0.85, inspectText: 'Checking edge CDN',
          alertTitle: function () { return 'Ankur verified Web App CDN'; },
          reportText: function () { return 'Frontend edge live · Lead hooks & community online'; }
        }
      ],
      x: -4, y: 2, state: 'to_corner', timer: 0, stopIdx: 0,
      walk: 0, jump: 0, dirX: 0.7, dirY: 0.7, targetDirX: 0.7, targetDirY: 0.7, expr: 'happy', bubble: 'Checking mail server'
    },
    {
      id: 'tara', name: 'Tara', color: '#9333EA', shade: '#6B21A8', face: '#F7E7C6', accent: '#D8B4FE',
      stops: [
        {
          key: 'security', ox: 0.85, oy: -1.55, inspectText: 'Checking firewall',
          alertTitle: function () { return 'Tara audited Security'; },
          reportText: function () { return 'WAF, CSP headers & IP Guard active'; }
        },
        {
          key: 'cluster', ox: -1.55, oy: -1.75, inspectText: 'Checking core API',
          alertTitle: function () { return 'Tara checked Core API & AI'; },
          reportText: function () {
            var up = live.uptimeText && live.uptimeText !== 'online' ? 'up ' + live.uptimeText : 'SG-1 online';
            return 'API ' + up + ' · Analytics, error logs & AI assistant ok';
          }
        }
      ],
      x: 1, y: 4, state: 'to_corner', timer: 0, stopIdx: 0,
      walk: 0, jump: 0, dirX: -0.7, dirY: -0.7, targetDirX: -0.7, targetDirY: -0.7, expr: 'thinking', bubble: 'Checking firewall'
    }
  ];

  deskOccupantId = 'pal';

  function getStopPos(stop) {
    var anchor = P[stop.key] || { x: 0, y: 0 };
    return { x: anchor.x + stop.ox, y: anchor.y + stop.oy };
  }

  function setFacingFromDelta(a, dx, dy) {
    var sx = (dx - dy) * 0.866;
    var sy = (dx + dy) * 0.46;
    var len = Math.hypot(sx, sy);
    if (len > 0.001) {
      a.targetDirX = sx / len;
      a.targetDirY = sy / len;
    }
  }

  function drawMascot(a) {
    var sitting = a.state === 'reporting';
    var walking = a.state === 'to_corner' || a.state === 'to_desk';
    var zLift = sitting
      ? 0.44 + Math.sin(t * 14) * 0.025
      : (a.state === 'inspecting' ? Math.sin(t * 3.5) * 0.05 : Math.abs(Math.sin(a.walk)) * 0.17) + a.jump;
    var baseP = iso(a.x, a.y, 0);
    var bodyP = iso(a.x, a.y, zLift + 0.58);
    var r = Math.max(15, Math.min(24, bodyP.s * 0.45));

    var dx = a.dirX, dy = a.dirY;
    var showBack = dy < -0.18;
    var lean = walking ? dx * 0.09 : 0;

    if (!sitting) {
      ctx.beginPath(); ctx.ellipse(baseP.x, baseP.y, r * 0.88, r * 0.38, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
    }

    ctx.save();
    ctx.translate(bodyP.x, bodyP.y);
    ctx.rotate(lean);

    function drawRupiTail() {
      var wag = Math.sin(t * (sitting ? 8 : 6) + a.walk) * 0.22;
      ctx.save();
      if (showBack) {
        ctx.translate(-dx * r * 0.28, r * 0.42);
        ctx.rotate(wag * 1.15 - dx * 0.3);
        ctx.fillStyle = a.color; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(0, r * 0.16, r * 0.32, r * 0.48, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-r * 0.24, r * 0.08); ctx.lineTo(r * 0.24, r * 0.08);
        ctx.moveTo(-r * 0.22, r * 0.30); ctx.lineTo(r * 0.22, r * 0.30);
        ctx.stroke();
      } else {
        var side = dx >= 0 ? -1 : 1;
        ctx.translate(side * r * 0.78, r * 0.34);
        ctx.rotate(side * (0.42 + wag));
        ctx.fillStyle = a.color; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(side * r * 0.4, 0, r * 0.48, r * 0.24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(side * r * 0.32, -r * 0.18); ctx.lineTo(side * r * 0.32, r * 0.18);
        ctx.moveTo(side * r * 0.54, -r * 0.16); ctx.lineTo(side * r * 0.54, r * 0.16);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (a.id === 'pal') {
      ctx.fillStyle = a.accent;
      var sideScale = Math.max(0.35, Math.abs(dy));
      [-1, 1].forEach(function (side) {
        var xOff = side * r * (0.86 * sideScale + 0.12) - dx * r * 0.15;
        [-0.32, 0, 0.32].forEach(function (ang) {
          ctx.save(); ctx.translate(xOff, ang * r * 0.52); ctx.rotate(side * ang * 0.9);
          ctx.beginPath(); ctx.ellipse(side * r * 0.22 * sideScale, 0, r * 0.26 * (0.55 + 0.45 * sideScale), r * 0.11, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        });
      });
      ctx.fillStyle = a.color;
      ctx.beginPath(); ctx.ellipse(-dx * r * 0.15, -r * 1.0, r * 0.17, r * 0.24, -0.35 + dx * 0.3, 0, Math.PI * 2); ctx.fill();
    } else if (a.id === 'rupy') {
      if (!showBack) drawRupiTail();
      [-1, 1].forEach(function (side) {
        var ex = side * r * (0.58 * Math.max(0.45, Math.abs(dy))) + dx * r * 0.12;
        ctx.fillStyle = showBack ? a.color : '#F7E7C6';
        ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(ex, -r * 0.72, r * 0.32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (!showBack) {
          ctx.fillStyle = a.color;
          ctx.beginPath(); ctx.arc(ex + dx * r * 0.04, -r * 0.70, r * 0.19, 0, Math.PI * 2); ctx.fill();
        }
      });
    } else if (a.id === 'ankur') {
      ctx.save(); ctx.translate(0, -r * 0.9); ctx.rotate(Math.sin(t * 4.5 + a.walk) * 0.12 + dx * 0.15);
      ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.2, r * 0.32, r * 0.16, -0.55, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.ellipse(r * 0.26, -r * 0.16, r * 0.26, r * 0.14, 0.55, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    var typeL = sitting ? Math.sin(t * 24) * 3 : 0;
    var typeR = sitting ? Math.cos(t * 24) * 3 : 0;
    if (showBack) {
      ctx.fillStyle = a.shade;
      ctx.beginPath();
      ctx.ellipse(-r * 0.86, r * 0.04 + typeL, r * 0.24, r * 0.15, -0.45, 0, Math.PI * 2);
      ctx.ellipse( r * 0.86, r * 0.04 + typeR, r * 0.24, r * 0.15,  0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    var stride = walking ? Math.sin(a.walk) * 4.5 : 0;
    ctx.fillStyle = a.shade;
    ctx.beginPath();
    if (sitting) {
      ctx.ellipse(-r * 0.34, r * 0.78, r * 0.23, r * 0.15, 0, 0, Math.PI * 2);
      ctx.ellipse( r * 0.34, r * 0.78, r * 0.23, r * 0.15, 0, 0, Math.PI * 2);
    } else {
      var footSpread = 0.34 * Math.max(0.45, Math.abs(dy)) + 0.08;
      ctx.roundRect(-r * footSpread - r * 0.2 + stride * dx * 0.4, r * 0.64 + stride * 0.45, r * 0.4, r * 0.34, r * 0.16);
      ctx.roundRect( r * footSpread - r * 0.2 - stride * dx * 0.4, r * 0.64 - stride * 0.45, r * 0.4, r * 0.34, r * 0.16);
    }
    ctx.fill();

    var lightShiftX = showBack ? 0 : -r * 0.25 - dx * r * 0.12;
    var bg = ctx.createRadialGradient(lightShiftX, -r * 0.35, r * 0.1, 0, 0, r * 1.18);
    bg.addColorStop(0, a.color);
    bg.addColorStop(1, a.shade);
    ctx.fillStyle = bg;
    if (a.id === 'tara') {
      ctx.beginPath();
      for (var i = 0; i < 10; i++) {
        var rad = i % 2 === 0 ? r * 1.12 : r * 0.8;
        var ang = (i * Math.PI / 5) - Math.PI / 2;
        var sx = Math.cos(ang) * rad, sy = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      }
      ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = a.color; ctx.stroke(); ctx.fill();
    } else {
      ctx.beginPath(); ctx.roundRect(-r * 0.92, -r * 0.88, r * 1.84, r * 1.72, r * 0.82); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
    }

    if (showBack) {
      if (a.id === 'rupy') {
        drawRupiTail();
      } else if (a.id === 'ankur') {
        ctx.fillStyle = '#4d7c0f';
        ctx.beginPath(); ctx.arc(-r * 0.32, r * 0.12, r * 0.18, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc( r * 0.24, -r * 0.18, r * 0.13, 0, Math.PI * 2); ctx.fill();
      } else if (a.id === 'tara') {
        ctx.fillStyle = a.accent;
        ctx.beginPath(); ctx.arc(0, -r * 0.45, r * 0.12, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-r * 0.28, r * 0.1, r * 0.08, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#18181b'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-r * 0.82, -r * 0.04); ctx.lineTo(-r * 0.56, -r * 0.04);
        ctx.moveTo(r * 0.82, -r * 0.04); ctx.lineTo(r * 0.56, -r * 0.04); ctx.stroke();
      } else if (a.id === 'pal') {
        ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, -r * 0.1, r * 0.58, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      }
    } else {
      var faceShift = dx * r * 0.38;
      var faceW = r * 1.24 * (0.62 + 0.38 * Math.max(0, dy));
      ctx.fillStyle = a.face;
      ctx.beginPath(); ctx.roundRect(faceShift - faceW / 2, -r * 0.42, faceW, r * 0.88, r * 0.42); ctx.fill();

      var eyeY = -r * 0.04;
      var eyeSpread = r * 0.25 * (0.55 + 0.45 * Math.max(0, dy));
      var eyeCX = faceShift + dx * r * 0.08;
      ctx.fillStyle = '#1e1b2e'; ctx.strokeStyle = '#1e1b2e'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
      if (a.expr === 'excited') {
        [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.arc(eyeCX + s * eyeSpread, eyeY + 2, r * 0.11, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); });
      } else {
        ctx.beginPath(); ctx.ellipse(eyeCX - eyeSpread, eyeY, r * 0.08, r * 0.14, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(eyeCX + eyeSpread, eyeY, r * 0.08, r * 0.14, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#1e1b2e'; ctx.beginPath(); ctx.arc(eyeCX, r * 0.14, r * 0.11, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(eyeCX, r * 0.21, r * 0.06, Math.PI, Math.PI * 2); ctx.fill();

      if (a.id === 'tara') {
        ctx.strokeStyle = '#18181b'; ctx.lineWidth = 2;
        var gr = r * 0.23 * (0.7 + 0.3 * Math.max(0, dy));
        ctx.beginPath(); ctx.arc(eyeCX - eyeSpread, eyeY, gr, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(eyeCX + eyeSpread, eyeY, gr, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(eyeCX - eyeSpread + gr, eyeY); ctx.lineTo(eyeCX + eyeSpread - gr, eyeY); ctx.stroke();
      }

      var armSwing = walking ? Math.sin(a.walk) * 3 : 0;
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.ellipse(-r * 0.86, r * 0.16 + armSwing, r * 0.24, r * 0.15, -0.3, 0, Math.PI * 2);
      ctx.ellipse( r * 0.86, r * 0.16 - armSwing, r * 0.24, r * 0.15,  0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.rotate(-lean);

    ctx.fillStyle = '#0f172a'; ctx.strokeStyle = a.color; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(-21, r * 1.02, 42, 14, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 9.5px system-ui, -apple-system, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(a.name, 0, r * 1.02 + 10.5);

    if (a.bubble) {
      ctx.font = '600 10px system-ui, -apple-system, sans-serif';
      var tw = ctx.measureText(a.bubble).width;
      var bw = tw + 14, bh = 20;
      var bx = -bw / 2, by = -r * 1.48 - bh;
      ctx.fillStyle = 'rgba(22,22,27,0.94)';
      ctx.strokeStyle = sitting ? a.color : 'rgba(148,163,184,0.38)';
      ctx.lineWidth = sitting ? 1.4 : 1;
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'left';
      ctx.fillText(a.bubble, bx + 7, by + 13.5);
    }

    ctx.restore();
    hitTargets.push({ type: 'agent', id: a.id, data: a, x: bodyP.x, y: bodyP.y, rad: r * 1.45 });
  }

  function callAgentToDesk(a, stopKey) {
    if (stopKey) {
      var idx = a.stops.findIndex(function (s) { return s.key === stopKey; });
      if (idx >= 0) a.stopIdx = idx;
    }
    if (deskOccupantId && deskOccupantId !== a.id) {
      var prev = agents.find(function (x) { return x.id === deskOccupantId; });
      if (prev) {
        prev.stopIdx = (prev.stopIdx + 1) % prev.stops.length;
        prev.state = 'to_corner';
        prev.bubble = 'Back on patrol';
        prev.expr = 'happy';
      }
    }
    deskOccupantId = a.id;
    a.state = 'to_desk';
    a.jump = 0.5;
    a.bubble = 'Updating center PC';
    a.expr = 'happy';
  }

  function getObstacles() {
    return [
      { id: 'desk', x: 0, y: -0.22, r: 1.06 },
      { x: P.arcade.x,   y: P.arcade.y,   r: 1.10 },
      { x: P.duck.x,     y: P.duck.y,     r: 1.10 },
      { x: P.db.x,       y: P.db.y,       r: 1.45 },
      { x: P.calendar.x, y: P.calendar.y, r: 1.15 },
      { x: P.chai.x,     y: P.chai.y,     r: 1.38 },
      { x: P.comms.x,    y: P.comms.y,    r: 1.75 },
      { x: P.payments.x, y: P.payments.y, r: 1.38 },
      { x: P.vault.x,    y: P.vault.y,    r: 1.10 },
      { x: P.security.x, y: P.security.y, r: 1.28 },
      { x: P.cluster.x,  y: P.cluster.y,  r: 1.85 },
      { x: P.cat.x,      y: P.cat.y,      r: 1.10 }
    ];
  }

  function moveWithAvoidance(a, tx, ty, speed, dt) {
    var obstacles = getObstacles();
    var dx = tx - a.x, dy = ty - a.y;
    var dist = Math.hypot(dx, dy) || 1;
    var vx = dx / dist, vy = dy / dist;

    for (var i = 0; i < obstacles.length; i++) {
      var ob = obstacles[i];
      if (ob.id === 'desk' && a.state === 'to_desk' && a.y > 0.55) continue;

      var ox = a.x - ob.x, oy = a.y - ob.y;
      var d = Math.hypot(ox, oy) || 0.001;
      var pad = ob.id === 'desk' ? 0.55 : 0.62;
      var margin = ob.r + pad;
      if (d < margin) {
        var nx = ox / d, ny = oy / d;
        var into = -(vx * nx + vy * ny);
        if (into > -0.25) {
          var strength = (margin - d) / pad;
          vx += nx * strength * (0.9 + Math.max(0, into));
          vy += ny * strength * (0.9 + Math.max(0, into));
          var t1x = -ny, t1y = nx;
          var t2x =  ny, t2y = -nx;
          var dot1 = t1x * dx + t1y * dy;
          var dot2 = t2x * dx + t2y * dy;
          var txDir = dot1 >= dot2 ? t1x : t2x;
          var tyDir = dot1 >= dot2 ? t1y : t2y;
          vx += txDir * strength * 1.55;
          vy += tyDir * strength * 1.55;
        }
      }
    }

    var vLen = Math.hypot(vx, vy) || 1;
    vx /= vLen; vy /= vLen;

    a.x += vx * speed * dt;
    a.y += vy * speed * dt;

    for (var j = 0; j < obstacles.length; j++) {
      var ob2 = obstacles[j];
      var ox2 = a.x - ob2.x, oy2 = a.y - ob2.y;
      var d2 = Math.hypot(ox2, oy2) || 0.001;
      if (d2 < ob2.r) {
        a.x = ob2.x + (ox2 / d2) * ob2.r;
        a.y = ob2.y + (oy2 / d2) * ob2.r;
      }
    }

    a.walk += dt * 10;
    setFacingFromDelta(a, vx, vy);
  }

  function updateAgents(dt) {
    var speed = 2.55;
    agents.forEach(function (a) {
      if (a.jump > 0) a.jump = Math.max(0, a.jump - dt * 2.8);
      a.dirX += (a.targetDirX - a.dirX) * Math.min(1, dt * 10);
      a.dirY += (a.targetDirY - a.dirY) * Math.min(1, dt * 10);

      var stop = a.stops[a.stopIdx];
      var pos = getStopPos(stop);

      if (a.state === 'to_corner') {
        var dist = Math.hypot(pos.x - a.x, pos.y - a.y);
        if (dist < 0.22) {
          a.state = 'inspecting';
          a.timer = 2.6 + Math.random() * 1.6;
          a.bubble = stop.inspectText;
          a.expr = 'thinking';
          var anchor = P[stop.key] || { x: a.x, y: a.y };
          setFacingFromDelta(a, anchor.x - a.x, anchor.y - a.y);
          if (stop.key === 'duck') duckBounce = 1;
        } else {
          moveWithAvoidance(a, pos.x, pos.y, speed, dt);
        }
      } else if (a.state === 'inspecting') {
        a.timer -= dt;
        if (a.timer <= 0) {
          if (deskOccupantId === null) {
            deskOccupantId = a.id;
            a.state = 'to_desk';
            a.bubble = 'Heading to desk';
            a.expr = 'happy';
          } else {
            a.stopIdx = (a.stopIdx + 1) % a.stops.length;
            a.state = 'to_corner';
            a.bubble = 'Checking next';
            a.expr = 'happy';
          }
        }
      } else if (a.state === 'to_desk') {
        var distD = Math.hypot(SEAT_POS.x - a.x, SEAT_POS.y - a.y);
        if (distD < 0.2) {
          a.x = SEAT_POS.x; a.y = SEAT_POS.y;
          a.state = 'reporting';
          a.timer = 3.6;
          a.jump = 0.25;
          a.expr = 'excited';
          a.bubble = 'Writing report';
          setFacingFromDelta(a, 0 - SEAT_POS.x, -0.32 - SEAT_POS.y);
          showAlert(a, stop.alertTitle(), stop.reportText());
        } else {
          moveWithAvoidance(a, SEAT_POS.x, SEAT_POS.y, speed, dt);
        }
      } else if (a.state === 'reporting') {
        setFacingFromDelta(a, 0 - SEAT_POS.x, -0.32 - SEAT_POS.y);
        a.timer -= dt;
        if (a.timer <= 0) {
          if (deskOccupantId === a.id) deskOccupantId = null;
          a.stopIdx = (a.stopIdx + 1) % a.stops.length;
          a.state = 'to_corner';
          a.bubble = 'On patrol';
          a.expr = 'happy';
        }
      }
    });
  }

  function update(dt) {
    t += dt;
    panX += (targetPanX - panX) * Math.min(1, dt * 7);
    panY += (targetPanY - panY) * Math.min(1, dt * 7);
    zoom += (targetZoom - zoom) * Math.min(1, dt * 7);
    if (duckBounce > 0) duckBounce = Math.max(0, duckBounce - dt * 1.2);
    updateAgents(dt);
  }

  function render() {
    drawEndlessFloor();
    hitTargets = [];

    var items = [
      { depth: P.arcade.x + P.arcade.y,       fn: drawArcadeCabinet },
      { depth: P.duck.x + P.duck.y,           fn: drawRubberDuckPedestal },
      { depth: P.db.x + P.db.y,               fn: drawDatabaseCorner },
      { depth: P.calendar.x + P.calendar.y,   fn: drawCalendarPillar },
      { depth: P.chai.x + P.chai.y,           fn: drawChaiCart },
      { depth: P.comms.x + P.comms.y,         fn: drawEdgeCommsCorner },
      { depth: P.payments.x + P.payments.y,   fn: drawPaymentsTurbine },
      { depth: P.vault.x + P.vault.y,         fn: drawPayoutVault },
      { depth: 0.0,                           fn: drawSingleCenterDesk },
      { depth: SEAT_POS.x + SEAT_POS.y - 0.1, fn: drawSingleChair },
      { depth: P.security.x + P.security.y,   fn: drawSecurityCorner },
      { depth: P.cluster.x + P.cluster.y,     fn: drawClusterCorner },
      { depth: P.cat.x + P.cat.y,             fn: drawServerCatRack }
    ];

    agents.forEach(function (a) {
      items.push({ depth: a.x + a.y + 0.05, fn: function () { drawMascot(a); } });
    });

    items.sort(function (a, b) { return a.depth - b.depth; });
    items.forEach(function (it) { it.fn(); });
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    computePerimeter();
  }

  canvas.addEventListener('pointerdown', function (e) {
    dragging = true;
    dStartX = e.clientX; dStartY = e.clientY;
    pStartX = targetPanX; pStartY = targetPanY;
    moved = 0;
    if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    var dx = e.clientX - dStartX, dy = e.clientY - dStartY;
    moved = Math.hypot(dx, dy);
    targetPanX = Math.max(-340, Math.min(340, pStartX + dx));
    targetPanY = Math.max(-240, Math.min(240, pStartY + dy));
  });
  canvas.addEventListener('pointerup', function (e) {
    dragging = false;
    if (moved < 6) {
      var hitAgent = hitTargets.find(function (h) { return h.type === 'agent' && Math.hypot(e.clientX - h.x, e.clientY - h.y) <= h.rad; });
      if (hitAgent) {
        callAgentToDesk(hitAgent.data);
        return;
      }
      var hitServer = hitTargets.find(function (h) { return h.type === 'server' && Math.hypot(e.clientX - h.x, e.clientY - h.y) <= h.rad; });
      if (hitServer) {
        var owner = agents.find(function (x) { return x.id === hitServer.ownerId; });
        if (owner) callAgentToDesk(owner, hitServer.key);
      }
    }
  });
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    targetZoom = Math.max(0.7, Math.min(1.6, targetZoom - e.deltaY * 0.0008));
  }, { passive: false });

  resize();
  agents.forEach(function (a) {
    if (a.state !== 'reporting') {
      var sp = getStopPos(a.stops[0]);
      a.x = sp.x; a.y = sp.y;
    }
  });
  showAlert(agents[0], agents[0].stops[0].alertTitle(), agents[0].stops[0].reportText());

  pollHealth();
  setInterval(pollHealth, 30000);
  document.addEventListener('visibilitychange', pollHealth);

  window.addEventListener('resize', function () {
    resize();
    if (reducedMotion) render();
  });

  if (reducedMotion) {
    render();
    return;
  }

  var last = performance.now();
  function loop(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
`;

module.exports = { SERVER_ROOM_JS };
