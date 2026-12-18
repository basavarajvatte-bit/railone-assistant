/* RailOne AI Railway Assistant -- agent core (JavaScript, no dependencies).
 * Runs inside the Android app (WebView) and in Node for tests.
 *
 * Rule: automate every step the railway provider legally permits, hand the rest
 * to the user with all state preserved. Never drive the official app's UI, never
 * bypass CAPTCHA/OTP, never invent a PNR.
 */
(function (global) {
  'use strict';

  var VERSION = '0.1.0';
  var BUILD = '2026-12-18 17:10 IST';

  // ------------------------------------------------------------------ data
  var STATIONS = [
    ['SBC', 'KSR Bengaluru', 12.9784, 77.5700, ['bengaluru', 'bangalore', 'blr', 'bengaluru city', 'ksr']],
    ['MAS', 'MGR Chennai Central', 13.0827, 80.2707, ['chennai', 'madras', 'chennai central']],
    ['NDLS', 'New Delhi', 28.6431, 77.2197, ['delhi', 'new delhi', 'dilli']],
    ['CSMT', 'Mumbai CSMT', 18.9398, 72.8355, ['mumbai', 'bombay', 'cst']],
    ['BCT', 'Mumbai Central', 18.9712, 72.8194, ['mumbai central']],
    ['PUNE', 'Pune Junction', 18.5285, 73.8744, ['pune', 'poona']],
    ['SC', 'Secunderabad Junction', 17.4399, 78.4983, ['secunderabad', 'sec bad']],
    ['HYB', 'Hyderabad Deccan', 17.3850, 78.4867, ['hyderabad', 'hyd', 'bhagyanagar']],
    ['ADI', 'Ahmedabad Junction', 23.0258, 72.5873, ['ahmedabad', 'amdavad']],
    ['JP', 'Jaipur Junction', 26.9196, 75.7878, ['jaipur']],
    ['LKO', 'Lucknow Charbagh', 26.8467, 80.9462, ['lucknow']],
    ['BPL', 'Bhopal Junction', 23.2599, 77.4126, ['bhopal']],
    ['NGP', 'Nagpur Junction', 21.1458, 79.0882, ['nagpur']],
    ['PNBE', 'Patna Junction', 25.5941, 85.1376, ['patna']],
    ['HWH', 'Howrah Junction', 22.5839, 88.3425, ['howrah', 'kolkata', 'calcutta']],
    ['SDAH', 'Sealdah', 22.5697, 88.3697, ['sealdah']],
    ['BZA', 'Vijayawada Junction', 16.5062, 80.6480, ['vijayawada', 'bezawada']],
    ['TVC', 'Thiruvananthapuram Central', 8.4875, 76.9525, ['thiruvananthapuram', 'trivandrum']],
    ['ERS', 'Ernakulam Junction', 9.9312, 76.2673, ['ernakulam', 'kochi', 'cochin']],
    ['AGC', 'Agra Cantt', 27.1577, 78.0080, ['agra']],
    ['BSB', 'Varanasi Junction', 25.3176, 82.9739, ['varanasi', 'banaras', 'kashi']],
    ['GKP', 'Gorakhpur Junction', 26.7606, 83.3732, ['gorakhpur']],
    ['SUR', 'Solapur', 17.6599, 75.9064, ['solapur', 'sholapur']],
    ['AII', 'Ajmer Junction', 26.4499, 74.6399, ['ajmer']],
    ['JAT', 'Jammu Tawi', 32.7266, 74.8570, ['jammu']],
    ['ASR', 'Amritsar Junction', 31.6340, 74.8723, ['amritsar']],
    ['GHY', 'Guwahati', 26.1445, 91.7362, ['guwahati', 'gauhati']],
    ['BBS', 'Bhubaneswar', 20.2961, 85.8245, ['bhubaneswar']],
    ['VSKP', 'Visakhapatnam', 17.6868, 83.2185, ['visakhapatnam', 'vizag']],
    ['MAQ', 'Mangaluru Central', 12.9141, 74.8560, ['mangaluru', 'mangalore']],
    ['UBL', 'Hubballi Junction', 15.3647, 75.1240, ['hubballi', 'hubli']],
    ['MYS', 'Mysuru Junction', 12.2958, 76.6394, ['mysuru', 'mysore']]
  ];

  var STATION_BY_CODE = {};
  STATIONS.forEach(function (s) { STATION_BY_CODE[s[0]] = s; });

  var ALIAS = [];
  STATIONS.forEach(function (s) {
    var names = [s[0].toLowerCase(), s[1].toLowerCase()].concat(s[4] || []);
    names.forEach(function (n) { ALIAS.push([n.toLowerCase(), s[0]]); });
  });
  ALIAS.sort(function (a, b) { return b[0].length - a[0].length; });

  var CLASSES = {
    '2S': ['Second Sitting', 0.42], 'SL': ['Sleeper', 0.62], '3A': ['AC 3 Tier', 1.48],
    '2A': ['AC 2 Tier', 2.12], '1A': ['AC First Class', 3.55],
    'CC': ['AC Chair Car', 1.32], 'EC': ['Executive Chair Car', 2.65]
  };
  var CLASS_ALIASES = [
    [/\b(1a|1 ac|first ac|first class ac)\b/, '1A'],
    [/\b(2a|2 ac|second ac)\b/, '2A'],
    [/\b(3a|3 ac|third ac|3ac)\b/, '3A'],
    [/\b(ec|executive chair|exec chair)\b/, 'EC'],
    [/\b(cc|chair car|ac chair)\b/, 'CC'],
    [/\b(2s|second sitting|general coach)\b/, '2S'],
    [/\b(sl|sleeper|shayan)\b/, 'SL']
  ];
  var QUOTA_ALIASES = [
    [/\b(tatkal|tq|urgent)\b/, 'TQ'],
    [/\b(ladies|female|mahila)\b/, 'LD'],
    [/\b(senior|senior citizen|60\+|budhe)\b/, 'SS']
  ];
  var BERTH_ALIASES = [
    [/\b(window|khidki)\b/, 'WINDOW'],
    [/\b(lower|niche|neeche)\b/, 'LOWER'],
    [/\b(upper|upar|oopar)\b/, 'UPPER'],
    [/\b(middle|beech)\b/, 'MIDDLE'],
    [/\b(side lower|side)\b/, 'SIDE_LOWER']
  ];
  var COUNT_WORDS = { ek: 1, one: 1, do: 2, two: 2, teen: 3, three: 3, char: 4, chaar: 4, four: 4, paanch: 5, panch: 5, five: 5 };
  var WEEKDAYS = { monday: 0, mon: 0, somvar: 0, somwar: 0, tuesday: 1, tue: 1, mangalvar: 1, wednesday: 2, wed: 2, budhvar: 2, thursday: 3, thu: 3, guruvar: 3, friday: 4, fri: 4, shukravar: 4, saturday: 5, sat: 5, shanivar: 5, sunday: 6, sun: 6, ravivar: 6 };
  var MONTHS = { jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12 };
  var MONTH_RE = Object.keys(MONTHS).join('|');

  var QUESTIONS = {
    from: 'Kahan se chalna hai? (station ka naam ya code)',
    to: 'Kahan jaana hai? (station ka naam ya code)',
    date: 'Kaunsi tareekh ko? (jaise: kal, 24 Dec, 2026-12-24)'
  };

  var POLICY = [
    { step: 'Understand the request, resolve stations, dates and classes', automated: true, basis: 'Runs on your own input, on your own device.' },
    { step: 'Search trains, compare timings and fares', automated: true, basis: 'Public timetable and fare information from the configured provider.' },
    { step: 'Check seat availability and rank the best option', automated: true, basis: 'Read-only information, shown with its source.' },
    { step: 'Load, validate and reuse your saved passenger profile', automated: true, basis: 'Your own data, stored on this device.' },
    { step: 'Build the booking draft and compute the payable amount', automated: true, basis: 'Computed on the device from provider data.' },
    { step: 'Fill and submit the booking form inside RailOne / IRCTC', automated: false, basis: 'IRCTC terms of use prohibit automation and scripting software; agent rules ban the Tatkal robot, saving the booking form, and opening the Tatkal form before the permitted time.' },
    { step: 'Bypass CAPTCHA, OTP or bank authentication', automated: false, basis: 'Payment security, and the same rules.' },
    { step: 'Charge the user', automated: false, basis: 'Needs your explicit authorisation and the official payment channel.' },
    { step: 'Verify the booking and read the PNR', automated: true, basis: 'Read-only check against an authoritative source, where configured.' },
    { step: 'Report a booking the railway system has not confirmed', automated: false, basis: 'A PNR is never invented.' }
  ];

  var STATE_INFO = {
    NEW: ['agent', 'Request received', '1. Reading your natural-language request'],
    NEED_INFO: ['user', 'Details needed', '2. Only the missing details are asked for'],
    SEARCH: ['agent', 'Searching trains', '3-8. Stations, date, search, compare, availability, recommendation'],
    SELECT: ['user', 'Choose your train', '9. Class and train selection'],
    PASSENGERS: ['user', 'Confirm passengers', '10-11. Passenger profiles loaded and validated'],
    DRAFT: ['agent', 'Draft and amount', '12-15. Fields filled, berth preference, review, payable amount'],
    AUTHORIZE: ['user', 'Authorize payment', '18-19. Exact amount shown, explicit authorisation required'],
    HANDOFF: ['user', 'Complete on official channel', '16-17, 20-21. Official booking workflow and payment, done by you'],
    CONFIRM: ['user', 'Enter your PNR', '22-23. Confirmation and PNR capture'],
    VERIFY: ['agent', 'Verifying booking', '22. Checked against the authoritative source'],
    DONE: ['agent', 'Saving ticket', '24-27. Ticket saved, notification, history updated'],
    COMPLETED: ['agent', 'Completed', 'Booking closed'],
    FAILED: ['agent', 'Failed', 'Stopped with a reason'],
    CANCELLED: ['agent', 'Cancelled', 'Cancelled by the user']
  };
  var TERMINAL = { COMPLETED: 1, FAILED: 1, CANCELLED: 1 };

  // ---------------------------------------------------------------- helpers
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function isoOf(dt) { return dt.getUTCFullYear() + '-' + pad(dt.getUTCMonth() + 1) + '-' + pad(dt.getUTCDate()); }
  function utc(y, m, d) { return new Date(Date.UTC(y, m - 1, d)); }
  function todayIST() {
    var now = new Date(Date.now() + 5.5 * 3600 * 1000);
    return utc(now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate());
  }
  function nowISO() { return new Date().toISOString().slice(0, 19) + 'Z'; }
  function hash32(s) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function rngFrom(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function haversine(a, b) {
    var A = STATION_BY_CODE[a], B = STATION_BY_CODE[b];
    var la1 = A[2] * Math.PI / 180, lo1 = A[3] * Math.PI / 180;
    var la2 = B[2] * Math.PI / 180, lo2 = B[3] * Math.PI / 180;
    var x = Math.pow(Math.sin((la2 - la1) / 2), 2) + Math.cos(la1) * Math.cos(la2) * Math.pow(Math.sin((lo2 - lo1) / 2), 2);
    return Math.round(2 * 6371 * Math.asin(Math.sqrt(x)) * 1.28);
  }
  function fmtTime(m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
  function money(n) { return '\u20B9' + Number(n || 0).toLocaleString('en-IN'); }

  // ------------------------------------------------------------ NL parsing
  function findStations(text) {
    var low = text.toLowerCase(), hits = [];
    ALIAS.forEach(function (pair) {
      var alias = pair[0], code = pair[1];
      var re = new RegExp('(^|[^a-z])' + alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![a-z])', 'g');
      var m;
      while ((m = re.exec(low)) !== null) {
        var start = m.index + m[1].length;
        hits.push([start, start + alias.length, code, alias.length]);
      }
    });
    hits.sort(function (x, y) { return x[0] - y[0] || y[3] - x[3]; });
    var chosen = [], lastEnd = -1;
    hits.forEach(function (h) {
      if (h[0] >= lastEnd) { chosen.push([h[0], h[2]]); lastEnd = h[1]; }
    });
    var seen = {}, out = [];
    chosen.forEach(function (c) { if (!seen[c[1]]) { seen[c[1]] = 1; out.push(c[1]); } });
    return out;
  }

  function parseDate(text, base) {
    base = base || todayIST();
    var low = String(text || '').toLowerCase().trim();
    var m = low.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
    if (m) {
      var dt = utc(+m[1], +m[2], +m[3]);
      return isNaN(dt.getTime()) ? null : isoOf(dt);
    }
    m = low.match(/\b(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))?\b/);
    if (m) {
      var d1 = +m[1], mo = +m[2], yr = m[3] ? +m[3] : base.getUTCFullYear();
      if (yr < 100) yr += 2000;
      var c = utc(yr, mo, d1);
      if (isNaN(c.getTime()) || c.getUTCMonth() + 1 !== mo) return null;
      if (!m[3] && c < base) c = utc(yr + 1, mo, d1);
      return isoOf(c);
    }
    m = low.match(new RegExp('\\b(\\d{1,2})\\s*(?:st|nd|rd|th)?\\s*(' + MONTH_RE + ')\\b'));
    if (m) {
      var mo2 = MONTHS[m[2]], c2 = utc(base.getUTCFullYear(), mo2, +m[1]);
      if (isNaN(c2.getTime()) || c2.getUTCMonth() + 1 !== mo2) return null;
      if (c2 < base) c2 = utc(base.getUTCFullYear() + 1, mo2, +m[1]);
      return isoOf(c2);
    }
    if (/\b(aaj|aj|today|aaj hi)\b/.test(low)) return isoOf(base);
    if (/\b(kal|tomorrow)\b/.test(low)) return isoOf(new Date(base.getTime() + 86400000));
    if (/\b(parso|parson|day after)\b/.test(low)) return isoOf(new Date(base.getTime() + 2 * 86400000));
    m = low.match(/\b(?:agle|agli|next)\s+(\w+)\b/);
    if (m && WEEKDAYS[m[1]] !== undefined) {
      var delta = (WEEKDAYS[m[1]] - base.getUTCDay() + 7) % 7 || 7;
      return isoOf(new Date(base.getTime() + delta * 86400000));
    }
    if (WEEKDAYS[low] !== undefined) {
      var dd = (WEEKDAYS[low] - base.getUTCDay() + 7) % 7 || 7;
      return isoOf(new Date(base.getTime() + dd * 86400000));
    }
    return null;
  }

  function parseIntent(text, base) {
    var low = String(text || '').toLowerCase();
    var it = { raw: text, from: null, to: null, date: null, cls: null, quota: 'GN', pax: null, sort: 'BEST', berth: null };
    var st = findStations(low);
    if (st.length >= 2) { it.from = st[0]; it.to = st[1]; }
    else if (st.length === 1) { it.from = st[0]; }
    CLASS_ALIASES.forEach(function (p) { if (!it.cls && p[0].test(low)) it.cls = p[1]; });
    QUOTA_ALIASES.forEach(function (p) { if (it.quota === 'GN' && p[0].test(low)) it.quota = p[1]; });
    BERTH_ALIASES.forEach(function (p) { if (!it.berth && p[0].test(low)) it.berth = p[1]; });
    var m = low.match(/\b(\d+)\s*(log|logo|logon|people|person|persons|passenger|passengers|adult|adults|admi|aadmi|banda|ticket|tickets|seat|seats|berth|berths)\b/);
    if (m) it.pax = Math.max(1, Math.min(6, parseInt(m[1], 10)));
    else {
      Object.keys(COUNT_WORDS).forEach(function (w) {
        if (it.pax) return;
        var re = new RegExp('\\b' + w + '\\b\\s*(log|logo|people|admi|aadmi|ticket|seat|passenger)');
        if (re.test(low)) it.pax = COUNT_WORDS[w];
      });
    }
    if (/\b(sabse sasta|sasta|cheapest|cheap|kam paisa|sasti)\b/.test(low)) it.sort = 'CHEAPEST';
    else if (/\b(sabse fast|fastest|jaldi|quickest)\b/.test(low)) it.sort = 'FASTEST';
    it.date = parseDate(low, base);
    it.missing = ['from', 'to', 'date'].filter(function (k) { return !it[k]; });
    if (it.from && it.to && it.from === it.to) it.missing.push('to');
    it.confidence = Math.max(0.2, 1 - 0.22 * it.missing.length);
    return it;
  }

  function resolveStation(value) {
    if (!value) return null;
    var v = String(value).trim().toLowerCase();
    if (STATION_BY_CODE[v.toUpperCase()]) return v.toUpperCase();
    for (var i = 0; i < ALIAS.length; i++) if (ALIAS[i][0] === v) return ALIAS[i][1];
    for (var j = 0; j < ALIAS.length; j++) {
      if (v.length >= 3 && (ALIAS[j][0].indexOf(v) >= 0 || v.indexOf(ALIAS[j][0]) >= 0)) return ALIAS[j][1];
    }
    if (v.length >= 5) {
      var best = null, bestD = 3;
      for (var k = 0; k < ALIAS.length; k++) {
        if (Math.abs(ALIAS[k][0].length - v.length) > 2) continue;
        var dd = editDistance(v, ALIAS[k][0]);
        if (dd < bestD) { bestD = dd; best = ALIAS[k][1]; }
      }
      if (best) return best;
    }
    return null;
  }

  function editDistance(a, b) {
    var prev = [], cur = [], i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur[0] = i;
      for (j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
      }
      for (j = 0; j <= b.length; j++) prev[j] = cur[j];
    }
    return prev[b.length];
  }

  // --------------------------------------------------------------- provider
  var TRAIN_NAMES = ['Superfast Express', 'Intercity Express', 'Jan Shatabdi', 'Duronto Express', 'Sampark Express', 'Rajdhani Express', 'Humsafar Express'];

  var SampleProvider = {
    name: 'Sample data (built in)',
    authoritative: false,
    sample: true,
    trainsBetween: function (frm, to, dateStr) {
      var seed = hash32(frm + '-' + to + '-' + dateStr);
      var rnd = rngFrom(seed);
      var km = haversine(frm, to);
      var count = 3 + (seed % 4);
      var out = [];
      for (var i = 0; i < count; i++) {
        var number = String(90001 + ((seed >>> (i * 3)) % 9998));
        var dep = (Math.floor(rnd() * 288) * 5) % 1440;
        var speed = 50 + rnd() * 24;
        var dur = Math.round(km / speed * 60) + 25 + Math.floor(rnd() * 40);
        var arrTotal = dep + dur;
        var pool = km > 400 ? ['2S', 'CC', 'SL', '3A', '2A', '1A'] : (km < 150 ? ['2S', 'CC'] : ['2S', 'CC', 'SL', '3A']);
        var classes = {};
        for (var k = 0; k < pool.length; k++) {
          var cls = pool[k], r = rnd(), status, seats;
          if (r < 0.55) { status = 'AVAILABLE'; seats = 4 + Math.floor(rnd() * 116); }
          else if (r < 0.70) { status = 'RAC'; seats = 1 + Math.floor(rnd() * 39); }
          else if (r < 0.95) { status = 'WAITLIST'; seats = 1 + Math.floor(rnd() * 39); }
          else { status = 'REGRET'; seats = 0; }
          classes[cls] = { status: status, seats: seats, fare: fareFor(cls, km) };
        }
        out.push({
          number: number, name: TRAIN_NAMES[Math.floor(rnd() * TRAIN_NAMES.length)] + ' (sample)',
          from: frm, to: to, travel_date: dateStr,
          dep_min: dep, arr_min: arrTotal % 1440, day_offset: Math.floor(arrTotal / 1440),
          duration_min: dur, distance_km: km, runs: 'Daily', classes: classes
        });
      }
      out.sort(function (a, b) { return a.dep_min - b.dep_min; });
      return out;
    },
    pnrStatus: function (pnr) {
      var seed = hash32(String(pnr)), rnd = rngFrom(seed);
      var ok = seed % 3 !== 0;
      return {
        pnr: pnr, status: ok ? 'CONFIRMED' : 'WAITLIST',
        coach: ok ? 'S' + (1 + Math.floor(rnd() * 8)) : null,
        berth: ok ? ['LOWER', 'MIDDLE', 'UPPER', 'SIDE LOWER'][Math.floor(rnd() * 4)] : null,
        authoritative: false, source: SampleProvider.name
      };
    },
    verifyBooking: function (pnr) {
      return {
        verified: false, authoritative: false, simulated: true,
        detail: SampleProvider.pnrStatus(pnr),
        reason: 'Sample data cannot confirm a real booking. Configure an authoritative provider ' +
          '(IRCTC web services through an authorised partner, a licensed data API, or CRIS Pravah) ' +
          'to turn this into a verified confirmation.'
      };
    }
  };

  var PROVIDER = SampleProvider;

  function fareFor(cls, km) {
    var base = CLASSES[cls][1] * km + { '2S': 15, SL: 25, '3A': 60, '2A': 85, '1A': 120, CC: 55, EC: 95 }[cls];
    return Math.round(base / 5) * 5;
  }

  // --------------------------------------------------------------- ranking
  function bestClass(train, wanted) {
    if (wanted && train.classes[wanted]) return wanted;
    var order = ['3A', 'SL', '2A', 'CC', '2S', '1A', 'EC'];
    for (var i = 0; i < order.length; i++) {
      var c = order[i];
      if (train.classes[c] && train.classes[c].status !== 'REGRET') return c;
    }
    return Object.keys(train.classes)[0];
  }

  function compareTrains(trains, sort, wanted) {
    var rows = trains.map(function (t) {
      var cls = bestClass(t, wanted);
      return { number: t.number, duration_min: t.duration_min, dep_min: t.dep_min, fare: t.classes[cls].fare, status: t.classes[cls].status, best_class: cls };
    });
    if (!rows.length) return { cheapest: null, fastest: null, recommended: null };
    var cheapest = rows.slice().sort(function (a, b) { return a.fare - b.fare || a.duration_min - b.duration_min; })[0];
    var fastest = rows.slice().sort(function (a, b) { return a.duration_min - b.duration_min || a.fare - b.fare; })[0];
    var minD = Math.min.apply(null, rows.map(function (r) { return r.duration_min; }));
    var maxD = Math.max.apply(null, rows.map(function (r) { return r.duration_min; }));
    var minF = Math.min.apply(null, rows.map(function (r) { return r.fare; }));
    var maxF = Math.max.apply(null, rows.map(function (r) { return r.fare; }));
    var scored = rows.map(function (r) {
      var dn = (r.duration_min - minD) / (maxD - minD || 1);
      var fn = (r.fare - minF) / (maxF - minF || 1);
      var awkward = (r.dep_min >= 0 && r.dep_min <= 300) ? 1 : 0;
      var avail = { AVAILABLE: 0, RAC: 0.12, WAITLIST: 0.28, REGRET: 0.6 }[r.status];
      return { r: r, score: 0.40 * dn + 0.35 * fn + 0.10 * awkward + 0.15 * avail };
    }).sort(function (a, b) { return a.score - b.score; });
    var rec = scored[0].r, reason;
    if (sort === 'CHEAPEST') { rec = cheapest; reason = 'Cheapest option you can actually board'; }
    else if (sort === 'FASTEST') { rec = fastest; reason = 'Shortest journey time'; }
    else reason = 'Best balance of fare, duration, departure time and availability';
    return { cheapest: cheapest.number, fastest: fastest.number, recommended: rec.number, reason: reason };
  }

  function validatePassenger(p) {
    var errs = [];
    var name = String(p.name || '').trim();
    if (name.length < 2 || name.length > 50 || !/^[A-Za-z][A-Za-z .'-]*$/.test(name)) errs.push('Name must be 2-50 letters (spaces allowed).');
    var age = parseInt(p.age, 10);
    if (!(age >= 1 && age <= 120)) errs.push('Age must be between 1 and 120.');
    if (['M', 'F', 'O'].indexOf(String(p.gender || '').toUpperCase()) < 0) errs.push('Gender must be M, F or O.');
    if (['LOWER', 'MIDDLE', 'UPPER', 'SIDE_LOWER', 'WINDOW', 'NO_PREF'].indexOf(String(p.berth || 'NO_PREF').toUpperCase()) < 0) errs.push('Berth preference is not recognised.');
    return errs;
  }

  function computeAmount(train, cls, quota, paxCount) {
    var fare = train.classes[cls].fare;
    var base = fare * paxCount;
    var tatkal = quota === 'TQ' ? Math.round((0.30 * base + 100 * paxCount) / 5) * 5 : 0;
    return {
      per_passenger: fare, passengers: paxCount, base: base, tatkal_charge: tatkal,
      convenience_fee: 0, insurance: 0, total: base + tatkal,
      note: 'Convenience fee and payment charges, if any, are applied by IRCTC on the official channel. This app never collects money.'
    };
  }

  // ---------------------------------------------------------------- storage
  var Store = (function () {
    var mem = {};
    var ls = (typeof localStorage !== 'undefined') ? localStorage : null;
    return {
      get: function (k, def) {
        try {
          var raw = ls ? ls.getItem(k) : mem[k];
          return raw ? JSON.parse(raw) : def;
        } catch (e) { return def; }
      },
      set: function (k, v) {
        var raw = JSON.stringify(v);
        try { if (ls) ls.setItem(k, raw); else mem[k] = raw; } catch (e) { mem[k] = raw; }
      }
    };
  })();

  function passengersList() {
    var list = Store.get('passengers', null);
    if (!list) {
      list = [
        { id: 1, name: 'Test Passenger', age: 30, gender: 'M', berth: 'LOWER' },
        { id: 2, name: 'Test Companion', age: 28, gender: 'F', berth: 'WINDOW' }
      ];
      Store.set('passengers', list);
    }
    return list;
  }
  function addPassenger(p) {
    var list = passengersList();
    p.id = (list.reduce(function (m, x) { return Math.max(m, x.id); }, 0) || 0) + 1;
    list.push(p);
    Store.set('passengers', list);
    return p;
  }
  function history() { return Store.get('history', []); }
  function pushHistory(rec) {
    var h = history();
    h.unshift(rec);
    Store.set('history', h.slice(0, 25));
  }
  function saveSession(s) { s.updated = nowISO(); Store.set('session:' + s.id, s); }
  function loadSession(id) { return Store.get('session:' + id, null); }

  // ----------------------------------------------------------------- engine
  function ev(s, title, detail, actor) {
    s.events.push({ ts: nowISO(), state: s.state, actor: actor || 'agent', title: title, detail: detail });
  }

  function newSession(text) {
    var s = {
      id: 'S' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      created: nowISO(), updated: nowISO(), raw_text: text || '',
      state: 'NEW', intent: {}, trains: [], comparison: {}, selection: {},
      passengers: [], draft: {}, amount: {}, handoff: {}, booking: {},
      authorization: {}, events: [], errors: []
    };
    ev(s, 'Session started', 'Agent received: \u201c' + (text || '(empty)') + '\u201d');
    return s;
  }

  function hNew(s) {
    var it = parseIntent(s.raw_text);
    s.intent = it;
    var parts = [];
    if (it.from) parts.push('from ' + STATION_BY_CODE[it.from][1]);
    if (it.to) parts.push('to ' + STATION_BY_CODE[it.to][1]);
    if (it.date) parts.push('on ' + it.date);
    if (it.cls) parts.push('class ' + CLASSES[it.cls][0]);
    if (it.pax) parts.push(it.pax + ' passenger(s)');
    ev(s, 'Request understood', (parts.join(', ') || 'Nothing usable yet') + '  (confidence ' + it.confidence.toFixed(2) + ')');
    s.missing = it.missing;
    if (s.missing.length) {
      s.state = 'NEED_INFO';
      ev(s, 'Asking for missing details', s.missing.map(function (m) { return QUESTIONS[m]; }).join(', '), 'user');
    } else s.state = 'SEARCH';
  }

  function hSearch(s) {
    var it = s.intent, frm = it.from, to = it.to, d = it.date;
    ev(s, 'Stations resolved', STATION_BY_CODE[frm][1] + ' (' + frm + ') \u2192 ' + STATION_BY_CODE[to][1] + ' (' + to + ')');
    ev(s, 'Date resolved', d);
    var trains = PROVIDER.trainsBetween(frm, to, d);
    if (!trains.length) { s.state = 'FAILED'; s.errors.push('No trains found between ' + frm + ' and ' + to + ' on ' + d + '.'); ev(s, 'Stopped', s.errors[s.errors.length - 1]); return; }
    s.trains = trains;
    ev(s, 'Trains searched', trains.length + ' trains found, ' + trains[0].distance_km + ' km route');
    var cmp = compareTrains(trains, it.sort, it.cls);
    s.comparison = cmp;
    var cmpCls = it.cls ? CLASSES[it.cls][0] : CLASSES[bestClass(trains[0], null)][0];
    ev(s, 'Compared', 'Cheapest ' + cmp.cheapest + ', fastest ' + cmp.fastest + ', recommended ' + cmp.recommended + ' (' + cmpCls + '). ' + cmp.reason + '.');
    var avail = trains.filter(function (t) {
      return Object.keys(t.classes).some(function (c) { return t.classes[c].status === 'AVAILABLE'; });
    }).length;
    ev(s, 'Availability checked', avail + ' of ' + trains.length + ' trains have at least one class available. Source: ' + PROVIDER.name + '.');
    s.state = 'SELECT';
    ev(s, 'Waiting for your choice', 'Pick a train and class. Nothing is booked yet.', 'user');
  }

  function hDraft(s) {
    var sel = s.selection;
    var train = s.trains.filter(function (t) { return t.number === sel.train_no; })[0];
    var amount = computeAmount(train, sel.cls, sel.quota, s.passengers.length);
    s.amount = amount;
    s.draft = {
      train_number: train.number, train_name: train.name,
      from: STATION_BY_CODE[train.from][1], from_code: train.from,
      to: STATION_BY_CODE[train.to][1], to_code: train.to,
      travel_date: train.travel_date,
      departure: fmtTime(train.dep_min),
      arrival: fmtTime(train.arr_min) + (train.day_offset ? ' (+' + train.day_offset + ' day)' : ''),
      class: sel.cls, class_label: CLASSES[sel.cls][0], quota: sel.quota,
      passengers: s.passengers, boarding_point: STATION_BY_CODE[train.from][1]
    };
    ev(s, 'Booking fields filled', train.number + ' ' + train.name + ', ' + sel.cls + ', ' + train.travel_date + ', ' + s.passengers.length + ' passenger(s)');
    ev(s, 'Passengers validated', s.passengers.map(function (p) { return p.name + ' (' + p.age + ')'; }).join(', '));
    var berths = {}, keys = [];
    s.passengers.forEach(function (p) { if (!berths[p.berth]) { berths[p.berth] = 1; keys.push(p.berth); } });
    ev(s, 'Berth preference set', keys.sort().join(', '));
    ev(s, 'Amount computed', money(amount.total) + ' total (' + money(amount.per_passenger) + ' x ' + s.passengers.length + ')');
    s.state = 'AUTHORIZE';
    ev(s, 'Authorization required', 'Review the amount and give explicit authorisation. The agent cannot pay on its own.', 'user');
  }

  function hHandoff(s) {
    var d = s.draft, a = s.amount;
    s.handoff = {
      reason: 'Filling the booking form inside RailOne/IRCTC and completing payment is not permitted for third-party automation. IRCTC terms of use prohibit automation and scripting software, and agent rules prohibit the Tatkal robot, saving the booking form, and opening the Tatkal form before the permitted time.',
      deep_link: 'https://www.irctc.co.in/nget/train-search',
      deep_link_railone: 'https://railone.indianrailways.gov.in/',
      steps: [
        'Open the official app or site with the button below.',
        'Search the same train, date and class shown above.',
        'Add the passengers exactly as listed. Nothing is retyped from scratch \u2014 copy the summary.',
        'Pay the amount shown. The payment, OTP and bank authentication are yours.'
      ],
      copy_summary: d.train_number + ' ' + d.train_name + ' | ' + d.from_code + ' \u2192 ' + d.to_code + ' | ' + d.travel_date +
        ' | ' + d.departure + ' | ' + d.class_label + ' | ' + d.passengers.length + ' passenger(s): ' +
        d.passengers.map(function (p) { return p.name + ' ' + p.age + '/' + p.gender; }).join(', ') + ' | Total ' + money(a.total),
      resume: 'After paying, tap \u201cI have booked\u201d and enter the PNR. Your whole draft is kept.'
    };
    s.state = 'HANDOFF';
    ev(s, 'Handed over to you', 'Booking form and payment stay in the official channel. Draft preserved for resume.', 'user');
  }

  function hVerify(s) {
    var res = PROVIDER.verifyBooking(s.booking.pnr, s.draft);
    s.booking.verification = res;
    ev(s, res.verified ? 'Booking verified' : 'Booking NOT verified', res.verified ? ('Confirmed by ' + (res.source || 'authoritative source') + '.') : res.reason);
    s.state = 'DONE';
  }

  function hDone(s) {
    var d = s.draft, a = s.amount, b = s.booking;
    var verified = !!(b.verification && b.verification.verified);
    b.ticket = {
      pnr: b.pnr, status: verified ? 'VERIFIED' : 'UNVERIFIED',
      train: d.train_number + ' ' + d.train_name,
      journey: d.from + ' \u2192 ' + d.to + ' on ' + d.travel_date,
      class: d.class_label, passengers: d.passengers, fare_paid: a.total,
      verification: b.verification || {},
      document_note: 'Ticket PDF is downloaded from the official channel, not generated here.'
    };
    pushHistory({
      pnr: b.pnr, train_no: d.train_number, train_name: d.train_name,
      travel_date: d.travel_date, cls: d.class, amount: a.total,
      verified: verified, created: nowISO()
    });
    ev(s, 'Ticket saved', 'Stored on this device against PNR ' + b.pnr);
    ev(s, 'Notification queued', 'Push notification is sent by FCM in the production build.');
    ev(s, 'History updated', 'Booking added to your history');
    s.state = 'COMPLETED';
  }

  var HANDLERS = { NEW: hNew, SEARCH: hSearch, DRAFT: hDraft, VERIFY: hVerify, DONE: hDone };

  function advance(s) {
    for (var i = 0; i < 20; i++) {
      var st = s.state;
      if (TERMINAL[st]) break;
      var info = STATE_INFO[st] || ['agent'];
      if (info[0] === 'user') break;
      var h = HANDLERS[st];
      if (!h) { s.errors.push('No handler for state ' + st); s.state = 'FAILED'; break; }
      try { h(s); } catch (e) { s.errors.push(String(e)); ev(s, 'Stopped', String(e)); s.state = 'FAILED'; }
    }
    saveSession(s);
    return s;
  }

  // ------------------------------------------------------------ API actions
  function start(text) {
    text = String(text || '').trim();
    if (!text) return { error: 'Say what you want to book, in one line.' };
    return { state: advance(newSession(text)) };
  }

  function answer(s, slot, value) {
    var it = s.intent;
    if (slot === 'from' || slot === 'to') {
      var code = resolveStation(value);
      if (!code) return { error: 'Station not recognised: ' + value };
      it[slot] = code;
    } else if (slot === 'date') {
      var d = parseDate(value);
      if (!d) return { error: 'Date not understood: ' + value + '. Try "kal", "24 Dec" or 2026-12-24.' };
      it.date = d;
    } else return { error: 'Unknown slot ' + slot };
    it.missing = ['from', 'to', 'date'].filter(function (k) { return !it[k]; });
    ev(s, 'Detail captured', slot + ' = ' + value, 'user');
    s.missing = it.missing;
    s.state = s.missing.length ? 'NEED_INFO' : 'SEARCH';
    if (!s.missing.length) ev(s, 'All details present', 'Continuing automatically');
    return { state: advance(s) };
  }

  function select(s, trainNo, cls) {
    var train = s.trains.filter(function (t) { return t.number === trainNo; })[0];
    if (!train) return { error: 'Unknown train ' + trainNo };
    if (!train.classes[cls]) return { error: 'Train ' + trainNo + ' has no ' + cls + ' class.' };
    if (train.classes[cls].status === 'REGRET') return { error: trainNo + ' is REGRET (no seats) in ' + cls + '. Pick another class or train.' };
    s.selection = { train_no: trainNo, cls: cls, quota: s.intent.quota || 'GN' };
    ev(s, 'Train and class selected', trainNo + ' ' + train.name + ', ' + cls + ', quota ' + s.selection.quota, 'user');
    s.state = 'PASSENGERS';
    return { state: advance(s) };
  }

  function choosePassengers(s, ids) {
    var all = passengersList();
    var chosen = ids.map(function (id) { return all.filter(function (p) { return p.id === id; })[0]; }).filter(Boolean);
    if (!chosen.length) return { error: 'Select at least one passenger.' };
    if (chosen.length > 6) return { error: 'A single PNR allows at most 6 passengers.' };
    var errs = [];
    chosen.forEach(function (p) { validatePassenger(p).forEach(function (e) { errs.push(p.name + ': ' + e); }); });
    if (errs.length) return { error: errs.join(' ') };
    s.passengers = chosen;
    ev(s, 'Passenger profiles loaded', chosen.length + ' profile(s) from your device vault', 'user');
    s.state = 'DRAFT';
    return { state: advance(s) };
  }

  function authorize(s, method) {
    if (!s.amount || !s.amount.total) return { error: 'No amount computed yet.' };
    s.authorization = { method: method || 'UPI', amount: s.amount.total, at: nowISO(), explicit: true };
    ev(s, 'Payment authorised by you', money(s.amount.total) + ' via ' + s.authorization.method + '. Recorded with a timestamp. No money is charged by this app.', 'user');
    hHandoff(s);
    saveSession(s);
    return { state: s };
  }

  function booked(s) {
    if (!s.authorization || !s.authorization.explicit) return { error: 'Authorise the amount first.' };
    s.state = 'CONFIRM';
    ev(s, 'Marked as booked on the official channel', 'Waiting for the PNR to verify.', 'user');
    saveSession(s);
    return { state: s };
  }

  function submitPnr(s, pnr) {
    var clean = String(pnr || '').replace(/\D/g, '');
    if (clean.length !== 10) return { error: 'A PNR is 10 digits. Got "' + pnr + '".' };
    s.booking = { pnr: clean, captured_at: nowISO() };
    ev(s, 'PNR captured', clean, 'user');
    s.state = 'VERIFY';
    return { state: advance(s) };
  }

  function cancel(s) {
    s.state = 'CANCELLED';
    ev(s, 'Cancelled', 'Cancelled by the user', 'user');
    saveSession(s);
    return { state: s };
  }

  function view(s) {
    var info = STATE_INFO[s.state] || ['agent', s.state, ''];
    return {
      id: s.id, state: s.state, actor: info[0], label: info[1], description: info[2],
      events: s.events, intent: s.intent, missing: s.missing || [],
      questions: (s.missing || []).map(function (m) { return { slot: m, text: QUESTIONS[m] }; }),
      trains: s.trains, comparison: s.comparison, selection: s.selection,
      draft: s.draft, amount: s.amount, handoff: s.handoff, booking: s.booking,
      errors: s.errors, today: isoOf(todayIST()), version: VERSION, build: BUILD,
      provider: { name: PROVIDER.name, sample: PROVIDER.sample, authoritative: PROVIDER.authoritative }
    };
  }

  function bootstrap() {
    return {
      version: VERSION, build: BUILD,
      provider: { name: PROVIDER.name, sample: PROVIDER.sample, authoritative: PROVIDER.authoritative },
      policy: POLICY, passengers: passengersList(), history: history(),
      examples: [
        'kal subah Bangalore se Chennai, sleeper, do log, window seat',
        'Pune se Delhi 24 December, 3AC, sabse sasta',
        'Mumbai se Ahmedabad parso, chair car'
      ],
      today: isoOf(todayIST())
    };
  }

  var RailOne = {
    VERSION: VERSION, BUILD: BUILD,
    start: start, answer: answer, select: select, choosePassengers: choosePassengers,
    authorize: authorize, booked: booked, submitPnr: submitPnr, cancel: cancel,
    view: view, bootstrap: bootstrap, policy: function () { return POLICY; },
    passengers: passengersList, addPassenger: addPassenger, history: history,
    validatePassenger: validatePassenger, resolveStation: resolveStation,
    parseIntent: parseIntent, parseDate: parseDate,
    money: money, fmtTime: fmtTime, CLASSES: CLASSES, STATION_BY_CODE: STATION_BY_CODE
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = RailOne;
  global.RailOne = RailOne;
})(typeof window !== 'undefined' ? window : globalThis);
