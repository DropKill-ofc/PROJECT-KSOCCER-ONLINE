(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const SLOT_LIST = [
    { role: 'GK', pos: 'GK', label: 'Goleiro' },
    { role: 'DEF', pos: 'LE', label: 'Lateral esquerdo' },
    { role: 'DEF', pos: 'ZAG', label: 'Zagueiro' },
    { role: 'DEF', pos: 'ZAG', label: 'Zagueiro' },
    { role: 'DEF', pos: 'LD', label: 'Lateral direito' },
    { role: 'MID', pos: 'MC', label: 'Meio-campista' },
    { role: 'MID', pos: 'VOL', label: 'Volante' },
    { role: 'MID', pos: 'MC', label: 'Meio-campista' },
    { role: 'FWD', pos: 'PE', label: 'Ponta esquerda' },
    { role: 'FWD', pos: 'CA', label: 'Centroavante' },
    { role: 'FWD', pos: 'PD', label: 'Ponta direita' }
  ];
  const BUTTONS = ['pass', 'shoot', 'lob', 'tackle', 'switch'];
  let db = null, user = null, socket = null, allTeams = [], myTeams = [], activeTeam = null, activePlayers = [];
  let session = null;

  const style = document.createElement('style');
  style.textContent = `
    #team-manager,#online-lobby{flex-direction:column;background:radial-gradient(circle at 50% 0,#17345f,#060c18 75%);padding-top:64px;overflow:auto;touch-action:pan-y}
    .ks-page{width:min(980px,100%);margin:0 auto;padding:12px 14px 28px;display:grid;gap:14px;touch-action:pan-y}
    .ks-panel{background:#101d36;border:1px solid #ffffff1c;border-radius:14px;padding:14px;box-shadow:0 8px 28px #0004}
    .ks-panel h3{margin:0 0 10px;font-size:17px;letter-spacing:.06em}
    .ks-muted{opacity:.72;font-size:12px;line-height:1.5}
    .ks-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:9px}
    .ks-field{display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:700;min-width:0}
    .ks-field input,.ks-field select{width:100%;min-width:0;border:1px solid #ffffff30;background:#091427;color:#eef3ff;border-radius:8px;padding:10px;font:inherit;font-size:14px;touch-action:pan-y;user-select:text;-webkit-user-select:text}
    .ks-field input[type=color]{height:42px;padding:4px}
    .ks-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
    .ks-btn{border:0;border-radius:8px;padding:11px 14px;background:#1c3559;color:#eef3ff;font-weight:900;letter-spacing:.04em;cursor:pointer}
    .ks-btn.primary{background:linear-gradient(90deg,#12c46b,#0b8f4d);color:#04210f}
    .ks-btn:disabled{opacity:.42;cursor:not-allowed}
    .ks-status{font-size:13px;line-height:1.5;padding:10px 12px;border-radius:9px;background:#ffffff0d;margin-top:10px;white-space:pre-wrap;overflow-wrap:anywhere}
    .ks-status.bad{color:#ffaaaa;background:#ff444414}.ks-status.good{color:#a9ffd0;background:#12c46b17}
    .ks-row{display:flex;gap:10px;align-items:center;justify-content:space-between;background:#0a172b;padding:10px;border-radius:9px;margin-top:7px;font-size:13px}
    .ks-row small{opacity:.7;display:block;margin-top:3px}
    .ks-badge{font-size:11px;background:#ffffff18;padding:4px 7px;border-radius:6px;white-space:nowrap}
    .ks-swatches{display:inline-flex;gap:4px;vertical-align:middle;margin-left:5px}.ks-swatches i{width:11px;height:11px;border:1px solid #ffffff80;border-radius:50%;display:inline-block}
    .ks-slot{padding:9px 10px;border-radius:8px;background:#ffd23f18;color:#ffe28a;font-size:12px;margin:8px 0}
    .ks-code{font-weight:1000;font-size:28px;letter-spacing:.18em;color:#ffd23f;margin:8px 0}
    .ks-progress{height:8px;background:#ffffff16;border-radius:8px;overflow:hidden;margin-top:10px}.ks-progress i{display:block;height:100%;background:#12c46b;width:0}
    @media(max-width:520px){.ks-panel{padding:11px}.ks-actions .ks-btn{flex:1}}
  `;
  document.head.appendChild(style);

  document.body.insertAdjacentHTML('beforeend', `
    <div id="team-manager" class="screen">
      <div class="topbar"><button class="back" data-back>◀ VOLTAR</button><h2>MEU TIME</h2></div>
      <div class="ks-page">
        <section class="ks-panel">
          <h3>CRIAR CLUBE</h3>
          <p class="ks-muted">Escolha um nome exclusivo e as cores do uniforme. O nome do clube não poderá ser repetido por outra pessoa. Use apenas nomes e características fictícias, nunca dados pessoais de crianças reais.</p>
          <div class="ks-grid">
            <label class="ks-field">Nome do time<input id="ks-team-name" maxlength="28" placeholder="Ex.: Fênix FC"></label>
            <label class="ks-field">Sigla (3 a 4 letras)<input id="ks-team-short" maxlength="4" placeholder="FNX" autocapitalize="characters"></label>
            <label class="ks-field">Cor principal<input id="ks-team-primary" type="color" value="#1649b8"></label>
            <label class="ks-field">Cor secundária<input id="ks-team-secondary" type="color" value="#f5f5f5"></label>
          </div>
          <div class="ks-actions"><button id="ks-create-team" class="ks-btn primary">CRIAR TIME</button></div>
          <div id="ks-team-create-status" class="ks-status">Conectando ao Supabase…</div>
        </section>
        <section id="ks-roster-panel" class="ks-panel" hidden>
          <h3 id="ks-roster-title">ELENCO</h3>
          <div id="ks-slot-hint" class="ks-slot">Próxima posição: Goleiro</div>
          <div class="ks-grid">
            <label class="ks-field">Nome do jogador<input id="ks-player-name" maxlength="28" placeholder="Nome e sobrenome"></label>
            <label class="ks-field">Número da camisa<input id="ks-player-number" type="number" min="1" max="99" value="1"></label>
            <label class="ks-field">Altura (cm)<input id="ks-player-height" type="number" min="120" max="220" value="150"></label>
            <label class="ks-field">Peso (kg)<input id="ks-player-weight" type="number" min="30" max="150" value="45"></label>
            <label class="ks-field">Idade<input id="ks-player-age" type="number" min="8" max="18" value="12"></label>
            <label class="ks-field">Pé dominante<select id="ks-player-foot"><option value="right">Direito</option><option value="left">Esquerdo</option></select></label>
            <label class="ks-field">Cor da pele<input id="ks-player-skin" type="color" value="#8a5230"></label>
            <label class="ks-field">Cor do cabelo<input id="ks-player-hair" type="color" value="#141010"></label>
            <label class="ks-field">Velocidade (1–99)<input id="ks-player-pace" type="number" min="1" max="99" value="70"></label>
            <label class="ks-field">Chute (1–99)<input id="ks-player-shoot" type="number" min="1" max="99" value="70"></label>
            <label class="ks-field">Passe (1–99)<input id="ks-player-pass" type="number" min="1" max="99" value="70"></label>
            <label class="ks-field">Drible (1–99)<input id="ks-player-dribble" type="number" min="1" max="99" value="70"></label>
            <label class="ks-field">Defesa (1–99)<input id="ks-player-defend" type="number" min="1" max="99" value="70"></label>
            <label class="ks-field">Físico (1–99)<input id="ks-player-physical" type="number" min="1" max="99" value="70"></label>
            <label class="ks-field">Goleiro (1–99)<input id="ks-player-gk" type="number" min="1" max="99" value="70"></label>
          </div>
          <div class="ks-actions"><button id="ks-add-player" class="ks-btn primary">ADICIONAR JOGADOR</button><button id="ks-remove-last" class="ks-btn">DESFAZER ÚLTIMO</button></div>
          <div id="ks-player-status" class="ks-status">Adicione os 11 jogadores titulares.</div>
          <div id="ks-roster-list"></div>
          <div class="ks-progress"><i id="ks-roster-progress"></i></div>
        </section>
        <section class="ks-panel">
          <h3>SEUS TIMES</h3>
          <div id="ks-my-teams"><span class="ks-muted">Carregando equipes…</span></div>
        </section>
      </div>
    </div>
    <div id="online-lobby" class="screen">
      <div class="topbar"><button class="back" data-back>◀ VOLTAR</button><h2>ONLINE 1 x 1</h2></div>
      <div class="ks-page">
        <section class="ks-panel">
          <h3>ESCOLHA SEU TIME</h3>
          <label class="ks-field">Seu clube<select id="ks-online-team"><option value="">Carregando times…</option></select></label>
          <p class="ks-muted">Para jogar online, seu time precisa ter os 11 jogadores criados. Cada partida aceita dois jogadores: anfitrião e visitante.</p>
        </section>
        <section class="ks-panel">
          <h3>CRIAR SALA</h3>
          <p class="ks-muted">Crie uma sala e compartilhe o código com outra pessoa.</p>
          <button id="ks-room-create" class="ks-btn primary">CRIAR SALA</button>
          <div id="ks-room-code" class="ks-code"></div>
        </section>
        <section class="ks-panel">
          <h3>ENTRAR EM UMA SALA</h3>
          <div class="ks-grid"><label class="ks-field">Código da sala<input id="ks-room-input" maxlength="6" inputmode="numeric" placeholder="000000"></label></div>
          <div class="ks-actions"><button id="ks-room-join" class="ks-btn primary">ENTRAR NA SALA</button><button id="ks-room-leave" class="ks-btn">CANCELAR / SAIR</button></div>
        </section>
        <div id="ks-online-status" class="ks-status">Inicializando conexão…</div>
      </div>
    </div>
  `);

  function setStatus(id, message, kind = '') {
    const el = $(id); if (!el) return;
    el.textContent = message; el.className = 'ks-status' + (kind ? ' ' + kind : '');
  }
  function normalizeName(v) { return String(v || '').trim().replace(/\s+/g, ' ').normalize('NFC').toLocaleLowerCase('pt-BR'); }
  function makeKit(a, b, pat) {
    return { a, b, pat, sleeve: a, shorts: a, socks: b, num: '#ffffff', boots: '#161616' };
  }
  function dbToClub(row) {
    const players = (row.players || []).slice().sort((a, b) => a.slot - b.slot).slice(0, 11);
    const squad = players.map((p, i) => {
      const stats = ['pace', 'shoot', 'pass', 'dribble', 'defend', 'physical'];
      const overall = p.role === 'GK' ? Number(p.gk || 70) : Math.round(stats.reduce((sum, k) => sum + Number(p[k] || 70), 0) / stats.length);
      return {
        name: p.name, num: Number(p.shirt_number), pos: p.position_code, role: p.role, slot: i,
        pace: Number(p.pace || 70), shoot: Number(p.shoot || 70), pass: Number(p.pass || 70),
        dribble: Number(p.dribble || 70), defend: Number(p.defend || 70), physical: Number(p.physical || 70),
        gk: Number(p.gk || 30), ovr: overall, skin: 0, hair: 0,
        skinColor: p.skin_color || '#8a5230', hairColor: p.hair_color || '#141010',
        heightCm: Number(p.height_cm || 150), weightKg: Number(p.weight_kg || 45), age: Number(p.age || 12), foot: p.preferred_foot || 'right'
      };
    });
    const c1 = row.primary_color || '#1649b8', c2 = row.secondary_color || '#f5f5f5';
    const PAT = window.KS_TEAMS?.PAT || { SOLID: 0, VSTRIPE: 1, HOOPS: 2 };
    const rating = squad.length ? Math.round(squad.reduce((n, p) => n + p.ovr, 0) / squad.length) : 65;
    return {
      id: 'user-' + row.id, databaseId: row.id, ownerId: row.owner_id, name: row.name,
      short: (row.short_name || row.name.slice(0, 3)).toUpperCase(), rating, form: '4-3-3',
      c1, c2, custom: true, squad,
      kits: {
        home: makeKit(c1, c2, PAT.VSTRIPE),
        away: makeKit(c2, c1, PAT.SOLID),
        gk: makeKit('#f4c21b', '#202020', PAT.SOLID)
      }
    };
  }
  function putCustomTeamsInGame() {
    if (!window.KS_TEAMS) return;
    const list = window.KS_TEAMS.CLUBS;
    for (let i = list.length - 1; i >= 0; i--) if (list[i].custom) list.splice(i, 1);
    allTeams.filter(t => (t.players || []).length === 11).forEach(row => list.push(dbToClub(row)));
  }
  async function initSupabase() {
    const cfg = window.KSOCCER_CONFIG || {};
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !window.supabase?.createClient) {
      setStatus('ks-team-create-status', 'Configure SUPABASE_URL e SUPABASE_ANON_KEY no Render e execute supabase/schema.sql no projeto Supabase.', 'bad');
      setStatus('ks-online-status', 'O jogo local funciona, mas o modo online precisa da configuração do Supabase no Render.', 'bad');
      return false;
    }
    db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
    const sessionResult = await db.auth.getSession();
    if (sessionResult.error) throw sessionResult.error;
    if (sessionResult.data.session) user = sessionResult.data.session.user;
    else {
      const sign = await db.auth.signInAnonymously();
      if (sign.error) throw sign.error;
      user = sign.data.user;
    }
    await loadTeams();
    setStatus('ks-team-create-status', 'Conectado. Seu perfil anônimo foi criado e seus dados serão salvos na nuvem.', 'good');
    setStatus('ks-online-status', 'Conectado ao banco de dados. Crie uma sala ou entre com um código.', 'good');
    return true;
  }
  async function loadTeams() {
    if (!db || !user) return;
    const { data, error } = await db.from('teams')
      .select('id,owner_id,name,short_name,primary_color,secondary_color,formation,created_at,players(*)')
      .order('created_at', { ascending: false }).limit(100);
    if (error) throw error;
    allTeams = data || [];
    myTeams = allTeams.filter(t => t.owner_id === user.id);
    putCustomTeamsInGame(); renderMyTeams(); renderOnlineSelect();
  }
  function renderMyTeams() {
    const host = $('ks-my-teams'); if (!host) return;
    if (!myTeams.length) { host.innerHTML = '<span class="ks-muted">Você ainda não criou um time.</span>'; return; }
    host.innerHTML = myTeams.map(t => {
      const count = (t.players || []).length;
      return `<div class="ks-row"><div><b>${escapeHtml(t.name)}</b><small>${escapeHtml(t.short_name || '')} · ${count}/11 jogadores</small></div><button class="ks-btn" data-open-team="${t.id}">${count < 11 ? 'COMPLETAR' : 'VER ELENCO'}</button></div>`;
    }).join('');
    host.querySelectorAll('[data-open-team]').forEach(btn => btn.addEventListener('click', () => selectActiveTeam(btn.dataset.openTeam)));
  }
  function renderOnlineSelect() {
    const sel = $('ks-online-team'); if (!sel) return;
    const ready = myTeams.filter(t => (t.players || []).length === 11);
    sel.innerHTML = '<option value="">Selecione seu time</option>' + ready.map(t => `<option value="${t.id}">${escapeHtml(t.name)} (${t.players.length}/11)</option>`).join('');
  }
  function escapeHtml(v) {
    return String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  async function createTeam() {
    if (!db || !user) return setStatus('ks-team-create-status', 'Supabase não está configurado. Confira as variáveis do Render.', 'bad');
    const name = $('ks-team-name').value.trim().replace(/\s+/g, ' ');
    const short = $('ks-team-short').value.trim().replace(/\s+/g, '').toUpperCase();
    if (name.length < 3) return setStatus('ks-team-create-status', 'O nome precisa ter pelo menos 3 caracteres.', 'bad');
    if (short.length < 3 || short.length > 4) return setStatus('ks-team-create-status', 'A sigla precisa ter 3 ou 4 letras.', 'bad');
    if (allTeams.some(t => normalizeName(t.name) === normalizeName(name)) || (window.KS_TEAMS?.CLUBS || []).some(t => !t.custom && normalizeName(t.name) === normalizeName(name))) return setStatus('ks-team-create-status', 'Esse nome de time já está sendo usado. Escolha outro.', 'bad');
    const payload = {
      owner_id: user.id, name, short_name: short,
      primary_color: $('ks-team-primary').value, secondary_color: $('ks-team-secondary').value,
      formation: '4-3-3'
    };
    $('ks-create-team').disabled = true;
    try {
      const { data, error } = await db.from('teams').insert(payload).select().single();
      if (error) throw error;
      activeTeam = data; activePlayers = [];
      $('ks-roster-panel').hidden = false;
      $('ks-roster-title').textContent = 'ELENCO — ' + data.name;
      $('ks-player-number').value = '1';
      renderRoster();
      await loadTeams();
      setStatus('ks-team-create-status', 'Time criado! Agora monte os 11 jogadores titulares.', 'good');
      $('ks-player-name').focus();
    } catch (e) {
      const msg = e.code === '23505' ? 'Esse nome de time já existe. Escolha um nome diferente.' : (e.message || 'Não foi possível criar o time.');
      setStatus('ks-team-create-status', msg, 'bad');
    } finally { $('ks-create-team').disabled = false; }
  }
  async function selectActiveTeam(id) {
    const row = myTeams.find(t => t.id === id); if (!row) return;
    activeTeam = row; activePlayers = (row.players || []).slice().sort((a, b) => a.slot - b.slot);
    $('ks-roster-panel').hidden = false; $('ks-roster-title').textContent = 'ELENCO — ' + row.name;
    renderRoster();
    $('ks-roster-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function renderRoster() {
    const count = activePlayers.length, hint = $('ks-slot-hint');
    hint.textContent = count < 11 ? `Vaga ${count + 1}/11 — posição: ${SLOT_LIST[count].label}` : 'ELENCO COMPLETO — 11 jogadores titulares';
    $('ks-add-player').disabled = count >= 11;
    $('ks-remove-last').disabled = count === 0;
    $('ks-roster-progress').style.width = (count / 11 * 100) + '%';
    $('ks-player-status').textContent = count >= 11 ? 'Time pronto! Ele já pode ser escolhido nas partidas e nas salas online.' : `Você já cadastrou ${count} de 11 jogadores. O próximo jogador será ${SLOT_LIST[count].label}.`;
    $('ks-roster-list').innerHTML = activePlayers.map((p, i) => `<div class="ks-row"><div><b>${i + 1}. ${escapeHtml(p.name)}</b><small>#${p.shirt_number} · ${escapeHtml(p.position_code)} · ${p.height_cm} cm · ${p.weight_kg} kg · ${p.age} anos <span class="ks-swatches"><i title="Pele" style="background:${p.skin_color}"></i><i title="Cabelo" style="background:${p.hair_color}"></i></span></small></div><span class="ks-badge">${p.role === 'GK' ? 'GOL ' + p.gk : 'GER ' + playerOvr(p)}</span></div>`).join('');
  }
  function playerNameTaken(value) {
    const key = normalizeName(value);
    if (allTeams.some(t => (t.players || []).some(p => normalizeName(p.name) === key))) return true;
    const gameTeams = window.KS_TEAMS?.CLUBS || [];
    const buildSquad = window.KS_TEAMS?.buildSquad;
    return !!buildSquad && gameTeams.some(team => !team.custom && buildSquad(team, team.form).some(p => normalizeName(p.name) === key));
  }
  function playerOvr(p) {
    const keys = ['pace', 'shoot', 'pass', 'dribble', 'defend', 'physical'];
    return Math.round(keys.reduce((sum, k) => sum + Number(p[k] || 70), 0) / keys.length);
  }
  async function addPlayer() {
    if (!db || !activeTeam || activePlayers.length >= 11) return;
    const slot = SLOT_LIST[activePlayers.length];
    const name = $('ks-player-name').value.trim().replace(/\s+/g, ' ');
    const number = Number($('ks-player-number').value);
    const height = Number($('ks-player-height').value), weight = Number($('ks-player-weight').value), age = Number($('ks-player-age').value);
    if (name.length < 2) return setStatus('ks-player-status', 'Digite o nome do jogador.', 'bad');
    if (playerNameTaken(name)) return setStatus('ks-player-status', 'Esse nome já está sendo usado por outro jogador. Escolha um nome diferente.', 'bad');
    if (activePlayers.some(p => Number(p.shirt_number) === number)) return setStatus('ks-player-status', 'Esse número de camisa já está sendo usado.', 'bad');
    if (!Number.isInteger(number) || number < 1 || number > 99 || !Number.isFinite(height) || height < 120 || height > 220 || !Number.isFinite(weight) || weight < 30 || weight > 150 || !Number.isInteger(age) || age < 8 || age > 18) return setStatus('ks-player-status', 'Confira número (1–99), altura (120–220 cm), peso (30–150 kg) e idade (8–18).', 'bad');
    const readStat = id => Math.max(1, Math.min(99, Number($(id).value) || 70));
    const payload = {
      team_id: activeTeam.id, owner_id: user.id, name, shirt_number: number,
      slot: activePlayers.length, role: slot.role, position_code: slot.pos,
      height_cm: height, weight_kg: weight, age,
      skin_color: $('ks-player-skin').value, hair_color: $('ks-player-hair').value,
      preferred_foot: $('ks-player-foot').value,
      pace: readStat('ks-player-pace'), shoot: readStat('ks-player-shoot'), pass: readStat('ks-player-pass'),
      dribble: readStat('ks-player-dribble'), defend: readStat('ks-player-defend'), physical: readStat('ks-player-physical'),
      gk: readStat('ks-player-gk')
    };
    $('ks-add-player').disabled = true;
    try {
      const { data, error } = await db.from('players').insert(payload).select().single();
      if (error) throw error;
      activePlayers.push(data); $('ks-player-name').value = ''; $('ks-player-number').value = String(Math.min(99, number + 1));
      renderRoster(); await loadTeams();
    } catch (e) {
      const msg = e.code === '23505' ? 'Esse nome já está sendo usado por outro jogador ou o número de camisa já está ocupado neste time.' : (e.message || 'Não foi possível salvar o jogador.');
      setStatus('ks-player-status', msg, 'bad');
    } finally { $('ks-add-player').disabled = activePlayers.length >= 11; }
  }
  async function removeLastPlayer() {
    if (!db || !activeTeam || activePlayers.length === 0) return;
    const last = activePlayers[activePlayers.length - 1];
    $('ks-remove-last').disabled = true;
    try {
      const { error } = await db.from('players').delete().eq('id', last.id).eq('team_id', activeTeam.id);
      if (error) throw error;
      activePlayers.pop();
      renderRoster();
      await loadTeams();
      setStatus('ks-player-status', 'Último jogador removido. Você pode cadastrar novamente essa vaga.', 'good');
    } catch (e) {
      setStatus('ks-player-status', e.message || 'Não foi possível remover o último jogador.', 'bad');
      $('ks-remove-last').disabled = false;
    }
  }
  function selectedMyClub() {
    const id = $('ks-online-team')?.value;
    const row = myTeams.find(t => t.id === id && (t.players || []).length === 11);
    return row ? dbToClub(row) : null;
  }
  function makeRemoteControl() {
    return {
      axis: { x: 0, y: 0 }, sprint: false,
      btn: Object.fromEntries(BUTTONS.map(k => [k, { down: false, justDown: false, justUp: false, held: 0, heldLast: 0 }])),
      endFrame() { BUTTONS.forEach(k => { this.btn[k].justDown = false; this.btn[k].justUp = false; }); }
    };
  }
  function receiveInput(input) {
    if (!session?.remoteControl || !input) return;
    session.remoteControl.axis.x = Number(input.axis?.x || 0);
    session.remoteControl.axis.y = Number(input.axis?.y || 0);
    session.remoteControl.sprint = !!input.sprint;
    BUTTONS.forEach(k => {
      const b = input.btn?.[k]; if (!b) return;
      Object.assign(session.remoteControl.btn[k], {
        down: !!b.down, justDown: !!b.justDown, justUp: !!b.justUp,
        held: Number(b.held || 0), heldLast: Number(b.heldLast || 0)
      });
    });
  }
  function serializeState(m) {
    return {
      players: m.players.map(p => ({ x: p.pos.x, y: p.pos.y, z: p.pos.z, vx: p.vel.x, vz: p.vel.z, ang: p.ang, anim: p.animName, hasBall: !!p.hasBall, stam: p.stam })),
      ball: { x: m.ball.p.x, y: m.ball.p.y, z: m.ball.p.z, vx: m.ball.v.x, vy: m.ball.v.y, vz: m.ball.v.z, owner: m.ball.owner ? m.players.indexOf(m.ball.owner) : -1 },
      teams: m.teams.map(t => ({ score: t.score, possession: t.possession, shots: t.shots, passes: t.passes, controlled: t.players.indexOf(t.controlled) })),
      time: m.time, half: m.half, state: m.state, msg: m.msg, msgT: m.msgT
    };
  }
  function applySnapshot(m, dt) {
    if (!session?.snapshot) return;
    const s = session.snapshot, oldState = m.state;
    s.players.forEach((d, i) => {
      const p = m.players[i]; if (!p) return;
      p.group.position.set(d.x, d.y, d.z); p.vel.x = d.vx; p.vel.z = d.vz;
      p.ang = d.ang; p.targetAng = d.ang; p.group.rotation.y = d.ang;
      p.hasBall = d.hasBall; p.stam = d.stam;
      if (d.anim && p.animName !== d.anim) { p.anim.play(d.anim, { fade: 0.09 }); p.animName = d.anim; }
      p.anim.update(dt);
    });
    m.ball.p.x = s.ball.x; m.ball.p.y = s.ball.y; m.ball.p.z = s.ball.z;
    m.ball.v.x = s.ball.vx; m.ball.v.y = s.ball.vy; m.ball.v.z = s.ball.vz;
    m.ball.owner = s.ball.owner >= 0 ? m.players[s.ball.owner] : null;
    m.teams.forEach((t, i) => {
      const d = s.teams[i]; if (!d) return;
      t.score = d.score; t.possession = d.possession; t.shots = d.shots; t.passes = d.passes;
      if (d.controlled >= 0) t.controlled = t.players[d.controlled];
    });
    m.time = s.time; m.half = s.half; m.state = s.state; m.msg = s.msg; m.msgT = s.msgT;
    if (oldState !== 'fulltime' && s.state === 'fulltime') window.KS.endT = 3.2;
  }
  function setupSocket() {
    if (socket && socket.connected) return socket;
    if (!window.io) throw new Error('Socket.IO não carregou. Atualize a página.');
    if (!socket) {
      socket = window.io({ transports: ['websocket', 'polling'] });
      socket.on('connect', () => setStatus('ks-online-status', 'Conectado ao servidor de partidas.', 'good'));
      socket.on('connect_error', err => setStatus('ks-online-status', 'Falha na conexão online: ' + err.message, 'bad'));
      socket.on('room:guest-joined', data => startHostMatch(data.team));
      socket.on('room:guest-left', () => setStatus('ks-online-status', 'O outro jogador saiu da sala.', 'bad'));
      socket.on('match:input', receiveInput);
      socket.on('match:state', snapshot => { if (session?.role === 'guest') session.snapshot = snapshot; });
      socket.on('match:start', data => startGuestMatch(data));
      socket.on('room:closed', () => { setStatus('ks-online-status', 'A sala foi encerrada.', 'bad'); session = null; if (window.KS) window.KS.onlineSession = null; });
    }
    return socket;
  }
  function startHostMatch(guestClub) {
    if (!session || session.role !== 'host' || !window.KS) return;
    const payload = { clubA: session.myTeam, clubB: guestClub, seconds: window.KS.ui.settings.len };
    window.KS.onlineSession = session;
    window.KS.startMatch({ mode: 'match', clubA: payload.clubA, clubB: payload.clubB, human: 'A', online: true, seconds: payload.seconds, kitA: 'home', kitB: 'home' });
    socket.emit('match:start', { code: session.code, match: payload }, result => {
      if (result?.error) setStatus('ks-online-status', result.error, 'bad');
    });
    setStatus('ks-online-status', 'Partida encontrada! Você controla ' + payload.clubA.name + '.', 'good');
  }
  function startGuestMatch(payload) {
    if (!session || session.role !== 'guest' || !window.KS || !payload?.clubA || !payload?.clubB) return;
    session.snapshot = null; window.KS.onlineSession = session;
    window.KS.startMatch({ mode: 'match', clubA: payload.clubA, clubB: payload.clubB, human: 'B', online: true, seconds: payload.seconds, kitA: 'home', kitB: 'home' });
    setStatus('ks-online-status', 'Partida iniciada! Você controla ' + payload.clubB.name + '.', 'good');
  }
  function attachSessionHooks(s) {
    s.sendInput = controls => {
      if (s.role !== 'guest' || !socket) return;
      const btn = {};
      BUTTONS.forEach(k => { const b = controls.btn[k]; btn[k] = { down: b.down, justDown: b.justDown, justUp: b.justUp, held: b.held, heldLast: b.heldLast }; });
      socket.emit('match:input', { code: s.code, input: { axis: controls.axis, sprint: controls.sprint, btn } });
    };
    s.applySnapshot = applySnapshot;
    s.publishState = match => {
      if (s.role !== 'host' || !socket || !match) return;
      const now = performance.now(); if (now - s.lastPublish < 50) return;
      s.lastPublish = now; socket.emit('match:state', { code: s.code, snapshot: serializeState(match) });
    };
  }

  async function createRoom() {
    const team = selectedMyClub();
    if (!team) return setStatus('ks-online-status', 'Primeiro crie um time com 11 jogadores e selecione-o.', 'bad');
    try {
      setupSocket();
      session = { role: 'host', code: '', myTeam: team, remoteControl: makeRemoteControl(), snapshot: null, lastPublish: 0 };
      attachSessionHooks(session); window.KS.onlineSession = session;
      socket.emit('room:create', { team }, result => {
        if (result?.error) { session = null; window.KS.onlineSession = null; return setStatus('ks-online-status', result.error, 'bad'); }
        session.code = result.code; $('ks-room-code').textContent = result.code;
        setStatus('ks-online-status', 'Sala criada. Compartilhe o código e aguarde a outra pessoa entrar.', 'good');
      });
    } catch (e) { setStatus('ks-online-status', e.message, 'bad'); }
  }
  async function joinRoom() {
    const team = selectedMyClub(), code = $('ks-room-input').value.trim();
    if (!team) return setStatus('ks-online-status', 'Primeiro crie um time com 11 jogadores e selecione-o.', 'bad');
    if (!/^\d{6}$/.test(code)) return setStatus('ks-online-status', 'Digite um código de sala com 6 números.', 'bad');
    try {
      setupSocket();
      session = { role: 'guest', code, myTeam: team, snapshot: null, lastPublish: 0 };
      attachSessionHooks(session); window.KS.onlineSession = session;
      socket.emit('room:join', { code, team }, result => {
        if (result?.error) { session = null; window.KS.onlineSession = null; return setStatus('ks-online-status', result.error, 'bad'); }
        setStatus('ks-online-status', 'Entrou na sala. Aguardando o anfitrião iniciar a partida…', 'good');
      });
    } catch (e) { setStatus('ks-online-status', e.message, 'bad'); }
  }
  function leaveRoom() {
    if (socket && session?.code) socket.emit('room:leave', { code: session.code });
    session = null;
    if (window.KS) window.KS.onlineSession = null;
    $('ks-room-code').textContent = '';
    setStatus('ks-online-status', 'Você saiu da sala.', '');
  }
  function openManager() { renderMyTeams(); }
  function openOnline() { renderOnlineSelect(); }

  $('ks-create-team').addEventListener('click', createTeam);
  $('ks-add-player').addEventListener('click', addPlayer);
  $('ks-remove-last').addEventListener('click', removeLastPlayer);
  $('ks-room-create').addEventListener('click', createRoom);
  $('ks-room-join').addEventListener('click', joinRoom);
  $('ks-room-leave').addEventListener('click', leaveRoom);
  document.addEventListener('click', e => {
    if (e.target.closest('[data-go="team-manager"]')) { e.preventDefault(); openManager(); }
    if (e.target.closest('[data-go="online-lobby"]')) { e.preventDefault(); openOnline(); }
  });
  $('r-next').addEventListener('click', () => { if (session) leaveRoom(); });
  $('p-quit').addEventListener('click', () => { if (session) leaveRoom(); });
  window.addEventListener('beforeunload', () => { if (socket && session?.code) socket.emit('room:leave', { code: session.code }); });


  window.addEventListener('ksoccer-ready', async () => {
    try {
      await initSupabase();
    } catch (e) {
      setStatus('ks-team-create-status', 'Erro de conexão com Supabase: ' + (e.message || e), 'bad');
      setStatus('ks-online-status', 'Não foi possível conectar ao Supabase. Confira o SQL, as chaves e Anonymous Sign-ins.', 'bad');
    }
  });

})();
