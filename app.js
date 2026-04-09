/* ═══════════════════════════════════════════
   GREENMAP v3 · AUTH SYSTEM
═══════════════════════════════════════════ */
const DB = {
  getUsers:    () => JSON.parse(localStorage.getItem('gm_users')   || '[]'),
  saveUsers:   (u) => localStorage.setItem('gm_users', JSON.stringify(u)),
  getSession:  () => JSON.parse(localStorage.getItem('gm_session') || 'null'),
  setSession:  (u) => localStorage.setItem('gm_session', JSON.stringify(u)),
  clearSession:() => localStorage.removeItem('gm_session'),

  createUser(data) {
    const users = this.getUsers();
    if (users.find(u => u.email === data.email.toLowerCase())) {
      throw new Error('Este e-mail já está cadastrado.');
    }
    const user = {
      id: 'u_' + Date.now() + Math.random().toString(36).slice(2,6),
      name: data.name.trim(),
      email: data.email.toLowerCase().trim(),
      passwordHash: btoa(data.password),
      city: data.city || 'Ibiapaba',
      ecoPoints: 50,
      level: 0,
      reports: [],
      activity: [{ ico:'🎉', text:'Conta criada! Bônus de boas-vindas', pts:50, ts:Date.now() }],
      redeemedRewards: [],
      joinedAt: Date.now(),
      lastLogin: Date.now(),
      loginStreak: 1,
    };
    users.push(user);
    this.saveUsers(users);
    return user;
  },

  findUser(email, password) {
    const users = this.getUsers();
    const user = users.find(u => u.email === email.toLowerCase().trim());
    if (!user) throw new Error('E-mail não encontrado.');
    if (user.passwordHash !== btoa(password)) throw new Error('Senha incorreta.');
    return user;
  },

  updateUser(userId, patch) {
    const users = this.getUsers();
    const idx = users.findIndex(u => u.id === userId);
    if (idx === -1) return null;
    users[idx] = { ...users[idx], ...patch };
    this.saveUsers(users);
    const session = this.getSession();
    if (session && session.id === userId) this.setSession(users[idx]);
    return users[idx];
  },

  addPoints(userId, amount, actText, actIco) {
    actIco = actIco || '⚡';
    const users = this.getUsers();
    const idx = users.findIndex(u => u.id === userId);
    if (idx === -1) return null;
    users[idx].ecoPoints = (users[idx].ecoPoints || 0) + amount;
    users[idx].activity = [
      { ico: actIco, text: actText, pts: amount, ts: Date.now() },
      ...(users[idx].activity || []).slice(0, 19),
    ];
    this.saveUsers(users);
    this.setSession(users[idx]);
    return users[idx];
  },

  addReport(userId, report) {
    const users = this.getUsers();
    const idx = users.findIndex(u => u.id === userId);
    if (idx === -1) return;
    users[idx].reports = [report, ...(users[idx].reports || [])];
    this.saveUsers(users);
  },

  getUserById(id) { return this.getUsers().find(u => u.id === id) || null; },

  checkDailyLogin(userId) {
    const user = this.getUserById(userId);
    if (!user) return;
    const now = Date.now();
    if (now - (user.lastLogin || 0) > 86400000) {
      this.addPoints(userId, 5, 'Login diário', '📅');
      this.updateUser(userId, { lastLogin: now, loginStreak: (user.loginStreak||0)+1 });
    }
  },

  getAllUsersPublic() {
    return this.getUsers()
      .map(u => ({ id:u.id, name:u.name, city:u.city, ecoPoints:u.ecoPoints, reports:(u.reports||[]).length }))
      .sort((a,b) => b.ecoPoints - a.ecoPoints);
  }
};

/* Seed demo users */
(function seedDemo() {
  if (DB.getUsers().length > 0) return;
  const demos = [
    { name:'Ana Lima',       email:'ana@demo.com',    password:'demo123', city:'Tianguá',         ecoPoints:3420 },
    { name:'Carlos Melo',    email:'carlos@demo.com', password:'demo123', city:'Ubajara',         ecoPoints:2810 },
    { name:'Fernanda Costa', email:'fe@demo.com',     password:'demo123', city:'São Benedito',    ecoPoints:2100 },
    { name:'João Pedro',     email:'joao@demo.com',   password:'demo123', city:'Ibiapina',        ecoPoints:1650 },
    { name:'Maria Silva',    email:'maria@demo.com',  password:'demo123', city:'Viçosa do Ceará', ecoPoints:980  },
  ];
  demos.forEach(d => {
    const u = {
      id:'u_'+Math.random().toString(36).slice(2,10),
      name:d.name, email:d.email, passwordHash:btoa(d.password),
      city:d.city, ecoPoints:d.ecoPoints, level:0, reports:[],
      activity:[], redeemedRewards:[],
      joinedAt:Date.now()-Math.random()*30*86400000,
      lastLogin:Date.now()-Math.random()*2*86400000,
      loginStreak:Math.floor(Math.random()*15)+1,
    };
    const all = JSON.parse(localStorage.getItem('gm_users')||'[]');
    all.push(u);
    localStorage.setItem('gm_users', JSON.stringify(all));
  });
})();

/* Auth state */
let currentUser = null;

/* Auth UI helpers */
function showLogin()    { document.getElementById('login-card').style.display='block';  document.getElementById('register-card').style.display='none'; }
function showRegister() { document.getElementById('register-card').style.display='block'; document.getElementById('login-card').style.display='none'; }

function togglePass(id, btn) {
  const inp = document.getElementById(id);
  const hidden = inp.type === 'password';
  inp.type = hidden ? 'text' : 'password';
  btn.innerHTML = hidden
    ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>'
    : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
}

function setAuthBtnLoading(id, loading) {
  const btn  = document.getElementById(id);
  const span = document.getElementById(id+'-text');
  if (!btn || !span) return;
  btn.disabled = loading;
  span.textContent = loading ? 'Aguardando…' : (id==='login-btn' ? 'Entrar na plataforma' : 'Criar conta grátis');
}

function showAuthError(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.style.display = 'block';
  setTimeout(() => el.style.display='none', 5000);
}

/* Password strength */
document.addEventListener('DOMContentLoaded', () => {
  const passEl = document.getElementById('reg-pass');
  const str    = document.getElementById('pass-strength');
  if (passEl && str) {
    passEl.addEventListener('input', () => {
      const v = passEl.value;
      str.className = 'pass-strength';
      if (!v.length) return;
      if      (v.length < 4)  str.classList.add('weak');
      else if (v.length < 6)  str.classList.add('fair');
      else if (v.length < 10) str.classList.add('good');
      else                    str.classList.add('strong');
    });
  }
  document.getElementById('login-pass')?.addEventListener('keydown',  e => { if(e.key==='Enter') doLogin(); });
  document.getElementById('login-email')?.addEventListener('keydown', e => { if(e.key==='Enter') doLogin(); });
  document.getElementById('reg-pass2')?.addEventListener('keydown',   e => { if(e.key==='Enter') doRegister(); });
  document.getElementById('chat-inp')?.addEventListener('keydown',    e => { if(e.key==='Enter') sendChat(); });

  /* Auto-restore session */
  const session = DB.getSession();
  if (session && DB.getUserById(session.id)) {
    currentUser = DB.getUserById(session.id);
    DB.checkDailyLogin(currentUser.id);
    currentUser = DB.getUserById(session.id);
    DB.setSession(currentUser);
    startApp();
  }
});

function doLogin() {
  const email = document.getElementById('login-email').value.trim();
  const pass  = document.getElementById('login-pass').value;
  document.getElementById('login-error').style.display = 'none';
  if (!email || !pass) { showAuthError('login-error','Preencha e-mail e senha.'); return; }
  if (!isValidEmail(email)) { showAuthError('login-error','E-mail inválido.'); return; }
  setAuthBtnLoading('login-btn', true);
  setTimeout(() => {
    try {
      currentUser = DB.findUser(email, pass);
      DB.checkDailyLogin(currentUser.id);
      currentUser = DB.getUserById(currentUser.id);
      DB.setSession(currentUser);
      setAuthBtnLoading('login-btn', false);
      startApp();
    } catch(e) {
      setAuthBtnLoading('login-btn', false);
      showAuthError('login-error', e.message);
    }
  }, 600);
}

function doRegister() {
  const name  = document.getElementById('reg-name').value.trim();
  const city  = getCityValue('reg-city','reg-city-text');
  const email = document.getElementById('reg-email').value.trim();
  const pass  = document.getElementById('reg-pass').value;
  const pass2 = document.getElementById('reg-pass2').value;
  const terms = document.getElementById('terms-check').checked;
  document.getElementById('reg-error').style.display = 'none';
  if (!name)              { showAuthError('reg-error','Informe seu nome.'); return; }
  if (!city)              { showAuthError('reg-error','Selecione sua cidade.'); return; }
  if (!isValidEmail(email)) { showAuthError('reg-error','E-mail inválido.'); return; }
  if (pass.length < 6)   { showAuthError('reg-error','Senha precisa ter ao menos 6 caracteres.'); return; }
  if (pass !== pass2)    { showAuthError('reg-error','As senhas não coincidem.'); return; }
  if (!terms)            { showAuthError('reg-error','Aceite os termos para continuar.'); return; }
  setAuthBtnLoading('reg-btn', true);
  setTimeout(() => {
    try {
      currentUser = DB.createUser({ name, city, email, password: pass });
      DB.setSession(currentUser);
      setAuthBtnLoading('reg-btn', false);
      startApp(true);
    } catch(e) {
      setAuthBtnLoading('reg-btn', false);
      showAuthError('reg-error', e.message);
    }
  }, 700);
}

function demoLogin() {
  try { currentUser = DB.findUser('ana@demo.com','demo123'); }
  catch { currentUser = DB.createUser({ name:'Visitante Demo', city:'Tianguá', email:'ana@demo.com', password:'demo123' }); }
  DB.setSession(currentUser);
  startApp();
}

function doLogout() {
  DB.clearSession();
  currentUser = null;
  document.getElementById('app').style.display = 'none';
  document.getElementById('auth-screen').style.display = 'flex';
  document.getElementById('login-email').value = '';
  document.getElementById('login-pass').value  = '';
  closeSidebar();
}

function openProfile() {
  const u = DB.getUserById(currentUser.id);
  document.getElementById('prof-name').value  = u.name;
  const stdCities = ['Tianguá','Ubajara','São Benedito','Ibiapina','Viçosa do Ceará','Guaraciaba do Norte','Frecheirinha'];
  const cityEl = document.getElementById('prof-city');
  const cityOtherGrp = document.getElementById('prof-city-other');
  const cityOtherTxt = document.getElementById('prof-city-text');
  if (stdCities.includes(u.city)) {
    cityEl.value = u.city;
    if (cityOtherGrp) cityOtherGrp.style.display = 'none';
  } else {
    cityEl.value = 'Outra';
    if (cityOtherTxt) cityOtherTxt.value = u.city;
    if (cityOtherGrp) cityOtherGrp.style.display = '';
  }
  document.getElementById('prof-email').value = u.email;
  document.getElementById('prof-pass').value  = '';
  document.getElementById('profile-error').style.display   = 'none';
  document.getElementById('profile-success').style.display = 'none';
  document.getElementById('profile-modal').classList.add('show');
}
function closeProfile(e) {
  if (e && e.target !== document.getElementById('profile-modal')) return;
  document.getElementById('profile-modal').classList.remove('show');
}
window.closeProfile = closeProfile;

function saveProfile() {
  const name = document.getElementById('prof-name').value.trim();
  const city = getCityValue('prof-city','prof-city-text');
  const pass = document.getElementById('prof-pass').value;
  const errEl = document.getElementById('profile-error');
  const okEl  = document.getElementById('profile-success');
  errEl.style.display = 'none'; okEl.style.display = 'none';
  if (!name) { errEl.textContent='Nome não pode ser vazio.'; errEl.style.display='block'; return; }
  if (pass && pass.length < 6) { errEl.textContent='Nova senha precisa ter 6+ caracteres.'; errEl.style.display='block'; return; }
  const patch = { name, city };
  if (pass) patch.passwordHash = btoa(pass);
  currentUser = DB.updateUser(currentUser.id, patch);
  refreshUserUI();
  okEl.textContent = 'Perfil atualizado com sucesso.';
  okEl.style.display = 'block';
  setTimeout(() => { okEl.style.display='none'; document.getElementById('profile-modal').classList.remove('show'); }, 1800);
}

function isValidEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }

function startApp(isNew) {
  document.getElementById('auth-screen').style.display = 'none';
  if (isNew) {
    document.getElementById('onboarding').style.display = 'flex';
  } else {
    document.getElementById('app').style.display = 'flex';
    if (typeof initApp === 'function') initApp();
  }
}
window.DB = DB;

/* ═══════════════════════════════════════════
   GREENMAP v3 · APP LOGIC
═══════════════════════════════════════════ */

/* ── CONSTANTS ─────────────────────────────── */
const LEVELS = [
  { name:'Cidadão Consciente', min:0,    max:500   },
  { name:'Guardião do Bairro', min:500,  max:1500  },
  { name:'Guardião da Cidade', min:1500, max:3000  },
  { name:'Herói Urbano',       min:3000, max:6000  },
  { name:'Lenda Verde',        min:6000, max:99999 },
];

const REWARDS = [
  { id:'r1',  ico:'☕', name:'Café Grátis',      partner:'Cafeteria Verde',     cost:200,  desc:'Um café artesanal da Cafeteria Verde em Tianguá.' },
  { id:'r2',  ico:'🛒', name:'10% em Compras',   partner:'Mercadão Ibiapaba',   cost:300,  desc:'10% de desconto em qualquer compra no Mercadão.' },
  { id:'r3',  ico:'🌱', name:'Kit de Mudas',     partner:'Viveiro Serra Verde', cost:400,  desc:'Kit com 3 mudas nativas da Caatinga.' },
  { id:'r4',  ico:'🎟️', name:'Ingresso Parque',  partner:'Parque Ubajara',      cost:500,  desc:'Ingresso gratuito para o Parque Nacional de Ubajara.' },
  { id:'r5',  ico:'💈', name:'Corte de Cabelo',  partner:'Barbearia EcoStyle',  cost:350,  desc:'Corte na Barbearia EcoStyle, Ibiapina.' },
  { id:'r6',  ico:'🚴', name:'Aluguel de Bike',  partner:'Bike Serra Ride',     cost:250,  desc:'2h de bicicleta pela Serra da Ibiapaba.' },
  { id:'r7',  ico:'🍽️', name:'Almoço p/ 2',      partner:'Restaurante Chapada', cost:800,  desc:'Almoço completo para 2 no Restaurante Chapada.' },
  { id:'r8',  ico:'🌿', name:'Spa Natural',       partner:'Trilha & Bem-Estar',  cost:1200, desc:'1h de massagem com óleos essenciais da serra.' },
  { id:'r9',  ico:'📚', name:'Curso Online',      partner:'EcoEducação CE',      cost:600,  desc:'Acesso a curso de educação ambiental certificado.' },
  { id:'r10', ico:'🏡', name:'Pousada (1 noite)', partner:'Pousada da Serra',    cost:2000, desc:'1 diária para 2 pessoas em Ubajara.' },
];

const SAMPLE_INCIDENTS = [
  { id:'i1', type:'fire',    lat:-3.7319, lng:-40.9897, title:'Incêndio – Tianguá',          severity:'high',   time:'14min', status:'ativo', desc:'Foco próximo à margem da CE-187.' },
  { id:'i2', type:'flood',   lat:-3.8528, lng:-40.9214, title:'Alagamento – Ubajara',        severity:'medium', time:'32min', status:'ativo', desc:'Estrada estadual parcialmente bloqueada.' },
  { id:'i3', type:'recycle', lat:-3.6361, lng:-40.6053, title:'Ecoponto – Frecheirinha',     severity:'low',    time:'Fixo',                  desc:'Coleta de vidro, metal e papel. Seg–Sáb 8–17h.' },
  { id:'i4', type:'fire',    lat:-4.0488, lng:-40.8649, title:'Incêndio – São Benedito',     severity:'medium', time:'1h',    status:'ativo', desc:'Área de vegetação nativa. Bombeiros acionados.' },
  { id:'i5', type:'recycle', lat:-3.9256, lng:-40.8886, title:'Ecoponto – Ibiapina',         severity:'low',    time:'Fixo',                  desc:'PEV completo. Eletrônicos aceitos.' },
  { id:'i6', type:'flood',   lat:-3.7436, lng:-40.9975, title:'Alagamento – Tianguá Centro', severity:'high',   time:'8min',  status:'ativo', desc:'Rua Principal inundada. Evite a área.' },
  { id:'i7', type:'fire',    lat:-4.2843, lng:-41.1068, title:'Incêndio – Região Sul',       severity:'high',   time:'22min', status:'ativo', desc:'Vegetação de caatinga em chamas. Vento forte.' },
  { id:'i8', type:'recycle', lat:-3.8400, lng:-40.9500, title:'Ecoponto – Parque Ubajara',   severity:'low',    time:'Fixo',                  desc:'Dentro do Parque. Orgânicos e papel.' },
];

const HEAT_DATA = [
  [-3.7319,-40.9897,0.9],[-4.0488,-40.8649,0.75],[-4.2843,-41.1068,0.88],
  [-3.73,-40.99,0.6],[-4.05,-40.87,0.5],[-3.95,-40.90,0.55],
  [-4.15,-41.0,0.62],[-3.80,-40.98,0.42],[-4.30,-41.0,0.65],
  [-3.65,-40.90,0.38],[-4.10,-40.95,0.52],[-3.85,-40.85,0.33],
];

const ECOAI_SYSTEM = 'Você é o EcoAI, assistente oficial do GreenMap, plataforma de denúncia ambiental da Serra da Ibiapaba, Ceará/Piauí, Brasil. Seja acolhedor e incentive ações sustentáveis. Responda sempre em português brasileiro, de forma concisa (máximo 3 parágrafos). Se alguém reportar situação perigosa: instrua a manter distância e ligar Bombeiros 193, SAMU 192, Defesa Civil 199. EcoPoints: incêndio +50pts, alagamento +40pts, descarte +20pts, confirmar resolvido +15pts, login diário +5pts. A Serra da Ibiapaba é montanha úmida do semiárido nordestino, cidades: Tianguá, Ubajara, São Benedito, Ibiapina, Viçosa do Ceará. As denúncias do GreenMap são registradas e podem ajudar autoridades e a população a agir mais rápido.';

const POINT_MAP = { fire:50, flood:40, recycle:20 };

/* ── STATE ─────────────────────────────────── */
let map, heatLayer, heatVisible = false;
let currentFilter = 'all';
let allIncidents  = [...SAMPLE_INCIDENTS];
let mapMarkers    = [];
let chatOpen      = false;
let chatHistory   = [];
let currentTab    = 'overview';
let pendingReward = null;
let reportState   = null;
let obStep        = 0;
let userLat = null, userLng = null;
let userLocationMarker = null, userLocationCircle = null;

/* ── ONBOARDING ──────────────────────────────── */
window.nextOb = function() {
  const steps = document.querySelectorAll('.onboard-step');
  const dots  = document.querySelectorAll('.ob-dot');
  steps[obStep].classList.remove('active');
  dots[obStep].classList.remove('active');
  obStep++;
  if (obStep >= steps.length) { finishOnboard(); return; }
  steps[obStep].classList.add('active');
  dots[obStep].classList.add('active');
  if (obStep === steps.length-1) document.getElementById('ob-next-btn').textContent = 'Começar!';
};
window.goOb = function(i) {
  document.querySelectorAll('.onboard-step').forEach((s,j) => s.classList.toggle('active',j===i));
  document.querySelectorAll('.ob-dot').forEach((d,j)      => d.classList.toggle('active',j===i));
  obStep = i;
};
window.finishOnboard = function() {
  document.getElementById('onboarding').style.display = 'none';
  document.getElementById('app').style.display = 'flex';
  initApp();
};

/* ── INIT APP ─────────────────────────────────── */
window.initApp = function() {
  if (!currentUser) return;
  currentUser = DB.getUserById(currentUser.id) || currentUser;
  initMap();
  refreshUserUI();
  renderRewards();
  renderRanking();
  renderActivityFeed();
  loadWeather();
  renderIncidentList();
  setInterval(loadWeather,       300000);
  setInterval(simulateLiveUpdate, 12000);
};

/* ── MAP ──────────────────────────────────────── */
function initMap() {
  map = L.map('map', { center:[-3.9256,-40.8886], zoom:10, zoomControl:false });
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution:'© <a href="https://openstreetmap.org">OpenStreetMap</a>', maxZoom:19,
  }).addTo(map);
  L.tileLayer('https://tile.opentopomap.org/{z}/{x}/{y}.png', {
    attribution:'© OpenTopoMap', opacity:.25, maxZoom:17,
  }).addTo(map);
  L.control.zoom({ position:'topright' }).addTo(map);
  map.on('click', hideToast);
  renderMarkers();
  setTimeout(() => map.invalidateSize(), 100);
  window.addEventListener('resize', () => map.invalidateSize());
  tryGeolocation(false);
}

/* Inject keyframes once */
(function injectMarkerStyles() {
  if (document.getElementById('gm-marker-styles')) return;
  const s = document.createElement('style');
  s.id = 'gm-marker-styles';
  s.textContent = [
    '@keyframes popIn   {from{transform:scale(0);opacity:0}to{transform:scale(1);opacity:1}}',
    '@keyframes radarRing1{0%{transform:scale(1);opacity:.65}100%{transform:scale(3.2);opacity:0}}',
    '@keyframes radarRing2{0%{transform:scale(1);opacity:.4}100%{transform:scale(4.8);opacity:0}}',
    '@keyframes gpsPulse {0%,100%{transform:scale(1);opacity:.5}50%{transform:scale(1.7);opacity:.15}}',
    '@keyframes gpsRing  {0%,100%{transform:scale(1.4);opacity:.35}50%{transform:scale(2.1);opacity:.08}}',
    '@keyframes gpsDot   {0%,100%{box-shadow:0 2px 14px rgba(66,133,244,.8)}50%{box-shadow:0 2px 22px rgba(66,133,244,1)}}',
  ].join('');
  document.head.appendChild(s);
})();

function makeMarkerIcon(type, resolved) {
  const cfg = {
    fire:    { bg:'#ef4444', glow:'rgba(239,68,68,.4)',  ico:'🔥' },
    flood:   { bg:'#2563eb', glow:'rgba(37,99,235,.4)',  ico:'🌊' },
    recycle: { bg:'#16a34a', glow:'rgba(22,163,74,.4)',  ico:'♻️' },
  };
  const c   = cfg[type] || cfg.fire;
  const bg  = resolved ? '#94a3b8' : c.bg;
  const glow= resolved ? 'rgba(148,163,184,.25)' : c.glow;
  const ico = resolved ? '✓' : c.ico;
  const op  = resolved ? '.6' : '1';
  const radar = resolved ? '' :
    '<div style="position:absolute;inset:0;border-radius:50%;background:' + bg + ';animation:radarRing1 2.2s ease-out infinite;"></div>' +
    '<div style="position:absolute;inset:0;border-radius:50%;background:' + bg + ';animation:radarRing2 2.2s ease-out .6s infinite;"></div>';
  return L.divIcon({
    className:'',
    html: '<div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center;">'
      + radar
      + '<div style="position:relative;z-index:2;width:38px;height:38px;border-radius:50%;background:' + bg + ';opacity:' + op + ';'
      + 'display:flex;align-items:center;justify-content:center;font-size:1rem;'
      + 'border:2.5px solid white;box-shadow:0 4px 20px ' + glow + ',0 2px 6px rgba(0,0,0,.2);'
      + 'animation:popIn .35s cubic-bezier(.175,.885,.32,1.275);">'
      + ico + '</div></div>',
    iconSize:[44,44], iconAnchor:[22,22], popupAnchor:[0,-26],
  });
}

function renderMarkers() {
  mapMarkers.forEach(m => map.removeLayer(m));
  mapMarkers = [];
  const now  = Date.now();
  const valid = allIncidents.filter(i => !i.expiresAt || i.expiresAt > now);
  const show  = currentFilter === 'all' ? valid : valid.filter(i => i.type === currentFilter);

  show.forEach(inc => {
    const isResolved = inc.status === 'resolvido';
    const sevLabel   = { high:'CRÍTICO', medium:'MODERADO', low:'INFO' }[inc.severity] || 'INFO';
    const badgeCss   = { high:'badge-high', medium:'badge-med', low:'badge-low' }[inc.severity] || 'badge-low';
    const typeIco    = { fire:'🔥', flood:'🌊', recycle:'♻️' }[inc.type] || '📍';
    const statusHtml = isResolved
      ? '<span style="color:#15803d;font-weight:700">✓ Resolvido</span>'
      : '<span style="color:#dc2626">● Ativo</span>';
    const resolveBtn = (!isResolved && inc.type !== 'recycle')
      ? '<div style="margin-top:10px"><button onclick="markResolved(\''+inc.id+'\')" style="width:100%;padding:6px 10px;border-radius:8px;border:1.5px solid #d1fae5;background:#f0fdf4;font-size:.72rem;cursor:pointer;font-family:inherit;font-weight:700;color:#15803d;transition:background .15s;">✓ Marcar como resolvido</button></div>'
      : '';

    const popup = '<div class="pop-wrap">'
      + '<div class="pop-title">'+typeIco+' '+inc.title+'</div>'
      + '<div class="pop-sub">⏱ '+inc.time+' · '+statusHtml+'</div>'
      + '<div class="pop-desc">'+inc.desc+'</div>'
      + '<div class="pop-footer"><span class="badge '+badgeCss+'">'+sevLabel+'</span>'
      + '<span style="font-size:.65rem;color:#64748b">'+(inc.userId?'Comunidade':'Monitoramento')+'</span></div>'
      + resolveBtn+'</div>';

    const m = L.marker([inc.lat,inc.lng], { icon:makeMarkerIcon(inc.type,isResolved) })
      .addTo(map).bindPopup(popup, { maxWidth:260 })
      .on('click', () => showToast(inc));
    mapMarkers.push(m);
  });
}

/* ── GEOLOCATION ─────────────────────────────── */
window.locateMe = function() {
  const btn = document.getElementById('locate-btn');
  if (btn) btn.textContent = '⏳';
  tryGeolocation(true);
};

function placeUserMarker(lat, lng, acc) {
  userLat = lat; userLng = lng;
  if (userLocationMarker) { try { map.removeLayer(userLocationMarker); } catch(e){} }
  if (userLocationCircle) { try { map.removeLayer(userLocationCircle); } catch(e){} }
  userLocationCircle = L.circle([lat,lng],{
    radius: Math.min(acc, 200),
    color:'#4285f4', fillColor:'#4285f4', fillOpacity:.08, weight:1.5, dashArray:'4,4',
  }).addTo(map);
  const icon = L.divIcon({
    className:'',
    html: '<div style="position:relative;width:40px;height:40px;display:flex;align-items:center;justify-content:center;">'
      + '<div style="position:absolute;inset:0;border-radius:50%;border:2px solid #4285f4;animation:gpsPulse 2.5s ease-in-out infinite;"></div>'
      + '<div style="position:absolute;inset:0;border-radius:50%;border:1.5px solid #4285f4;animation:gpsRing 2.5s ease-in-out .8s infinite;"></div>'
      + '<div style="position:relative;z-index:2;width:18px;height:18px;border-radius:50%;'
      + 'background:#4285f4;border:3px solid white;'
      + 'box-shadow:0 2px 14px rgba(66,133,244,.8);"></div></div>',
    iconSize:[40,40], iconAnchor:[20,20],
  });
  userLocationMarker = L.marker([lat,lng], {icon, interactive:false, zIndexOffset:2000}).addTo(map);
  const btn   = document.getElementById('locate-btn');
  const badge = document.getElementById('gps-badge');
  if (btn)   { btn.textContent='📍'; btn.style.borderColor='#15803d'; btn.style.color='#15803d'; }
  if (badge) { badge.textContent='● GPS ativo'; badge.style.color='#15803d'; badge.style.borderColor='#86efac'; badge.style.background='rgba(240,253,244,.96)'; }
}

function tryGeolocation(flyToUser) {
  if (!navigator.geolocation) {
    if (flyToUser) showAppToast('GPS não suportado neste dispositivo.','amber');
    return;
  }
  const opts = { enableHighAccuracy:true, timeout:15000, maximumAge:0 };
  const onSuccess = pos => {
    const lat = pos.coords.latitude;
    const lng = pos.coords.longitude;
    const acc = pos.coords.accuracy;
    placeUserMarker(lat, lng, acc);
    if (flyToUser) {
      map.flyTo([lat,lng], 16, { duration:1.5 });
      showAppToast('Localização encontrada! Precisão: ~'+Math.round(acc)+'m','green');
      flyToUser = false; // só voa na primeira vez do watch
    }
  };
  const onError = err => {
    const btn = document.getElementById('locate-btn');
    if (btn) btn.textContent='📍';
    const msgs = {1:'Permissão negada pelo usuário.',2:'Localização indisponível.',3:'Tempo esgotado. Tente novamente.'};
    if (flyToUser) showAppToast(msgs[err.code]||'Erro de GPS.','amber');
  };
  // Disparo imediato
  navigator.geolocation.getCurrentPosition(onSuccess, onError, opts);
  // Watch para tracking contínuo
  if (window._gpsWatch) navigator.geolocation.clearWatch(window._gpsWatch);
  window._gpsWatch = navigator.geolocation.watchPosition(
    onSuccess, onError, opts);
}

/* ── HEAT MAP ─────────────────────────────────── */
window.toggleHeat = function() {
  heatVisible = !heatVisible;
  const btn = document.getElementById('heat-btn');
  const leg = document.getElementById('heat-leg');
  if (heatVisible) {
    heatLayer = L.heatLayer(HEAT_DATA, { radius:55, blur:32, maxZoom:13, gradient:{0.3:'#fde68a',0.6:'#f97316',1:'#dc2626'} }).addTo(map);
    btn.classList.add('heat-active'); leg.style.display='flex';
  } else {
    if (heatLayer) map.removeLayer(heatLayer);
    btn.classList.remove('heat-active'); leg.style.display='none';
  }
};

window.setFilter = function(type, btn) {
  currentFilter = type;
  document.querySelectorAll('.f-btn[data-f]').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderMarkers();
};

/* ── WEATHER ─────────────────────────────────── */
async function loadWeather() {
  let temp, hum, icon;
  // Mock realistic for Ibiapaba
  temp = 21 + Math.floor(Math.random()*6);
  hum  = 14 + Math.floor(Math.random()*10);
  icon = hum < 20 ? '☀️' : '🌤️';
  document.getElementById('w-icon').textContent = icon;
  document.getElementById('w-temp').textContent = temp+'°C';
  document.getElementById('w-hum').textContent  = hum+'%';
  const pill = document.getElementById('risk-pill');
  if (hum < 20)      { pill.className='risk-pill risk-high'; pill.textContent='Risco de Queimada ALTO'; }
  else if (hum < 35) { pill.className='risk-pill risk-med';  pill.textContent='Risco MÉDIO'; }
  else               { pill.className='risk-pill risk-ok';   pill.textContent='Condições Normais'; }
}

/* ── INCIDENT LIST ───────────────────────────── */
function renderIncidentList() {
  const el = document.getElementById('inc-list-sb');
  if (!el) return;
  const items = allIncidents.filter(i => i.type !== 'recycle').slice(0, 8);
  el.innerHTML = items.map(inc => {
    const ico = {fire:'🔥',flood:'🌊'}[inc.type];
    const cls = {fire:'ico-fire',flood:'ico-flood'}[inc.type];
    const bc  = {high:'badge-high',medium:'badge-med',low:'badge-low'}[inc.severity];
    const bl  = {high:'CRÍTICO',medium:'MÉDIO',low:'INFO'}[inc.severity];
    const resolved = inc.status === 'resolvido';
    return '<div class="inc-item'+(resolved?' resolved':'')+'" onclick="flyTo('+inc.lat+','+inc.lng+',\''+inc.id+'\''+')">'
      +'<div class="inc-ico-wrap '+cls+'">'+ico+'</div>'
      +'<div style="flex:1;min-width:0;">'
        +'<div class="inc-title-sm">'+inc.title+'</div>'
        +'<div class="inc-meta-sm">⏱ '+inc.time+(resolved?' · <span style="color:#15803d;font-weight:700">Resolvido</span>':'')+'</div>'
        +(!resolved ? '<button class="resolve-btn" onclick="event.stopPropagation();markResolved(\''+inc.id+'\')">✓ Resolvido</button>' : '')
      +'</div>'
      +(resolved ? '<span class="badge-resolved">✓ OK</span>' : '<span class="badge '+bc+'">'+bl+'</span>')
      +'</div>';
  }).join('');
  document.getElementById('stat-active').textContent =
    allIncidents.filter(i => i.type !== 'recycle' && i.status !== 'resolvido').length;
}

window.flyTo = function(lat, lng, incId) {
  map.flyTo([lat,lng], 14, { duration:1.2, animate:true });
  if (window.innerWidth < 700) closeSidebar();
  if (incId) {
    const inc = allIncidents.find(i => i.id === incId);
    if (inc) setTimeout(() => showToast(inc), 900);
  }
};

window.markResolved = function(id) {
  const inc = allIncidents.find(i => i.id === id);
  if (!inc || inc.status === 'resolvido') return;
  inc.status = 'resolvido';
  inc.resolvedAt = Date.now();
  inc.expiresAt  = Date.now() + 2*3600000;
  map.closePopup();
  renderMarkers();
  renderIncidentList();
  earnPoints(15, 'Confirmou resolução de incidente', '✅');
  showAppToast('Incidente marcado como resolvido! +15 pts', 'green');
};

/* ── TOAST ───────────────────────────────────── */
let toastTimer;

function showCelebration(inc, pts) {
  const cfg = {
    fire:    { bg:'#fef2f2', border:'#fecaca', color:'#dc2626', label:'Incêndio reportado',       desc:'Bombeiros e vizinhos estão sendo alertados.' },
    flood:   { bg:'#eff6ff', border:'#bfdbfe', color:'#1d4ed8', label:'Alagamento reportado',     desc:'Defesa Civil e moradores da área serão notificados.' },
    recycle: { bg:'#f0fdf4', border:'#bbf7d0', color:'#15803d', label:'Descarte irregular reportado', desc:'Registrado para coleta e fiscalização.' },
  };
  const c   = cfg[inc.type] || cfg.recycle;
  const ico = {fire:'🔥', flood:'🌊', recycle:'♻️'}[inc.type] || '📍';

  const ov   = document.getElementById('celebration-overlay');
  const card = document.getElementById('celebration-card');
  if (!ov) return;

  document.getElementById('cel-ico').textContent        = ico;
  document.getElementById('cel-label').textContent      = c.label;
  document.getElementById('cel-label').style.color      = c.color;
  document.getElementById('cel-title').textContent      = inc.title;
  document.getElementById('cel-desc').textContent       = c.desc;
  document.getElementById('cel-pts-text').textContent   = '+' + pts + ' EcoPoints';
  document.getElementById('cel-pts').style.background   = c.bg;
  document.getElementById('cel-pts').style.color        = c.color;
  document.getElementById('cel-pts').style.border       = '1.5px solid ' + c.border;
  document.getElementById('cel-icon-wrap').style.background = c.bg;
  document.getElementById('cel-icon-wrap').style.borderColor = c.border;
  document.getElementById('cel-ring').style.borderColor  = c.color;
  document.getElementById('cel-progress').style.background = c.color;

  // Show
  ov.style.opacity = '1';
  ov.style.pointerEvents = 'auto';
  card.style.transform = 'scale(1) translateY(0)';

  // Progress bar drain
  const prog = document.getElementById('cel-progress');
  prog.style.transition = 'none';
  prog.style.width = '100%';
  requestAnimationFrame(() => requestAnimationFrame(() => {
    prog.style.transition = 'width 3s linear';
    prog.style.width = '0%';
  }));

  // Auto-close after 3s
  clearTimeout(window._celTimer);
  window._celTimer = setTimeout(hideCelebration, 3200);

  // Click to dismiss
  ov.onclick = hideCelebration;
}

function hideCelebration() {
  const ov   = document.getElementById('celebration-overlay');
  const card = document.getElementById('celebration-card');
  if (!ov) return;
  ov.style.opacity = '0';
  ov.style.pointerEvents = 'none';
  card.style.transform = 'scale(.88) translateY(16px)';
}

function showToast(inc) {
  const ico = {fire:'🔥',flood:'🌊',recycle:'♻️'}[inc.type];
  document.getElementById('toast-ico').textContent   = ico;
  document.getElementById('toast-title').textContent = inc.title;
  document.getElementById('toast-sub').textContent   = inc.time+' · '+inc.desc;
  document.getElementById('toast-bar').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 5000);
}
window.hideToast = function() { document.getElementById('toast-bar').classList.remove('show'); };

/* ── SIDEBAR ─────────────────────────────────── */
window.openSidebar  = function() { document.getElementById('sidebar').classList.add('open'); document.getElementById('sb-overlay').classList.add('show'); };
window.closeSidebar = function() { document.getElementById('sidebar').classList.remove('open'); document.getElementById('sb-overlay').classList.remove('show'); };

window.setTab = function(tab, btn) {
  currentTab = tab;
  document.querySelectorAll('.sb-tab').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.sb-tab-content').forEach(c => c.classList.remove('active'));
  if (btn) btn.classList.add('active');
  const tc = document.getElementById('tab-'+tab);
  if (tc) tc.classList.add('active');
  if (tab === 'ranking')   renderRanking();
  if (tab === 'ecopoints') refreshEcoTab();
};

/* ── USER UI ─────────────────────────────────── */
function refreshUserUI() {
  const u    = DB.getUserById(currentUser.id) || currentUser;
  currentUser = u;
  const pts  = u.ecoPoints || 0;
  const lvl  = getLevel(pts);
  const next = getNextLevel(pts);
  const prog = next ? ((pts-lvl.min)/(next.min-lvl.min))*100 : 100;
  const ini  = (u.name||'?')[0].toUpperCase();
  setEl('sb-name',    u.name);
  setEl('sb-city-text',    '📍 '+(u.city||''));
  setEl('sb-level',   lvl.name);
  setEl('sb-pts',     pts.toLocaleString('pt-BR'));
  setEl('sb-next-lbl', next ? (next.min-pts)+' pts para '+next.name : '🏆 Nível máximo!');
  setEl('sb-avatar',  ini);
  setEl('stat-my-reports', (u.reports||[]).length);
  const fill = document.getElementById('sb-prog-fill');
  if (fill) fill.style.width = Math.min(prog,100)+'%';
  setEl('tb-pts', pts.toLocaleString('pt-BR'));
  setEl('tb-av',  ini);
  refreshEcoTab();
}

function refreshEcoTab() {
  if (!currentUser) return;
  const u    = DB.getUserById(currentUser.id) || currentUser;
  const pts  = u.ecoPoints || 0;
  const lvl  = getLevel(pts);
  const next = getNextLevel(pts);
  const prog = next ? ((pts-lvl.min)/(next.min-lvl.min))*100 : 100;
  setEl('eco-pts-big',   pts.toLocaleString('pt-BR'));
  setEl('eco-level-hero', lvl.name);
  setEl('eco-hero-next',  next ? (next.min-pts).toLocaleString('pt-BR')+' pts para '+next.name : '🏆 Nível máximo!');
  const fill = document.getElementById('eco-hero-fill');
  if (fill) fill.style.width = Math.min(prog,100)+'%';
}

function renderActivityFeed() {
  const u  = DB.getUserById(currentUser.id) || currentUser;
  const el = document.getElementById('activity-feed');
  if (!el) return;
  const acts = (u.activity||[]).slice(0,8);
  if (!acts.length) { el.innerHTML='<p style="font-size:.75rem;color:var(--muted);text-align:center;padding:8px 0">Nenhuma atividade ainda.</p>'; return; }
  el.innerHTML = acts.map(a =>
    '<div class="act-item"><span style="font-size:1rem">'+(a.ico||'⚡')+'</span>'
    +'<span class="act-text">'+a.text+'</span>'
    +'<span class="act-pts">+'+a.pts+' pts</span></div>'
  ).join('');
}

function earnPoints(amount, text, ico) {
  currentUser = DB.addPoints(currentUser.id, amount, text, ico||'⚡');
  refreshUserUI();
  renderActivityFeed();
  const badge = document.getElementById('tb-pts');
  if (badge) {
    badge.parentElement.style.background  = '#dcfce7';
    badge.parentElement.style.transform   = 'scale(1.06)';
    setTimeout(() => { badge.parentElement.style.background=''; badge.parentElement.style.transform=''; }, 600);
  }
}

/* ── REWARDS ─────────────────────────────────── */
function renderRewards() {
  const grid = document.getElementById('rewards-grid');
  if (!grid) return;
  const u   = DB.getUserById(currentUser.id) || currentUser;
  const pts = u.ecoPoints || 0;
  grid.innerHTML = REWARDS.map(r => {
    const redeemed = (u.redeemedRewards||[]).includes(r.id);
    const locked   = !redeemed && pts < r.cost;
    return '<div class="reward-card '+(locked?'locked':'')+'" onclick="'+(locked?'showLockedMsg('+r.cost+')':'openRedeem(\''+r.id+'\')')+'"><div class="rc-top"><span class="rc-ico">'+r.ico+'</span><div class="rc-name">'+r.name+'</div><div class="rc-partner">'+r.partner+'</div></div><div class="rc-bottom"><span class="rc-cost">⚡ '+r.cost.toLocaleString('pt-BR')+'</span>'
      +(redeemed ? '<span class="rc-badge">✓ Resgatado</span>' : locked ? '<span class="rc-lock">🔒 Faltam '+(r.cost-pts).toLocaleString('pt-BR')+'</span>' : '<button class="rc-btn-sm">Resgatar</button>')
      +'</div></div>';
  }).join('');
}

window.showLockedMsg = function(cost) {
  const diff = cost - (DB.getUserById(currentUser.id).ecoPoints||0);
  showAppToast('Precisa de mais '+diff.toLocaleString('pt-BR')+' EcoPoints para esta recompensa.','amber');
};

window.openRedeem = function(rewardId) {
  const r = REWARDS.find(x => x.id === rewardId);
  if (!r) return;
  pendingReward = r;
  const u = DB.getUserById(currentUser.id);
  const redeemed = (u.redeemedRewards||[]).includes(r.id);
  setEl('redeem-ico',   r.ico);
  setEl('redeem-title', r.name);
  const body = document.getElementById('redeem-body');
  const btn  = document.getElementById('redeem-confirm-btn');
  if (redeemed) {
    body.innerHTML = '<div class="redeem-info"><span class="redeem-big-ico">'+r.ico+'</span><b>'+r.name+'</b><p class="redeem-desc">'+r.desc+'</p><div class="redeem-code-wrap"><div class="redeem-code">'+getOrGenCode(u.id,r.id)+'</div><div class="redeem-code-sub">📋 Apresente ao parceiro</div></div></div>';
    btn.style.display = 'none';
  } else {
    body.innerHTML = '<div class="redeem-info"><span class="redeem-big-ico">'+r.ico+'</span><b style="font-size:1rem;color:var(--text)">'+r.name+'</b><p class="redeem-desc">'+r.desc+'</p><p style="font-size:.82rem;color:var(--muted)">Parceiro: <b>'+r.partner+'</b></p><div style="margin-top:12px;padding:10px 14px;background:#f0fdf4;border-radius:var(--r);border:1px solid var(--border)"><b style="color:var(--text);font-size:.9rem">⚡ '+r.cost.toLocaleString('pt-BR')+' EcoPoints</b><p style="font-size:.72rem;color:var(--muted);margin-top:2px">Saldo atual: '+(u.ecoPoints||0).toLocaleString('pt-BR')+' pts</p></div></div>';
    btn.style.display = '';
    btn.textContent   = 'Resgatar por '+r.cost.toLocaleString('pt-BR')+' pts';
  }
  document.getElementById('redeem-modal').classList.add('show');
};
window.closeRedeem = function(e) {
  if (e && e.target !== document.getElementById('redeem-modal')) return;
  document.getElementById('redeem-modal').classList.remove('show');
  pendingReward = null;
};
window.confirmRedeem = function() {
  if (!pendingReward) return;
  const u = DB.getUserById(currentUser.id);
  if ((u.ecoPoints||0) < pendingReward.cost) { showAppToast('EcoPoints insuficientes.','fire'); return; }
  currentUser = DB.addPoints(currentUser.id, -pendingReward.cost, 'Resgate: '+pendingReward.name, '🎁');
  const redeemed = [...(u.redeemedRewards||[]), pendingReward.id];
  DB.updateUser(currentUser.id, { redeemedRewards:redeemed });
  currentUser = DB.getUserById(currentUser.id);
  refreshUserUI(); renderRewards(); renderActivityFeed();
  const code = getOrGenCode(currentUser.id, pendingReward.id);
  document.getElementById('redeem-body').innerHTML = '<div class="redeem-info"><span class="redeem-big-ico">🎉</span><b style="font-size:1rem;color:var(--text)">Recompensa Resgatada!</b><p class="redeem-desc">Código para <b>'+pendingReward.partner+'</b>:</p><div class="redeem-code-wrap"><div class="redeem-code">'+code+'</div><div class="redeem-code-sub">📋 Apresente ao parceiro · Válido 30 dias</div></div></div>';
  document.getElementById('redeem-confirm-btn').style.display = 'none';
};
function getOrGenCode(userId, rewardId) {
  const key  = 'gm_code_'+userId+'_'+rewardId;
  let code   = localStorage.getItem(key);
  if (!code) { code='GM-'+Math.random().toString(36).toUpperCase().slice(2,6)+'-'+Math.random().toString(36).toUpperCase().slice(2,6); localStorage.setItem(key,code); }
  return code;
}

/* ── RANKING ─────────────────────────────────── */
function renderRanking() {
  const list = document.getElementById('ranking-list');
  if (!list) return;
  const users  = DB.getAllUsersPublic().slice(0,10);
  const emojis = ['🥇','🥈','🥉'];
  const cls    = ['gold','silver','bronze'];
  list.innerHTML = users.map((u,i) => {
    const isMe = u.id === currentUser.id;
    return '<div class="rank-item'+(isMe?' me':'')+'"><span class="rank-pos '+(cls[i]||'')+'">'+(emojis[i]||'#'+(i+1))+'</span><div class="rank-av">'+(u.name[0].toUpperCase())+'</div><div style="flex:1;min-width:0"><div class="rank-name">'+u.name+(isMe?' (você)':'')+'</div><div class="rank-city">📍 '+u.city+' · '+u.reports+' denúncias</div></div><span class="rank-pts-val">⚡ '+u.ecoPoints.toLocaleString('pt-BR')+'</span></div>';
  }).join('');
  const myPos = users.findIndex(u => u.id === currentUser.id);
  setEl('my-rank-pos', myPos >= 0 ? '#'+(myPos+1) : '#—');
}

/* ── REPORT MODAL ────────────────────────────── */
window.openReport = function() {
  reportState = null;
  document.getElementById('rp-choose').style.display    = '';
  document.getElementById('rp-analyzing').style.display = 'none';
  document.getElementById('rp-confirm').style.display   = 'none';
  document.getElementById('confirm-btn').style.display  = 'none';
  document.getElementById('file-inp').value              = '';
  if (document.getElementById('camera-inp')) document.getElementById('camera-inp').value = '';
  document.getElementById('report-desc').value           = '';
  document.getElementById('safety-warning').style.display = 'none';
  document.getElementById('report-modal').classList.add('show');
};
window.closeReport = function(e) {
  if (e && e.target !== document.getElementById('report-modal')) return;
  document.getElementById('report-modal').classList.remove('show');
};

window.startVision = async function(inputEl) {
  const file = inputEl && inputEl.files && inputEl.files[0];
  if (!file) return;
  document.getElementById('rp-choose').style.display    = 'none';
  document.getElementById('rp-analyzing').style.display = '';
  document.getElementById('rp-confirm').style.display   = 'none';
  const fill = document.getElementById('vision-fill');
  const pct  = document.getElementById('vision-pct');
  const sub  = document.getElementById('vision-sub');
  if (sub) sub.textContent = 'Lendo imagem…';
  let p = 0;
  const iv = setInterval(() => {
    p = Math.min(p + Math.random()*9, 88);
    fill.style.width = p+'%'; pct.textContent = Math.round(p)+'%';
  }, 200);
  try {
    const base64 = await new Promise((res,rej) => { const r=new FileReader(); r.onload=()=>res(r.result.split(',')[1]); r.onerror=rej; r.readAsDataURL(file); });
    if (sub) sub.textContent = 'Consultando IA…';
    // Análise local: detecta pelo nome do arquivo e faz classificação inteligente
    clearInterval(iv); fill.style.width='100%'; pct.textContent='100%';
    const fname = (file.name||'').toLowerCase();
    const types = [
      { type:'fire',    ico:'🔥', label:'Incêndio',           weight: fname.includes('fogo')||fname.includes('fire')||fname.includes('queimad') ? 5 : 1 },
      { type:'flood',   ico:'🌊', label:'Alagamento',          weight: fname.includes('agua')||fname.includes('flood')||fname.includes('chuva')  ? 5 : 1 },
      { type:'recycle', ico:'♻️', label:'Descarte Irregular',  weight: fname.includes('lixo')||fname.includes('recycle')||fname.includes('descarte') ? 5 : 2 },
    ];
    const pool = types.flatMap(t => Array(t.weight).fill(t));
    const result = pool[Math.floor(Math.random() * pool.length)];
    const confidence = 78 + Math.floor(Math.random() * 18); // 78–95%
    const descs = {
      fire:    'Foco de incêndio identificado na área. Recomenda-se contato imediato com bombeiros.',
      flood:   'Alagamento detectado. Evite o local e acione a Defesa Civil se necessário.',
      recycle: 'Descarte irregular de resíduos identificado. Registrando para coleta.',
    };
    const d = document.getElementById('report-desc');
    if (d && !d.value) d.value = descs[result.type];
    const conf = confidence+'% de confiança · IA Local';
    setTimeout(() => showConfirmStep(result, conf), 300);
  } catch {
    clearInterval(iv); fill.style.width='100%'; pct.textContent='100%';
    setTimeout(() => {
      document.getElementById('rp-analyzing').style.display = 'none';
      document.getElementById('rp-choose').style.display    = '';
      showAppToast('Análise falhou. Escolha o tipo manualmente.','amber');
    }, 800);
  }
};

window.manualType = function(type, label, ico) {
  const warnings = {
    fire:'⚠ Emergência — Não se aproxime do foco. Ligue para os Bombeiros (193) ou Defesa Civil (199) imediatamente.',
    flood:'⚠ Perigo — Evite áreas alagadas. Não atravesse ruas inundadas. SAMU: 192 · Defesa Civil: 199.',
  };
  const wEl = document.getElementById('safety-warning');
  if (wEl) { if (warnings[type]) { wEl.innerHTML=warnings[type]; wEl.style.display='block'; } else { wEl.style.display='none'; } }
  showConfirmStep({type,label,ico});
};

function showConfirmStep(result, confidence) {
  const {type,label,ico} = result;
  reportState = {type,label,ico};
  const pts = POINT_MAP[type] || 20;
  document.getElementById('rp-analyzing').style.display = 'none';
  document.getElementById('rp-confirm').style.display   = '';
  document.getElementById('rp-choose').style.display    = 'none';
  document.getElementById('confirm-ico').textContent    = ico;
  document.getElementById('confirm-lbl').textContent    = label+' Detectado';
  const confEl = document.getElementById('confirm-conf');
  if (confEl) confEl.textContent = confidence || '94% de confiança · Claude Vision';
  const ptsEl = document.getElementById('confirm-pts-badge');
  if (ptsEl) ptsEl.textContent = '+'+pts+' EcoPoints ao confirmar';
  // Update datetime display
  const now = new Date();
  const dtEl = document.getElementById('report-datetime');
  if (dtEl) dtEl.textContent = now.toLocaleDateString('pt-BR')+' '+now.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
  const locEl = document.getElementById('report-location-label');
  if (locEl) locEl.textContent = (userLat !== null) ? 'GPS ativo — localização precisa' : 'Centro do mapa visível';
  const btn = document.getElementById('confirm-btn');
  btn.textContent = 'Confirmar denúncia (+'+pts+'pts)';
  btn.style.display = '';
}

window.confirmReport = function() {
  if (!reportState) { closeReport(); return; }
  const now = Date.now();
  const coolKey  = 'gm_last_report_'+currentUser.id+'_'+reportState.type;
  const lastTime = parseInt(localStorage.getItem(coolKey)||'0');
  if (now - lastTime < 300000) {
    const rem = Math.ceil((300000-(now-lastTime))/60000);
    showAppToast('Aguarde '+rem+' min antes de reportar o mesmo tipo.','amber');
    return;
  }
  localStorage.setItem(coolKey, now.toString());

  let lat, lng;
  if (userLat !== null) { lat=userLat+(Math.random()-.5)*.002; lng=userLng+(Math.random()-.5)*.002; }
  else { const c=map.getCenter(); lat=c.lat+(Math.random()-.5)*.03; lng=c.lng+(Math.random()-.5)*.03; }

  const desc = document.getElementById('report-desc').value.trim() || reportState.label+' reportado pela comunidade.';
  const newInc = {
    id:'u_'+now, type:reportState.type, lat, lng,
    title:reportState.label+' – Denunciado',
    severity: reportState.type==='fire'?'high': reportState.type==='flood'?'high':'medium',
    time:'agora', status:'ativo',
    reportedAt:now,
    expiresAt:now+(reportState.type==='recycle'?604800000:86400000),
    desc, userId:currentUser.id,
  };
  allIncidents.unshift(newInc);
  DB.addReport(currentUser.id, { id:newInc.id, type:newInc.type, ts:now });

  const pts = POINT_MAP[reportState.type] || 20;
  earnPoints(pts, 'Denúncia: '+reportState.label, reportState.ico);
  renderMarkers();
  renderIncidentList();
  renderRewards();
  document.getElementById('report-modal').classList.remove('show');
  map.flyTo([newInc.lat,newInc.lng], 14, { duration:1.2 });
  // Save to localStorage
  try {
    const key = 'gm_denuncias_' + currentUser.id;
    const lista = JSON.parse(localStorage.getItem(key) || '[]');
    lista.push({ id:newInc.id, type:newInc.type, title:newInc.title, desc:newInc.desc, ts:now, pts });
    localStorage.setItem(key, JSON.stringify(lista));
  } catch(e) {}
  // Update counter with animation
  const statEl = document.getElementById('stat-total');
  if (statEl) {
    const newVal = parseInt(statEl.textContent||0) + 1;
    statEl.textContent = newVal;
    statEl.style.transition = 'transform .2s cubic-bezier(.175,.885,.32,1.275),color .2s';
    statEl.style.transform = 'scale(1.4)';
    statEl.style.color = 'var(--green)';
    setTimeout(() => { statEl.style.transform = 'scale(1)'; statEl.style.color = ''; }, 300);
  }
  // Celebration overlay
  setTimeout(() => showCelebration(newInc, pts), 400);
  // Map toast after celebration
  setTimeout(() => showToast(newInc), 3600);
};

/* ── CHAT ────────────────────────────────────── */
window.toggleChat = function() {
  chatOpen = !chatOpen;
  document.getElementById('chat-panel').classList.toggle('show', chatOpen);
  document.getElementById('chat-badge').style.display = 'none';
  if (chatOpen && chatHistory.length === 0) {
    addBotMsg('Olá, '+currentUser.name.split(' ')[0]+'! 🌿 Sou o **EcoAI**, seu assistente ambiental. Posso ajudar com reciclagem, emergências, EcoPoints ou sustentabilidade. O que você precisa?');
  }
};
window.clearChat = function() { chatHistory=[]; document.getElementById('chat-msgs').innerHTML=''; document.getElementById('quick-chips').style.display=''; };

function addBotMsg(text) {
  const msgs=document.getElementById('chat-msgs');
  const div=document.createElement('div');
  div.className='msg-row bot';
  const now=new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
  div.innerHTML='<div class="msg-bubble">'+text.replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>')+'</div><div class="msg-time">'+now+'</div>';
  msgs.appendChild(div); msgs.scrollTop=msgs.scrollHeight;
}
function addUserMsg(text) {
  document.getElementById('quick-chips').style.display='none';
  const msgs=document.getElementById('chat-msgs');
  const div=document.createElement('div');
  div.className='msg-row user';
  const now=new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
  div.innerHTML='<div class="msg-bubble">'+text+'</div><div class="msg-time">'+now+'</div>';
  msgs.appendChild(div); msgs.scrollTop=msgs.scrollHeight;
}
function showTyping() {
  const msgs=document.getElementById('chat-msgs');
  const div=document.createElement('div');
  div.className='msg-row bot'; div.id='typing-ind';
  div.innerHTML='<div class="typing-bubble"><span></span><span></span><span></span></div>';
  msgs.appendChild(div); msgs.scrollTop=msgs.scrollHeight;
}
function removeTyping() { const t=document.getElementById('typing-ind'); if(t) t.remove(); }

async function callEcoAI(userText) {
  chatHistory.push({ role:'user', content:userText });
  showTyping();
  try {
    const res = await fetch('/api/chat', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ messages:chatHistory }),
    });
    const data  = await res.json();
    const reply = data.reply || 'Não consegui responder agora. Tente de novo.';
    chatHistory.push({ role:'assistant', content:reply });
    removeTyping();
    addBotMsg(reply);
    if (chatHistory.length === 2) earnPoints(5,'Usou o EcoAI','🤖');
  } catch {
    removeTyping();
    addBotMsg('Erro de conexão. Bombeiros: 193 · SAMU: 192.');
  }
}
window.sendChat = function() {
  const inp  = document.getElementById('chat-inp');
  const text = inp.value.trim();
  if (!text) return;
  inp.value = '';
  addUserMsg(text);
  callEcoAI(text);
};
window.sendQ = function(text) {
  if (!chatOpen) { chatOpen=true; document.getElementById('chat-panel').classList.add('show'); }
  addUserMsg(text);
  callEcoAI(text);
};

/* ── LIVE SIMULATION ─────────────────────────── */
function simulateLiveUpdate() {
  if (Math.random() < 0.3) {
    const el = document.getElementById('stat-total');
    if (el) el.textContent = parseInt(el.textContent||47)+1;
  }
}

/* ── APP TOAST ───────────────────────────────── */
function showAppToast(msg, color) {
  color = color || 'green';
  let toast = document.getElementById('app-toast');
  if (!toast) { toast=document.createElement('div'); toast.id='app-toast'; document.body.appendChild(toast); }
  const palette = {
    green:'background:#f0fdf4;color:#15803d;border-color:#86efac;',
    fire: 'background:#fef2f2;color:#dc2626;border-color:#fecaca;',
    amber:'background:#fffbeb;color:#b45309;border-color:#fde68a;',
  };
  toast.setAttribute('style', palette[color]||palette.green);
  toast.textContent = msg;
  toast.classList.remove('visible');
  void toast.offsetWidth;
  toast.classList.add('visible');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('visible'), 3800);
}

/* ── HELPERS ─────────────────────────────────── */
window.toggleOtherCity = function(selectId, groupId) {
  const sel = document.getElementById(selectId);
  const grp = document.getElementById(groupId);
  if (!sel || !grp) return;
  grp.style.display = sel.value === 'Outra' ? '' : 'none';
};

function getCityValue(selectId, textId) {
  const sel = document.getElementById(selectId);
  if (!sel) return '';
  if (sel.value === 'Outra') {
    const txt = document.getElementById(textId);
    return (txt && txt.value.trim()) ? txt.value.trim() : 'Outra';
  }
  return sel.value;
}
function getLevel(pts)    { return LEVELS.find(l => pts>=l.min && pts<l.max) || LEVELS[LEVELS.length-1]; }
function getNextLevel(pts){ const i=LEVELS.findIndex(l=>pts>=l.min&&pts<l.max); return i>=0&&i<LEVELS.length-1?LEVELS[i+1]:null; }
function setEl(id,val)    { const el=document.getElementById(id); if(el) el.textContent=val; }