/* ============================================================
   E360Store v8.5 — Supabase Auth + caché híbrido + C1 + C2
   - F2: getSpeedLimit / setSpeedLimit (tabla config)
   - getIncidentEta: usa velocidad real de unitLocation.speed con fallback 40 km/h
   - loginWithEmail(email, password): login del admin y operadores por email
   - getPublicCarnetInfo / getPublicPulseraInfo
   - getIncidentsByDni, getMedicationsForProfile
   - submitRecategorizacion
   - getExternalServices / setExternalServices
   - getPaymentConfigPublic / getPaymentConfigAdmin / setPaymentConfig
   - getAuditLogs / getOrganizations / updateOrganizationFlags
   - getBranding / loadBranding / setBranding / uploadBrandingFile
   - C1: applyBrandingToPage / notifySOSEmitted / withButtonLoading / humanizeError
   - C2: initOfflineBanner / toastOfflineCritico / requireOnline / guardOffline
   - Medicación por instante y confirmación validada en el servidor
   - API síncrona intacta (getProfile, getIncidents, etc.)
   - Offline: lee de localStorage con TTL 7 días.
   ============================================================ */

(function (global) {
  'use strict';

  const C = global.E360Config;
  const SM = global.E360StateMachine;
  if (!C || !SM) {
    console.error('[E360Store] Faltan config.js y/o state-machine.js. Cargalos ANTES de store.js.');
    return;
  }

  const STORAGE_KEY = C.STORAGE_KEY;
  const CHANNEL_NAME = C.CHANNEL_NAME;
  const INCIDENT_STATES = C.INCIDENT_STATES;
  const UNIT_STATUS = C.UNIT_STATUS;
  const PRIORITIES = C.PRIORITIES;
  const BENEFIT_STATUSES = C.BENEFIT_STATUSES;
  const B2B_STATUSES = C.B2B_STATUSES;

  const CACHE_KEY = 'e360_cache_v8';
  const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

  const DEFAULT_BRANDING = {
    logoUrl: '',
    logoDarkUrl: '',
    faviconUrl: '',
    colorPrimary: '#0B3C78',
    colorSecondary: '#7A1C32',
    colorAccent: '#EA580C',
    colorSos: '#DC2626'
  };

  const channel = (typeof BroadcastChannel !== 'undefined')
    ? new BroadcastChannel(CHANNEL_NAME) : null;

  const state = {
    supabase: null,
    connected: false,
    mode: 'LOCAL_MVP',
    url: '',
    lastError: null,
    session: null,
    user: null,
    profile: null,
    profiles: [],
    incidents: [],
    myIncidents: [],
    fleet: [],
    bases: [],
    benefits: [],
    b2b: [],
    medications: [],
    medicationsLoaded: false,
    medicationsByProfile: {},
    doseLogs: [],
    socioRequests: [],
    auditLogs: [],
    externalServices: { medicoVirtualUrl: '', seguroViajeroUrl: '' },
    paymentConfig: null,
    speedLimitKmh: 60,
    branding: null,
    context: { activeBaseId: 'DOLORES', platformMode: 'LOCAL_MVP' },
    lastSync: null
  };

  function nowISO() { return new Date().toISOString(); }
  function uid(prefix) { return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8); }

  function calcCarnetStatus(p) {
    if (!p) return 'vencido';
    if (p.carnetStatus === 'suspendido') return 'suspendido';
    if (!p.carnetValidUntil) return 'vencido';
    return new Date(p.carnetValidUntil).getTime() > Date.now() ? 'activo' : 'vencido';
  }
  function daysToExpire(p) {
    if (!p || !p.carnetValidUntil) return null;
    return Math.ceil((new Date(p.carnetValidUntil).getTime() - Date.now()) / 86400000);
  }
  function requireAdmin() {
    if (!state.profile || state.profile.role !== 'admin') throw new Error('Se requieren permisos de administrador.');
    return state.profile.nombre || state.profile.dni;
  }
  function requireUser() {
    if (!state.session || !state.profile) throw new Error('Debés iniciar sesión.');
    return state.profile;
  }

  function initSupabase() {
    if (state.connected && state.supabase) return true;
    const cfg = global.E360SupabaseConfig || (C && C.SUPABASE) || {};
    const url = String(cfg.URL || '').trim();
    const anonKey = String(cfg.ANON_KEY || '').trim();
    state.url = url;
    if (!url || !anonKey) { state.connected = false; state.mode = 'LOCAL_MVP'; return false; }
    if (!global.supabase || typeof global.supabase.createClient !== 'function') {
      state.connected = false; state.lastError = 'SDK Supabase no cargado.'; return false;
    }
    try {
      state.supabase = global.supabase.createClient(url, anonKey, {
        auth: { persistSession: true, autoRefreshToken: true }
      });
      state.connected = true; state.mode = 'SUPABASE_LIVE'; state.lastError = null;
      return true;
    } catch (e) {
      state.connected = false; state.lastError = e.message; return false;
    }
  }

  function saveCache() {
    try {
      const cache = {
        cachedAt: nowISO(),
        profile: state.profile,
        profiles: state.profiles,
        incidents: state.incidents.slice(0, 100),
        myIncidents: state.myIncidents.slice(0, 50),
        fleet: state.fleet,
        bases: state.bases,
        benefits: state.benefits,
        b2b: state.b2b,
        medications: state.medications,
        doseLogs: state.doseLogs,
        externalServices: state.externalServices,
        context: state.context,
        speedLimitKmh: state.speedLimitKmh
      };
      global.localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch (_) {}
  }
  function loadCache() {
    try {
      const raw = global.localStorage.getItem(CACHE_KEY);
      if (!raw) return false;
      const cache = JSON.parse(raw);
      if (Date.now() - new Date(cache.cachedAt).getTime() > CACHE_TTL_MS) return false;
      state.profile = cache.profile || null;
      state.profiles = cache.profiles || [];
      state.incidents = cache.incidents || [];
      state.myIncidents = cache.myIncidents || [];
      state.fleet = cache.fleet || [];
      state.bases = cache.bases || [];
      state.benefits = cache.benefits || [];
      state.b2b = cache.b2b || [];
      state.medications = cache.medications || [];
      state.doseLogs = cache.doseLogs || [];
      state.externalServices = cache.externalServices || state.externalServices;
      state.context = cache.context || state.context;
      if (typeof cache.speedLimitKmh === 'number') state.speedLimitKmh = cache.speedLimitKmh;
      return true;
    } catch (_) { return false; }
  }
  function clearCache() {
    try { global.localStorage.removeItem(CACHE_KEY); } catch (_) {}
  }

  // ============ MAPPERS ============
  function mapProfileFromDB(p) {
    if (!p) return null;
    return {
      id: p.id,
      userId: p.user_id,
      nombre: p.nombre,
      dni: p.dni,
      cuil: p.cuil || '',
      plan: p.plan || 'BRONCE',
      baseId: p.base_id || 'DOLORES',
      filial: p.base_id || 'DOLORES',
      telefono: p.telefono || '',
      grupoSanguineo: p.grupo_sanguineo || '',
      alergias: p.alergias || '',
      patologias: p.patologias || '',
      contacto: p.contacto || '',
      cuota: p.cuota || '',
      role: p.role || 'socio',
      onDuty: !!p.on_duty,
      mustChangePassword: !!p.must_change_password,
      carnetToken: p.carnet_token,
      carnetStatus: p.carnet_status || 'activo',
      carnetValidUntil: p.carnet_valid_until,
      pulseraToken: p.pulsera_token,
      pulseraStatus: p.pulsera_status || 'inactivo',
      homeCoords: p.home_coords,
      homeAddress: p.home_address || '',
      familyGroup: p.family_group || [],
      orden: (p.family_group && p.family_group[0] && p.family_group[0].orden) || '00',
      socioNumber: p.dni ? ('EMP-' + String(p.dni).padStart(6, '0')) : null,
      createdAt: p.created_at,
      updatedAt: p.updated_at
    };
  }
    function mapIncidentFromDB(i) {
    if (!i) return null;
    return {
      id: i.id,
      createdAt: i.created_at,
      baseId: i.base_id,
      status: i.status,
      priority: i.priority,
      assignedUnitId: i.assigned_unit_id,
      profileDni: i.profile_dni,
      location: i.location,
      manualAddress: i.manual_address || '',
      b2bEstablishmentId: i.b2b_establishment_id,
      source: i.source,
      guardiaCode: i.guardia_code || null,
      clinicalRecordNumber: i.clinical_record_number || null,
      exportZipPath: i.export_zip_path || null,
      statusHistory: i.status_history || [],
      supportRequests: i.support_requests || [],
      clinicalNotes: i.clinical_notes || '',
      crewNotes: i.crew_notes || '',
      destinationCenter: i.destination_center || '',
      closureReason: i.closure_reason || '',
      outcomeNotes: i.outcome_notes || '',
      unitLocation: i.unit_location
    };
  }
  function mapMedicationFromDB(m) {
    if (!m) return null;
    return {
      id: m.id, profileId: m.profile_id, nombre: m.nombre, dosis: m.dosis || '',
      frecuencia: m.frecuencia || '', horarios: m.horarios || [], activo: !!m.activo,
      notas: m.notas || '', createdAt: m.created_at, updatedAt: m.updated_at
    };
  }
  function mapDoseLogFromDB(d) {
    if (!d) return null;
    return {
      id: d.id, medicationId: d.medication_id, profileId: d.profile_id,
      scheduledAt: d.scheduled_at, takenAt: d.taken_at,
      status: d.status || 'pendiente', notas: d.notas || ''
    };
  }
  function mapBenefitFromDB(b) {
    return {
      id: b.id, name: b.name, category: b.category || '', locality: b.locality || '',
      benefitDetail: b.benefit_detail || '', agreementRef: b.agreement_ref || '',
      validUntil: b.valid_until || '', status: b.status || 'en_negociacion', plans: b.plans || []
    };
  }
  function mapB2BFromDB(e) {
    return {
      id: e.id, name: e.name, type: e.type || '', baseId: e.base_id || '',
      address: e.address || '', coords: e.coords || null, referencePhone: e.reference_phone || '',
      protocol: e.protocol || '', tipoUnidadRequerida: e.tipo_unidad_requerida || 'COMUN',
      status: e.status || 'en_revision', createdAt: e.created_at
    };
  }

  // ============ HELPERS INTERNOS C1 (BRANDING DOM & TOAST SOS) ============
  function applyBrandingDOM(b) {
    if (typeof document === 'undefined' || !b) return;
    const root = document.documentElement;
    const primary = b.colorPrimary || DEFAULT_BRANDING.colorPrimary;
    const secondary = b.colorSecondary || DEFAULT_BRANDING.colorSecondary;
    const accent = b.colorAccent || DEFAULT_BRANDING.colorAccent;
    const sos = b.colorSos || DEFAULT_BRANDING.colorSos;

    root.style.setProperty('--emp-blue', primary);
    root.style.setProperty('--emp-bordo', secondary);
    root.style.setProperty('--emp-orange', accent);
    root.style.setProperty('--emp-sos', sos);
    root.style.setProperty('--color-primary', sos);
    root.style.setProperty('--color-blue', primary);
    root.style.setProperty('--color-amber', accent);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', primary);

    if (b.faviconUrl) {
      let link = document.querySelector('link[rel="icon"], link[rel="shortcut icon"]');
      if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', 'icon');
        if (document.head) document.head.appendChild(link);
      }
      if (link.getAttribute('href') !== b.faviconUrl) {
        link.setAttribute('href', b.faviconUrl);
      }
    }

    const logoSelectors = '[data-emp-logo], .emp-brand-logo, #headerLogoImg, #adminLogoPreview';
    const logoNodes = document.querySelectorAll(logoSelectors);
    logoNodes.forEach((node) => {
      const useDark = node.getAttribute('data-emp-logo') === 'dark';
      const targetUrl = (useDark && b.logoDarkUrl) ? b.logoDarkUrl : b.logoUrl;
      if (!targetUrl) return;
      if (node.tagName === 'IMG') {
        node.setAttribute('src', targetUrl);
        node.hidden = false;
        node.classList.add('emp-logo-chip');
      } else {
        node.textContent = '';
        const img = document.createElement('img');
        img.setAttribute('src', targetUrl);
        img.setAttribute('alt', 'EMP Emergencias Médicas Privadas');
        img.className = 'emp-logo-img emp-logo-chip';
        node.appendChild(img);
      }
    });
  }

  function showWebSOSToast(title, message, basePhone, baseLabel) {
    if (typeof document === 'undefined' || !document.body) return;
    const prev = document.getElementById('e360SosToast');
    if (prev && prev.parentNode) prev.parentNode.removeChild(prev);

    const toast = document.createElement('div');
    toast.id = 'e360SosToast';
    toast.className = 'e360-sos-toast';
    toast.setAttribute('role', 'alert');
    toast.setAttribute('aria-live', 'assertive');

    const header = document.createElement('div');
    header.className = 'e360-sos-toast-header';

    const titleEl = document.createElement('strong');
    titleEl.className = 'e360-sos-toast-title';
    titleEl.textContent = title;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'e360-sos-toast-close';
    closeBtn.setAttribute('aria-label', 'Cerrar notificación');
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', () => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    });

    header.appendChild(titleEl);
    header.appendChild(closeBtn);

    const bodyEl = document.createElement('p');
    bodyEl.className = 'e360-sos-toast-body';
    bodyEl.textContent = message;

    const actions = document.createElement('div');
    actions.className = 'e360-sos-toast-actions';

    if (basePhone) {
      const callLink = document.createElement('a');
      callLink.href = 'tel:' + String(basePhone).replace(/\s+/g, '');
      callLink.className = 'e360-sos-toast-call';
      callLink.textContent = '📞 Llamar ahora a ' + (baseLabel || 'EMP') + ' (' + basePhone + ')';
      actions.appendChild(callLink);
    }

    toast.appendChild(header);
    toast.appendChild(bodyEl);
    if (actions.childNodes.length > 0) toast.appendChild(actions);

    document.body.appendChild(toast);

    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 10000);
  }

  // ============ AUTH ============
  async function login(dni, password) {
    if (!state.connected || !state.supabase) throw new Error('Supabase no configurado.');
    const dniStr = String(dni).replace(/\D/g, '');
    if (!dniStr) throw new Error('DNI inválido.');
    // Compatibilidad: altas históricas y altas nuevas usan distintos alias internos.
    // Nunca mostramos el alias al socio: su usuario sigue siendo el DNI.
    const aliases = [`${dniStr}@emp.local`, `socio-${dniStr}@acceso.emp.invalid`];
    let data = null;
    let lastError = null;
    for (const email of aliases) {
      const attempt = await state.supabase.auth.signInWithPassword({ email, password });
      if (!attempt.error && attempt.data?.session) { data = attempt.data; break; }
      lastError = attempt.error;
    }
    if (!data) throw new Error('DNI o contraseña incorrectos.');
    state.session = data.session;
    state.user = data.user;
    if(state.profile?.userId!==data.user.id){
      state.profile=null;state.myIncidents=[];state.incidents=[];state.medications=[];state.doseLogs=[];state.medicationsLoaded=false;
    }
    await loadAllData();
    if(state.profile?.role==='socio'){subscribeRealtime();startIncidentFallback();}
    saveCache();
    return state.profile;
  }

  async function loginWithEmail(email, password) {
    if (!state.connected || !state.supabase) throw new Error('Supabase no configurado.');
    const emailStr = String(email || '').trim().toLowerCase();
    if (!emailStr || !emailStr.includes('@')) throw new Error('Email inválido.');
    const { data, error } = await state.supabase.auth.signInWithPassword({ email: emailStr, password });
    if (error) throw new Error('Email o contraseña incorrectos.');
    state.session = data.session;
    state.user = data.user;
    await loadAllData();
    saveCache();
    return state.profile;
  }

  async function logout() {
    if (state.supabase) await state.supabase.auth.signOut();
    state.session = null; state.user = null; state.profile = null;
    state.profiles = []; state.incidents = []; state.myIncidents = [];
    state.medicationsLoaded = false; state.medications = []; state.doseLogs = []; state.socioRequests = [];
    clearCache();
    if (channel) channel.postMessage({ type: 'AUTH_CHANGED', ts: Date.now() });
  }

  async function changePassword(newPassword) {
    if (!state.supabase) throw new Error('Supabase no configurado.');
    if (!newPassword || newPassword.length < 6) throw new Error('Mínimo 6 caracteres.');
    const { error } = await state.supabase.auth.updateUser({ password: newPassword });
    if (error) throw new Error(error.message);
    if (state.profile) {
      await state.supabase.from('profiles').update({ must_change_password: false }).eq('id', state.profile.id);
      state.profile.mustChangePassword = false;
      saveCache();
    }
    return true;
  }

  function mapAmbulanceFromDB(u) {
    return { id:u.id, baseId:u.base_id, unit:u.unit, plate:u.plate || '', model:u.model || '',
      tipoUnidad:u.tipo_unidad, equipment:u.equipment || '', status:u.status, active:u.active !== false };
  }
  const LEGACY_FLEET = [
    { id:'mov_dol_01',baseId:'DOLORES',unit:'AMB-01',tipoUnidad:'UTIM',status:'disponible',active:true },
    { id:'mov_dol_02',baseId:'DOLORES',unit:'AMB-02',tipoUnidad:'COMUN',status:'disponible',active:true },
    { id:'mov_cos_01',baseId:'LA_COSTA',unit:'AMB-11',tipoUnidad:'UTIM',status:'disponible',active:true },
    { id:'mov_cos_02',baseId:'LA_COSTA',unit:'AMB-12',tipoUnidad:'PEDIATRICA_CON_INCUBADORA',status:'disponible',active:true }
  ];

  async function fetchVisibleIncidents(sb, includeAllActive) {
    const { data: recent, error } = await sb.from('incidents').select('*')
      .order('created_at', { ascending: false }).order('id').limit(200);
    if (error) throw error;
    if (!includeAllActive) return recent;

    const rows = new Map(recent.map(row => [row.id, row]));
    const pageSize = 200;
    let cursor = null;
    while (true) {
      let query = sb.from('incidents').select('*')
        .not('status', 'in', '(CERRADA,CANCELADA)').order('id').limit(pageSize);
      if (cursor !== null) query = query.gt('id', cursor);
      const { data: active, error: activeError } = await query;
      if (activeError) throw activeError;
      for (const row of active) rows.set(row.id, row);
      if (active.length < pageSize) break;
      cursor = active[active.length - 1].id;
    }
    return Array.from(rows.values()).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  }

  // ============ CARGA ============
  async function loadAllData() {
    if (!state.connected || !state.supabase) return;
    const sb = state.supabase;
    try {
      const userId = state.user && state.user.id;
      if (userId) {
        const { data: p } = await sb.from('profiles').select('*').eq('user_id', userId).maybeSingle();
        if (p) {
          state.profile = mapProfileFromDB(p);
          if (state.profile.baseId && C.BASES && C.BASES[state.profile.baseId]) {
            state.context.activeBaseId = state.profile.baseId;
          }
        }
      }

      state.bases = Object.keys(C.BASES).map(k => ({ ...C.BASES[k], isActive: true }));
      const { data: fleetData, error: fleetError } = await sb.from('emp_ambulances').select('*').order('base_id').order('unit');
      if (!fleetError && fleetData) state.fleet = fleetData.map(mapAmbulanceFromDB);
      else console.warn('[EMP] Flota Supabase no disponible:', fleetError && fleetError.message);

      try {
        const incidents = await fetchVisibleIncidents(sb, E360Store.isStaff());
        if (state.user?.id === userId) state.incidents = incidents.map(mapIncidentFromDB);
      } catch (e) {
        console.warn('[E360Store] Incidentes Supabase no disponibles:', e.message);
      }

      if (state.profile) {
        const { data: myInc } = await sb.from('incidents').select('*').eq('profile_dni', state.profile.dni).order('created_at', { ascending: false }).limit(50);
        if (myInc) state.myIncidents = myInc.map(mapIncidentFromDB);

        const { data: meds } = await sb.from('medications').select('*').eq('profile_id', state.profile.id).eq('activo', true);
        state.medicationsLoaded = !!meds;
        if (meds) state.medications = meds.map(mapMedicationFromDB);

        const { data: doses } = await sb.from('dose_logs').select('*').eq('profile_id', state.profile.id).order('scheduled_at', { ascending: false }).limit(100);
        if (doses) state.doseLogs = doses.map(mapDoseLogFromDB);
      }

      const { data: ben } = await sb.from('benefits').select('*');
      if (ben) state.benefits = ben.map(mapBenefitFromDB);

      const { data: b2b } = await sb.from('b2b_establishments').select('*');
      if (b2b) state.b2b = b2b.map(mapB2BFromDB);

      const { data: ext } = await sb.from('external_services').select('*').eq('id', 1).maybeSingle();
      if (ext) {
        state.externalServices = {
          medicoVirtualUrl: ext.medico_virtual_url || '',
          seguroViajeroUrl: ext.seguro_viajero_url || ''
        };
      }

      // Leer límite de velocidad global
      try {
        const { data: cfg } = await sb.from('config').select('speed_limit_kmh').eq('id', 1).maybeSingle();
        if (cfg && typeof cfg.speed_limit_kmh === 'number') {
          state.speedLimitKmh = cfg.speed_limit_kmh;
        }
      } catch (_) {}

      if (state.profile && state.profile.role === 'admin') {
        const { data: pay } = await sb.from('payment_config').select('*').eq('id', 1).maybeSingle();
        if (pay) state.paymentConfig = pay;
      } else {
        const { data: pay } = await sb.from('payment_config').select('mercado_pago_enabled, mercado_pago_public_key, cuota_bronce, cuota_plata, cuota_oro, cuota_platino').eq('id', 1).maybeSingle();
        if (pay) state.paymentConfig = pay;
      }

      if (state.profile && (state.profile.role === 'admin' || state.profile.role === 'operador')) {
        const { data: profs } = await sb.from('profiles').select('*').order('created_at', { ascending: false });
        if (profs) state.profiles = profs.map(mapProfileFromDB);
      }

      if (state.profile && state.profile.role === 'admin') {
        const { data: reqs } = await sb.from('socio_requests').select('*').order('created_at', { ascending: false });
        if (reqs) state.socioRequests = reqs;
      }

      state.lastSync = nowISO();
    } catch (e) {
      state.lastError = e.message;
    }
  }

  // Entrega local inmediata: BroadcastChannel solo notifica otras pestañas.
  const localSubscribers = new Set();
  function emitStateChanged(source) {
    const event = { type: 'STATE_CHANGED', ts: Date.now(), source: source || 'local' };
    localSubscribers.forEach(fn => { try { fn(event); } catch (e) { console.warn('[E360Store] listener:', e); } });
    if (channel) channel.postMessage(event);
  }

  // ============ REALTIME ============
  function subscribeRealtime() {
    if (!state.connected || !state.supabase) return;
    try {
      state.supabase.channel('e360_incidents')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'incidents' }, async () => {
          const { data } = await state.supabase.from('incidents').select('*').order('created_at', { ascending: false }).limit(200);
          if (data) state.incidents = data.map(mapIncidentFromDB);
          if (state.profile && state.profile.dni) {
            state.myIncidents = state.incidents.filter(i => i.profileDni === state.profile.dni).slice(0, 50);
          }
          saveCache();
          emitStateChanged('realtime');
        }).subscribe();

      state.supabase.channel('e360_medications')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'medications' }, async () => {
          if (!state.profile) return;
          const { data } = await state.supabase.from('medications').select('*').eq('profile_id', state.profile.id).eq('activo', true);
          if (data) { state.medications = data.map(mapMedicationFromDB); state.medicationsLoaded=true; }
          saveCache();
          emitStateChanged('realtime');
        }).subscribe();
    } catch (_) {}
  }

  // Respaldo de sincronización mientras incidents no esté en la publicación Realtime.
  // No sustituye FCM: el polling solo funciona con la aplicación abierta.
  let incidentPollTimer = null;
  let incidentPollBusy = false;
  async function refreshIncidentsFallback(strict=false) {
    if (incidentPollBusy || !state.connected || !state.supabase || !state.session) {if(strict===true)throw Error('Sincronización no disponible o en curso');return;}
    if (typeof document !== 'undefined' && document.hidden) {if(strict===true)throw Error('Central en segundo plano');return;}
    incidentPollBusy = true;
    try {
      const userId = state.user?.id;
      const data = await fetchVisibleIncidents(state.supabase, E360Store.isStaff());
      if (!state.session || state.user?.id !== userId) {
        if (strict === true) throw new Error('La sesión cambió durante la sincronización');
        return;
      }
      const next = data.map(mapIncidentFromDB);
      const fingerprint = items => JSON.stringify(items.map(i => [i.id, i.status, i.assignedUnitId, i.statusHistory, i.unitLocation, i.supportRequests]));
      if (fingerprint(next) !== fingerprint(state.incidents)) {
        state.incidents = next;
        if (state.profile && state.profile.dni) {
          state.myIncidents = next.filter(i => i.profileDni === state.profile.dni).slice(0, 50);
        }
        saveCache();
        emitStateChanged('poll-fallback');
      }
    } catch (e) { if(strict===true)throw e;console.warn('[E360Store] fallback sync:', e); }
    finally { incidentPollBusy = false; }
  }
  function startIncidentFallback() {
    if (incidentPollTimer) return;
    incidentPollTimer = setInterval(refreshIncidentsFallback, 8000);
  }

  // ============ API PÚBLICA ============
  const E360Store = {

    async initSession() {
      initSupabase();
      if (!state.connected) { loadCache(); return { loggedIn: false, mode: 'LOCAL_MVP' }; }
      const { data } = await state.supabase.auth.getSession();
      if (data && data.session) {
        state.session = data.session;
        state.user = data.session.user;
        await loadAllData();
        subscribeRealtime();
        startIncidentFallback();
        saveCache();
        return { loggedIn: true, profile: state.profile, mustChangePassword: !!(state.profile && state.profile.mustChangePassword) };
      }
      loadCache();
      return { loggedIn: false, mode: 'SUPABASE_LIVE' };
    },

    async refreshIncidentsNow(strict=false) { await refreshIncidentsFallback(strict); return this.getIncidents('ALL'); },
    login, loginWithEmail, logout, changePassword,
    async pendingWifiTechnical(){const {data,error}=await state.supabase.rpc("wifi_technical_pending");if(error)throw error;return data||[];},
    async ackWifiTechnical(id){const {data,error}=await state.supabase.rpc("wifi_technical_ack",{p_id:id});if(error||!data)throw error||new Error("Sin confirmación");},
    async listWifiTechnicalAlerts(){const {data,error}=await state.supabase.rpc("wifi_technical_staff");if(error)throw error;return data||[];},
    async listWifiMonitors(){const {data,error}=await state.supabase.rpc("wifi_monitor_staff");if(error)throw error;return data||[];},
    async requestPhysicalInstallation(device){const {data,error}=await state.supabase.rpc("socio_sos_install_request",{p_device:device});if(error||!data)throw error||new Error("Sin código de instalación");return data;},
    async physicalMonitorStatus(){const {data,error}=await state.supabase.rpc("socio_physical_monitor_status");if(error)throw error;return data;},
    async setWifiAssisted(enabled){const {data,error}=await state.supabase.rpc("wifi_assisted_enable",{p_enabled:enabled});if(error||data!==true)throw error||new Error("Sin confirmación del servidor");return true;},
    async registerWifiMonitor(hash){const {error}=await state.supabase.rpc("wifi_monitor_register",{p_hash:hash});if(error)throw error;},
    async revokeWifiMonitor(){const {error}=await state.supabase.rpc("wifi_monitor_revoke");if(error)throw error;},
    async setFlicAssisted(enabled){const {data,error}=await state.supabase.rpc("flic_assisted_enable",{p_enabled:enabled});if(error||data!==true)throw error||new Error("Sin confirmación del servidor");return true;},
    async registerFlicMonitor(hash){const {data,error}=await state.supabase.rpc("flic_monitor_register",{p_hash:hash});if(error||data!==true)throw error||new Error("Sin confirmación");},
    async revokeFlicMonitor(){const {data,error}=await state.supabase.rpc("flic_monitor_revoke");if(error||data!==true)throw error||new Error("Sin confirmación");},
    async syncFlicEvent(event,owner) {
      const user=state.user,sb=state.supabase;
      if(!user||user.id!==owner||state.session?.user?.id!==owner||!sb)throw new Error("Sesión requerida");
      const row={owner,event_id:event.event_id,detected_at:new Date(event.detected_at).toISOString(),queued:!!event.queued};
      const {error}=await sb.from("socio_flic_events").upsert(row,{onConflict:"owner,event_id",ignoreDuplicates:true});
      if(error)throw error;
      const {data,error:readError}=await sb.from("socio_flic_events").select("event_id").eq("owner",owner).eq("event_id",row.event_id).single();
      if(readError||data?.event_id!==row.event_id||state.user?.id!==owner)throw new Error("Sin confirmación Bluetooth");
      return row.event_id;
    },
    async syncWifiEvent(id, detectedAt) { const user=state.user, sb=state.supabase; if(!user||!sb||!state.session) throw new Error("Sesión requerida"); const row={owner:user.id,event_id:id,detected_at:new Date(detectedAt).toISOString()}; const {error}=await sb.from("socio_wifi_events").upsert(row,{onConflict:"owner,event_id",ignoreDuplicates:true}); if(error)throw error; const {data,error:readError}=await sb.from("socio_wifi_events").select("event_id").eq("owner",user.id).eq("event_id",id).single(); if(readError||data?.event_id!==id||state.user?.id!==user.id)throw new Error("Sin confirmación"); return id; },
    getSession() { return state.session ? { ...state.session } : null; },
    getUser() { return state.user ? { ...state.user } : null; },
    isLoggedIn() { return !!(state.session && state.profile); },
    isAdmin() { return !!(state.profile && state.profile.role === 'admin'); },
    isStaff() { return !!(state.profile && (state.profile.role === 'admin' || state.profile.role === 'operador')); },

    // ============ LÍMITE DE VELOCIDAD (global) ============
    getSpeedLimit() {
      return state.speedLimitKmh;
    },
    async setSpeedLimit(kmh) {
      const val = parseInt(kmh, 10);
      if (!val || val < 10 || val > 160) throw new Error('Límite inválido (10–160 km/h).');
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const { error } = await state.supabase
        .from('config')
        .update({ speed_limit_kmh: val, updated_at: nowISO(), updated_by: state.profile ? state.profile.dni : null })
        .eq('id', 1);
      if (error) throw new Error(error.message);
      state.speedLimitKmh = val;
      saveCache();
      if (channel) channel.postMessage({ type: 'STATE_CHANGED', ts: Date.now() });
      return val;
    },

    // ============ CARNET / PULSERA PÚBLICOS ============
    async getPublicCarnetInfo(token) {
      initSupabase();
      if (!state.connected || !state.supabase) throw new Error('Supabase no configurado.');
      const t = String(token || '').trim();
      if (!t) return null;
      if(!/^[0-9a-f-]{36}$/i.test(t))return null;
      const { data } = await state.supabase.rpc('emp_public_carnet_lookup',{p_token:t});
      if (!data) return null;
      const effective = (data.carnet_status === 'suspendido') ? 'suspendido'
        : (data.carnet_valid_until && new Date(data.carnet_valid_until).getTime() > Date.now()) ? 'activo' : 'vencido';
      return {
        nombre: data.nombre,
        socioNumber: data.dni ? ('EMP-' + String(data.dni).padStart(6, '0')) : null,
        plan: data.plan || 'BRONCE',
        planLabel: (C.PLANS && C.PLANS[data.plan] && (C.PLANS[data.plan].label || C.PLANS[data.plan].name)) || data.plan,
        carnetStatus: effective,
        carnetValidUntil: data.carnet_valid_until,
        daysToExpire: data.carnet_valid_until ? Math.ceil((new Date(data.carnet_valid_until).getTime() - Date.now()) / 86400000) : null,
        dniMasked: data.dni ? ('••••' + String(data.dni).slice(-3)) : '—'
      };
    },

    async getPublicPulseraInfo(token) {
      initSupabase();
      if (!state.connected || !state.supabase) throw new Error('Supabase no configurado.');
      const t = String(token || '').trim();
      if (!t) return null;
      if(!/^[0-9a-f-]{36}$/i.test(t))return null;
      const { data } = await state.supabase.rpc('emp_public_pulsera_lookup',{p_token:t});
      if (!data) return null;
      // Public token lookup deliberately excludes private medication records.
      const meds=[];
      const effective = (data.pulsera_status === 'activo') ? 'activo' : 'inactivo';
      return {
        nombre: data.nombre,
        dni: data.dni,
        socioNumber: data.dni ? ('EMP-' + String(data.dni).padStart(6, '0')) : null,
        plan: data.plan || 'BRONCE',
        planLabel: (C.PLANS && C.PLANS[data.plan] && (C.PLANS[data.plan].label || C.PLANS[data.plan].name)) || data.plan,
        pulseraStatus: effective,
        telefono: data.telefono || '',
        grupoSanguineo: data.grupo_sanguineo || '',
        alergias: data.alergias || '',
        patologias: data.patologias || '',
        contacto: data.contacto || '',
        homeAddress: data.home_address || '',
        familyGroup: data.family_group || [],
        medications: (meds || []).map(m => ({
          nombre: m.nombre, dosis: m.dosis || '', frecuencia: m.frecuencia || '',
          horarios: m.horarios || [], notas: m.notas || ''
        }))
      };
    },

    // ============ PERFILES ============
    getActiveProfile() { return state.profile ? { ...state.profile } : null; },
    getProfile(dni) {
      const target = String(dni || '').trim();
      if (!target) return null;
      if (state.profile && state.profile.dni === target) return { ...state.profile };
      const found = state.profiles.find(p => p.dni === target);
      return found ? { ...found } : null;
    },
    listProfiles() { return state.profiles.map(p => ({ ...p })); },

    async saveProfile(data) {
      requireUser();
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const update = {
        nombre: data.nombre,
        telefono: data.telefono || '',
        cuil: data.cuil || '',
        grupo_sanguineo: data.grupoSanguineo || '',
        alergias: data.alergias || '',
        patologias: data.patologias || '',
        contacto: data.contacto || ''
      };
      if (data.homeAddress !== undefined) update.home_address = data.homeAddress || '';
      if (data.familyGroup !== undefined) update.family_group = data.familyGroup;
      const { data: updated, error } = await state.supabase.from('profiles').update(update).eq('id', state.profile.id).select().single();
      if (error) throw new Error(error.message);
      state.profile = mapProfileFromDB(updated);
      saveCache();
      if (channel) channel.postMessage({ type: 'STATE_CHANGED', ts: Date.now() });
      return { ...state.profile };
    },

    async createSocio(data) {
      requireAdmin();
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const { data: result, error } = await state.supabase.functions.invoke('create-socio', { body: data });
      if (error) throw new Error(error.message);
      if (result && result.error) throw new Error(result.error);
      await loadAllData();
      saveCache();
      return result;
    },

    async bulkCreateSocios(socios) {
      requireAdmin();
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const valid = socios.filter(s => s.numero_socio && /^[0-9]{7,8}$/.test(String(s.dni)));
      if (!valid.length) throw new Error('Se requiere numero_socio y DNI válido.');
      let creados=0,skipeados=0; const errores=[];
      for (let i=0;i<valid.length;i+=25) {
        const lote=valid.slice(i,i+25).map(s=>({numero_socio:String(s.numero_socio),dni:String(s.dni)}));
        const {data,error}=await state.supabase.functions.invoke('emp-admin-provision-socios',{body:{socios:lote}});
        if(error || data?.error) {skipeados+=lote.length;errores.push('Lote '+(i+1)+': '+(error?.message||data?.error));continue;}
        for(const r of data.results||[]) {
          if(r.status==='created')creados++;
          else {skipeados++;errores.push(r.numero_socio+': '+r.status);}
        }
      }
      await loadAllData();
      saveCache();
      return {creados,skipeados,errores};
    },

    async setProfilePlan(dni, plan, adminName) {
      requireAdmin();
      if (!state.supabase) throw new Error('Supabase no configurado.');
      if (C.PLAN_IDS && C.PLAN_IDS.indexOf(plan) === -1) throw new Error('Plan inválido.');
      const { data: updated, error } = await state.supabase.from('profiles').update({ plan }).eq('dni', dni).select().single();
      if (error) throw new Error(error.message);
      const mapped = mapProfileFromDB(updated);
      const idx = state.profiles.findIndex(p => p.dni === dni);
      if (idx !== -1) state.profiles[idx] = mapped;
      if (state.profile && state.profile.dni === dni) state.profile = mapped;
      saveCache();
      return mapped;
    },

    async setCarnetStatus(dni, status, adminName) {
      requireAdmin();
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const { data: updated, error } = await state.supabase.from('profiles').update({ carnet_status: status }).eq('dni', dni).select().single();
      if (error) throw new Error(error.message);
      const mapped = mapProfileFromDB(updated);
      const idx = state.profiles.findIndex(p => p.dni === dni);
      if (idx !== -1) state.profiles[idx] = mapped;
      saveCache();
      return mapped;
    },

    async renewCarnet(dni, adminName) {
      requireAdmin();
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const validUntil = new Date();
      validUntil.setFullYear(validUntil.getFullYear() + 1);
      const { data: updated, error } = await state.supabase.from('profiles').update({ carnet_status: 'activo', carnet_valid_until: validUntil.toISOString() }).eq('dni', dni).select().single();
      if (error) throw new Error(error.message);
      const mapped = mapProfileFromDB(updated);
      const idx = state.profiles.findIndex(p => p.dni === dni);
      if (idx !== -1) state.profiles[idx] = mapped;
      saveCache();
             return mapped;
    },

    // ============ INCIDENTES ============
    getIncidents(filterBaseId) {
      let list = state.incidents.slice();
      if (filterBaseId && filterBaseId !== 'ALL') list = list.filter(i => i.baseId === filterBaseId);
      return list.map(i => ({ ...i }));
    },
    getIncidentsByDni(dni) {
      const target = String(dni || (state.profile && state.profile.dni) || '').trim();
      if (!target) return [];
      const fromAll = state.incidents.filter(i => i.profileDni === target);
      if (fromAll.length > 0) return fromAll.map(i => ({ ...i }));
      return state.myIncidents.filter(i => i.profileDni === target).map(i => ({ ...i }));
    },
    getIncidentById(id) {
      const inc = state.incidents.find(i => i.id === id);
      return inc ? { ...inc } : null;
    },
    getLatestIncident() { return state.incidents[0] ? { ...state.incidents[0] } : null; },
    getMyIncidents() { return state.myIncidents.map(i => ({ ...i })); },
    getActiveIncidentForUnit(unitId) {
      const closed = ['CERRADA', 'CANCELADA'];
      const inc = state.incidents.find(i => i.assignedUnitId === unitId && closed.indexOf(i.status) === -1);
      return inc ? { ...inc } : null;
    },
    getIncidentEta(incidentId) {
      const disclaimer = 'Tiempo estimado de forma referencial (sujeto a tránsito y condiciones operativas).';
      const inc = state.incidents.find(i => i.id === incidentId);
      if (!inc) return { hasEta: false, etaMinutes: null, remainingMinutes: null, source: 'sin_incidente', disclaimer };
      if (['CERRADA', 'CANCELADA'].indexOf(inc.status) !== -1) return { hasEta: false, etaMinutes: null, remainingMinutes: null, source: 'cerrado', disclaimer };
      const d = inc.location;
      if (!d || typeof d.lat !== 'number') return { hasEta: false, etaMinutes: null, remainingMinutes: null, source: 'sin_coords', disclaimer };

      const baseCfg = (C.BASES && C.BASES[inc.baseId]) || C.BASES.DOLORES;
      const o = (inc.unitLocation && typeof inc.unitLocation.lat === 'number') ? inc.unitLocation : (baseCfg && baseCfg.coords);
      if (!o || typeof o.lat !== 'number') return { hasEta: false, etaMinutes: null, remainingMinutes: null, source: 'sin_coords', disclaimer };

      const toRad = x => x * Math.PI / 180;
      const dLat = toRad(d.lat - o.lat), dLng = toRad(d.lng - o.lng);
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(o.lat)) * Math.cos(toRad(d.lat)) * Math.sin(dLng / 2) ** 2;
      const km = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

      // Velocidad real si unitLocation.speed está disponible y > 1.4 m/s (≈5 km/h)
      let velocidadKmh = 40;
      let source = 'estimated';
      if (Number.isFinite(inc.unitLocation?.speed) && inc.unitLocation.speed > 1.4) {
        velocidadKmh = Math.min(120, Math.max(10, inc.unitLocation.speed * 3.6));
        source = 'gps';
      } else if (inc.unitLocation && typeof inc.unitLocation.lat === 'number') {
        source = 'gps';
      }

      const mins = Math.max(1, Math.round((km * 1.3) / velocidadKmh * 60));
      return {
        hasEta: true,
        etaMinutes: mins,
        remainingMinutes: mins,
        source,
        usesMeasuredSpeed: Number.isFinite(inc.unitLocation?.speed) && inc.unitLocation.speed > 1.4,
        velocidadKmh: Math.round(velocidadKmh),
        disclaimer
      };
    },

    async createSOSIncident(payload) {
      const p = payload || {};
      // Compañía 360 exige persistencia real: nunca tratar una copia local como recepción.
      if (p.requireServer === true) {
        requireUser();
        if (!state.supabase || !state.user?.id || !navigator.onLine || state.profile?.role !== 'socio' || state.profile?.mustChangePassword) {
          throw new Error('No se puede confirmar recepción de Central. Usá las opciones telefónicas.');
        }
      }
      const dni = p.profileDni || (state.profile && state.profile.dni) || null;
      const baseId = p.baseId || (state.profile && state.profile.baseId) || state.context.activeBaseId || 'DOLORES';
      const id = uid('inc');
      const record = {
        id,
        base_id: baseId,
        status: INCIDENT_STATES.RECIBIDA_SERVIDOR,
        priority: null,
        assigned_unit_id: null,
        profile_dni: dni,
        location: p.location || null,
        manual_address: p.manualAddress || '',
        b2b_establishment_id: p.b2bEstablishmentId || null,
        source: p.source || 'socio_app',
        status_history: [{
          status: INCIDENT_STATES.RECIBIDA_SERVIDOR,
          ts: nowISO(),
          actor: p.source || 'socio_app',
          detail: p.detail || 'Alerta emitida.'
        }]
      };
      if (state.supabase && navigator.onLine) {
        const { data, error } = await state.supabase.from('incidents').insert(record).select().single();
        if (error) throw new Error(error.message);
        const mapped = mapIncidentFromDB(data);
        state.incidents.unshift(mapped);
        state.myIncidents.unshift(mapped);
        saveCache();
        if (channel) channel.postMessage({ type: 'STATE_CHANGED', ts: Date.now() });
        return mapped;
      } else {
        if (p.requireServer === true) throw new Error('Sin conexión con Central. Usá las opciones telefónicas.');
        const mapped = mapIncidentFromDB({ ...record, created_at: nowISO() });
        state.incidents.unshift(mapped);
        state.myIncidents.unshift(mapped);
        saveCache();
        return mapped;
      }
    },

    async createManualIncident(payload) {
      requireUser();
      if (!state.profile || (state.profile.role !== 'admin' && state.profile.role !== 'operador')) {
        throw new Error('Solo staff puede crear incidentes manuales.');
      }
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const p = payload || {};
      const validCodes = ['107','ENF','AMB','DOM','VIR','AP','EP'];
      if (!p.guardiaCode || validCodes.indexOf(p.guardiaCode) === -1) {
        throw new Error('Tipo de guardia inválido.');
      }
      if (!Object.hasOwn(C.BASES, p.baseId)) throw new Error('Elegí una base válida para el incidente.');
      const id = uid('inc');
      const record = {
        id,
        base_id: p.baseId,
        status: INCIDENT_STATES.RECIBIDA_SERVIDOR,
        priority: p.priority || null,
        assigned_unit_id: null,
        profile_dni: p.profileDni || null,
        location: p.location || null,
        manual_address: p.manualAddress || '',
        b2b_establishment_id: p.b2bEstablishmentId || null,
        guardia_code: p.guardiaCode,
        source: 'manual_central',
        status_history: [{
          status: INCIDENT_STATES.RECIBIDA_SERVIDOR,
          ts: nowISO(),
          actor: state.profile.nombre || 'central',
          detail: String(p.detail || '').trim().slice(0, 300) || 'Incidente creado manualmente por central.'
        }]
      };
      const { data, error } = await state.supabase.from('incidents').insert(record).select().single();
      if (error) throw new Error(error.message);
      const mapped = mapIncidentFromDB(data);
      state.incidents.unshift(mapped);
      saveCache();
      if (channel) channel.postMessage({ type: 'STATE_CHANGED', ts: Date.now() });
      return mapped;
    },
    async transitionIncidentStatus(id, next) {
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const { data: current } = await state.supabase.from('incidents').select('*').eq('id', id).single();
      if (!current) throw new Error('Incidente no encontrado.');
      const check = SM.canTransitionIncident(current.status, next);
      if (!check.ok) throw new Error(check.reason);
      const newHistory = (current.status_history || []).concat([{ status: next, ts: nowISO(), actor: state.profile ? state.profile.nombre : 'sistema', detail: 'Transición' }]);
      const { data, error } = await state.supabase.from('incidents').update({ status: next, status_history: newHistory }).eq('id', id).eq('status',current.status).select().single();
      if (error) throw new Error(error.message);
      const mapped = mapIncidentFromDB(data);
      const idx = state.incidents.findIndex(i => i.id === id);
      if (idx !== -1) state.incidents[idx] = mapped;
      saveCache();
      if (channel) channel.postMessage({ type: 'STATE_CHANGED', ts: Date.now() });
      return mapped;
    },
    async acknowledgeIncident(id, op) { return this.transitionIncidentStatus(id, INCIDENT_STATES.ACEPTADA_POR_CENTRAL); },
    async dispatchIncidentUnit(id, op) { return this.transitionIncidentStatus(id, INCIDENT_STATES.EN_CAMINO); },
    async markIncidentOnScene(id, op) { return this.transitionIncidentStatus(id, INCIDENT_STATES.EN_ESCENA); },
    async markIncidentInTransit(id, dest, op) {
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const { data: current } = await state.supabase.from('incidents').select('status, status_history').eq('id', id).single();
      const newHistory = (current.status_history || []).concat([{ status: INCIDENT_STATES.EN_TRASLADO, ts: nowISO(), actor: op || 'central', detail: 'Derivación a ' + dest }]);
      const { data, error } = await state.supabase.from('incidents').update({ status: INCIDENT_STATES.EN_TRASLADO, destination_center: dest, status_history: newHistory }).eq('id', id).select().single();
      if (error) throw new Error(error.message);
      const mapped = mapIncidentFromDB(data);
      const idx = state.incidents.findIndex(i => i.id === id);
      if (idx !== -1) state.incidents[idx] = mapped;
      saveCache();
      if (channel) channel.postMessage({ type: 'STATE_CHANGED', ts: Date.now() });
      return mapped;
    },
    async closeIncident(id, reason, notes, op) {
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const { data: current } = await state.supabase.from('incidents').select('status, status_history').eq('id', id).single();
      const newHistory = (current.status_history || []).concat([{ status: INCIDENT_STATES.CERRADA, ts: nowISO(), actor: op || 'central', detail: 'Cierre: ' + reason }]);
      const { data, error } = await state.supabase.from('incidents').update({ status: INCIDENT_STATES.CERRADA, closure_reason: reason, outcome_notes: notes, status_history: newHistory }).eq('id', id).select().single();
      if (error) throw new Error(error.message);
      const mapped = mapIncidentFromDB(data);
      const idx = state.incidents.findIndex(i => i.id === id);
      if (idx !== -1) state.incidents[idx] = mapped;
      saveCache();
      if (channel) channel.postMessage({ type: 'STATE_CHANGED', ts: Date.now() });
      return mapped;
    },
    async cancelIncident(id, reason, op) {
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const { data: current } = await state.supabase.from('incidents').select('status, status_history').eq('id', id).single();
      const newHistory = (current.status_history || []).concat([{ status: INCIDENT_STATES.CANCELADA, ts: nowISO(), actor: op || 'central', detail: 'Cancelación: ' + reason }]);
      const { data, error } = await state.supabase.from('incidents').update({ status: INCIDENT_STATES.CANCELADA, closure_reason: reason, status_history: newHistory }).eq('id', id).select().single();
      if (error) throw new Error(error.message);
      const mapped = mapIncidentFromDB(data);
      const idx = state.incidents.findIndex(i => i.id === id);
      if (idx !== -1) state.incidents[idx] = mapped;
      saveCache();
      if (channel) channel.postMessage({ type: 'STATE_CHANGED', ts: Date.now() });
      return mapped;
    },
    async updateCrewPosition(id, coords, crewName) {
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const loc = {
        lat: coords.lat,
        lng: coords.lng,
        accuracy: coords.accuracy || 0,
        speed: (typeof coords.speed === 'number') ? coords.speed : null,
        ts: nowISO(),
        actor: crewName
      };
      const { error } = await state.supabase.from('incidents').update({ unit_location: loc }).eq('id', id);
      if (error) throw new Error(error.message);
      const idx = state.incidents.findIndex(i => i.id === id);
      if (idx !== -1) state.incidents[idx].unitLocation = loc;
      saveCache();
      return true;
    },

    // ============ PERSONAL EMP ============
    async listEMPStaff() {
      requireAdmin();
      if (!state.supabase) throw new Error('Supabase no configurado');
      const { data, error } = await state.supabase.from('emp_staff').select('*').is('deleted_at',null).order('nombre');
      if (error) throw new Error(error.message);
      return data || [];
    },
    async saveEMPStaff(input) {
      requireAdmin();
      if (!state.supabase) throw new Error('Supabase no configurado');
      const record = {
        nombre:String(input.nombre||'').trim(), dni:String(input.dni||'').trim(),
        email:String(input.email||'').trim().toLowerCase(), telefono:String(input.telefono||'').trim(),
        base_id:input.base_id, especialidad:input.especialidad,
        access_role:input.access_role||'operador', active:input.active!==false,
        updated_at:nowISO()
      };
      if (!record.nombre || !/^\d{6,12}$/.test(record.dni) || !/^\S+@\S+\.\S+$/.test(record.email) ||
          !['DOLORES','LA_COSTA'].includes(record.base_id) ||
          !['MEDICO','ENFERMERO','TEM','CONDUCTOR','OTRO'].includes(record.especialidad) ||
          !['operador','personal','admin'].includes(record.access_role)) throw new Error('Datos de personal inválidos');
      const query = input.id
        ? state.supabase.from('emp_staff').update(record).eq('id',input.id)
        : state.supabase.from('emp_staff').insert(record);
      const {data,error}=await query.select().single();
      if(error) throw new Error(error.message);
      return data;
    },
    async manageEMPStaff(staffId, action, password) {
      requireAdmin();
      if(!state.supabase)throw new Error('Supabase no configurado');
      const {data,error}=await state.supabase.functions.invoke('invite-emp-staff',{body:{staff_id:staffId,action,password:password||undefined}});
      if(error){
        let detail=error.message||'Error de conexión';
        try{if(error.context){const payload=await error.context.json();detail=payload.error||detail;}}catch(_){}
        throw new Error(detail);
      }
      if(!data?.ok)throw new Error(data?.error||'Operación no completada');
      return data;
    },
    async inviteEMPStaff(staffId){return this.manageEMPStaff(staffId,'invite');},
    async hasEMPRole(roles) {
      if(!state.supabase||!state.profile)return false;
      if(state.profile.role==='admin')return true;
      if(state.profile.role==='operador'&&roles.includes('operador'))return true;
      const {data,error}=await state.supabase.from('emp_staff').select('access_role').eq('user_id',state.profile.userId).eq('active',true).is('deleted_at',null).maybeSingle();
      if(error)return false;
      return !!(data&&roles.includes(data.access_role));
    },
    // ============ FLOTA PERSISTENTE ============
    getFleet(baseId, includeInactive) {
      const all = state.fleet.length ? state.fleet : (state.connected ? [] : LEGACY_FLEET);
      return all.filter(m => (includeInactive || m.active !== false) && (!baseId || baseId === 'ALL' || m.baseId === baseId)).map(m => ({ ...m }));
    },
    async refreshFleet() {
      if (!state.supabase) throw new Error('Supabase no configurado');
      const { data, error } = await state.supabase.from('emp_ambulances').select('*').order('base_id').order('unit');
      if (error) throw new Error(error.message);
      state.fleet = (data || []).map(mapAmbulanceFromDB);
      saveCache();
      emitStateChanged('fleet');
      return this.getFleet('ALL', true);
    },
    async saveAmbulance(input) {
      requireAdmin();
      if (!state.supabase) throw new Error('Supabase no configurado');
      const id = input.id || uid('mov');
      const record = { id, base_id:input.baseId, unit:String(input.unit || '').trim().toUpperCase(),
        plate:String(input.plate || '').trim().toUpperCase() || null, model:String(input.model || '').trim() || null,
        tipo_unidad:input.tipoUnidad, equipment:String(input.equipment || '').trim() || null,
        status:input.status, active:input.active !== false, updated_at:nowISO() };
      if (!record.unit || !C.BASES[record.base_id] || !C.UNIT_TYPES.includes(record.tipo_unidad) ||
          !Object.values(UNIT_STATUS).includes(record.status)) throw new Error('Datos de ambulancia inválidos');
      const { data, error } = await state.supabase.from('emp_ambulances').upsert(record, { onConflict:'id' }).select().single();
      if (error) throw new Error(error.message);
      await this.refreshFleet();
      return mapAmbulanceFromDB(data);
    },
    async setAmbulanceActive(id, active) {
      requireAdmin();
      if (!state.supabase) throw new Error('Supabase no configurado');
      const { data, error } = await state.supabase.from('emp_ambulances')
        .update({ active:!!active, updated_at:nowISO() }).eq('id',id).select().single();
      if (error) throw new Error(error.message);
      await this.refreshFleet();
      return mapAmbulanceFromDB(data);
    },
    getBases() { return Object.keys(C.BASES).map(k => ({ ...C.BASES[k], isActive:true })); },

    // ============ MEDICACIÓN ============
    getMedications() { return state.medications.map(m => ({ ...m })); },
    async getMedicationsForProfile(profileId) {
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const { data } = await state.supabase.from('medications').select('*').eq('profile_id', profileId).eq('activo', true);
      return (data || []).map(mapMedicationFromDB);
    },
    async saveMedication(data) {
      requireUser();
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const record = {
        profile_id: state.profile.id,
        nombre: data.nombre,
        dosis: data.dosis || '',
        frecuencia: data.frecuencia || '',
        horarios: data.horarios || [],
        activo: data.activo !== false,
        notas: data.notas || ''
      };
      let result;
      if (data.id) {
        const { data: updated, error } = await state.supabase.from('medications').update(record).eq('id', data.id).select().single();
        if (error) throw new Error(error.message);
        result = updated;
        const idx = state.medications.findIndex(m => m.id === data.id);
        if (idx !== -1) state.medications[idx] = mapMedicationFromDB(result);
      } else {
        const { data: inserted, error } = await state.supabase.from('medications').insert(record).select().single();
        if (error) throw new Error(error.message);
        result = inserted;
        if(!state.medications.some(m=>m.id===result.id))state.medications.push(mapMedicationFromDB(result));
      }
      saveCache();
      if (channel) channel.postMessage({ type: 'STATE_CHANGED', ts: Date.now() });
      return mapMedicationFromDB(result);
    },
    async deleteMedication(id) {
      requireUser();
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const { error } = await state.supabase.from('medications').update({ activo: false }).eq('id', id).eq('profile_id',state.profile.id).select('id').single();
      if (error) throw new Error(error.message);
      state.medications = state.medications.filter(m => m.id !== id);
      saveCache();
      return true;
    },

    async logDose(doseId, status, notas) {
      const profile=requireUser();
      const prev=state.doseLogs.find(d=>d.id===doseId && d.profileId===profile.id);
      if (!prev || Date.parse(prev.scheduledAt)>Date.now() || prev.status!=='pendiente' ||
          !state.medications.some(m=>m.id===prev.medicationId)) throw Error('Revisá la toma pendiente.');
      const {data,error}=await state.supabase.from('dose_logs')
        .update({status:status||'tomada', taken_at:(!status||status==='tomada')?nowISO():null, notas:notas||''})
        .eq('profile_id',profile.id).eq('id',doseId).eq('status','pendiente').select().single();
      if (error||!data||state.profile?.id!==profile.id||data.id!==doseId||data.status!==(status||'tomada'))
        throw Error('No se pudo verificar la confirmación. Actualizá las tomas.');
      const mapped=mapDoseLogFromDB(data);
      state.doseLogs=state.doseLogs.map(d=>d.id===doseId?mapped:d);
      saveCache();
      if(channel)channel.postMessage({type:'STATE_CHANGED',ts:Date.now()});
      return mapped;
    },
    async syncDoseSchedule(dateISO,medicationId) {
      const profile=requireUser(), M=global.SocioMedication;
      if(!M||!state.supabase)throw Error('No se pudo conectar a los recordatorios.');
      const day=new Date(dateISO||Date.now()),next=new Date(day);
      next.setDate(day.getDate()+1);
      const meds=state.medications.filter(m=>m.profileId===profile.id&&(!medicationId||medicationId===m.id));
      const rows=[...M.doses(meds,day),...M.doses(meds,next)]
        .filter(x=>!state.doseLogs.some(d=>M.match(d,x)))
        .map(x=>({profile_id:profile.id,medication_id:x.medicationId,scheduled_at:x.scheduledAt,status:'pendiente'}));
      if(rows.length){
        const {error}=await state.supabase.from('dose_logs').upsert(rows,
          {onConflict:'medication_id,scheduled_at',ignoreDuplicates:true});
        if(error)throw Error(error.message);
      }
      const from=new Date(day);from.setHours(0,0,0,0);from.setDate(day.getDate()-1);
      const end=new Date(next);end.setHours(0,0,0,0);end.setDate(next.getDate()+1);
      const {data,error}=await state.supabase.from('dose_logs').select('*').eq('profile_id',profile.id)
        .gte('scheduled_at',from.toISOString()).lt('scheduled_at',end.toISOString()).order('scheduled_at');
      if(error||!data||profile.id!==state.profile?.id)throw Error('No se pudo actualizar la agenda.');
      const current=data.map(mapDoseLogFromDB);
      const old=state.doseLogs.filter(d=>d.profileId===profile.id && Date.parse(d.scheduledAt)<+from);
      state.doseLogs=[...current,...old.slice(0,100)];
      saveCache();
      return current;
    },
    async scheduleDosesForMedication(medicationId,dateISO){
      return this.syncDoseSchedule(dateISO,medicationId);
    },
    getDoseHistory(){
      return state.doseLogs.filter(d=>d.profileId===state.profile?.id).map(d=>({...d}));
    },
    getDosesForDay(dateISO) {
      const day = new Date(dateISO).toDateString();
      return state.doseLogs.filter(d => new Date(d.scheduledAt).toDateString() === day);
    },

    // ============ RED FAMILIAR (registro privado del socio) ============
    async listFamilyContacts(){
      requireUser();initSupabase();
      const {data,error}=await state.supabase.from('emp_family_contacts').select('*').order('created_at',{ascending:false});
      if(error)throw new Error(error.message);return data||[];
    },
    async addFamilyContact(fields){
      requireUser();initSupabase();
      const record={...fields,owner_user_id:state.user.id,estado_vinculacion:'PENDIENTE'};
      const {data,error}=await state.supabase.from('emp_family_contacts').insert(record).select().single();
      if(error)throw new Error(error.message);return data;
    },
    async setFamilyRequestPermission(id,enabled){requireUser();initSupabase();const {data,error}=await state.supabase.rpc('emp_family_set_request_permission',{p_contact:id,p_enabled:enabled===true});if(error||data!==true)throw error||Error('Permiso no confirmado');return true;},
    async setFamilyWifiPreference(id,enabled){
      requireUser();initSupabase();
      const {data,error}=await state.supabase.from('emp_family_contacts').update({aviso_tecnico_wifi:enabled===true,updated_at:new Date().toISOString()}).eq('id',id).eq('owner_user_id',state.user.id).eq('activo',true).select().single();
      if(error)throw new Error(error.message);return data;
    },
    async revokeFamilyContact(id){
      requireUser();initSupabase();
      const {data,error}=await state.supabase.from('emp_family_contacts').update({activo:false,estado_vinculacion:'REVOCADA',updated_at:new Date().toISOString()}).eq('id',id).eq('owner_user_id',state.user.id).select().single();
      if(error)throw new Error(error.message);return data;
    },
    // ============ SOLICITUDES ASISTENCIALES EMP (independientes de SOS) ============
    async createServiceRequest(input) {
      requireUser();initSupabase();
      if (!state.supabase || !state.user) throw new Error('Iniciá sesión para solicitar asistencia.');
      const record={user_id:state.user.id,tipo:input.tipo,datos:input.datos||{},prioridad:input.prioridad||null,fecha_traslado:input.fechaTraslado||null};
      const {data,error}=await state.supabase.from('emp_service_requests').insert(record).select().single();
      if(error)throw new Error(error.message);
      return data;
    },
    async myServiceRequests() {
      requireUser();
      const owner=state.user.id;
      const {data,error}=await state.supabase.from('emp_service_requests')
        .select('id,tipo,estado,created_at,updated_at,fecha_traslado').eq('user_id',owner)
        .order('updated_at',{ascending:false}).limit(25);
      if(error||state.user?.id!==owner)throw Error('No se pudieron consultar tus solicitudes.');
      return data||[];
    },
    async getServiceRequests() {
      requireUser();initSupabase();
      const {data,error}=await state.supabase.from('emp_service_requests').select('*').order('created_at',{ascending:false}).limit(150);
      if(error)throw new Error(error.message);
      return data||[];
    },
    async promoteServiceRequest(id) {
      requireUser();initSupabase();
      const {data,error}=await state.supabase.rpc('emp_promote_service_request',{p_request_id:id});
      if(error)throw new Error(error.message);
      await loadAllData();saveCache();
      if(channel)channel.postMessage({type:'STATE_CHANGED',ts:Date.now()});
      return data;
    },
    async updateServiceRequest(id,patch) {
      requireUser();initSupabase();
      const allowed={};
      for(const k of ['estado','observaciones_central','operador_id'])if(Object.prototype.hasOwnProperty.call(patch,k))allowed[k]=patch[k];
      if(!Object.keys(allowed).length)throw new Error('Sin cambios.');
      const {data,error}=await state.supabase.from('emp_service_requests').update(allowed).eq('id',id).select().single();
      if(error)throw new Error(error.message);
      return data;
    },

    // ============ SOCIO REQUESTS ============
    async submitSocioRequest(data) {
      initSupabase();
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const record = {
        nombre: data.nombre,
        dni: String(data.dni || '').replace(/\D/g, ''),
        telefono: data.telefono || '',
        email: data.email || '',
        plan_interes: data.planInteres || '',
        localidad: data.localidad || '',
        mensaje: data.mensaje || '',
        tipo: data.tipo || 'adhesion',
        plan_actual: data.planActual || '',
        plan_solicitado: data.planSolicitado || ''
      };
      if (data.datosClinicos !== undefined) record.datos_clinicos = data.datosClinicos;
      if (data.metodoPago !== undefined) record.metodo_pago = data.metodoPago;
      const { data: inserted, error } = await state.supabase.from('socio_requests').insert(record).select().single();
      if (error) throw new Error(error.message);
      return inserted;
    },
    async submitRecategorizacion(dni, planActual, planSolicitado, mensaje) {
      requireUser();
      return this.submitSocioRequest({
        nombre: state.profile.nombre, dni: dni || state.profile.dni,
        telefono: state.profile.telefono, planInteres: planSolicitado,
        planActual, planSolicitado, mensaje: mensaje || '',
        tipo: 'recategorizacion'
      });
    },
    getSocioRequests() { return state.socioRequests.map(r => ({ ...r })); },
    async approveSocioRequest(requestId, plan) {
      requireAdmin();
      const req = state.socioRequests.find(r => r.id === requestId);
      if (!req) throw new Error('Solicitud no encontrada.');
      const result = await this.createSocio({
        nombre: req.nombre, dni: req.dni, telefono: req.telefono,
        plan: plan || req.plan_solicitado || req.plan_interes || 'BRONCE',
        base_id: (req.localidad && String(req.localidad).toUpperCase().includes('COSTA')) ? 'LA_COSTA' : 'DOLORES',
        cuil: '', grupo_sanguineo: '',
        alergias: '', patologias: '', contacto: '', cuota: ''
      });
      await state.supabase.from('socio_requests').update({ status: 'aprobada', reviewed_at: nowISO(), reviewed_by: state.profile.dni }).eq('id', requestId);
      await loadAllData();
      saveCache();
      return result;
    },
    async rejectSocioRequest(requestId, motivo) {
      requireAdmin();
      if (!state.supabase) throw new Error('Supabase no configurado.');
      await state.supabase.from('socio_requests').update({ status: 'rechazada', reviewed_at: nowISO(), reviewed_by: state.profile.dni, mensaje: motivo || '' }).eq('id', requestId);
      await loadAllData();
      saveCache();
      return true;
    },

    // ============ BENEFICIOS ============
    getVisibleBenefits(locality) {
      const plan = (state.profile && state.profile.plan) || C.DEFAULT_PLAN || 'BRONCE';
      return state.benefits
        .filter(b => SM.isBenefitVisibleToSocio(b))
        .filter(b => !locality || b.locality === locality)
        .filter(b => !Array.isArray(b.plans) || b.plans.length === 0 || b.plans.indexOf(plan) !== -1);
    },
    getAllBenefitsRaw() { return state.benefits.map(b => ({ ...b })); },
    async updateBenefitStatus(benefitId, newStatus, agreementRef, validUntil, adminName) {
      requireAdmin();
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const current = state.benefits.find(b => b.id === benefitId);
      if (!current) throw new Error('Prestador no encontrado.');
      const check = SM.canTransitionBenefit(current.status, newStatus, agreementRef);
      if (!check.ok) throw new Error(check.reason);
      const record = {
        status: newStatus,
        agreement_ref: agreementRef !== undefined ? String(agreementRef || '').trim() : current.agreementRef,
        valid_until: validUntil || current.validUntil || null
      };
      const { data, error } = await state.supabase.from('benefits').update(record).eq('id', benefitId).select().single();
      if (error) throw new Error(error.message);
      const mapped = mapBenefitFromDB(data);
      const idx = state.benefits.findIndex(b => b.id === benefitId);
      if (idx !== -1) state.benefits[idx] = mapped;
      saveCache();
      if (channel) channel.postMessage({ type: 'STATE_CHANGED', ts: Date.now() });
      return mapped;
    },
    async saveBenefit(data) {
      requireAdmin();
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const record = {
        id: data.id || uid('ben'),
        name: data.name,
        category: data.category || '',
        locality: data.locality || 'Dolores',
        benefit_detail: data.benefitDetail || '',
        agreement_ref: data.agreementRef || 'Pendiente de firma',
        valid_until: data.validUntil || null,
        status: data.status || 'en_negociacion',
        plans: Array.isArray(data.plans) ? data.plans : []
      };
      const { data: upserted, error } = await state.supabase.from('benefits').upsert(record).select().single();
      if (error) throw new Error(error.message);
      const mapped = mapBenefitFromDB(upserted);
      const idx = state.benefits.findIndex(b => b.id === mapped.id);
      if (idx !== -1) state.benefits[idx] = mapped;
      else state.benefits.push(mapped);
      saveCache();
      if (channel) channel.postMessage({ type: 'STATE_CHANGED', ts: Date.now() });
      return mapped;
    },

    // ============ B2B ============
    getB2BEstablishments(baseId) {
      let list = state.b2b.slice();
      if (baseId && baseId !== 'ALL') list = list.filter(e => e.baseId === baseId);
      return list.map(e => ({ ...e }));
    },
    getB2BById(id) {
      const est = state.b2b.find(e => e.id === id);
      return est ? { ...est } : null;
    },

    // ============ SERVICIOS TERCERIZADOS ============
    getExternalServices() {
      return { ...state.externalServices };
    },
    async setExternalServices(data) {
      requireAdmin();
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const record = {
        medico_virtual_url: data.medicoVirtualUrl || '',
        seguro_viajero_url: data.seguroViajeroUrl || '',
        updated_at: nowISO(),
        updated_by: state.profile.dni
      };
      const { data: updated, error } = await state.supabase.from('external_services').update(record).eq('id', 1).select().single();
      if (error) throw new Error(error.message);
      state.externalServices = {
        medicoVirtualUrl: updated.medico_virtual_url || '',
        seguroViajeroUrl: updated.seguro_viajero_url || ''
      };
      saveCache();
      return { ...state.externalServices };
    },

    // ============ PAGOS ============
    getPaymentConfigPublic() {
      const p = state.paymentConfig;
      if (!p) return { mercadoPagoEnabled: false, mercadoPagoPublicKey: '', cuotas: { BRONCE: '', PLATA: '', ORO: '', PLATINO: '' } };
      return {
        mercadoPagoEnabled: !!p.mercado_pago_enabled,
        mercadoPagoPublicKey: p.mercado_pago_public_key || '',
        cuotas: {
          BRONCE: p.cuota_bronce || '',
          PLATA: p.cuota_plata || '',
          ORO: p.cuota_oro || '',
          PLATINO: p.cuota_platino || ''
        }
      };
    },
    getPaymentConfigAdmin() {
      requireAdmin();
      const p = state.paymentConfig || {};
      return {
        mercadoPagoEnabled: !!p.mercado_pago_enabled,
        mercadoPagoPublicKey: p.mercado_pago_public_key || '',
        mercadoPagoAccessToken: p.mercado_pago_access_token || '',
        cuotas: {
          BRONCE: p.cuota_bronce || '',
          PLATA: p.cuota_plata || '',
          ORO: p.cuota_oro || '',
          PLATINO: p.cuota_platino || ''
        },
        updatedAt: p.updated_at,
        updatedBy: p.updated_by
      };
    },
    async setPaymentConfig(data) {
      requireAdmin();
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const record = {
        mercado_pago_enabled: !!data.mercadoPagoEnabled,
        mercado_pago_public_key: data.mercadoPagoPublicKey || '',
        mercado_pago_access_token: data.mercadoPagoAccessToken || '',
        cuota_bronce: (data.cuotas && data.cuotas.BRONCE) || '',
        cuota_plata: (data.cuotas && data.cuotas.PLATA) || '',
        cuota_oro: (data.cuotas && data.cuotas.ORO) || '',
        cuota_platino: (data.cuotas && data.cuotas.PLATINO) || '',
        updated_at: nowISO(),
        updated_by: state.profile.dni
      };
      const { data: updated, error } = await state.supabase.from('payment_config').update(record).eq('id', 1).select().single();
      if (error) throw new Error(error.message);
      state.paymentConfig = updated;
      return this.getPaymentConfigAdmin();
    },

    // ============ AUDITORÍA ============
    async getAuditLogs() {
      if (!state.connected || !state.supabase) {
        return (state.auditLogs || []).map(l => ({ ...l }));
      }
      try {
        const { data } = await state.supabase.from('audit_logs').select('*').order('ts', { ascending: false }).limit(200);
        if (data) state.auditLogs = data;
        return (state.auditLogs || []).map(l => ({ ...l }));
      } catch (_) {
        return (state.auditLogs || []).map(l => ({ ...l }));
      }
    },

    // ============ ORGANIZACIONES ============
    getOrganizations() {
      return [
        { id: 'org_asari', name: 'ASARI S.A.S.', role: 'platform_owner', lineAEnabled: true, lineBEnabled: true },
        { id: 'org_emp', name: 'EMP - Emergencias Médicas Privadas', role: 'emergency_provider', lineAEnabled: true, lineBEnabled: true }
      ];
    },
    async updateOrganizationFlags(orgId, lineA, lineB, adminName) {
      requireAdmin();
      if (state.supabase) {
        try {
          await state.supabase.from('audit_logs').insert({
            id: uid('aud'),
            action: 'UPDATE_ORG_FLAGS',
            payload: { orgId, lineA: !!lineA, lineB: !!lineB },
            actor: adminName || state.profile.dni
          });
        } catch (_) {}
      }
      return { id: orgId, lineAEnabled: !!lineA, lineBEnabled: !!lineB };
    },

    // ============ CONTEXTO ============
    getActiveContext() {
      const baseId = state.context.activeBaseId || 'DOLORES';
      const base = state.bases.find(b => b.id === baseId) || (C.BASES && C.BASES[baseId]) || C.BASES.DOLORES;
      return {
        activeBaseId: baseId, base: { ...base }, platformMode: state.mode,
        organizations: this.getOrganizations(), activeProfileDni: state.profile ? state.profile.dni : null
      };
    },
    setActiveBase(baseId) {
      if (!C.BASES[baseId]) return false;
      state.context.activeBaseId = baseId;
      saveCache();
      return true;
    },

    getSupabaseStatus() {
      return { connected: state.connected, mode: state.mode, url: state.url, lastError: state.lastError, lastSync: state.lastSync };
    },

    subscribe(callback) {
      if (typeof callback !== 'function') return () => {};
      localSubscribers.add(callback);
      let cleanup = () => {};
      if (channel) {
        const handler = (msg) => callback(msg.data);
        channel.addEventListener('message', handler);
        cleanup = () => channel.removeEventListener('message', handler);
      } else {
        const handler = (e) => { if (e.key === CACHE_KEY) callback({ type: 'STATE_CHANGED', ts: Date.now() }); };
        global.addEventListener('storage', handler);
        cleanup = () => global.removeEventListener('storage', handler);
      }
      return () => { localSubscribers.delete(callback); cleanup(); };
    },

    // ============ CENTRAL: TRIAGE Y ASIGNACIÓN ============
       async triageIncident(incidentId, priority, clinicalNotes, guardiaCode, operatorName) {
      if (!state.supabase) throw new Error('Supabase no configurado.');
      if (PRIORITIES.indexOf(priority) === -1) throw new Error('Prioridad inválida.');
      const validCodes = ['107','ENF','AMB','DOM','VIR','AP','EP'];
      if (guardiaCode && validCodes.indexOf(guardiaCode) === -1) throw new Error('Tipo de guardia inválido.');
      const { data: current } = await state.supabase.from('incidents').select('*').eq('id', incidentId).single();
      if (!current) throw new Error('Incidente no encontrado.');
      const check = SM.canTransitionIncident(current.status, INCIDENT_STATES.CLASIFICADA);
      if (!check.ok) throw new Error(check.reason);
      const newHistory = (current.status_history || []).concat([{
        status: INCIDENT_STATES.CLASIFICADA,
        ts: nowISO(),
        actor: operatorName || 'central',
        detail: 'Prioridad ' + priority + (guardiaCode ? ' · Guardia ' + guardiaCode : '')
      }]);
      const update = {
        status: INCIDENT_STATES.CLASIFICADA,
        priority,
        clinical_notes: clinicalNotes || '',
        status_history: newHistory
      };
      if (guardiaCode) update.guardia_code = guardiaCode;
      const { data, error } = await state.supabase.from('incidents').update(update).eq('id', incidentId).select().single();
      if (error) throw new Error(error.message);
      const mapped = mapIncidentFromDB(data);
      const idx = state.incidents.findIndex(i => i.id === incidentId);
      if (idx !== -1) state.incidents[idx] = mapped;
      saveCache();
      if (channel) channel.postMessage({ type: 'STATE_CHANGED', ts: Date.now() });
      return mapped;
    },

    async assignUnitToIncident(incidentId, unitId, crewNotes, operatorName) {
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const { data: current } = await state.supabase.from('incidents').select('*').eq('id', incidentId).single();
      if (!current) throw new Error('Incidente no encontrado.');
      const check = SM.canTransitionIncident(current.status, INCIDENT_STATES.MOVIL_ASIGNADO);
      if (!check.ok) throw new Error(check.reason);
      const newHistory = (current.status_history || []).concat([{ status: INCIDENT_STATES.MOVIL_ASIGNADO, ts: nowISO(), actor: operatorName || 'central', detail: 'Móvil ' + unitId + ' asignado.' }]);
      const { data, error } = await state.supabase.from('incidents').update({
        status: INCIDENT_STATES.MOVIL_ASIGNADO,
        assigned_unit_id: unitId,
        crew_notes: crewNotes || '',
        status_history: newHistory
      }).eq('id', incidentId).select().single();
      if (error) throw new Error(error.message);
      const mapped = mapIncidentFromDB(data);
      const idx = state.incidents.findIndex(i => i.id === incidentId);
      if (idx !== -1) state.incidents[idx] = mapped;
      saveCache();
      if (channel) channel.postMessage({ type: 'STATE_CHANGED', ts: Date.now() });
      return mapped;
    },

    // ============ GUARDIA ============
    async guardiaDispatchIncident(incidentId, unitId, crewName) {
      return this.transitionIncidentStatus(incidentId, INCIDENT_STATES.EN_CAMINO);
    },
    async guardiaMarkOnScene(incidentId, unitId, crewName) {
      return this.transitionIncidentStatus(incidentId, INCIDENT_STATES.EN_ESCENA);
    },
    async guardiaMarkInTransit(incidentId, unitId, dest, crewName) {
      return this.markIncidentInTransit(incidentId, dest, crewName);
    },
    async guardiaCloseIncident(incidentId, unitId, reason, notes, crewName) {
      return this.closeIncident(incidentId, reason, notes, crewName);
    },
         async getIncidentMedia(incidentId) {
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const { data, error } = await state.supabase
        .from('incident_media')
        .select('*')
        .eq('incident_id', incidentId)
        .order('created_at', { ascending: true });
      if (error) throw new Error(error.message);
      if (!data || data.length === 0) return [];
      const paths = data.map(m => m.storage_path);
      const { data: signed } = await state.supabase.storage
        .from('incident-media')
        .createSignedUrls(paths, 300);
      const urlMap = {};
      (signed || []).forEach(s => { if (s.signedUrl && s.path) urlMap[s.path] = s.signedUrl; });
      return data.map(m => ({ ...m, signedUrl: urlMap[m.storage_path] || null }));
    },

    async listClinicalHistories(limit=100) {
      if(!state.supabase)throw new Error('Supabase no configurado');
      const {data,error}=await state.supabase.from('incidents')
        .select('id,clinical_record_number,created_at,base_id,profile_dni,assigned_unit_id,export_zip_path,status')
        .eq('status','CERRADA').not('clinical_record_number','is',null)
        .order('created_at',{ascending:false}).limit(limit);
      if(error)throw new Error(error.message);
      return data||[];
    },
    async generateIncidentExport(incidentId) {
      if(!state.supabase)throw new Error('Supabase no configurado');
      const {data,error}=await state.supabase.functions.invoke('export-incident',{body:{incident_id:incidentId}});
      if(error){
        let message=error.message||'No se pudo generar el ZIP';
        try{const body=await error.context?.json();if(body?.error)message=body.error;}catch(_){}
        throw new Error(message);
      }
      if(!data?.ok)throw new Error(data?.error||'La exportación no se completó');
      return data;
    },
    async getIncidentExportUrl(incidentId) {
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const { data } = await state.supabase.from('incidents')
        .select('export_zip_path, clinical_record_number')
        .eq('id', incidentId)
        .maybeSingle();
      if (!data || !data.export_zip_path) return null;
      const { data: signed } = await state.supabase.storage
        .from('incident-exports')
        .createSignedUrl(data.export_zip_path, 600);
      return {
        url: signed?.signedUrl || null,
        hcNumber: data.clinical_record_number
      };
    },
    async getGuardiaHistory(unitId, limit) {
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const n = Math.max(1, Number(limit) || 10);
      const { data } = await state.supabase.from('incidents')
        .select('*')
        .eq('assigned_unit_id', unitId)
        .in('status', ['CERRADA', 'CANCELADA'])
        .order('created_at', { ascending: false })
        .limit(n);
      return (data || []).map(mapIncidentFromDB);
    },
       async requestSupportFromCrew(incidentId, unitId, type, notes, crewName) {
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const { data: current } = await state.supabase.from('incidents').select('*').eq('id', incidentId).single();
      if (!current) throw new Error('Incidente no encontrado.');
      const supportRequests = (current.support_requests || []).concat([{
        ts: nowISO(), type, notes: notes || '', requestedBy: crewName || 'guardia', unitId
      }]);
      const newHistory = (current.status_history || []).concat([{
        status: current.status, ts: nowISO(), actor: crewName || 'guardia',
        detail: 'Solicitud de apoyo: ' + type + (notes ? ' — ' + notes : '')
      }]);
      const { data, error } = await state.supabase.from('incidents').update({
        support_requests: supportRequests,
        status_history: newHistory
      }).eq('id', incidentId).select().single();
      if (error) throw new Error(error.message);
      const mapped = mapIncidentFromDB(data);
      const idx = state.incidents.findIndex(i => i.id === incidentId);
      if (idx !== -1) state.incidents[idx] = mapped;
      saveCache();
      if (channel) channel.postMessage({ type: 'STATE_CHANGED', ts: Date.now() });
      return mapped;
    },
    // ============ B2B: ALTA Y EDICIÓN ============
    async saveB2BEstablishment(data, actorName) {
      requireAdmin();
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const record = {
        id: data.id || uid('b2b'),
        name: data.name,
        type: data.type || '',
        base_id: data.baseId,
        address: data.address,
        coords: data.coords || null,
        reference_phone: data.referencePhone || '',
        protocol: data.protocol || '',
        tipo_unidad_requerida: data.tipoUnidadRequerida || 'COMUN',
        status: data.status || 'en_revision'
      };
      let result;
      if (data.id) {
        const { data: updated, error } = await state.supabase.from('b2b_establishments').update(record).eq('id', data.id).select().single();
        if (error) throw new Error(error.message);
        result = updated;
        const idx = state.b2b.findIndex(e => e.id === data.id);
        if (idx !== -1) state.b2b[idx] = mapB2BFromDB(result);
      } else {
        const { data: inserted, error } = await state.supabase.from('b2b_establishments').insert(record).select().single();
        if (error) throw new Error(error.message);
        result = inserted;
        state.b2b.push(mapB2BFromDB(result));
      }
      saveCache();
      if (channel) channel.postMessage({ type: 'STATE_CHANGED', ts: Date.now() });
      return mapB2BFromDB(result);
    },

    async toggleB2BStatus(id, newStatus, actorName) {
      requireAdmin();
      if (!state.supabase) throw new Error('Supabase no configurado.');
      if (B2B_STATUSES.indexOf(newStatus) === -1) throw new Error('Estado B2B inválido.');
      const { data, error } = await state.supabase.from('b2b_establishments').update({ status: newStatus }).eq('id', id).select().single();
      if (error) throw new Error(error.message);
      const mapped = mapB2BFromDB(data);
      const idx = state.b2b.findIndex(e => e.id === id);
      if (idx !== -1) state.b2b[idx] = mapped;
      saveCache();
      if (channel) channel.postMessage({ type: 'STATE_CHANGED', ts: Date.now() });
      return mapped;
    },

    // ============ BRANDING & C1 UI HELPERS ============
    getBranding() {
      try {
        const raw = global.localStorage.getItem('e360_branding');
        if (raw) {
          const parsed = JSON.parse(raw);
          const age = Date.now() - new Date(parsed.cachedAt).getTime();
          if (age < 24 * 60 * 60 * 1000) return { ...DEFAULT_BRANDING, ...parsed.data };
        }
      } catch (_) {}
      return { ...DEFAULT_BRANDING };
    },

    async loadBranding() {
      initSupabase();
      if (!state.connected || !state.supabase) {
        return this.getBranding();
      }
      try {
        const { data } = await state.supabase.from('branding').select('*').eq('id', 1).maybeSingle();
        if (!data) return this.getBranding();
        const branding = {
          logoUrl: data.logo_url || '',
          logoDarkUrl: data.logo_dark_url || '',
          faviconUrl: data.favicon_url || '',
          colorPrimary: data.color_primary || DEFAULT_BRANDING.colorPrimary,
          colorSecondary: data.color_secondary || DEFAULT_BRANDING.colorSecondary,
          colorAccent: data.color_accent || DEFAULT_BRANDING.colorAccent,
          colorSos: data.color_sos || DEFAULT_BRANDING.colorSos
        };
        try {
          global.localStorage.setItem('e360_branding', JSON.stringify({ cachedAt: new Date().toISOString(), data: branding }));
        } catch (_) {}
        state.branding = branding;
        return { ...branding };
      } catch (_) {
        return this.getBranding();
      }
    },

    async applyBrandingToPage() {
      const cached = this.getBranding();
      applyBrandingDOM(cached);
      try {
        const fresh = await this.loadBranding();
        applyBrandingDOM(fresh);
        return fresh;
      } catch (_) {
        return cached;
      }
    },

    async setBranding(data) {
      requireAdmin();
      if (!state.supabase) throw new Error('Supabase no configurado.');
      const record = {
        logo_url: data.logoUrl || '',
        logo_dark_url: data.logoDarkUrl || '',
        favicon_url: data.faviconUrl || '',
        color_primary: data.colorPrimary || DEFAULT_BRANDING.colorPrimary,
        color_secondary: data.colorSecondary || DEFAULT_BRANDING.colorSecondary,
        color_accent: data.colorAccent || DEFAULT_BRANDING.colorAccent,
        color_sos: data.colorSos || DEFAULT_BRANDING.colorSos,
        updated_at: nowISO(),
        updated_by: state.profile.dni
      };
      const { error } = await state.supabase.from('branding').update(record).eq('id', 1).select().single();
      if (error) throw new Error(error.message);
      try { global.localStorage.removeItem('e360_branding'); } catch (_) {}
      const updated = await this.loadBranding();
      applyBrandingDOM(updated);
      if (channel) channel.postMessage({ type: 'BRANDING_CHANGED', ts: Date.now() });
      return updated;
    },

    async uploadBrandingFile(file, tipo) {
      requireAdmin();
      if (!state.supabase) throw new Error('Supabase no configurado.');
      if (!file) throw new Error('No se seleccionó archivo.');
      const ext = (file.name.split('.').pop() || 'png').toLowerCase();
      const fileName = `${tipo}_${Date.now()}.${ext}`;
      const { error } = await state.supabase.storage
        .from('branding')
        .upload(fileName, file, { cacheControl: '3600', upsert: false });
      if (error) throw new Error(error.message);
      const { data: urlData } = state.supabase.storage.from('branding').getPublicUrl(fileName);
      return urlData.publicUrl;
    },

    async notifySOSEmitted(incident) {
      const inc = incident || {};
      const baseId = inc.baseId || state.context.activeBaseId || 'DOLORES';
      const baseCfg = (C.BASES && C.BASES[baseId]) || C.BASES.DOLORES || {};
      const basePhone = baseCfg.phone || (baseId === 'LA_COSTA' ? '2246-529000' : '2245-444600');
      const baseLabel = baseCfg.name || (baseId === 'LA_COSTA' ? 'EMP La Costa' : 'EMP Dolores');
      const title = '🚨 Alerta SOS emitida a Central EMP';
      const body = 'Incidente ' + (inc.id || '') + ' recibido por servidor. Aguardando confirmación de un operador. Si es una urgencia crítica, llamá directo a ' + baseLabel + ' al ' + basePhone + '.';

      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try { navigator.vibrate([300, 150, 300, 150, 400]); } catch (_) {}
      }

      const capBridge = global.E360Capacitor || global.CapacitorBridge;
      if (capBridge && typeof capBridge.showLocalNotification === 'function') {
        try {
          await capBridge.showLocalNotification({
            title,
            body,
            id: Math.floor(Date.now() % 2147483000),
            extra: { incidentId: inc.id || null, baseId }
          });
        } catch (_) {}
      } else if (global.Capacitor && global.Capacitor.Plugins && global.Capacitor.Plugins.LocalNotifications) {
        try {
          await global.Capacitor.Plugins.LocalNotifications.schedule({
            notifications: [{
              title,
              body,
              id: Math.floor(Date.now() % 2147483000),
              schedule: { at: new Date(Date.now() + 300) }
            }]
          });
        } catch (_) {}
      }

      showWebSOSToast(title, body, basePhone, baseLabel);
      return true;
    },

    async withButtonLoading(btn, asyncFn, loadingLabel) {
      if (!btn || typeof btn.disabled === 'undefined') {
        return await asyncFn();
      }
      const wasDisabled = btn.disabled;
      const prevNodes = Array.from(btn.childNodes).map(n => n.cloneNode(true));
      btn.disabled = true;
      btn.classList.add('is-loading');
      btn.setAttribute('aria-busy', 'true');
      btn.textContent = '';

      const spinner = document.createElement('span');
      spinner.className = 'e360-spinner';
      spinner.setAttribute('aria-hidden', 'true');
      btn.appendChild(spinner);

      const txt = document.createElement('span');
      txt.textContent = loadingLabel || 'Procesando…';
      btn.appendChild(txt);

      try {
        return await asyncFn();
      } finally {
        btn.textContent = '';
        prevNodes.forEach(n => btn.appendChild(n));
        btn.disabled = wasDisabled;
        btn.classList.remove('is-loading');
        btn.removeAttribute('aria-busy');
      }
    },

    humanizeError(err) {
      const msg = String((err && err.message) || err || 'Error desconocido');
      const code = String((err && (err.code || err.status)) || '');

      // --- Sin conexión / red ---
      if (/Failed to fetch|NetworkError|network ?error|ERR_INTERNET_DISCONNECTED|ERR_NETWORK|offline/i.test(msg)
          || code === 'PGRST000' || code === 'PGRST001' || code === 'PGRST002') {
        return 'Sin conexión a internet. Verificá tu red o llamá a EMP (2245-444600 Dolores / 2246-529000 La Costa).';
      }

      // --- Timeout ---
      if (/ETIMEDOUT|timeout|AbortError|timed out/i.test(msg)) {
        return 'La operación tardó demasiado. Reintentá en unos segundos.';
      }

      // --- Rate limit ---
      if (code === '429' || /rate limit|too many requests/i.test(msg)) {
        return 'Demasiados intentos. Esperá un momento y volvé a probar.';
      }

      // --- JWT expirado / sesión ---
      if (/JWT expired|jwt expired|invalid jwt|PGRST301/i.test(msg) || code === 'PGRST301') {
        return 'Tu sesión expiró. Volvé a iniciar sesión.';
      }

      // --- Credenciales ---
      if (/Invalid login credentials|incorrectos/i.test(msg) || code === 'invalid_credentials') {
        return 'Credenciales incorrectas. Verificá tu DNI/Email y contraseña.';
      }

      // --- RLS / permisos ---
      if (/row-level security|permission denied|new row violates/i.test(msg)
          || code === '42501') {
        return 'Tu cuenta no tiene permisos para realizar esta acción.';
      }

      // --- Duplicado ---
      if (/duplicate key|already exists|unique constraint/i.test(msg)
          || code === '23505') {
        return 'Ya existe un registro con ese DNI o identificador.';
      }

      // --- Cero filas en .single() ---
      if (/no rows|PGRST116|JSON object requested/i.test(msg) || code === 'PGRST116') {
        return 'No se encontró el registro solicitado.';
      }

      // --- Validación de datos ---
      if (/invalid input syntax|null value in column|violates not-null/i.test(msg)
          || code === '22P02' || code === '23502') {
        return 'Datos inválidos o incompletos. Revisá el formulario.';
      }

      // --- Fallback: devolver el mensaje original (ya viene humanizado por Supabase Auth) ---
      return msg;
    },

    // ============ C2: BANNER OFFLINE ============
    initOfflineBanner(options) {
      if (typeof document === 'undefined') return;

      const opts = options || {};
      const bannerId = opts.bannerId || 'offlineBanner';

      // Evitar doble init: solo refrescar estado
      if (document.body.dataset.offlineBannerInit === '1') {
        if (typeof this._refreshOfflineBanner === 'function') this._refreshOfflineBanner();
        return;
      }
      document.body.dataset.offlineBannerInit = '1';

      // Reusar el banner si ya existe en el HTML; si no, crearlo
      let banner = document.getElementById(bannerId);
      if (!banner) {
        banner = document.createElement('div');
        banner.id = bannerId;
        banner.setAttribute('role', 'status');
        banner.setAttribute('aria-live', 'polite');
        document.body.appendChild(banner);
      } else {
        banner.setAttribute('role', 'status');
        banner.setAttribute('aria-live', 'polite');
      }

      // Contenido: ícono + texto + teléfonos clickeables
      banner.innerHTML = '';

      const icon = document.createElement('span');
      icon.className = 'offline-banner-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = '📶';

      const txt = document.createElement('span');
      txt.appendChild(document.createTextNode('Sin conexión — algunas funciones no están disponibles. Llamá a EMP: '));

      const phoneDol = document.createElement('a');
      phoneDol.href = 'tel:2245444600';
      phoneDol.className = 'offline-banner-phone';
      phoneDol.textContent = '2245-444600 (Dolores)';

      const sep = document.createTextNode(' · ');

      const phoneCosta = document.createElement('a');
      phoneCosta.href = 'tel:2246529000';
      phoneCosta.className = 'offline-banner-phone';
      phoneCosta.textContent = '2246-529000 (La Costa)';

      txt.appendChild(phoneDol);
      txt.appendChild(sep);
      txt.appendChild(phoneCosta);

      banner.appendChild(icon);
      banner.appendChild(txt);

      // Función interna: refleja el estado real en el DOM
      const applyState = () => {
        const online = (typeof navigator !== 'undefined') ? navigator.onLine !== false : true;
        if (online) {
          document.body.classList.remove('offline');
          banner.setAttribute('aria-hidden', 'true');
        } else {
          document.body.classList.add('offline');
          banner.setAttribute('aria-hidden', 'false');
        }
        // Deshabilitar / habilitar botones críticos si se pasaron
        const ids = opts.criticalButtons || [];
        ids.forEach((id) => {
          const btn = document.getElementById(id);
          if (!btn) return;
          if (online) {
            if (btn.dataset.offlineDisabled === '1') {
              btn.disabled = false;
              btn.removeAttribute('aria-disabled');
              btn.dataset.offlineDisabled = '0';
            }
          } else {
            if (btn.dataset.offlineDisabled !== '1') {
              btn.disabled = true;
              btn.setAttribute('aria-disabled', 'true');
              btn.dataset.offlineDisabled = '1';
            }
          }
        });
      };

      this._refreshOfflineBanner = applyState;

      // Listeners
      if (typeof window !== 'undefined') {
        window.addEventListener('online', applyState);
        window.addEventListener('offline', applyState);
      }

      // C2: delegación global de clicks en botones críticos cuando está offline
      const criticalIds = opts.criticalButtons || [];
      if (criticalIds.length && typeof document !== 'undefined') {
        document.addEventListener('click', (ev) => {
          const online = (typeof navigator !== 'undefined') ? navigator.onLine !== false : true;
          if (online) return;
          let node = ev.target;
          while (node && node !== document.body) {
            if (node.id && criticalIds.indexOf(node.id) !== -1) {
              ev.preventDefault();
              ev.stopPropagation();
              if (typeof this.toastOfflineCritico === 'function') this.toastOfflineCritico();
              return;
            }
            node = node.parentNode;
          }
        }, true);
      }

      // Chequeo inicial
      applyState();
    },

    /**
     * C2 — Toast para acciones críticas offline.
     * Uso: E360Store.toastOfflineCritico(); o E360Store.toastOfflineCritico('Mensaje custom');
     */
    toastOfflineCritico(customMsg) {
      if (typeof document === 'undefined' || !document.body) return;
      const prev = document.getElementById('e360ToastOffline');
      if (prev && prev.parentNode) prev.parentNode.removeChild(prev);

      const toast = document.createElement('div');
      toast.id = 'e360ToastOffline';
      toast.setAttribute('role', 'alert');
      toast.setAttribute('aria-live', 'assertive');
      toast.style.cssText = [
        'position:fixed', 'left:50%', 'bottom:90px',
        'transform:translateX(-50%)',
        'background:#7A1C32', 'color:#fff',
        'padding:14px 18px', 'border-radius:12px',
        'font-size:0.88rem', 'font-weight:600',
        'box-shadow:0 10px 30px rgba(0,0,0,0.35)',
        'z-index:99999', 'max-width:90vw', 'text-align:center',
        'line-height:1.4'
      ].join(';');
      const baseMsg = customMsg || '📵 Sin conexión — esta acción requiere internet.';
      toast.innerHTML = baseMsg + '<br>' +
        'Llamá a EMP: <a href="tel:2245444600" style="color:#fff;text-decoration:underline;font-weight:800">2245-444600</a> (Dolores) o ' +
        '<a href="tel:2246529000" style="color:#fff;text-decoration:underline;font-weight:800">2246-529000</a> (La Costa).';
      document.body.appendChild(toast);

      setTimeout(() => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 5000);
    },

    /**
     * C2 — Guarda síncrona: devuelve true si está online, false si no (y muestra toast).
     * Uso: if (!E360Store.requireOnline()) return;
     */
    requireOnline(customMsg) {
      const online = (typeof navigator !== 'undefined') ? navigator.onLine !== false : true;
      if (!online) {
        this.toastOfflineCritico(customMsg);
        return false;
      }
      return true;
    },

    /**
     * C2 — Guarda async: si está offline, toast + throw OFFLINE_BLOCKED.
     * Si está online, ejecuta fn() y devuelve su resultado.
     * Uso: await E360Store.guardOffline(() => this.createSOSIncident(payload));
     */
    async guardOffline(fn, customMsg) {
      const online = (typeof navigator !== 'undefined') ? navigator.onLine !== false : true;
      if (!online) {
        this.toastOfflineCritico(customMsg);
        const e = new Error('OFFLINE_BLOCKED');
        e.code = 'OFFLINE_BLOCKED';
        throw e;
      }
      return await fn();
    },

    _getState() { return state; },
    _reload: loadAllData,
    calcCarnetStatus, daysToExpire,
    INCIDENT_STATES, UNIT_STATUS, PRIORITIES, BENEFIT_STATUSES, B2B_STATUSES
  };

  global.E360Store = E360Store;
})(typeof window !== 'undefined' ? window : globalThis);
