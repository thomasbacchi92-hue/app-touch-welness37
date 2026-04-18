/* Mobile_Agenda.js - Fix Selezione Testo, Snap-to-Grid Magnetico e Firma Mobile */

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

function tToM(t) { if(!t) return 0; const p = String(t).split(':'); return (parseInt(p[0])||0)*60 + (parseInt(p[1])||0); }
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

            // Blocco nativo di sistema per evitare le opzioni "copia, taglia"
            const preventTextSelectCss = "-webkit-user-select: none; -webkit-touch-callout: none; user-select: none;";

            if(startApp) {
                const isEseg = startApp.eseguito ? "eseguito-style" : "";
                const slotsCount = Math.ceil((parseInt(startApp.dur) || 30) / 15);
                const hCss = `height: calc(${slotsCount * 100}% + ${slotsCount - 1}px - 6px); top: 3px; ${preventTextSelectCss}`;
                
                h += `<div class="time-row"><div class="time-lbl">${s}</div>
                      <div class="slot" data-ora="${s}" data-cab="${c}">
                        <div class="app-base ${isEseg}" style="${hCss}" 
                             ontouchstart="m_touchStart(event, '${startApp.id}')" 
                             ontouchmove="m_touchMove(event)" 
                             ontouchend="m_touchEnd(event)" 
                             ontouchcancel="m_touchEnd(event)"
                             onclick="m_openForm(event, '${startApp.id}')"
                             oncontextmenu="return false;" onselectstart="return false;">
                            <div class="app-info-col">
                                <b>Cam ${startApp.cam || '?'} - ${startApp.cog || 'N.D.'}</b>
                                <span style="font-size:11px; opacity:0.9; margin-top:2px; display:block;"><i class="material-icons-round" style="font-size:11px; vertical-align:middle;">person</i> ${startApp.op || 'Nessun Op.'}</span>
                                <span style="font-size:10px; opacity:0.8; margin-top:1px; display:block;">${startApp.serv || '-'} (${startApp.dur||30}m)</span>
                            </div>
                        </div>
                      </div></div>`;
            } else if(busyApp) {
                h += `<div class="time-row"><div class="time-lbl">${s}</div><div class="slot" data-ora="${s}" data-cab="${c}"><div class="app-busy" data-id="${busyApp.id}" onclick="m_openForm(event, '${busyApp.id}')" style="${preventTextSelectCss}" oncontextmenu="return false;" onselectstart="return false;"></div></div></div>`;
            } else if(shadowApp && !startReq && !busyReq) {
                h += `<div class="time-row"><div class="time-lbl">${s}</div><div class="slot shadow-block" data-ora="${s}" data-cab="${c}" onclick="m_openForm(event, '', ${c}, '${s}')" style="${preventTextSelectCss}" oncontextmenu="return false;" onselectstart="return false;"><i class="material-icons-round" style="font-size:12px; margin-right:4px;">cleaning_services</i> 10m</div></div>`;
            } else if(startReq) {
                const slotsCount = Math.ceil((parseInt(startReq.dur) || 30) / 15);
                const hCss = `height: calc(${slotsCount * 100}% + ${slotsCount - 1}px - 6px); top: 3px; ${preventTextSelectCss}`;
                h += `<div class="time-row"><div class="time-lbl">${s}</div>
                      <div class="slot" data-ora="${s}" data-cab="${c}">
                        <div class="app-base req-style" style="${hCss}" onclick="m_openRequest(event, '${startReq.id}')" oncontextmenu="return false;" onselectstart="return false;">
                            <div class="app-info-col">
                                <b><i class="material-icons-round" style="font-size:12px">notifications_active</i> RICHIESTA SPA</b>
                                <span style="font-size:10px; opacity:0.9;">Cam ${startReq.cam || '?'} - ${startReq.serv || '-'}</span>
                            </div>
                        </div>
                      </div></div>`;
            } else if(busyReq) {
                h += `<div class="time-row"><div class="time-lbl">${s}</div><div class="slot" data-ora="${s}" data-cab="${c}"><div class="app-busy req-busy" onclick="m_openRequest(event, '${busyReq.id}')" style="${preventTextSelectCss}" oncontextmenu="return false;" onselectstart="return false;"></div></div></div>`;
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

        dEl.style.position = 'fixed'; dEl.style.zIndex = '9999'; dEl.style.opacity = '1'; 
        dEl.style.width = '56px'; dEl.style.height = '56px'; 
        dEl.style.borderRadius = '14px';
        dEl.style.pointerEvents = 'none'; 
        dEl.style.boxShadow = '0 10px 25px rgba(0,0,0,0.6)';
        dEl.style.border = '2px solid white';
        dEl.style.backgroundColor = 'var(--accent)';
        dEl.style.display = 'flex';
        dEl.style.alignItems = 'center';
        dEl.style.justifyContent = 'center';
        dEl.innerHTML = '<i class="material-icons-round" style="color:#0f172a; font-size:32px;">touch_app</i>';
        
        // Abilitiamo una piccola transizione per rendere l'effetto calamita fluido
        dEl.style.transition = 'left 0.1s, top 0.1s, width 0.1s, height 0.1s';

        document.body.appendChild(dEl);
        oX = 28; oY = 28;
        dEl.style.left = (touch.clientX - oX) + 'px'; dEl.style.top = (touch.clientY - oY) + 'px';
        
        if(navigator.vibrate) navigator.vibrate(50);
        target.classList.add('dragging');
        target.style.opacity = "0.01";
        
        // Rende l'originale intoccabile durante il trascinamento per non disturbare il drop
        target.style.pointerEvents = "none"; 
    }, 250); 
}

function m_touchMove(e) { 
    if(!isDrag) { clearTimeout(tTimer); return; } 
    e.preventDefault(); 
    const touch = e.touches[0]; 
    if(dEl) { 
        const dropTarget = document.elementFromPoint(touch.clientX, touch.clientY);
        const slot = dropTarget ? dropTarget.closest('.slot') : null;
        
        if(lastDropTarget && lastDropTarget !== slot) { lastDropTarget.classList.remove('drag-over'); }
        
        // Se c'è uno slot valido in cui cadere, eseguiamo l'effetto Calamita
        if(slot && slot.hasAttribute('data-ora')) { 
            const busyEl = slot.querySelector('.app-busy');
            if((!busyEl || busyEl.getAttribute('data-id') === String(dAppId)) && !slot.querySelector('.cabina-chiusa-bg')) {
                slot.classList.add('drag-over'); 
                lastDropTarget = slot; 
                
                // EFFETTO CALAMITA: Il quadratino si plasma sulla forma dello slot target
                const rect = slot.getBoundingClientRect();
                dEl.style.left = (rect.left + 5) + 'px';
                dEl.style.top = (rect.top + 2) + 'px';
                dEl.style.width = (rect.width - 10) + 'px';
                dEl.style.height = (rect.height - 4) + 'px';
                dEl.style.borderRadius = '8px';
                dEl.innerHTML = '<i class="material-icons-round" style="color:#0f172a; font-size:24px;">save_alt</i>';
                return; // Esce per non seguire il dito liberamente
            }
        }
        
        // Se non è su un'area valida, torna il classico quadratino libero al dito
        dEl.style.left = (touch.clientX - oX) + 'px'; 
        dEl.style.top = (touch.clientY - oY) + 'px'; 
        dEl.style.width = '56px'; 
        dEl.style.height = '56px';
        dEl.style.borderRadius = '14px';
        dEl.innerHTML = '<i class="material-icons-round" style="color:#0f172a; font-size:32px;">touch_app</i>';
    } 
}

function m_touchEnd(e) {
    clearTimeout(tTimer); 
    if(e.currentTarget) {
        e.currentTarget.classList.remove('dragging');
        e.currentTarget.style.opacity = "1";
        e.currentTarget.style.pointerEvents = "auto"; 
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
            if(slot && slot.hasAttribute('data-ora')) {
                const busyEl = slot.querySelector('.app-busy');
                if(!busyEl || busyEl.getAttribute('data-id') === String(dAppId)) {
                    m_moveApp(dAppId, slot.getAttribute('data-ora'), slot.getAttribute('data-cab'));
                }
            }
        }
    }
    dAppId = null;
}

function m_moveApp(appId, newOra, newCab) {
    const d = document.getElementById("mainDate").value; 
    let apps = normalizeFbArray(db.app[d]);
    const idx = apps.findIndex(x => String(x.id) === String(appId));
    if(idx > -1) {
        const startMin = tToM(newOra); const appDur = parseInt(apps[idx].dur) || 30; const endMin = startMin + appDur;
        
        let hardColl = apps.some(a => { 
            if(String(a.id) === String(appId) || parseInt(a.cab) !== parseInt(newCab)) return false; 
            const aStart = tToM(a.ora); 
            return (startMin < aStart + (parseInt(a.dur)||30) && endMin > aStart); 
        });
        if(hardColl) return showToast("Orario Occupato!");
        
        let cleaningColl = apps.some(a => { 
            if(String(a.id) === String(appId) || parseInt(a.cab) !== parseInt(newCab)) return false; 
            const aEnd = tToM(a.ora) + (parseInt(a.dur)||30); 
            return (startMin >= aEnd && startMin < aEnd + 10); 
        });

        const executeMove = () => {
            apps[idx].ora = newOra; apps[idx].cab = parseInt(newCab);
            firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + sId + '/app').child(d).set(apps).then(() => showToast("Spostato!"));
        };

        if(cleaningColl) {
            m_showElegantConfirm("Pausa Pulizia", "L'orario rientra nei 10 minuti di pulizia. Vuoi forzare l'inserimento?", () => executeMove());
        } else {
            executeMove();
        }
    }
}

/* ==================== FORM, AUTOCOMPLETE E PRIVACY ==================== */

function m_updatePrivacyUI(isSigned, hasDocs = false) {
    const ind = document.getElementById("privacyIndicator");
    const inp = document.getElementById("fPrivacy");
    if(ind && inp) {
        inp.value = isSigned ? "true" : "false";
        ind.style.background = (isSigned || hasDocs) ? "var(--green)" : "var(--red)";
        ind.style.boxShadow = (isSigned || hasDocs) ? "0 0 8px var(--green)" : "0 0 8px var(--red)";
        if(hasDocs) {
            ind.style.cursor = "pointer";
            ind.title = "Clicca per visualizzare il documento firmato";
        } else {
            ind.style.cursor = "default";
            ind.title = "Privacy non compilata";
        }
    }
}

function m_viewPrivacyDoc() {
    const nome = document.getElementById("fCog").value.trim();
    if(!nome) return showToast("Nessun cliente inserito.");
    
    let cust = globalCustomersList.find(c => c.nome && String(c.nome).toLowerCase() === String(nome).toLowerCase());
    if(cust && cust.docs) {
        const docsArr = Object.values(cust.docs);
        if(docsArr.length > 0) {
            window.open(docsArr[docsArr.length-1].link, '_blank');
            return;
        }
    }
    showToast("Nessun documento firmato trovato per questo cliente.");
}

function m_openPrivacySignature(e) {
    e.preventDefault();
    const nome = document.getElementById("fCog").value.trim();
    if(!nome) return showToast("Inserisci prima il Nome del Cliente per poterlo far firmare!");
    
    window.open(`Mobile_Firma.html?cliente=${encodeURIComponent(nome)}`, '_blank');
}

function m_handleCustomerSearch(val) {
    const sug = document.getElementById("customerSuggestions");
    if(!val || String(val).length < 3) { sug.style.display = 'none'; return; }
    
    const query = String(val).toLowerCase();
    const matches = globalCustomersList.filter(c => c.nome && String(c.nome).toLowerCase().includes(query));
    
    if(matches.length > 0) {
        sug.innerHTML = matches.map(c => {
            let hasDocs = (c.docs && Object.keys(c.docs).length > 0);
            return `<div style="padding:12px; border-bottom:1px solid var(--border-line); color:var(--text-main); cursor:pointer;" onclick="m_selectCustomer('${(c.nome||'').replace(/'/g,"\\\\'")}', '${c.tel||''}', '${(c.patologie||'').replace(/'/g,"\\\\'")}', ${c.privacy||false}, ${hasDocs}, '${c.cam||''}')"><b>${c.nome}</b> <span style="font-size:10px; color:var(--text-muted); float:right;">${c.tel||''}</span></div>`;
        }).join('');
        sug.style.display = 'block';
    } else {
        sug.style.display = 'none';
    }
}

function m_selectCustomer(nome, tel, pat, priv, hasDocs, cam) {
    document.getElementById("fCog").value = nome || "";
    document.getElementById("fTel").value = tel || "";
    document.getElementById("fPatologie").value = pat || "";
    document.getElementById("fCam").value = cam || "";
    m_updatePrivacyUI(priv === true || priv === 'true', hasDocs);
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
                let found = arr.find(x => String(x.id) === String(id)); if(found) { targetApp = found; tDate = d; }
            });
            if(!targetApp) return;
            document.getElementById("formTitle").innerText = "Modifica Appuntamento"; document.getElementById("formTitle").style.color = "var(--gold)";
            document.getElementById("fId").value = id; document.getElementById("fDate").value = tDate; document.getElementById("fOldDate").value = tDate;
            document.getElementById("fReqId").value = ""; 
            document.getElementById("fOra").value = targetApp.ora; document.getElementById("fCab").value = targetApp.cab;
            document.getElementById("fCam").value = targetApp.cam || ""; document.getElementById("fTel").value = targetApp.tel || "";
            document.getElementById("fCog").value = targetApp.cog || ""; document.getElementById("fOp").value = targetApp.op || "";
            document.getElementById("fNote").value = targetApp.note || ""; document.getElementById("fEseguito").checked = targetApp.eseguito || false;
            document.getElementById("fPatologie").value = targetApp.patologie || ""; document.getElementById("fServ").value = targetApp.serv || ""; document.getElementById("fDur").value = targetApp.dur || 30; document.getElementById("fPrice").value = targetApp.price || 0;
            
            let hasDocs = false;
            let c = globalCustomersList.find(x => x.nome && x.nome.toLowerCase() === (targetApp.cog||'').toLowerCase());
            if(c && c.docs && Object.keys(c.docs).length > 0) hasDocs = true;
            m_updatePrivacyUI(targetApp.privacy || false, hasDocs);
            
            document.getElementById("eseguitoSwitchBox").style.display = "flex"; document.getElementById("btnSaveAppStandard").style.display = "flex"; document.getElementById("editActionButtons").style.display = "flex"; document.getElementById("reqActionButtons").style.display = "none";
        } else {
            document.getElementById("formTitle").innerText = "Nuovo Appuntamento"; document.getElementById("formTitle").style.color = "var(--gold)";
            document.getElementById("fId").value = ""; document.getElementById("fReqId").value = "";
            let cd = document.getElementById("mainDate") ? document.getElementById("mainDate").value : new Date().toISOString().split('T')[0];
            document.getElementById("fDate").value = cd; document.getElementById("fOldDate").value = cd;
            document.getElementById("fOra").value = ora; document.getElementById("fCab").value = cab;
            ['fCam','fTel','fCog','fOp','fNote','fServ','fPatologie'].forEach(x => { const el = document.getElementById(x); if(el) el.value=""; });
            document.getElementById("fDur").value = "30"; document.getElementById("fPrice").value = "0";
            document.getElementById("fEseguito").checked = false; 
            
            m_updatePrivacyUI(false, false);
            
            document.getElementById("eseguitoSwitchBox").style.display = "flex"; document.getElementById("btnSaveAppStandard").style.display = "flex"; document.getElementById("editActionButtons").style.display = "none"; document.getElementById("reqActionButtons").style.display = "none";
        }
        
        m_renderServiceBox(); 
        document.getElementById("appFormSheet").classList.add("active");
    } catch(err) { showToast("Errore caricamento dati"); }
}

function m_saveApp() {
    try {
        const id = document.getElementById("fId").value; const date = document.getElementById("fDate").value; const oldDate = document.getElementById("fOldDate").value;
        if(!date || !document.getElementById("fServ").value) return showToast("Mancano dati obbligatori");
        
        const startMin = tToM(document.getElementById("fOra").value);
        let appsCheck = normalizeFbArray(db.app[date]);
        
        let cleaningColl = appsCheck.some(a => { 
            if(String(a.id) === String(id) || parseInt(a.cab) !== parseInt(document.getElementById("fCab").value)) return false; 
            const aEnd = tToM(a.ora) + (parseInt(a.dur)||30); 
            return (startMin >= aEnd && startMin < aEnd + 10); 
        });

        const executeSave = () => {
            const nomeCliente = document.getElementById("fCog").value.trim();
            let privEl = document.getElementById("fPrivacy");
            const privacyChecked = privEl ? (privEl.value === 'true') : false;
            
            if(nomeCliente && typeof globalCustomersList !== 'undefined') {
                let custToUpdate = globalCustomersList.find(c => c.nome && String(c.nome).toLowerCase() === String(nomeCliente).toLowerCase());
                let custId = custToUpdate ? custToUpdate.id : "CUST_" + Date.now();
                firebase.database().ref('MASTER_ADMIN_DB/global_customers/' + custId).update({
                    nome: nomeCliente, tel: document.getElementById("fTel").value, cam: document.getElementById("fCam").value,
                    patologie: document.getElementById("fPatologie").value, privacy: privacyChecked, lastStruct: sId
                });
            }

            const obj = sanitizePayload({
                id: id || "APP"+Date.now(), ora: document.getElementById("fOra").value, cab: document.getElementById("fCab").value,
                cam: document.getElementById("fCam").value, tel: document.getElementById("fTel").value, cog: document.getElementById("fCog").value, op: document.getElementById("fOp").value,
                serv: document.getElementById("fServ").value, dur: parseInt(document.getElementById("fDur").value), price: parseFloat(document.getElementById("fPrice").value),
                note: document.getElementById("fNote").value, patologie: document.getElementById("fPatologie").value, privacy: privacyChecked,
                eseguito: document.getElementById("fEseguito").checked, pagato: false
            });

            const dbRefLocal = firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + sId + '/app');
            if(id && oldDate && oldDate !== date) { 
                let oldApps = normalizeFbArray(db.app[oldDate]); 
                dbRefLocal.child(oldDate).set(oldApps.filter(x => String(x.id) !== String(id))); 
            }
            
            let targetApps = normalizeFbArray(db.app[date]);
            if(id && oldDate === date) { 
                const i = targetApps.findIndex(x => String(x.id) === String(id)); 
                if(i > -1) { obj.pagato = targetApps[i].pagato; obj.fromReception = targetApps[i].fromReception; obj.reqId = targetApps[i].reqId; targetApps[i] = obj; } else targetApps.push(obj); 
            } else { targetApps.push(obj); }
            
            dbRefLocal.child(date).set(targetApps).then(() => { m_closeForm(null, true); showToast("Salvato in Agenda!"); m_renderAll(); });
        };

        if(cleaningColl) { m_showElegantConfirm("Pausa Pulizia", "L'orario rientra nei 10 minuti di pulizia. Vuoi forzare l'inserimento?", () => executeSave()); } 
        else { executeSave(); }
    } catch(e) { console.error(e); showToast("Errore di Salvataggio"); }
}

function m_renderServiceBox() {
    const area = document.getElementById("fServiceArea"); const n = document.getElementById("fServ").value;
    if(!area) return;
    if(n) area.innerHTML = `<div style="background:rgba(16,185,129,0.1); border:1px solid rgba(16,185,129,0.3); border-radius:10px; padding:15px; display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;"><div style="display:flex; flex-direction:column;"><b style="color:var(--green)">${n}</b><span style="font-size:11px; color:var(--text-muted);">${document.getElementById('fDur').value} min | ${document.getElementById('fPrice').value} €</span></div><div style="background:rgba(239,68,68,0.2); color:var(--red); border-radius:50%; width:24px; height:24px; display:flex; align-items:center; justify-content:center; cursor:pointer;" onclick="event.stopPropagation(); document.getElementById('fServ').value=''; m_renderServiceBox()"><i class="material-icons-round" style="font-size:16px;">close</i></div></div>`;
    else area.innerHTML = `<button class="btn-save btn-outline" style="border:1px dashed var(--border-line) !important; color:var(--text-main) !important;" onclick="m_openSrvModal(event)"><i class="material-icons-round" style="color:var(--accent);">add_circle</i> SCEGLI SERVIZIO</button>`;
}
function m_openSrvModal(e) { if(e) e.stopPropagation(); document.getElementById('srvSearchInput').value = ""; m_filterSrv(); document.getElementById('srvModal').style.display='flex'; }
function m_closeSrvModal(e) { if(e) e.stopPropagation(); document.getElementById('srvModal').style.display='none'; }
function m_filterSrv() { const query = document.getElementById('srvSearchInput').value.toLowerCase(); const l = document.getElementById("srvListUI"); l.innerHTML = ""; (db.servizi || []).forEach(s => { if(s && s.nome && (s.nome.toLowerCase().includes(query) || query === "")) { l.innerHTML += `<div style="background:var(--bg-body); border:1px solid var(--border-line); border-radius:8px; padding:12px; display:flex; align-items:center; gap:10px; color:var(--text-main);" onclick="document.getElementById('fServ').value='${s.nome.replace(/'/g,"\\'")}'; document.getElementById('fDur').value='${s.durata||30}'; document.getElementById('fPrice').value='${s.prezzo||0}'; m_renderServiceBox(); m_closeSrvModal(event);"><b>${s.nome}</b> <span style="margin-left:auto; color:var(--accent); font-size:11px;">${s.durata}m - ${s.prezzo}€</span></div>`; } }); if(l.innerHTML === "") l.innerHTML = "<div style='text-align:center; padding:20px; color:var(--text-muted);'>Nessun servizio trovato.</div>"; }

function m_closeForm(e, force = false) { if(force || (e && !e.target.closest('.bottom-sheet'))) { document.getElementById("appFormSheet").classList.remove("active"); document.getElementById("customerSuggestions").style.display = 'none'; } }
function m_shareWA() { const t = document.getElementById("fTel").value; if(t) window.open(`https://wa.me/${t}?text=Gentile%20Ospite,%20ti%20aspettiamo%20in%20SPA.`, '_blank'); }
function m_delApp() { const d = document.getElementById("fOldDate").value; const id = document.getElementById("fId").value; let apps = normalizeFbArray(db.app[d]); const appToDel = apps.find(x => String(x.id) === String(id)); m_showElegantPrompt("Elimina Appuntamento", "Inserisci il motivo della cancellazione:", (motivo) => { m_executeDeleteApp(motivo, appToDel, apps, d, id); }); }
function m_executeDeleteApp(motivo, appToDel, apps, d, id) { apps = apps.filter(x => String(x.id) !== String(id)); const dbRefLocal = firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + sId); let promises = [dbRefLocal.child('app').child(d).set(apps)]; if(appToDel) { appToDel.deleteReason = motivo; appToDel.date = d; appToDel.deletedAt = new Date().toLocaleString('it-IT'); appToDel.deletedBy = localStorage.getItem("tw_user") || "Staff"; promises.push(dbRefLocal.child('deleted_apps').push(appToDel)); if(appToDel.fromReception && appToDel.reqId) promises.push(dbRefLocal.child('requests_log').child(appToDel.reqId).update({ type: 'deleted-after', msg: `CANCELLATA. Motivo: ${motivo}`, date: new Date().toLocaleString('it-IT'), timestamp: Date.now() })); } Promise.all(promises).then(() => { m_closeForm(null, true); showToast("Eliminato."); m_renderAll(); }); }
function m_acceptRequest() { /* Omitted */ }
function m_rejectRequest() { /* Omitted */ }

function m_showElegantConfirm(title, msg, onConfirm) { let modal = document.getElementById('elegantConfirmModalUI'); if(!modal) { modal = document.createElement('div'); modal.id = 'elegantConfirmModalUI'; modal.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.85); z-index:9999; display:none; align-items:center; justify-content:center; padding:20px; backdrop-filter: blur(4px);'; modal.innerHTML = `<div style="background:var(--bg-panel); border:1px solid var(--border-line); border-radius:16px; padding:25px; width:100%; max-width:350px; text-align:center; box-shadow: 0 10px 30px rgba(0,0,0,0.5);"><i class="material-icons-round" style="font-size:48px; color:var(--gold); margin-bottom:10px;">warning</i><h3 style="color:var(--text-main); margin-top:0; font-size:18px;" id="elegantConfirmTitle">Titolo</h3><p style="font-size:13px; color:var(--text-muted); margin-bottom:25px;" id="elegantConfirmMsg">Messaggio</p><div style="display:flex; gap:10px;"><button id="elegantConfirmCancel" style="flex:1; padding:14px; border-radius:10px; background:transparent; border:1px solid var(--border-line); color:var(--text-main); font-weight:bold; cursor:pointer;">ANNULLA</button><button id="elegantConfirmOk" style="flex:1; padding:14px; border-radius:10px; background:var(--gold); border:none; color:#000; font-weight:bold; cursor:pointer;">PROCEDI</button></div></div>`; document.body.appendChild(modal); } document.getElementById('elegantConfirmTitle').innerText = title; document.getElementById('elegantConfirmMsg').innerText = msg; modal.style.display = 'flex'; document.getElementById('elegantConfirmCancel').onclick = () => modal.style.display = 'none'; document.getElementById('elegantConfirmOk').onclick = () => { modal.style.display = 'none'; onConfirm(); }; }
function m_showElegantPrompt(title, msg, onConfirm) { let modal = document.getElementById('elegantPromptModal'); if(!modal) { modal = document.createElement('div'); modal.id = 'elegantPromptModal'; modal.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.85); z-index:9999; display:none; align-items:center; justify-content:center; padding:20px; backdrop-filter: blur(4px);'; modal.innerHTML = `<div style="background:var(--bg-panel); border:1px solid var(--border-line); border-radius:16px; padding:25px; width:100%; max-width:350px; text-align:center; box-shadow: 0 10px 30px rgba(0,0,0,0.5);"><i class="material-icons-round" style="font-size:48px; color:var(--red); margin-bottom:10px;">delete_forever</i><h3 style="color:var(--text-main); margin-top:0; font-size:18px;" id="elegantPromptTitle">Titolo</h3><p style="font-size:13px; color:var(--text-muted); margin-bottom:15px;" id="elegantPromptMsg">Messaggio</p><input type="text" id="elegantPromptInput" style="width:100%; padding:14px; border-radius:10px; border:1px solid var(--border-line); background:var(--bg-body); color:var(--text-main); margin-bottom:25px; outline:none; font-size:14px;" placeholder="Scrivi qui..."><div style="display:flex; gap:10px;"><button id="elegantPromptCancel" style="flex:1; padding:14px; border-radius:10px; background:transparent; border:1px solid var(--border-line); color:var(--text-main); font-weight:bold; cursor:pointer;">ANNULLA</button><button id="elegantPromptOk" style="flex:1; padding:14px; border-radius:10px; background:var(--red); border:none; color:white; font-weight:bold; cursor:pointer;">CONFERMA</button></div></div>`; document.body.appendChild(modal); } document.getElementById('elegantPromptTitle').innerText = title; document.getElementById('elegantPromptMsg').innerText = msg; const input = document.getElementById('elegantPromptInput'); input.value = ''; modal.style.display = 'flex'; input.focus(); document.getElementById('elegantPromptCancel').onclick = () => modal.style.display = 'none'; document.getElementById('elegantPromptOk').onclick = () => { const val = input.value.trim(); if(val === '') { if(typeof showToast === 'function') showToast("Campo obbligatorio."); return; } modal.style.display = 'none'; onConfirm(val); }; }