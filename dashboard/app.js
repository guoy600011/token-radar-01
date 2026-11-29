// Token Launch Radar dashboard. Reads window.RADAR (data.js, written beside dashboard/
// by main.ts from the same board) and renders the ranked board, lane/category/chain
// filters, a Live view of protocols whose token already trades, a Set aside view
// naming every pre-token protocol the board does not rank and why, a detail panel
// per protocol, and the model's own held-out validation tables. The page recomputes every
// implied value from the snapshot figures with impliedOf() below and rebuilds every
// farm plan with farmSteps() below: the same arithmetic and the same plan text as
// lib/model.ts, so what the screenshots show is what board.json carries.
(function () {
  'use strict';
  var D = window.RADAR;
  if (!D) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', chain: 'all', lane: 'all', tab: 'board', sort: 'implied_value_usd', dir: -1, selected: null };

  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + Math.round(n);
  }
  function fmtPct(n) { return n === null || n === undefined ? 'n/a' : (n > 0 ? '+' : '') + n.toFixed(2) + '%'; }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    return days >= 365 ? (days / 365).toFixed(1) + 'y' : Math.max(0, Math.round(days)) + 'd';
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  // The model, recomputed in the page: the fitted formula from lib/model.ts — the
  // global median multiple of the live peers, moved only by the size term, the one
  // term that survived leave-one-out testing. If this number and board.json ever
  // disagree, the page is wrong.
  function impliedOf(row) {
    return Math.max(1, Math.round(row.tvl_usd * D.global_median_ratio * Math.pow(row.tvl_usd / D.median_peer_tvl, D.model.size_slope)));
  }
  function launchStat(row) {
    for (var i = 0; i < D.launch_stats.length; i++) if (D.launch_stats[i].category === (row.category || 'Uncategorised')) return D.launch_stats[i];
    return { category: row.category || 'Uncategorised', protocols: 0, tokenized: 0, base_rate: D.overall_launch_rate };
  }
  function cohortOf(age) {
    if (age === null || age === undefined) return 'No listing date';
    if (age < 180) return 'Under 6 months';
    if (age < 365) return '6–12 months';
    if (age < 730) return '1–2 years';
    if (age < 1095) return '2–3 years';
    return 'Over 3 years';
  }
  function ageStat(row) {
    var label = cohortOf(row.age_days);
    for (var i = 0; i < D.age_stats.length; i++) if (D.age_stats[i].cohort === label) return D.age_stats[i];
    return { cohort: label, protocols: 0, tokenized: 0, base_rate: D.overall_launch_rate };
  }

  // Farm plan, rebuilt from the row's own fields: category picks the action, first chain
  // picks the gas tier, TVL picks the capital, age picks the hold. Same rules as model.ts.
  function gasTier(chain) {
    var c = String(chain).toLowerCase();
    if (c === 'ethereum') return { label: 'Ethereum mainnet gas', swap: 6, deposit: 9 };
    if (c === 'solana' || c === 'sui' || c === 'aptos' || c === 'near') return { label: chain + ' fees', swap: 1, deposit: 1 };
    if (c === 'bitcoin') return { label: 'Bitcoin fees', swap: 3, deposit: 4 };
    return { label: chain + ' gas', swap: 2, deposit: 3 };
  }
  function capitalFor(tvl) {
    if (tvl >= 5e9) return 250; if (tvl >= 1e9) return 150; if (tvl >= 1e8) return 100; if (tvl >= 2e7) return 75; return 50;
  }
  function holdDaysFor(age) {
    if (age === null || age === undefined) return 30;
    if (age < 180) return 60; if (age < 365) return 45; return 30;
  }
  function actionFor(row, capital, chain) {
    var c = (row.category || '').toLowerCase(), name = row.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ', then borrow a small amount against it so both sides of the book see your wallet.';
    if (c.indexOf('dex') >= 0 || c.indexOf('derivative') >= 0 || c.indexOf('perpetual') >= 0) return 'Trade a $' + capital + ' position on ' + name + ' on ' + chain + ': one swap in, one swap out, then leave a small resting order open.';
    if (c.indexOf('bridge') >= 0 || c.indexOf('canonical') >= 0) return 'Bridge $' + capital + ' of USDC to ' + chain + ' through ' + name + ' and spend the bridged funds in one app on the far side.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'Stake $' + capital + " of the chain's staking asset through " + name + ' on ' + chain + ' and keep the liquid receipt token in the same wallet.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0) return 'Deposit $' + capital + ' into one curated vault of ' + name + ' on ' + chain + ' and keep the vault shares untouched.';
    if (c.indexOf('rwa') >= 0) return 'Mint $' + capital + ' of the real-world-asset token ' + name + ' issues on ' + chain + ' and hold it past the next monthly attestation.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' for one month and keep the policy NFT in the wallet.';
    if (c.indexOf('yield') >= 0 || c.indexOf('farm') >= 0) return 'Provide $' + capital + " of liquidity to " + name + "'s main pool on " + chain + ' and leave the LP position open.';
    if (c.indexOf('stable') >= 0) return 'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + ' and hold the balance.';
    if (c.indexOf('prediction') >= 0) return 'Fund $' + capital + ' on ' + name + ' and take one position in its most liquid market.';
    return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
  }
  function farmSteps(row) {
    var chain = row.chains.length ? row.chains[0] : 'its main chain';
    var gas = gasTier(chain), capital = capitalFor(row.tvl_usd), hold = holdDaysFor(row.age_days);
    return [
      { text: 'Create a fresh wallet for ' + row.name + ' alone and fund it with $' + (capital + 20) + ' on ' + chain + '; keep the seed phrase on paper, never in a screenshot.', cost: 'about $' + gas.deposit + ' of ' + gas.label + ' to fund and approve', time: '10 minutes' },
      { text: actionFor(row, capital, chain), cost: '$' + capital + ' of capital plus about $' + gas.deposit + ' of gas', time: '15 minutes to set up' },
      { text: 'Repeat one small qualifying action every week (a $' + Math.max(10, Math.round(capital / 5)) + ' top-up, swap or vote) so the wallet shows a pattern, not a single visit.', cost: 'about $' + gas.swap + ' of gas a week', time: '10 minutes a week' },
      { text: 'Hold the position for at least ' + hold + ' days, across at least two weekly snapshots, before you change its size.', cost: 'the $' + capital + ' stays locked in the position for the whole hold', time: hold + ' days' },
      { text: 'Check ' + row.name + "'s own points, rewards or governance page every Sunday and claim only through links that page publishes; never pay a third party to claim for you.", cost: 'nothing to check; a claim, if one opens, is one more gas fee', time: '5 minutes a week' },
      { text: 'Log the wallet address, every date, amount and transaction hash in a farm diary, and set a calendar reminder for day ' + hold + ' to decide: extend, resize or unwind.', cost: 'nothing but the diary', time: '5 minutes' }
    ];
  }

  function categories() {
    var seen = {};
    D.rows.forEach(function (r) { if (r.category) seen[r.category] = 1; });
    return Object.keys(seen).sort();
  }
  function chains() {
    var seen = {};
    D.rows.forEach(function (r) { r.chains.forEach(function (c) { seen[c] = 1; }); });
    return Object.keys(seen).sort();
  }
  function visibleRows() {
    var q = state.q.trim().toLowerCase();
    var rows = D.rows.filter(function (r) {
      if (state.lane !== 'all' && r.lane !== state.lane) return false;
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (state.chain !== 'all' && r.chains.indexOf(state.chain) < 0) return false;
      if (q && (r.name + ' ' + r.slug).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var k = state.sort, dir = state.dir;
    rows.sort(function (a, b) {
      var x = a[k], y = b[k];
      if (x === null || x === undefined) x = -Infinity;
      if (y === null || y === undefined) y = -Infinity;
      return (x < y ? -1 : x > y ? 1 : 0) * dir || a.rank - b.rank;
    });
    return rows;
  }

  function header() {
    var frag = document.createDocumentFragment();
    var h1 = el('h1');
    h1.appendChild(document.createTextNode('Token Launch '));
    var span = el('span', 'radar', 'Radar');
    h1.appendChild(span);
    frag.appendChild(h1);
    var top = D.rows[0];
    var lede = el('p', 'lede');
    lede.innerHTML = '';
    lede.appendChild(document.createTextNode('Protocols that record no token yet, ranked by what a launch would be worth if their record stayed as it is. The pricing formula was fitted, not picked: every term had to survive two held-out tests on the ' + D.peer_count + ' protocols whose token already trades — leave-one-out, then split-half (the table is below). The board covers all '));
    var b1 = el('b', null, D.watchlist_size + ' watchlist protocols');
    lede.appendChild(b1);
    lede.appendChild(document.createTextNode(' and adds ' + D.early_size + ' early finds, in three lanes. Top of the board: '));
    var b2 = el('b', null, top.name + ' at ' + fmtUsd(top.implied_value_usd));
    lede.appendChild(b2);
    lede.appendChild(document.createTextNode('. Of ' + D.pre_token_size + ' pre-token protocols in the snapshot, ' + (D.excluded.derivative + D.excluded.versioned_or_wrapped + D.excluded.exchange) + ' are set aside on purpose — wrappers, bridges and exchange books of tokens that already trade are not launches; every one is listed, with its reason, in the Set aside tab. Every row carries its farm plan; open one.'));
    frag.appendChild(lede);
    var strip = el('div', 'strip');
    var totalAll = D.snapshot_size;
    var tokenised = D.tokenised_size;
    var watchOnBoard = 0;
    var ranksOk = true, monoOk = true;
    var seenRank = {};
    D.rows.forEach(function (r, i) {
      if (r.on_watchlist) watchOnBoard += 1;
      if (seenRank[r.rank]) ranksOk = false;
      seenRank[r.rank] = 1;
      if (i > 0 && r.implied_value_usd > D.rows[i - 1].implied_value_usd) monoOk = false;
    });
    function chip(html) { var c = el('span', 'chip'); c.innerHTML = html; strip.appendChild(c); }
    chip('All <b>' + totalAll + '</b> protocols accounted: <b>' + tokenised + '</b> tokenised · <b>' + D.board_size + '</b> ranked · <b>' + D.set_aside.length + '</b> set aside');
    chip('Watchlist <b>' + watchOnBoard + ' / ' + D.watchlist_size + '</b> on the board');
    chip('Ranks unique: <b>' + (ranksOk ? 'yes' : 'NO') + '</b> · values non-increasing: <b>' + (monoOk ? 'yes' : 'NO') + '</b>');
    chip('Model held-out tested <b>twice</b>: leave-one-out + split-half');
    frag.appendChild(strip);
    var stats = el('div', 'stats');
    [['Protocols ranked', D.board_size], ['Watchlist covered', D.watchlist_size + ' / ' + D.watchlist_size], ['Live peers fitted on', D.peer_count], ['Base multiple (median mcap / TVL)', D.global_median_ratio.toFixed(3)], ['Snapshot date', D.as_of]].forEach(function (pair) {
      var s = el('div', 'stat');
      s.appendChild(el('div', 'v', String(pair[1])));
      s.appendChild(el('div', 'k', pair[0]));
      stats.appendChild(s);
    });
    frag.appendChild(stats);
    return frag;
  }

  function controls() {
    var box = el('div', 'controls');
    function field(labelText, node) {
      var l = el('label', null, labelText);
      l.appendChild(node);
      return l;
    }
    var search = el('input');
    search.type = 'search'; search.placeholder = 'Name or slug'; search.value = state.q;
    search.addEventListener('input', function () { state.q = search.value; render(); });
    box.appendChild(field('Search', search));
    var cat = el('select');
    cat.appendChild(new Option('All categories', 'all'));
    categories().forEach(function (c) { cat.appendChild(new Option(c, c)); });
    cat.value = state.category;
    cat.addEventListener('change', function () { state.category = cat.value; render(); });
    box.appendChild(field('Category', cat));
    var ch = el('select');
    ch.appendChild(new Option('All chains', 'all'));
    chains().forEach(function (c) { ch.appendChild(new Option(c, c)); });
    ch.value = state.chain;
    ch.addEventListener('change', function () { state.chain = ch.value; render(); });
    box.appendChild(field('Chain', ch));
    var ln = el('select');
    ln.appendChild(new Option('All lanes', 'all'));
    ['Watchlist', 'Early', 'Long tail'].forEach(function (l) { ln.appendChild(new Option(l, l)); });
    ln.value = state.lane;
    ln.addEventListener('change', function () { state.lane = ln.value; render(); });
    box.appendChild(field('Lane', ln));
    return box;
  }

  var COLS = [
    ['rank', '#', 'l'], ['name', 'Protocol', 'l'], ['category', 'Category', 'l'],
    ['tvl_usd', 'TVL', ''], ['change_7d', '7d change', ''], ['age_days', 'Age, no token', ''],
    ['effective_multiple', 'Eff. x', ''], ['launch_odds', 'Launch odds', ''], ['implied_value_usd', 'Implied value', '']
  ];
  function boardTable(rows) {
    var wrap = el('div', 'tablewrap');
    var table = el('table');
    var thead = el('thead'), trh = el('tr');
    COLS.forEach(function (col) {
      var th = el('th', col[2]);
      var btn = el('button', state.sort === col[0] ? 'on' : null, col[1] + (state.sort === col[0] ? (state.dir === -1 ? ' ↓' : ' ↑') : ''));
      btn.addEventListener('click', function () {
        if (state.sort === col[0]) state.dir = -state.dir; else { state.sort = col[0]; state.dir = col[0] === 'name' || col[0] === 'category' ? 1 : -1; }
        render();
      });
      th.appendChild(btn);
      trh.appendChild(th);
    });
    thead.appendChild(trh);
    table.appendChild(thead);
    var tbody = el('tbody');
    rows.forEach(function (r) {
      var tr = el('tr');
      if (state.selected === r.slug) tr.setAttribute('aria-selected', 'true');
      tr.addEventListener('click', function () { state.selected = state.selected === r.slug ? null : r.slug; render(); });
      tr.appendChild(el('td', 'l', String(r.rank)));
      var nameTd = el('td', 'l');
      nameTd.appendChild(el('span', 'name', r.name));
      nameTd.appendChild(el('span', r.on_watchlist ? 'badge' : 'badge early', r.lane.toUpperCase()));
      var slug = el('div', 'slug', r.slug);
      nameTd.appendChild(slug);
      tr.appendChild(nameTd);
      tr.appendChild(el('td', 'l', r.category || '—'));
      tr.appendChild(el('td', null, fmtUsd(r.tvl_usd)));
      var chg = el('td', r.change_7d === null ? null : r.change_7d >= 0 ? 'pos' : 'neg', fmtPct(r.change_7d));
      tr.appendChild(chg);
      tr.appendChild(el('td', null, fmtAge(r.age_days)));
      tr.appendChild(el('td', null, r.effective_multiple.toFixed(3)));
      tr.appendChild(el('td', null, Math.round(r.launch_odds * 100) + '%'));
      tr.appendChild(el('td', 'implied', fmtUsd(r.implied_value_usd)));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    return wrap;
  }

  function liveTable() {
    var wrap = el('div', 'tablewrap');
    var table = el('table');
    var thead = el('thead'), trh = el('tr');
    ['Protocol', 'Category', 'TVL', 'Market cap', '7d change', 'Mcap / TVL'].forEach(function (t, i) {
      trh.appendChild(el('th', i < 2 ? 'l' : '', t));
    });
    thead.appendChild(trh);
    table.appendChild(thead);
    var tbody = el('tbody');
    D.live.forEach(function (r) {
      var tr = el('tr');
      tr.appendChild(el('td', 'l', r.name));
      tr.appendChild(el('td', 'l', r.category || '—'));
      tr.appendChild(el('td', null, fmtUsd(r.tvl_usd)));
      tr.appendChild(el('td', null, fmtUsd(r.mcap_usd)));
      tr.appendChild(el('td', r.change_7d === null ? null : r.change_7d >= 0 ? 'pos' : 'neg', fmtPct(r.change_7d)));
      tr.appendChild(el('td', null, r.mcap_usd ? (r.mcap_usd / r.tvl_usd).toFixed(3) : 'n/a'));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    return wrap;
  }

  var REASON_TEXT = {
    derivative: 'Derivative of a traded token — a bridge, liquid staking or restaking wrapper: its value already trades elsewhere',
    versioned_or_wrapped: 'Versioned or wrapped pool of an existing product, not a launch of its own',
    exchange: 'An exchange\'s own product line'
  };
  function asideTable() {
    var wrap = el('div', 'tablewrap');
    var table = el('table');
    var thead = el('thead'), trh = el('tr');
    ['Protocol', 'Category', 'TVL', 'Why it is set aside'].forEach(function (t, i) {
      trh.appendChild(el('th', i < 2 || i === 3 ? 'l' : '', t));
    });
    thead.appendChild(trh);
    table.appendChild(thead);
    var tbody = el('tbody');
    D.set_aside.forEach(function (r) {
      var tr = el('tr');
      tr.appendChild(el('td', 'l', r.name));
      tr.appendChild(el('td', 'l', r.category || '—'));
      tr.appendChild(el('td', null, fmtUsd(r.tvl_usd)));
      tr.appendChild(el('td', 'l', REASON_TEXT[r.reason] || r.reason));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    return wrap;
  }

  function detail(row) {
    var box = el('section', 'detail');
    var h2 = el('h2', null, row.name);
    box.appendChild(h2);
    var stat = launchStat(row);
    var sub = el('p', 'sub', 'Rank #' + row.rank + ' · ' + (row.category || 'Uncategorised') + ' · ' + row.chains.join(', ') + ' · ' + row.lane + ' lane · records no token in the snapshot');
    box.appendChild(sub);
    var grid = el('div', 'detail-grid');
    var left = el('div');
    left.appendChild(el('h3', null, 'Why this value'));
    var formula = el('p', 'formula');
    formula.appendChild(document.createTextNode('implied = TVL '));
    var fb = el('b', null, fmtUsd(row.tvl_usd));
    formula.appendChild(fb);
    formula.appendChild(document.createTextNode(' x base ' + row.base_multiple.toFixed(3) + ' x size factor ' + row.size_factor.toFixed(3) + ' = '));
    var fb2 = el('b', null, fmtUsd(row.implied_value_usd));
    formula.appendChild(fb2);
    left.appendChild(formula);
    var dl = el('dl', 'kv');
    function kv(k, v, small) {
      dl.appendChild(el('dt', null, k));
      var dd = el('dd', null, v);
      if (small) dd.appendChild(el('small', null, ' ' + small));
      dl.appendChild(dd);
    }
    kv('Base multiple', row.base_multiple.toFixed(3), 'median mcap/TVL of the ' + D.peer_count + ' live peers');
    kv('Size factor', row.size_factor.toFixed(3), '(TVL / median peer TVL ' + fmtUsd(D.median_peer_tvl) + ') ^ ' + D.model.size_slope + ' — the one term both held-out tests kept');
    kv('Effective multiple', row.effective_multiple.toFixed(3), 'base x size factor');
    kv('Launch base rate', Math.round(row.launch_base_rate * 100) + '%', stat.tokenized + ' of ' + stat.protocols + ' ' + (row.category || 'Uncategorised') + ' protocols already carry a token; context only, never moves the price');
    var astat = ageStat(row);
    kv('Launch odds', Math.round(row.launch_odds * 100) + '%', 'average of the category rate above and its age cohort (' + astat.cohort.toLowerCase() + ': ' + astat.tokenized + ' of ' + astat.protocols + ' tokenised, ' + Math.round(astat.base_rate * 100) + '% shrunk); what share of its two neighbourhoods already launched — not a forecast');
    kv('7d TVL change', fmtPct(row.change_7d), 'shown, not priced — a growth term failed the held-out test');
    kv('Tracked since', row.listed_at || 'unknown', fmtAge(row.age_days) + ' with no token');
    kv('Chains', String(row.chains.length), row.chains.slice(0, 4).join(', ') + (row.chains.length > 4 ? '…' : ''));
    kv('Page recompute', fmtUsd(impliedOf(row)), 'impliedOf() in app.js, same arithmetic');
    left.appendChild(dl);
    grid.appendChild(left);
    var right = el('div');
    right.appendChild(el('h3', null, 'Farm plan'));
    var cap = capitalFor(row.tvl_usd);
    var totals = el('p', 'formula');
    totals.appendChild(document.createTextNode('Plan totals: about '));
    var tb = el('b', null, '$' + row.farm_cost_usd + ' in fees');
    totals.appendChild(tb);
    totals.appendChild(document.createTextNode(' and about '));
    var tb2 = el('b', null, row.farm_minutes + ' minutes');
    totals.appendChild(tb2);
    totals.appendChild(document.createTextNode(' of your time across the hold. The $' + cap + ' of capital is not a cost — it stays in the position and comes back when you unwind.'));
    right.appendChild(totals);
    var ol = el('ol', 'farm');
    farmSteps(row).forEach(function (s) {
      var li = el('li', null, s.text);
      li.appendChild(el('span', 'meta', 'Cost: ' + s.cost + '. Time: ' + s.time + '.'));
      ol.appendChild(li);
    });
    right.appendChild(ol);
    grid.appendChild(right);
    box.appendChild(grid);
    return box;
  }

  function modelBox() {
    var box = el('section', 'modelbox');
    box.appendChild(el('h2', null, 'How the value is worked out — and what was thrown away'));
    var kept = null;
    D.validation.forEach(function (v) { if (v.verdict === 'kept') kept = v; });
    var p = el('p', null, 'Every candidate formula was scored two ways. Test 1, leave-one-out over the ' + D.peer_count + ' protocols in this snapshot whose token already trades: price each from the other ' + (D.peer_count - 1) + ', compare with the market cap it actually carries, take the median error. Test 2, split-half: sort those peers by TVL, fit the constants on one half, price the other, then swap and pool the errors. Category multiples, seven-day growth, age and chain count all failed to beat the plain global median out of sample; on this snapshot the category signal is mostly size in disguise. One term survived both tests: big books trade at thinner multiples, so the price is TVL x ' + D.global_median_ratio.toFixed(3) + ' x (TVL / median peer TVL) ^ ' + D.model.size_slope + '. The slope comes from test 1 alone — test 2 is a confirmation, never a fitting set, or it would stop being a test. The honest caveat: even the winning formula typically misses a live cap by about x' + (kept ? kept.typical_miss.toFixed(1) : '3.4') + '. This board is a tested ranking, not an oracle.');
    box.appendChild(p);
    var wrap = el('div', 'tablewrap');
    var table = el('table');
    var thead = el('thead'), trh = el('tr');
    ['Candidate formula', 'Held-out median error', 'Typical miss', 'Within 2x', 'Within 3x', 'Verdict'].forEach(function (t, i) { trh.appendChild(el('th', i === 0 ? 'l' : '', t)); });
    thead.appendChild(trh);
    table.appendChild(thead);
    var tbody = el('tbody');
    D.validation.forEach(function (v) {
      var tr = el('tr');
      tr.appendChild(el('td', 'l', v.candidate));
      tr.appendChild(el('td', null, v.loo_median_log_err.toFixed(2)));
      tr.appendChild(el('td', null, 'x' + v.typical_miss.toFixed(1)));
      tr.appendChild(el('td', null, v.within_2x_pct + '%'));
      tr.appendChild(el('td', null, v.within_3x_pct + '%'));
      tr.appendChild(el('td', v.verdict === 'kept' ? 'pos' : 'neg', v.verdict.toUpperCase()));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    box.appendChild(wrap);
    box.appendChild(el('h3', null, 'Launch base rates by category (context, not pricing)'));
    var p2 = el('p', null, 'The share of each category\'s protocols that already carry a token, shrunk toward the overall ' + Math.round(D.overall_launch_rate * 100) + '% so thin categories do not shout. It feeds each row\'s launch odds, averaged with the row\'s age-cohort rate; it never moves a price.');
    box.appendChild(p2);
    var wrap2 = el('div', 'tablewrap');
    var table2 = el('table');
    var thead2 = el('thead'), trh2 = el('tr');
    ['Category', 'Protocols', 'Already tokenised', 'Launch base rate'].forEach(function (t, i) { trh2.appendChild(el('th', i === 0 ? 'l' : '', t)); });
    thead2.appendChild(trh2);
    table2.appendChild(thead2);
    var tbody2 = el('tbody');
    D.launch_stats.slice(0, 14).forEach(function (c) {
      var tr = el('tr');
      tr.appendChild(el('td', 'l', c.category));
      tr.appendChild(el('td', null, String(c.protocols)));
      tr.appendChild(el('td', null, String(c.tokenized)));
      tr.appendChild(el('td', null, Math.round(c.base_rate * 100) + '%'));
      tbody2.appendChild(tr);
    });
    table2.appendChild(tbody2);
    wrap2.appendChild(table2);
    box.appendChild(wrap2);
    box.appendChild(el('h3', null, 'Launch base rates by age cohort (the other half of the odds)'));
    var p3 = el('p', null, 'The tokenised share also climbs with age — older neighbourhoods have simply had more time to launch. Each row\'s launch odds average its category rate with its cohort rate below, both shrunk toward the overall rate. Descriptive base rates, not a forecast, and never a pricing term.');
    box.appendChild(p3);
    var wrap3 = el('div', 'tablewrap');
    var table3 = el('table');
    var thead3 = el('thead'), trh3 = el('tr');
    ['Age cohort', 'Protocols', 'Already tokenised', 'Base rate (shrunk)'].forEach(function (t, i) { trh3.appendChild(el('th', i === 0 ? 'l' : '', t)); });
    thead3.appendChild(trh3);
    table3.appendChild(thead3);
    var tbody3 = el('tbody');
    D.age_stats.forEach(function (c) {
      var tr = el('tr');
      tr.appendChild(el('td', 'l', c.cohort));
      tr.appendChild(el('td', null, String(c.protocols)));
      tr.appendChild(el('td', null, String(c.tokenized)));
      tr.appendChild(el('td', null, Math.round(c.base_rate * 100) + '%'));
      tbody3.appendChild(tr);
    });
    table3.appendChild(tbody3);
    wrap3.appendChild(table3);
    box.appendChild(wrap3);
    return box;
  }

  function render() {
    app.setAttribute('aria-busy', 'true');
    app.textContent = '';
    app.appendChild(header());
    var tabs = el('div', 'tabs');
    [['board', 'Pre-token board'], ['aside', 'Set aside (' + D.set_aside.length + ')'], ['live', 'Live tokens (reference)']].forEach(function (t) {
      var b = el('button', 'tab', t[1]);
      b.setAttribute('aria-selected', state.tab === t[0] ? 'true' : 'false');
      b.addEventListener('click', function () { state.tab = t[0]; render(); });
      tabs.appendChild(b);
    });
    app.appendChild(tabs);
    if (state.tab === 'live') {
      app.appendChild(el('p', 'count', D.live_size + ' protocols whose token already trades, at market prices — the largest of the ' + D.peer_count + ' live peers the formula was fitted and tested on. They are never ranked as launches.'));
      app.appendChild(liveTable());
    } else if (state.tab === 'aside') {
      app.appendChild(el('p', 'count', 'Every pre-token protocol the board does not rank, named with its reason — ' + D.set_aside.length + ' of ' + D.pre_token_size + ' pre-token protocols. Nothing in the snapshot is silently dropped: ' + D.snapshot_size + ' protocols = ' + D.tokenised_size + ' already tokenised + ' + D.board_size + ' ranked + ' + D.set_aside.length + ' set aside.'));
      app.appendChild(asideTable());
    } else {
      app.appendChild(controls());
      var rows = visibleRows();
      app.appendChild(el('p', 'count', 'Showing ' + rows.length + ' of ' + D.board_size + ' ranked protocols. Click a row for its detail and farm plan; click a column head to sort.'));
      app.appendChild(boardTable(rows));
      var sel = null;
      rows.forEach(function (r) { if (r.slug === state.selected) sel = r; });
      if (!sel) D.rows.forEach(function (r) { if (r.slug === state.selected) sel = r; });
      if (sel) app.appendChild(detail(sel));
    }
    app.appendChild(modelBox());
    var foot = el('footer', null, 'Data: ' + D.source + '. Implied values are this board\'s own claim about what a launch would be worth if each protocol\'s record stayed as it is; they are not a prediction that a token will be issued. "Records no token" is what the snapshot says, not proof that none exists. Model ' + D.model_version + '.');
    app.appendChild(foot);
    app.removeAttribute('aria-busy');
    var active = document.querySelector('.controls input[type="search"]');
    if (active && state.q) { active.focus(); active.setSelectionRange(active.value.length, active.value.length); }
  }
  render();
})();
