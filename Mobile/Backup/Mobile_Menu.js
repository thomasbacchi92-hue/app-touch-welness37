/* Mobile_Menu.js - Impostazioni e Statistiche Operatore */

function m_renderProfilo() {
    if(!uData) return;
    document.getElementById("prof_name").innerText = `${uData.name || ''} ${uData.surname || ''}`;
    document.getElementById("prof_nick").innerText = uData.nick || '';
}

function m_calcCommissions() {
    if(!uData) return;
    const period = document.getElementById("commMonth").value; 
    const comm = uData.commissions || {};
    const fisso = parseFloat(comm.fisso) || 0; const ivaPerc = parseFloat(comm.iva) || 0;
    const pMas = parseFloat(comm.op_massaggi) || 0; const pSpa = parseFloat(comm.op_spa) || 0;
    
    let tMas = 0, tSpa = 0;
    
    Object.keys(db.app).forEach(dateStr => {
        if(dateStr.startsWith(period)) {
            let dayApps = normalizeFbArray(db.app[dateStr]);
            dayApps.forEach(a => {
                if(a.eseguito && a.pagato && (a.op === uData.nick || a.op === uData.name)) {
                    let lordo = parseFloat(a.price) || parseFloat(a.prezzo) || 0;
                    let netto = lordo / (1 + (ivaPerc / 100));
                    let sName = (a.serv || "").toLowerCase();
                    if(sName.includes('spa') || sName.includes('percors')) {
                        tSpa += netto * (pSpa/100); 
                    } else {
                        tMas += netto * (pMas/100);
                    }
                }
            });
        }
    });
    
    document.getElementById('valFisso').innerText = fisso.toFixed(2) + " €"; 
    document.getElementById('valMassaggi').innerText = tMas.toFixed(2) + " €";
    document.getElementById('valSpa').innerText = tSpa.toFixed(2) + " €"; 
    document.getElementById('valTotale').innerText = (fisso + tMas + tSpa).toFixed(2) + " €";
}

function m_toggleWA() { 
    firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + sId + '/settings').update({
        waEnabled: document.getElementById('waToggle').checked
    }); 
}

function m_setTheme(t) { 
    localStorage.setItem('tw_theme', t); 
    if(t === 'light') {
        document.documentElement.classList.add('light-theme'); 
    } else {
        document.documentElement.classList.remove('light-theme'); 
    }
    if(typeof showToast === 'function') showToast("Tema Aggiornato"); 
}

function m_logout() { 
    localStorage.clear(); 
    window.location.href="../login.html"; 
}