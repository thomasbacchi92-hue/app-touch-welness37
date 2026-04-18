/* Mobile_Lista.js - Logica CRM e Lista Mobile (Versione Stabile Anticrash) */

let searchTimeout = null;
window.mCurrentPage = 1;
const itemsPerPage = 50;

function m_toggleAdvFilters() {
    const box = document.getElementById('mAdvBox');
    box.classList.toggle('open');
    if(!box.classList.contains('open')) {
        document.getElementById('mFDateDal').value = ""; document.getElementById('mFDateAl').value = "";
        document.getElementById('mFStato').value = "all"; document.getElementById('mFOperatore').value = "all";
        m_changePage(0, true);
    }
}

function m_handleTypeChange() {
    const tipo = document.getElementById("mFTipo").value;
    const dettInput = document.getElementById("mFMassaggioSpec");
    if(tipo === 'massaggi') { dettInput.style.display = 'block'; } else { dettInput.style.display = 'none'; dettInput.value = ''; }
    m_changePage(0, true);
}

function m_handlePredictiveSearch() {
    const val = document.getElementById('mSearchPredictive').value.trim();
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => { if(val.length >= 3 || val.length === 0) m_changePage(0, true); }, 300);
}

function populateOperatorsMobile() {
    const opSelect = document.getElementById("mFOperatore");
    if(!opSelect) return;
    const currentSelected = opSelect.value;
    opSelect.innerHTML = '<option value="all">Tutti gli Operatori</option>';
    (db.staff || []).forEach(s => { if(s && s.nome && String(s.nome).trim() !== '') opSelect.innerHTML += `<option value="${s.nome}">${s.nome}</option>`; });
    opSelect.value = currentSelected;
}

function m_getFilteredDataMobile() {
    const query = (document.getElementById("mSearchPredictive").value || "").toLowerCase().trim();
    const fDal = document.getElementById("mFDateDal").value; const fAl = document.getElementById("mFDateAl").value;
    const fTipo = document.getElementById("mFTipo").value; const fOp = document.getElementById("mFOperatore").value;
    const fStato = document.getElementById("mFStato").value; const fDettaglio = document.getElementById("mFMassaggioSpec").value.toLowerCase().trim();

    let all = [];
    try {
        Object.keys(db.app || {}).forEach(d => { let dayApps = normalizeFbArray(db.app[d]); dayApps.forEach(a => all.push({...a, fullDate: d})); });
        all.sort((a,b) => (b.fullDate+" "+b.ora).localeCompare(a.fullDate+" "+a.ora));
    } catch(e) { console.log(e); return []; }

    return all.filter(a => {
        if(query.length >= 3) {
            const matchQuery = (a.cog || '').toLowerCase().includes(query) || (a.cam || '').toString().toLowerCase().includes(query) || (a.op || '').toLowerCase().includes(query) || (a.id || '').toLowerCase().includes(query);
            if(!matchQuery) return false;
        } else { if(fDal && a.fullDate < fDal) return false; if(fAl && a.fullDate > fAl) return false; }
        if (fOp !== 'all' && a.op !== fOp) return false;
        if(fStato === 'eseguito' && !a.eseguito) return false;
        if(fStato === 'pagato' && !a.pagato) return false;
        if(fStato === 'dapagare' && a.pagato) return false;

        const servNome = (a.serv || '').toLowerCase();
        if(fTipo === 'spa' && !servNome.includes('spa') && !servNome.includes('percors')) return false;
        if(fTipo === 'massaggi') {
            if(!servNome.includes('massagg') && !servNome.includes('ritual') && !servNome.includes('lomi') && !servNome.includes('thai')) return false; 
            if(fDettaglio && !servNome.includes(fDettaglio)) return false;
        }
        return true;
    });
}

function m_goToPage(num) { window.mCurrentPage = num; m_renderLista(); document.getElementById('view-lista').scrollTop = 0; }
function m_changePage(dir, reset = false) { if(reset) window.mCurrentPage = 1; else window.mCurrentPage += dir; m_renderLista(); document.getElementById('view-lista').scrollTop = 0; }

function m_renderLista() {
    try {
        populateOperatorsMobile();
        const container = document.getElementById('mTableBody');
        if(!container) return;

        let filtered = m_getFilteredDataMobile();

        if(filtered.length === 0) { 
            container.innerHTML = "<tr><td colspan='9' style='text-align:center; padding:40px; color:var(--text-muted);'>Nessun appuntamento trovato.</td></tr>"; 
            return; 
        }

        const totalPages = Math.ceil(filtered.length / itemsPerPage);
        if(window.mCurrentPage > totalPages) window.mCurrentPage = totalPages;
        if(window.mCurrentPage < 1) window.mCurrentPage = 1;

        const startIdx = (window.mCurrentPage - 1) * itemsPerPage;
        const pageData = filtered.slice(startIdx, startIdx + itemsPerPage);

        container.innerHTML = pageData.map(a => {
            const dFormat = a.fullDate ? a.fullDate.split('-').reverse().join('/') : '-';
            const shortId = (a.id || '').replace("APP", "").substring(0, 6);
            const safeName = (a.cog || 'N.D.').replace(/'/g, "\\'");
            
            return `
            <tr>
                <td class="sticky-col">
                    <b class="client-name" onclick="m_openCustomerProfile(event, '${safeName}')">${a.cog||'N.D.'}</b>
                    <div style="font-size:11px; color:var(--text-muted); margin-top:3px;">${dFormat} - <b>${a.ora||'-'}</b></div>
                    <span class="link-blue" style="font-size:10px; margin-top:3px;" onclick="m_openForm(event, '${a.id}')">#${shortId}</span>
                </td>
                <td style="color:var(--accent); font-weight:bold;">${a.serv||'-'}</td>
                <td>${a.op||'-'}</td>
                <td style="font-weight:900; color:${a.pagato ? 'var(--green)' : '#ef4444'};">${parseFloat(a.price||0).toFixed(2)}€</td>
                <td style="font-weight:bold;">C. ${a.cam||'-'}</td>
                <td style="font-size:11px; color:var(--gold); max-width:150px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${a.note||''}">${a.note||'-'}</td>
                <td style="text-align:center"><input type="checkbox" class="chk-action" onchange="m_toggleField('${a.id}','${a.fullDate}','eseguito')" ${a.eseguito?'checked':''}></td>
                <td style="text-align:center"><input type="checkbox" class="chk-action" onchange="m_toggleField('${a.id}','${a.fullDate}','pagato')" ${a.pagato?'checked':''}></td>
                <td style="text-align:center"><i class="material-icons-round" style="color:var(--red); font-size:18px; cursor:pointer;" onclick="m_delAppFromList('${a.id}','${a.fullDate}')">delete</i></td>
            </tr>`;
        }).join('');

    } catch(err) {
        document.getElementById('mTableBody').innerHTML = "<tr><td colspan='9' style='padding:20px; color:red; text-align:center;'>Errore nel rendering della lista. Controlla il database.</td></tr>";
    }
}

function m_toggleField(id, date, field) {
    firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + sId + '/app/' + date).once('value').then(snap => {
        let apps = normalizeFbArray(snap.val()); const idx = apps.findIndex(x => x.id === id);
        if(idx > -1) { apps[idx][field] = !apps[idx][field]; firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + sId + '/app').child(date).set(apps).then(() => { showToast("Aggiornato!"); m_renderLista(); }); }
    });
}

function m_delAppFromList(id, d) {
    const m = prompt("Motivazione dell'annullamento:"); if(m === null) return;
    firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + sId + '/app/' + d).once('value').then(snap => {
        let apps = normalizeFbArray(snap.val()); const appToDel = apps.find(x => x.id === id); apps = apps.filter(x => x.id !== id);
        firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + sId + '/app').child(d).set(apps).then(() => {
            if(appToDel) { appToDel.deleteReason = m || "Nessuna motivazione"; appToDel.date = d; appToDel.deletedAt = new Date().toLocaleString('it-IT'); firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + sId + '/deleted_apps').push(appToDel); }
            showToast("Eliminato!"); m_renderLista();
        });
    });
}

function m_exportExcel() {
    let filtered = m_getFilteredDataMobile(); if(filtered.length === 0) return showToast("Nessun dato da esportare.");
    let tableHTML = `<table border="1"><thead><tr style="background-color: #f8fafc; font-weight: bold; font-size: 14px;"><th>DATA E ORA</th><th>NOME E COGNOME</th><th>CAMERA</th><th>TRATTAMENTO</th><th>OPERATORE</th><th>PREZZO</th><th>NOTE</th><th>STATO</th></tr></thead><tbody>`;
    filtered.forEach(a => { const dataOra = `${a.fullDate.split('-').reverse().join('/')} ${a.ora}`; let statoArr = []; if(a.eseguito) statoArr.push("Eseguito"); if(a.pagato) statoArr.push("Pagato"); if(statoArr.length===0) statoArr.push("In Attesa"); tableHTML += `<tr><td>${dataOra}</td><td>${a.cog||'-'}</td><td>${a.cam||'-'}</td><td>${a.serv||'-'}</td><td>${a.op||'-'}</td><td>${a.price||0}</td><td>${a.note||'-'}</td><td>${statoArr.join(' e ')}</td></tr>`; });
    tableHTML += `</tbody></table>`; const uri = 'data:application/vnd.ms-excel;base64,'; const template = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="UTF-8"></head><body>{table}</body></html>'; const base64 = function(s) { return window.btoa(unescape(encodeURIComponent(s))) }; const format = function(s, c) { return s.replace(/{(\w+)}/g, function(m, p) { return c[p]; }) }; const link = document.createElement("a"); link.download = `Export_Appuntamenti_Mobile.xls`; link.href = uri + base64(format(template, { worksheet: 'Report', table: tableHTML })); document.body.appendChild(link); link.click(); document.body.removeChild(link);
}

function m_openProfileTab(tabName, event) { document.querySelectorAll('#customerProfileModal .tab-content').forEach(el => el.classList.remove('active')); document.querySelectorAll('#customerProfileModal .tab-btn').forEach(el => el.classList.remove('active')); document.getElementById('tab-' + tabName).classList.add('active'); if(event) event.currentTarget.classList.add('active'); }

function m_openCustomerProfile(e, name) {
    if(e) e.stopPropagation(); if(!name || name === 'N.D.') return;
    let custData = { tel: 'N.D.', dataNascita: 'N.D.', note: '', docs: {} }; let custId = null; const target = globalCustomersList.find(c => c.nome && c.nome.toLowerCase() === name.toLowerCase());
    if(target) { custId = target.id; custData = target; }
    document.getElementById('cp_nome').innerText = name; document.getElementById('cp_tel').innerText = custData.tel || 'N.D.'; document.getElementById('cp_dob').innerText = custData.dataNascita ? custData.dataNascita.split('-').reverse().join('/') : 'N.D.'; document.getElementById('cp_note').value = custData.note || ''; window.currentOpenedCustomerId = custId;
    let history = []; let totalSpent = 0;
    Object.keys(db.app || {}).forEach(d => { let dayApps = normalizeFbArray(db.app[d]); dayApps.forEach(a => { if(a.cog && a.cog.toLowerCase() === name.toLowerCase()) { let price = parseFloat(a.price) || 0; if(a.pagato) totalSpent += price; history.push({ date: d, serv: a.serv||'-', op: a.op||'-', price: price }); } }); });
    document.getElementById('cp_spent').innerText = totalSpent.toFixed(2).replace('.', ',') + ' €'; history.sort((a,b) => b.date.localeCompare(a.date));
    const hBody = document.getElementById('cp_history'); hBody.innerHTML = history.map(h => { return `<tr><td>${h.date.split('-').reverse().join('/')}</td><td>SPA</td><td>${h.serv}<br><span style="font-size:11px;color:var(--text-muted)">Op: ${h.op}</span></td><td style="text-align:right"><b>€ ${h.price.toFixed(2).replace('.',',')}</b></td></tr>`; }).join('');
    if(history.length === 0) hBody.innerHTML = "<tr><td colspan='4' style='text-align:center; padding:20px; color:var(--text-muted)'>Nessun trattamento registrato.</td></tr>";
    const docsTable = document.getElementById('cp_docs_table');
    if(docsTable) { docsTable.innerHTML = ""; if(custData.docs && Object.keys(custData.docs).length > 0) { Object.entries(custData.docs).forEach(([docId, doc]) => { docsTable.innerHTML += `<tr><td>${(doc.dataInserimento||'-').split(',')[0]}</td><td><b>${doc.nomeDoc}</b></td><td style="text-align:right"><a href="${doc.link}" target="_blank" class="btn-save btn-outline" style="background:rgba(16,185,129,0.1); color:var(--green); border-color:var(--green); padding:8px;"><i class="material-icons-round">picture_as_pdf</i></a></td></tr>`; }); } else { docsTable.innerHTML = "<tr><td colspan='3' style='text-align:center; padding:20px; color:var(--text-muted)'>Nessun file associato.</td></tr>"; } }
    document.getElementById('customerProfileModal').style.display = 'flex'; m_openProfileTab('history');
}

function m_saveCustomerNote() { const note = document.getElementById('cp_note').value; if(window.currentOpenedCustomerId) { firebase.database().ref('MASTER_ADMIN_DB/global_customers/' + window.currentOpenedCustomerId).update({ note: note }); showToast("Note aggiornate nel CRM!"); } }