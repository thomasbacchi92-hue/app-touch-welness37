/* Mobile_Agenda.js - Motore Geometrico, Form e Drag&Drop per Mobile */

let mRowHeight = 75; 
let tTimer = null, isDrag = false, jDrag = false, dAppId = null, dEl = null, oX = 0, oY = 0;
let lastDropTarget = null;

function m_changeDate(offset) {
    const p = document.getElementById("mainDate");
    if(!p) return;
    const d = new Date(p.value); d.setDate(d.getDate() + offset);
    p.value = d.toISOString().split('T')[0];
    m_renderAll();
}

function tToM(t) { if(!t) return 0; const p = t.split(':'); return (parseInt(p[0])||0)*60 + (parseInt(p[1])||0); }
function mToT(m) { return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`; }

function m_renderAgenda() {
    const grid = document.getElementById("agendaGrid");
    const d = document.getElementById("mainDate").value; 
    if(!grid || !db) return;
    const nCabine = (db.settings && db.settings.cabine) ? parseInt(db.settings.cabine) : 2;
    
    let dayApps = normalizeFbArray(db.app[d]);
    let dayReqs = normalizeFbArray(db.requests[d]);

    let h = "";
    for(let c = 1; c <= nCabine; c++) {
        h += `<div class="colonna"><div class="col-head">CABINA ${c}</div>`;
        for(let i=10*60; i<=20*60; i+=15) {
            const s = mToT(i); const sMin = i;
            
            const startApp = dayApps.find(x => { const xM = tToM(x.ora); return parseInt(x.cab) === c && xM >= sMin && xM < (sMin + 15); });
            const busyApp = dayApps.find(x => { const start = tToM(x.ora); return parseInt(x.cab) === c && sMin >= start && sMin < start + (parseInt(x.dur) || 30) && !startApp; });
            const shadowApp = dayApps.find(x => { const aStart = tToM(x.ora); const aEnd = aStart + (parseInt(x.dur) || 30); return parseInt(x.cab) === c && sMin >= aEnd && sMin < (aEnd + 10); });
            const startReq = dayReqs.find(x => { if(x.status !== 'pending') return false; const xM = tToM(x.ora); return parseInt(x.cab) === c && xM >= sMin && xM < (sMin + 15); });
            const busyReq = dayReqs.find(x => { if(x.status !== 'pending') return false; const start = tToM(x.ora); return parseInt(x.cab) === c && sMin >= start && sMin < start + (parseInt(x.dur) || 30) && !startReq; });

            if(startApp) {
                const isEseg = startApp.eseguito ? "eseguito-style" : "";
                const slotsCount = Math.ceil((parseInt(startApp.dur) || 30) / 15);
                const hCss = `height: calc(${slotsCount * 100}% + ${slotsCount - 1}px - 6px); top: 3px;`;
                
                h += `<div class="time-row"><div class="time-lbl">${s}</div>
                      <div class="slot" data-ora="${s}" data-cab="${c}">
                        <div class="app-base ${isEseg}" style="${hCss}" 
                             ontouchstart="m_touchStart(event, '${startApp.id}')" ontouchmove="m_touchMove(event)" ontouchend="m_touchEnd(event)" ontouchcancel="m_touchEnd(event)"
                             onclick="m_openForm(event, '${startApp.id}')">
                            <div class="app-info-col">
                                <b>Cam ${startApp.cam || '?'} - ${startApp.cog || 'N.D.'}</b>
                                <span style="font-size:11px; opacity:0.9; margin-top:2px; display:block;"><i class="material-icons-round" style="font-size:11px; vertical-align:middle;">person</i> ${startApp.op || 'Nessun Op.'}</span>
                                <span style="font-size:10px; opacity:0.8; margin-top:1px; display:block;">${startApp.serv || '-'} (${startApp.dur||30}m)</span>
                            </div>
                        </div>
                      </div></div>`;
            } else if(busyApp) {
                h += `<div class="time-row"><div class="time-lbl">${s}</div><div class="slot" data-ora="${s}" data-cab="${c}"><div class="app-busy" onclick="m_openForm(event, '${busyApp.id}')"></div></div></div>`;
            } else if(shadowApp && !startReq && !busyReq) {
                h += `<div class="time-row"><div class="time-lbl">${s}</div><div class="slot shadow-block" data-ora="${s}" data-cab="${c}" onclick="m_openForm(event, '', ${c}, '${s}')"><i class="material-icons-round" style="font-size:12px; margin-right:4px;">cleaning_services</i> 10m</div></div>`;
            } else if(startReq) {
                const slotsCount = Math.ceil((parseInt(startReq.dur) || 30) / 15);
                const hCss = `height: calc(${slotsCount * 100}% + ${slotsCount - 1}px - 6px); top: 3px;`;
                
                h += `<div class="time-row"><div class="time-lbl">${s}</div>
                      <div class="slot" data-ora="${s}" data-cab="${c}">
                        <div class="app-base req-style" style="${hCss}" onclick="m_openRequest(event, '${startReq.id}')">
                            <div class="app-info-col">
                                <b><i class="material-icons-round" style="font-size:12px">notifications_active</i> RICHIESTA SPA</b>
                                <span style="font-size:10px; opacity:0.9;">Cam ${startReq.cam || '?'} - ${startReq.serv || '-'}</span>
                            </div>
                        </div>
                      </div></div>`;
            } else if(busyReq) {
                h += `<div class="time-row"><div class="time-lbl">${s}</div><div class="slot" data-ora="${s}" data-cab="${c}"><div class="app-busy req-busy" onclick="m_openRequest(event, '${busyReq.id}')"></div></div></div>`;
            } else {
                h += `<div class="time-row"><div class="time-lbl">${s}</div><div class="slot" data-ora="${s}" data-cab="${c}" onclick="m_openForm(event, '', ${c}, '${s}')"></div></div>`;
            }
        }
        h += `</div>`;
    }
    grid.innerHTML = h;
}

function m_touchStart(e, appId) {
    if(e.touches.length !== 1) return;
    const touch = e.touches[0]; const target = e.currentTarget;
    tTimer = setTimeout(() => {
        isDrag = true; dAppId = appId; dEl = target.cloneNode(true);
        document.body.style.touchAction = 'none'; document.body.style.overflow = 'hidden';

        dEl.style.position = 'fixed'; dEl.style.zIndex = '9999'; dEl.style.opacity = '0.9'; 
        dEl.style.width = target.offsetWidth + 'px'; dEl.style.height = target.offsetHeight + 'px'; 
        dEl.style.pointerEvents = 'none'; 
        dEl.style.boxShadow = '0 10px 25px rgba(0,0,0,0.6)';
        dEl.style.border = '2px solid var(--accent)';
        document.body.appendChild(dEl);
        
        const rect = target.getBoundingClientRect(); oX = touch.clientX - rect.left; oY = touch.clientY - rect.top;
        dEl.style.left = (touch.clientX - oX) + 'px'; dEl.style.top = (touch.clientY - oY) + 'px';
        if(navigator.vibrate) navigator.vibrate(50);
        target.classList.add('dragging');
        target.style.opacity = "0.01";
    }, 150); 
}

function m_touchMove(e) { 
    if(!isDrag) { clearTimeout(tTimer); return; } 
    e.preventDefault(); 
    const touch = e.touches[0]; 
    if(dEl) { 
        dEl.style.left = (touch.clientX - oX) + 'px'; 
        dEl.style.top = (touch.clientY - oY) + 'px'; 
        
        const dropTarget = document.elementFromPoint(touch.clientX, touch.clientY);
        const slot = dropTarget ? dropTarget.closest('.slot') : null;
        
        if(lastDropTarget && lastDropTarget !== slot) { lastDropTarget.classList.remove('drag-over'); }
        if(slot && slot.hasAttribute('data-ora')) { 
            const busyEl = slot.querySelector('.app-busy');
            if(!busyEl && !slot.querySelector('.cabina-chiusa-bg')) {
                slot.classList.add('drag-over'); 
                lastDropTarget = slot; 
            }
        }
    } 
}

function m_touchEnd(e) {
    clearTimeout(tTimer); 
    if(e.currentTarget) {
        e.currentTarget.classList.remove('dragging');
        e.currentTarget.style.opacity = "1";
    }
    document.body.style.touchAction = ''; document.body.style.overflow = '';

    if(lastDropTarget) { lastDropTarget.classList.remove('drag-over'); lastDropTarget = null; }
    
    if(!isDrag) return; 
    isDrag = false; jDrag = true; setTimeout(() => jDrag = false, 200);
    
    if(dEl) {
        const touch = e.changedTouches ? e.changedTouches[0] : null; 
        dEl.style.display = 'none';
        let dropTarget = null;
        if(touch) dropTarget = document.elementFromPoint(touch.clientX, touch.clientY); 
        dEl.remove(); dEl = null;
        
        if(dropTarget) {
            const slot = dropTarget.closest('.slot');
            if(slot && slot.hasAttribute('data-ora') && !slot.querySelector('.app-busy')) {
                m_moveApp(dAppId, slot.getAttribute('data-ora'), slot.getAttribute('data-cab'));
            }
        }
    }
    dAppId = null;
}

function m_moveApp(appId, newOra, newCab) {
    const d = document.getElementById("mainDate").value; 
    let apps = normalizeFbArray(db.app[d]);
    const idx = apps.findIndex(x => x.id === appId);
    if(idx > -1) {
        const startMin = tToM(newOra); const appDur = parseInt(apps[idx].dur) || 30; const endMin = startMin + appDur;
        let collision = apps.some(a => { if(a.id === appId || parseInt(a.cab) !== parseInt(newCab)) return false; const aStart = tToM(a.ora); return (startMin < aStart + (parseInt(a.dur)||30) && endMin > aStart); });
        if(collision) return showToast("Orario Occupato!");
        apps[idx].ora = newOra; apps[idx].cab = parseInt(newCab);
        firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + sId + '/app').child(d).set(apps).then(() => showToast("Spostato!"));
    }
}

document.addEventListener('DOMContentLoaded', () => {
    let initialPinchDistance = null; let initialRowHeight = mRowHeight;
    function getPinchDistance(touches) { return Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY); }
    
    const viewAgenda = document.getElementById('view-agenda');
    if(viewAgenda) {
        viewAgenda.addEventListener('touchstart', function(e) { if (e.touches.length === 2) { initialPinchDistance = getPinchDistance(e.touches); initialRowHeight = mRowHeight; } }, {passive: false});
        viewAgenda.addEventListener('touchmove', function(e) {
            if (e.touches.length === 2 && initialPinchDistance) {
                e.preventDefault(); const scale = getPinchDistance(e.touches) / initialPinchDistance;
                let newHeight = initialRowHeight * scale; if (newHeight < 35) newHeight = 35; if (newHeight > 150) newHeight = 150; 
                mRowHeight = newHeight; document.documentElement.style.setProperty('--row-height', mRowHeight + 'px');
            }
            if (isDrag) { e.preventDefault(); m_touchMove(e); }
        }, {passive: false});
        viewAgenda.addEventListener('touchend', function(e) { if (e.touches.length < 2) { initialPinchDistance = null; } });
    }
});

/* ==================== FORM E AUTOCOMPLETE ==================== */

function m_handleCustomerSearch(val) {
    const sug = document.getElementById("customerSuggestions");
    if(!val || val.length < 3) { sug.style.display = 'none'; return; }
    
    const query = val.toLowerCase();
    const matches = globalCustomersList.filter(c => c.nome && c.nome.toLowerCase().includes(query));
    
    if(matches.length > 0) {
        sug.innerHTML = matches.map(c => `<div style="padding:12px; border-bottom:1px solid var(--border-line); color:var(--text-main); cursor:pointer;" onclick="m_selectCustomer('${c.nome.replace(/'/g,"\\'")}', '${c.tel||''}', '${c.patologie||''}', ${c.privacy||false}, '${c.cam||''}')"><b>${c.nome}</b> <span style="font-size:10px; color:var(--text-muted); float:right;">${c.tel||''}</span></div>`).join('');
        sug.style.display = 'block';
    } else {
        sug.style.display = 'none';
    }
}

function m_selectCustomer(nome, tel, pat, priv, cam) {
    document.getElementById("fCog").value = nome;
    if(tel) document.getElementById("fTel").value = tel;
    if(pat) document.getElementById("fPatologie").value = pat;
    if(cam) document.getElementById("fCam").value = cam;
    document.getElementById("fPrivacy").checked = (priv === true || priv === 'true');
    document.getElementById("customerSuggestions").style.display = 'none';
}

function m_openForm(e, id = '', cab = 1, ora = "10:00") {
    try {
        if(e) e.stopPropagation(); 
        if(typeof jDrag !== 'undefined' && jDrag) return;
        
        const sel = document.getElementById("fOp"); 
        if(!sel) return;
        sel.innerHTML = '<option value="">-- Operatore --</option>';
        (db.staff || []).forEach(s => { 
            if(s && s.nome && String(s.nome).trim() !== '') { 
                sel.innerHTML += `<option value="${s.nome}">${s.nome}</option>`; 
            } 
        });

        document.getElementById("customerSuggestions").style.display = 'none';

        if(id) {
            let targetApp = null; let tDate = null;
            Object.keys(db.app || {}).forEach(d => {
                let arr = normalizeFbArray(db.app[d]);
                let found = arr.find(x => x.id === id); if(found) { targetApp = found; tDate = d; }
            });
            if(!targetApp) return;
            document.getElementById("formTitle").innerText = "Modifica Appuntamento"; document.getElementById("formTitle").style.color = "var(--gold)";
            document.getElementById("fId").value = id; document.getElementById("fDate").value = tDate; document.getElementById("fOldDate").value = tDate;
            document.getElementById("fReqId").value = ""; 
            document.getElementById("fOra").value = targetApp.ora; document.getElementById("fCab").value = targetApp.cab;
            document.getElementById("fCam").value = targetApp.cam || ""; document.getElementById("fTel").value = targetApp.tel || "";
            document.getElementById("fCog").value = targetApp.cog || ""; document.getElementById("fOp").value = targetApp.op || "";
            document.getElementById("fNote").value = targetApp.note || ""; document.getElementById("fEseguito").checked = targetApp.eseguito || false;
            document.getElementById("fPatologie").value = targetApp.patologie || ""; document.getElementById("fPrivacy").checked = targetApp.privacy || false;
            document.getElementById("fServ").value = targetApp.serv || ""; document.getElementById("fDur").value = targetApp.dur || 30; document.getElementById("fPrice").value = targetApp.price || 0;
            
            document.getElementById("eseguitoSwitchBox").style.display = "flex"; document.getElementById("btnSaveAppStandard").style.display = "flex"; document.getElementById("editActionButtons").style.display = "flex"; document.getElementById("reqActionButtons").style.display = "none";
        } else {
            document.getElementById("formTitle").innerText = "Nuovo Appuntamento"; document.getElementById("formTitle").style.color = "var(--gold)";
            document.getElementById("fId").value = ""; document.getElementById("fReqId").value = "";
            let cd = document.getElementById("mainDate") ? document.getElementById("mainDate").value : new Date().toISOString().split('T')[0];
            document.getElementById("fDate").value = cd; document.getElementById("fOldDate").value = cd;
            document.getElementById("fOra").value = ora; document.getElementById("fCab").value = cab;
            ['fCam','fTel','fCog','fOp','fNote','fServ','fPatologie'].forEach(x => { const el = document.getElementById(x); if(el) el.value=""; });
            document.getElementById("fDur").value = "30"; document.getElementById("fPrice").value = "0";
            document.getElementById("fEseguito").checked = false; document.getElementById("fPrivacy").checked = false;
            
            document.getElementById("eseguitoSwitchBox").style.display = "flex"; document.getElementById("btnSaveAppStandard").style.display = "flex"; document.getElementById("editActionButtons").style.display = "none"; document.getElementById("reqActionButtons").style.display = "none";
        }
        
        m_renderServiceBox(); 
        document.getElementById("appFormSheet").classList.add("active");
    } catch(err) {
        showToast("Errore caricamento dati");
    }
}

function m_openRequest(e, reqId) {
    if(e) e.stopPropagation();
    if(typeof jDrag !== 'undefined' && jDrag) return;
    const d = document.getElementById("mainDate").value; 
    let reqs = normalizeFbArray(db.requests[d]);
    const req = reqs.find(x => x.id === reqId); if(!req) return;

    const sel = document.getElementById("fOp"); sel.innerHTML = '<option value="">-- Operatore --</option>';
    (db.staff || []).forEach(s => { if(s && s.nome && String(s.nome).trim() !== '') sel.innerHTML += `<option value="${s.nome}">${s.nome}</option>`; });

    document.getElementById("formTitle").innerText = "GESTISCI RICHIESTA"; document.getElementById("formTitle").style.color = "var(--purple)";
    document.getElementById("fId").value = ""; document.getElementById("fReqId").value = req.id; document.getElementById("fReqOldOra").value = req.ora; 
    document.getElementById("fDate").value = d; document.getElementById("fOldDate").value = d;
    document.getElementById("fOra").value = req.ora; document.getElementById("fCab").value = req.cab;
    document.getElementById("fCam").value = req.cam || ""; document.getElementById("fTel").value = req.tel || "";
    document.getElementById("fCog").value = req.cog || ""; document.getElementById("fOp").value = "";
    document.getElementById("fNote").value = req.note || ""; document.getElementById("fEseguito").checked = false;
    document.getElementById("fPatologie").value = req.patologie || ""; document.getElementById("fPrivacy").checked = req.privacy || false;
    document.getElementById("fServ").value = req.serv || ""; document.getElementById("fDur").value = req.dur || 30; document.getElementById("fPrice").value = req.price || 0;
    
    document.getElementById("eseguitoSwitchBox").style.display = "none"; document.getElementById("btnSaveAppStandard").style.display = "none"; document.getElementById("editActionButtons").style.display = "none"; document.getElementById("reqActionButtons").style.display = "flex";
    m_renderServiceBox(); document.getElementById("appFormSheet").classList.add("active");
}

function m_closeForm(e, force = false) { 
    if(force || (e && !e.target.closest('.bottom-sheet'))) {
        document.getElementById("appFormSheet").classList.remove("active"); 
        document.getElementById("customerSuggestions").style.display = 'none';
    }
}

function m_renderServiceBox() {
    const area = document.getElementById("fServiceArea"); const n = document.getElementById("fServ").value;
    if(!area) return;
    if(n) area.innerHTML = `<div style="background:rgba(16,185,129,0.1); border:1px solid rgba(16,185,129,0.3); border-radius:10px; padding:15px; display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;"><div style="display:flex; flex-direction:column;"><b style="color:var(--green)">${n}</b><span style="font-size:11px; color:var(--text-muted);">${document.getElementById('fDur').value} min | ${document.getElementById('fPrice').value} €</span></div><div style="background:rgba(239,68,68,0.2); color:var(--red); border-radius:50%; width:24px; height:24px; display:flex; align-items:center; justify-content:center; cursor:pointer;" onclick="document.getElementById('fServ').value=''; m_renderServiceBox()"><i class="material-icons-round" style="font-size:16px;">close</i></div></div>`;
    else area.innerHTML = `<button class="btn-save btn-outline" style="border:1px dashed var(--border-line) !important; color:var(--text-main) !important;" onclick="m_openSrvModal(event)"><i class="material-icons-round" style="color:var(--accent);">add_circle</i> SCEGLI SERVIZIO</button>`;
}

function m_openSrvModal(e) {
    if(e) e.stopPropagation();
    document.getElementById('srvSearchInput').value = "";
    m_filterSrv();
    document.getElementById('srvModal').style.display='flex';
}

function m_closeSrvModal(e) {
    if(e) e.stopPropagation();
    document.getElementById('srvModal').style.display='none';
}

function m_filterSrv() {
    const query = document.getElementById('srvSearchInput').value.toLowerCase();
    const l = document.getElementById("srvListUI"); l.innerHTML = "";
    (db.servizi || []).forEach(s => { 
        if(s && s.nome && (s.nome.toLowerCase().includes(query) || query === "")) {
            l.innerHTML += `<div style="background:var(--bg-body); border:1px solid var(--border-line); border-radius:8px; padding:12px; display:flex; align-items:center; gap:10px; color:var(--text-main);" onclick="document.getElementById('fServ').value='${s.nome.replace(/'/g,"\\'")}'; document.getElementById('fDur').value='${s.durata||30}'; document.getElementById('fPrice').value='${s.prezzo||0}'; m_renderServiceBox(); m_closeSrvModal(event);"><b>${s.nome}</b> <span style="margin-left:auto; color:var(--accent); font-size:11px;">${s.durata}m - ${s.prezzo}€</span></div>`; 
        }
    });
    if(l.innerHTML === "") l.innerHTML = "<div style='text-align:center; padding:20px; color:var(--text-muted);'>Nessun servizio trovato.</div>";
}

function m_saveApp() {
    try {
        const id = document.getElementById("fId").value; const date = document.getElementById("fDate").value; const oldDate = document.getElementById("fOldDate").value;
        if(!date || !document.getElementById("fServ").value) return showToast("Mancano dati obbligatori");
        
        const obj = sanitizePayload({
            id: id || "APP"+Date.now(), ora: document.getElementById("fOra").value, cab: document.getElementById("fCab").value,
            cam: document.getElementById("fCam").value, tel: document.getElementById("fTel").value, cog: document.getElementById("fCog").value, op: document.getElementById("fOp").value,
            serv: document.getElementById("fServ").value, dur: parseInt(document.getElementById("fDur").value), price: parseFloat(document.getElementById("fPrice").value),
            note: document.getElementById("fNote").value, patologie: document.getElementById("fPatologie").value, privacy: document.getElementById("fPrivacy").checked,
            eseguito: document.getElementById("fEseguito").checked, pagato: false
        });

        const dbRefLocal = firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + sId + '/app');
        if(id && oldDate && oldDate !== date) { 
            let oldApps = normalizeFbArray(db.app[oldDate]); 
            dbRefLocal.child(oldDate).set(oldApps.filter(x => x.id !== id)); 
        }
        
        let apps = normalizeFbArray(db.app[date]);
        if(id && oldDate === date) { 
            const i = apps.findIndex(x => x.id === id); 
            if(i > -1) { obj.pagato = apps[i].pagato; obj.fromReception = apps[i].fromReception; obj.reqId = apps[i].reqId; apps[i] = obj; } else apps.push(obj); 
        } else { apps.push(obj); }
        
        dbRefLocal.child(date).set(apps).then(() => { m_closeForm(null, true); showToast("Salvato in Agenda!"); m_renderAll(); });
    } catch(e) { showToast("Errore di Salvataggio"); }
}

function m_acceptRequest() {
    const reqId = document.getElementById('fReqId').value; const d = document.getElementById("fDate").value; const confOra = document.getElementById('fOra').value; const oldOra = document.getElementById('fReqOldOra').value; const sName = document.getElementById('fServ').value;
    if(!sName) return showToast("Mancano dati obbligatori!");
    let reqs = normalizeFbArray(db.requests[d]); const req = reqs.find(x => x.id === reqId); if(!req) return;

    const newApp = sanitizePayload({
        id: "APP" + Date.now(), reqId: reqId, ora: confOra, cab: document.getElementById("fCab").value, cam: document.getElementById("fCam").value, cog: document.getElementById("fCog").value.trim(), tel: document.getElementById("fTel").value.trim(),
        serv: sName, dur: parseInt(document.getElementById("fDur").value) || 30, price: parseFloat(document.getElementById("fPrice").value) || 0, op: document.getElementById("fOp").value, note: document.getElementById("fNote").value, patologie: document.getElementById("fPatologie").value, privacy: document.getElementById("fPrivacy").checked, eseguito: false, pagato: false, fromReception: true
    });

    const dbRefLocal = firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + sId);
    let apps = normalizeFbArray(db.app[d]); apps.push(newApp); req.status = 'accepted';
    const isChanged = confOra !== oldOra; const logMsg = isChanged ? `Orario Modificato: (Da ${oldOra} a ${confOra}).` : `Confermato.`;

    Promise.all([ dbRefLocal.child('app').child(d).set(apps), dbRefLocal.child('requests').child(d).set(reqs), dbRefLocal.child('requests_log').child(reqId).update({ type: isChanged ? 'modified-accepted' : 'accepted', ora: confOra, msg: logMsg, date: new Date().toLocaleString('it-IT'), timestamp: Date.now() }) ]).then(() => { m_closeForm(null, true); showToast("Inserito!"); });
}

function m_rejectRequest() {
    const motivo = prompt("Motivazione del rifiuto (Obbligatoria):"); if(!motivo) return showToast("Devi inserire un motivo."); 
    const reqId = document.getElementById("fReqId").value; const d = document.getElementById("fDate").value;
    let reqs = normalizeFbArray(db.requests[d]); const req = reqs.find(x => x.id === reqId); if(!req) return;
    req.status = 'rejected'; const dbRefLocal = firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + sId);
    Promise.all([ dbRefLocal.child('requests').child(d).set(reqs), dbRefLocal.child('requests_log').child(reqId).update({ type: 'rejected', msg: `RIFIUTATA. Motivo: ${motivo}`, date: new Date().toLocaleString('it-IT'), timestamp: Date.now() }) ]).then(() => { m_closeForm(null, true); showToast("Rifiutata."); });
}

function m_delApp() {
    const d = document.getElementById("fOldDate").value; const id = document.getElementById("fId").value; 
    let apps = normalizeFbArray(db.app[d]); const appToDel = apps.find(x => x.id === id); 
    if (appToDel && appToDel.fromReception) { const motivo = prompt("App inviato da Reception. Motivo eliminazione:"); if(!motivo) return showToast("Motivo obbligatorio."); m_executeDeleteApp(motivo, appToDel, apps, d, id);
    } else { if(confirm("Eliminare questo appuntamento?")) m_executeDeleteApp("Cancellato da Mobile", appToDel, apps, d, id); }
}

function m_executeDeleteApp(motivo, appToDel, apps, d, id) {
    apps = apps.filter(x => x.id !== id); const dbRefLocal = firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + sId);
    let promises = [dbRefLocal.child('app').child(d).set(apps)];
    if(appToDel) { 
        appToDel.deleteReason = motivo; appToDel.date = d; appToDel.deletedAt = new Date().toLocaleString('it-IT'); appToDel.deletedBy = localStorage.getItem("tw_user") || "Staff"; 
        promises.push(dbRefLocal.child('deleted_apps').push(appToDel)); 
        if(appToDel.fromReception && appToDel.reqId) promises.push(dbRefLocal.child('requests_log').child(appToDel.reqId).update({ type: 'deleted-after', msg: `CANCELLATA. Motivo: ${motivo}`, date: new Date().toLocaleString('it-IT'), timestamp: Date.now() }));
    } 
    Promise.all(promises).then(() => { m_closeForm(null, true); showToast("Eliminato."); m_renderAll(); });
}

function m_shareWA() { const t = document.getElementById("fTel").value; if(t) window.open(`https://wa.me/${t}?text=Gentile%20Ospite,%20ti%20aspettiamo%20in%20SPA.`, '_blank'); }