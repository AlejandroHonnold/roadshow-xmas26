(function(){
  // --- CONFIGURACIÓN DE FIREBASE ---
  // ⚠️ REEMPLAZA ESTE OBJETO CON EL TUYO PROPIO DE FIREBASE:
  const firebaseConfig = {
    apiKey: "AIzaSy...",
    authDomain: "roadshow-xmas26.firebaseapp.com",
    projectId: "roadshow-xmas26",
    storageBucket: "roadshow-xmas26.appspot.com",
    messagingSenderId: "...",
    appId: "..."
  };

  // Inicializar Firebase y Firestore
  firebase.initializeApp(firebaseConfig);
  const db = firebase.firestore();
  const DOC_REF = db.collection('roadshow').doc('data_xmas26');

  const root = document.getElementById('rs-root');
  let state = { events: [], citas: [] };
  let selectedEventId = null;
  let view = 'ruta'; 
  let modal = null; 

  // --- ACCESO PRIVADO ---
  const RS_USER = 'roadshow';
  const RS_PASS = 'xmas26';
  const SESSION_KEY = 'roadshow-session-ok';
  let authed = false;

  function checkSession(){
    try{
      const res = localStorage.getItem(SESSION_KEY);
      if(res === 'ok'){ authed = true; }
    }catch(e){}
  }

  function renderLogin(errorMsg){
    root.innerHTML = `
      <div class="rs-login-wrap">
        <div class="rs-login-card">
          <p class="rs-eyebrow">Acceso privado</p>
          <h1 class="rs-title" style="font-size:26px;margin-bottom:18px;">ROAD SHOW <span>XMAS26</span></h1>
          <div class="rs-field">
            <label>Usuario</label>
            <input type="text" id="rs-login-user" autocomplete="username" />
          </div>
          <div class="rs-field">
            <label>Contraseña</label>
            <input type="password" id="rs-login-pass" autocomplete="current-password" />
          </div>
          ${errorMsg ? `<div class="rs-login-error">${errorMsg}</div>` : ''}
          <button class="rs-btn" id="rs-login-btn" style="width:100%;margin-top:6px;">Entrar</button>
        </div>
      </div>
    `;
    document.getElementById('rs-login-btn').onclick = tryLogin;
    document.getElementById('rs-login-pass').addEventListener('keydown', e=>{ if(e.key==='Enter') tryLogin(); });
    document.getElementById('rs-login-user').addEventListener('keydown', e=>{ if(e.key==='Enter') tryLogin(); });
  }

  async function tryLogin(){
    const u = document.getElementById('rs-login-user').value.trim();
    const p = document.getElementById('rs-login-pass').value;
    if(u === RS_USER && p === RS_PASS){
      authed = true;
      try{ localStorage.setItem(SESSION_KEY, 'ok'); }catch(e){}
      initRealtimeListener();
    } else {
      renderLogin('Usuario o contraseña incorrectos.');
    }
  }

  function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }

  // --- ESCUCHA EN TIEMPO REAL DESDE LA NUBE ---
  function initRealtimeListener(){
    root.innerHTML = '<div class="rs-loading">Conectando con la base de datos en tiempo real…</div>';
    
    // onSnapshot se ejecuta automáticamente cada vez que alguien cambia un dato en la nube
    DOC_REF.onSnapshot((doc) => {
      if (modal) return; // No interrumpir si el usuario tiene un formulario abierto
      
      if (doc.exists) {
        state = doc.data();
      } else {
        state = { events: [], citas: [] };
      }
      
      if(state.events.length && !selectedEventId){
        selectedEventId = sortedEvents()[0].id;
      }
      render();
    }, (error) => {
      console.error("Error en tiempo real:", error);
      showToast("Error de conexión en tiempo real.", true);
    });
  }

  async function save(){
    try{
      await DOC_REF.set(state);
    }catch(e){
      console.error('Error guardando en Firebase', e);
      showToast('No se pudo guardar en la nube. Comprueba las reglas de Firestore.', true);
    }
  }

  function showToast(msg, isError){
    let t = document.getElementById('rs-toast');
    if(!t){
      t = document.createElement('div');
      t.id = 'rs-toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.className = 'rs-toast' + (isError ? ' error' : '') + ' show';
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(()=>{ t.classList.remove('show'); }, 2600);
  }

  function sortedEvents(){
    return [...state.events].sort((a,b)=> (a.date||'').localeCompare(b.date||''));
  }
  function citasForEvent(eid){
    return state.citas.filter(c=>c.eventId===eid).sort((a,b)=> ((a.fecha||'')+(a.hora||'')).localeCompare((b.fecha||'')+(b.hora||'')));
  }
  function fmtDate(d){
    if(!d) return 'Sin fecha';
    const parts = d.split('-');
    if(parts.length!==3) return d;
    const meses = ['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'];
    return `${parts[2]} ${meses[parseInt(parts[1],10)-1]} ${parts[0]}`;
  }

  function render(){
    const events = sortedEvents();
    const selected = events.find(e=>e.id===selectedEventId) || null;

    root.innerHTML = `
      <div class="rs-header">
        <div>
          <p class="rs-eyebrow">Gestión de tour NUBE · ${events.length} parada${events.length===1?'':'s'} · ${state.citas.length} cita${state.citas.length===1?'':'s'}</p>
          <h1 class="rs-title">ROAD SHOW <span>XMAS26</span></h1>
        </div>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
          <div class="rs-viewtoggle">
            <button data-view="ruta" class="${view==='ruta'?'active':''}">Por parada</button>
            <button data-view="tabla" class="${view==='tabla'?'active':''}">Todas las citas</button>
          </div>
          <button class="rs-btn secondary" id="rs-export-btn" title="Descargar todo en un archivo Excel">⬇ Exportar Excel</button>
          <button class="rs-btn" id="rs-save-btn" title="Forzar guardado manual">💾 Guardar</button>
        </div>
      </div>
      <div class="rs-body">
        <div class="rs-route">
          <div class="rs-route-head">
            <h2>Ruta / Paradas</h2>
            <button class="rs-add-stop" id="rs-add-stop-btn" title="Añadir parada">+</button>
          </div>
          <div class="rs-track">
            ${events.length ? events.map(ev => `
              <div class="rs-stop ${ev.id===selectedEventId?'active':''}" data-id="${ev.id}">
                <div class="rs-stop-date">${fmtDate(ev.date)}</div>
                <div class="rs-stop-city">${escapeHtml(ev.city)}</div>
                <div class="rs-stop-count">${citasForEvent(ev.id).length} cita${citasForEvent(ev.id).length===1?'':'s'}</div>
                <div class="rs-stop-actions">
                  <button class="rs-stop-edit" data-edit-stop="${ev.id}" title="Editar parada">✎</button>
                  <button class="rs-stop-del" data-del="${ev.id}" title="Eliminar parada">✕</button>
                </div>
              </div>
            `).join('') : `<div class="rs-empty-track">Aún no hay paradas.<br>Pulsa "+" para crear la primera.</div>`}
          </div>
        </div>
        <div class="rs-main">
          ${view==='ruta' ? renderRutaView(selected) : renderTablaView(events)}
        </div>
      </div>
      ${modal ? renderModal(events) : ''}
    `;

    bindEvents(events);
  }

  function renderRutaView(selected){
    if(!selected){
      return `<div class="rs-empty">
        <div class="big">Selecciona o crea una parada</div>
        <div>Cada parada representa una ciudad y fecha del Road Show.</div>
      </div>`;
    }
    const citas = citasForEvent(selected.id);
    const capacidad = selected.capacidad || 1;
    return `
      <div class="rs-main-head">
        <div>
          <h2 class="rs-main-title">${escapeHtml(selected.city)}</h2>
          <div class="rs-main-sub">${fmtDate(selected.date)} · Capacidad: ${capacidad} cita${capacidad===1?'':'s'}/hora${selected.notas ? ' · ' + escapeHtml(selected.notas) : ''}</div>
        </div>
        <button class="rs-btn" id="rs-add-cita-btn">+ Registrar cita</button>
      </div>
      ${citas.length ? `<div class="rs-cards">${citas.map(c=>renderCard(c, selected)).join('')}</div>` : `
        <div class="rs-empty">
          <div class="big">Sin citas registradas</div>
          <div>Añade la primera cita para esta parada.</div>
        </div>`}
    `;
  }

  function renderCard(c, ev){
    const capacidad = ev ? (ev.capacidad || 1) : 1;
    const ocupadas = ev ? state.citas.filter(x=>x.eventId===ev.id && x.fecha===c.fecha && x.hora===c.hora).length : 1;
    return `
      <div class="rs-card">
        <div class="rs-card-time">
          ${c.hora ? escapeHtml(c.hora) : '—'}
          ${c.fecha ? `<div style="font-size:10px;color:var(--muted);margin-top:2px;">${fmtDate(c.fecha)}</div>` : ''}
          ${c.hora ? `<div style="font-size:10px;color:var(--muted);margin-top:2px;">${ocupadas}/${capacidad}</div>` : ''}
        </div>
        <div class="rs-card-main">
          <div class="cliente">${escapeHtml(c.cliente || 'Sin nombre')}</div>
          <div class="meta">
            ${c.codigoCliente ? `<span class="rs-tag">#${escapeHtml(c.codigoCliente)}</span>` : ''}
            ${c.contacto ? `<span>${escapeHtml(c.contacto)}</span>` : ''}
            ${c.ciudad ? `<span>${escapeHtml(c.ciudad)}</span>` : ''}
          </div>
          ${c.notas ? `<div class="notas">${escapeHtml(c.notas)}</div>` : ''}
        </div>
        <div class="rs-card-actions">
          <button class="rs-icon-btn" data-edit-cita="${c.id}" title="Editar">✎</button>
          <button class="rs-icon-btn del" data-del-cita="${c.id}" title="Eliminar">✕</button>
        </div>
      </div>
    `;
  }

  function renderTablaView(events){
    const rows = [...state.citas].sort((a,b)=>{
      const ea = events.find(e=>e.id===a.eventId), eb = events.find(e=>e.id===b.eventId);
      const da = a.fecha || (ea ? ea.date : ''), db = b.fecha || (eb ? eb.date : '');
      return (da+((a.hora)||'')).localeCompare(db+((b.hora)||''));
    });
    if(!rows.length){
      return `<div class="rs-empty">
        <div class="big">Todavía no hay citas</div>
        <div>Registra citas desde la vista "Por parada".</div>
      </div>`;
    }
    return `
      <div class="rs-main-head">
        <div>
          <h2 class="rs-main-title">Todas las citas</h2>
          <div class="rs-main-sub">Ordenadas por fecha y hora</div>
        </div>
      </div>
      <table class="rs-table">
        <thead>
          <tr><th>Parada</th><th>Fecha cita</th><th>Hora</th><th>Cliente</th><th>Código</th><th>Contacto</th><th>Ciudad</th><th>Notas</th><th></th></tr>
        </thead>
        <tbody>
          ${rows.map(c=>{
            const ev = events.find(e=>e.id===c.eventId);
            return `<tr>
              <td><span class="rs-tag">${ev?fmtDate(ev.date):'—'}</span><br>${ev?escapeHtml(ev.city):'—'}</td>
              <td>${c.fecha?fmtDate(c.fecha):'—'}</td>
              <td>${escapeHtml(c.hora||'—')}</td>
              <td>${escapeHtml(c.cliente||'—')}</td>
              <td>${escapeHtml(c.codigoCliente||'—')}</td>
              <td>${escapeHtml(c.contacto||'—')}</td>
              <td>${escapeHtml(c.ciudad||'—')}</td>
              <td style="max-width:220px;">${escapeHtml(c.notas||'')}</td>
              <td>
                <button class="rs-icon-btn" data-edit-cita="${c.id}" title="Editar">✎</button>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    `;
  }

  function renderModal(events){
    if(modal.type==='event'){
      const editing = modal.editId ? state.events.find(e=>e.id===modal.editId) : null;
      return `
      <div class="rs-overlay" id="rs-overlay">
        <div class="rs-modal">
          <h3>${editing ? 'Editar parada' : 'Nueva parada'}</h3>
          <div class="rs-row2">
            <div class="rs-field">
              <label>Ciudad</label>
              <input type="text" id="f-city" value="${editing?escapeAttr(editing.city):''}" placeholder="Ej. Madrid" />
            </div>
            <div class="rs-field">
              <label>Fecha</label>
              <input type="date" id="f-date" value="${editing?editing.date:''}" />
            </div>
          </div>
          <div class="rs-field">
            <label>Capacidad por hora (citas simultáneas)</label>
            <input type="number" id="f-capacidad" min="1" step="1" value="${editing&&editing.capacidad?editing.capacidad:1}" />
          </div>
          <div class="rs-field">
            <label>Notas (opcional)</label>
            <textarea id="f-notas" placeholder="Sede, dirección del evento...">${editing?escapeHtml(editing.notas||''):''}</textarea>
          </div>
          <div class="rs-modal-actions">
            <button class="rs-btn secondary" id="rs-cancel">Cancelar</button>
            <button class="rs-btn" id="rs-save-event">Guardar</button>
          </div>
        </div>
      </div>`;
    } else {
      const editing = modal.editId ? state.citas.find(c=>c.id===modal.editId) : null;
      const eventCity = events.find(e=>e.id===selectedEventId);
      return `
      <div class="rs-overlay" id="rs-overlay">
        <div class="rs-modal">
          <h3>${editing ? 'Editar cita' : 'Registrar cita'}</h3>
          <div class="rs-row2">
            <div class="rs-field">
              <label>Cliente / contacto</label>
              <input type="text" id="f-cliente" value="${editing?escapeAttr(editing.cliente):''}" placeholder="Nombre del cliente" />
            </div>
            <div class="rs-field">
              <label>Código de cliente</label>
              <input type="text" id="f-codigo" value="${editing?escapeAttr(editing.codigoCliente):''}" placeholder="Ej. CL-0245" />
            </div>
          </div>
          <div class="rs-row2">
            <div class="rs-field">
              <label>Fecha</label>
              <input type="date" id="f-fecha" value="${editing&&editing.fecha?editing.fecha:(eventCity?eventCity.date:'')}" />
            </div>
            <div class="rs-field">
              <label>Hora</label>
              <input type="time" id="f-hora" value="${editing?editing.hora||'':''}" />
            </div>
          </div>
          <div class="rs-row2">
            <div class="rs-field">
              <label>Contacto (email / tel.)</label>
              <input type="text" id="f-contacto" value="${editing?escapeAttr(editing.contacto):''}" placeholder="email@empresa.com" />
            </div>
            <div class="rs-field">
              <label>Ciudad</label>
              <input type="text" id="f-ciudad" value="${editing?escapeAttr(editing.ciudad):(eventCity?escapeAttr(eventCity.city):'')}" />
            </div>
          </div>
          <div class="rs-field">
            <label>Notas</label>
            <textarea id="f-cnotas" placeholder="Detalles de la reunión...">${editing?escapeHtml(editing.notas||''):''}</textarea>
          </div>
          <div class="rs-modal-actions">
            <button class="rs-btn secondary" id="rs-cancel">Cancelar</button>
            <button class="rs-btn" id="rs-save-cita">Guardar</button>
          </div>
        </div>
      </div>`;
    }
  }

  function exportExcel(){
    if(typeof XLSX === 'undefined'){
      alert('No se pudo cargar el módulo de exportación.');
      return;
    }
    const events = sortedEvents();
    const paradasRows = events.map(ev=>({
      'Ciudad': ev.city || '',
      'Fecha': ev.date || '',
      'Capacidad por hora': ev.capacidad || 1,
      'Notas': ev.notas || '',
      'Nº de citas': citasForEvent(ev.id).length
    }));
    const citasRows = [...state.citas].sort((a,b)=>{
      const ea = events.find(e=>e.id===a.eventId), eb = events.find(e=>e.id===b.eventId);
      const da = ea ? ea.date : '', db = eb ? eb.date : '';
      return ((a.fecha||da)+((a.hora)||'')).localeCompare((b.fecha||db)+((b.hora)||''));
    }).map(c=>{
      const ev = events.find(e=>e.id===c.eventId);
      return {
        'Parada (ciudad)': ev ? ev.city : '',
        'Fecha de la cita': c.fecha || (ev ? ev.date : ''),
        'Hora': c.hora || '',
        'Cliente': c.cliente || '',
        'Código de cliente': c.codigoCliente || '',
        'Contacto': c.contacto || '',
        'Ciudad': c.ciudad || '',
        'Notas': c.notas || ''
      };
    });

    const wb = XLSX.utils.book_new();
    const wsParadas = XLSX.utils.json_to_sheet(paradasRows.length ? paradasRows : [{'Ciudad':'','Fecha':'','Capacidad por hora':'','Notas':'','Nº de citas':''}]);
    const wsCitas = XLSX.utils.json_to_sheet(citasRows.length ? citasRows : [{'Parada (ciudad)':'','Fecha de la cita':'','Hora':'','Cliente':'','Código de cliente':'','Contacto':'','Ciudad':'','Notas':''}]);
    XLSX.utils.book_append_sheet(wb, wsParadas, 'Paradas');
    XLSX.utils.book_append_sheet(wb, wsCitas, 'Citas');

    const today = new Date().toISOString().slice(0,10);
    XLSX.writeFile(wb, `roadshow-xmas26-citas-${today}.xlsx`);
  }

  function escapeHtml(s){
    return (s===undefined||s===null?'':String(s)).replace(/[&<>"']/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  }
  function escapeAttr(s){ return escapeHtml(s); }

  function bindEvents(events){
    document.querySelectorAll('[data-view]').forEach(b=>{
      b.onclick = ()=>{ view = b.dataset.view; render(); };
    });
    document.querySelectorAll('.rs-stop').forEach(s=>{
      s.onclick = (e)=>{
        if(e.target.closest('[data-del]') || e.target.closest('[data-edit-stop]')) return;
        selectedEventId = s.dataset.id;
        view = 'ruta';
        render();
      };
    });
    document.querySelectorAll('[data-edit-stop]').forEach(b=>{
      b.onclick = (e)=>{
        e.stopPropagation();
        modal = {type:'event', editId:b.dataset.editStop};
        render();
      };
    });
    document.querySelectorAll('[data-del]').forEach(b=>{
      b.onclick = (e)=>{
        e.stopPropagation();
        const id = b.dataset.del;
        if(confirm('¿Eliminar esta parada y todas sus citas?')){
          state.events = state.events.filter(ev=>ev.id!==id);
          state.citas = state.citas.filter(c=>c.eventId!==id);
          if(selectedEventId===id){
            const remaining = sortedEvents();
            selectedEventId = remaining.length ? remaining[0].id : null;
          }
          save(); modal = null; render();
        }
      };
    });
    const addStopBtn = document.getElementById('rs-add-stop-btn');
    if(addStopBtn) addStopBtn.onclick = ()=>{ modal = {type:'event'}; render(); };

    const addCitaBtn = document.getElementById('rs-add-cita-btn');
    if(addCitaBtn) addCitaBtn.onclick = ()=>{ modal = {type:'cita'}; render(); };

    document.querySelectorAll('[data-edit-cita]').forEach(b=>{
      b.onclick = ()=>{
        const c = state.citas.find(x=>x.id===b.dataset.editCita);
        if(c){ selectedEventId = c.eventId; modal = {type:'cita', editId:c.id}; render(); }
      };
    });
    document.querySelectorAll('[data-del-cita]').forEach(b=>{
      b.onclick = ()=>{
        if(confirm('¿Eliminar esta cita?')){
          state.citas = state.citas.filter(c=>c.id!==b.dataset.delCita);
          save(); modal = null; render();
        }
      };
    });

    const exportBtn = document.getElementById('rs-export-btn');
    if(exportBtn) exportBtn.onclick = exportExcel;

    const saveBtn = document.getElementById('rs-save-btn');
    if(saveBtn) saveBtn.onclick = async ()=>{
      saveBtn.disabled = true;
      await save();
      showToast('Nube Actualizada ✓');
      saveBtn.disabled = false;
    };

    const cancelBtn = document.getElementById('rs-cancel');
    if(cancelBtn) cancelBtn.onclick = ()=>{ modal=null; render(); };
    const overlay = document.getElementById('rs-overlay');
    if(overlay) overlay.addEventListener('click', (e)=>{ if(e.target===overlay){ modal=null; render(); } });

    const saveEventBtn = document.getElementById('rs-save-event');
    if(saveEventBtn) saveEventBtn.onclick = ()=>{
      const city = document.getElementById('f-city').value.trim();
      const date = document.getElementById('f-date').value;
      const notas = document.getElementById('f-notas').value.trim();
      const capacidad = Math.max(1, parseInt(document.getElementById('f-capacidad').value, 10) || 1);
      if(!city){ alert('Indica la ciudad de la parada.'); return; }
      if(modal.editId){
        const ev = state.events.find(e=>e.id===modal.editId);
        ev.city = city; ev.date = date; ev.notas = notas; ev.capacidad = capacidad;
      } else {
        const id = uid();
        state.events.push({id, city, date, notas, capacidad});
        selectedEventId = id;
      }
      modal = null; save(); render();
    };

    const saveCitaBtn = document.getElementById('rs-save-cita');
    if(saveCitaBtn) saveCitaBtn.onclick = ()=>{
      const cliente = document.getElementById('f-cliente').value.trim();
      const codigoCliente = document.getElementById('f-codigo').value.trim();
      const fecha = document.getElementById('f-fecha').value;
      const hora = document.getElementById('f-hora').value;
      const contacto = document.getElementById('f-contacto').value.trim();
      const ciudad = document.getElementById('f-ciudad').value.trim();
      const notas = document.getElementById('f-cnotas').value.trim();
      if(!cliente){ alert('Indica el cliente o contacto.'); return; }

      if(fecha && hora){
        const ev = state.events.find(e=>e.id===selectedEventId);
        const capacidad = (ev && ev.capacidad) ? ev.capacidad : 1;
        const ocupadas = state.citas.filter(c=>
          c.eventId===selectedEventId &&
          c.fecha===fecha &&
          c.hora===hora &&
          c.id!==modal.editId
        ).length;
        if(ocupadas >= capacidad){
          alert(`Esa hora ya está completa para esta parada (capacidad: ${capacidad}). Elige otra hora.`);
          return;
        }
      }

      if(modal.editId){
        const c = state.citas.find(x=>x.id===modal.editId);
        Object.assign(c, {cliente, codigoCliente, fecha, hora, contacto, ciudad, notas});
      } else {
        state.citas.push({id:uid(), eventId:selectedEventId, cliente, codigoCliente, fecha, hora, contacto, ciudad, notas});
      }
      modal = null; save(); render();
    };
  }

  (async function init(){
    checkSession();
    if(authed){
      initRealtimeListener();
    } else {
      renderLogin();
    }
  })();
})();