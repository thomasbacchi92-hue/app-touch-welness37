/* Mobile_Core.js - Core Logic (Versione Stabile + Fix Sicurezza e PWA Definitiva) */

if(!localStorage.getItem("tw_token")) window.location.href="../login.html";

const fbConfig = {
    apiKey: "AIzaSyCrDuK7SWHdbzrJR-pNpxmRwGnZgV2Dd2Y",
    authDomain: "touch-welness-massage.firebaseapp.com",
    databaseURL: "https://touch-welness-massage-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "touch-welness-massage",
    storageBucket: "touch-welness-massage.firebasestorage.app"
};

if (!firebase.apps.length) firebase.initializeApp(fbConfig);

const sId = localStorage.getItem("tw_structure_id");
const uNick = localStorage.getItem("tw_user");
let db = { app: {}, requests: {}, settings: {}, staff: [], servizi: [] };
let uKey = null; let uData = null;
let globalCustomersList = [];
window.currentOpenedCustomerId = null;

function showToast(msg) { 
    const t = document.getElementById("toastBlue"); 
    if(!t) return;
    document.getElementById("toastMsg").innerText = msg; 
    t.classList.add("show"); 
    setTimeout(() => t.classList.remove("show"), 3000); 
}

function normalizeFbArray(val) {
    if(!val) return [];
    if(typeof val !== 'object') return [];
    if(Array.isArray(val)) {
        return val.filter(x => x && typeof x === 'object');
    }
    return Object.keys(val).map(key => {
        let obj = val[key];
        if (obj && typeof obj === 'object') {
            if (!obj.id) obj.id = key; 
            return obj;
        }
        return null;
    }).filter(x => x !== null);
}

function sanitizePayload(obj) {
    let cleanObj = { ...obj };
    Object.keys(cleanObj).forEach(key => { if (cleanObj[key] === undefined) delete cleanObj[key]; });
    return cleanObj;
}

document.addEventListener('DOMContentLoaded', () => {
    const td = new Date();
    const mDate = document.getElementById("mainDate");
    if(mDate) mDate.value = td.toISOString().split('T')[0];
    
    const cMonth = document.getElementById("commMonth");
    if(cMonth) cMonth.value = `${td.getFullYear()}-${String(td.getMonth()+1).padStart(2,'0')}`;
    
    const fd = document.getElementById('mFDateDal'); if(fd) fd.value = "";
    const fa = document.getElementById('mFDateAl'); if(fa) fa.value = "";
    
    if(localStorage.getItem('tw_theme') === 'light') document.documentElement.classList.add('light-theme');

    const chatFrame = document.getElementById('iframeChat');
    if(chatFrame) {
        chatFrame.onload = function() {
            try {
                const style = document.createElement('style');
                style.innerHTML = `div[onclick*="loadArchive"], #nav-archive { display: none !important; }`;
                this.contentWindow.document.head.appendChild(style);
            } catch(e) { console.log("Iframe load protected"); }
        };
    }
});

firebase.database().ref('MASTER_ADMIN_DB/global_customers').on('value', snap => {
    globalCustomersList = Object.entries(snap.val() || {}).map(([k, v]) => ({ id: k, ...v }));
});

firebase.database().ref('MASTER_ADMIN_DB/structures_data/' + sId).on('value', snap => {
    const val = snap.val() || {};
    db.app = val.app || {}; 
    db.requests = val.requests || {}; 
    db.settings = val.settings || {};
    db.staff = normalizeFbArray(val.staff);
    db.servizi = normalizeFbArray(val.servizi);
    m_renderAll(); 
});

firebase.database().ref('MASTER_ADMIN_DB/users').on('value', snap => {
    const users = snap.val() || {};
    for(let key in users) { if(users[key].nick === uNick) { uKey = key; uData = users[key]; break; } }
    if(typeof m_renderProfilo === 'function') m_renderProfilo(); 
    if(typeof m_calcCommissions === 'function') m_calcCommissions();
});

let currentView = 'agenda';
function m_switchView(viewName) {
    currentView = viewName;
    document.querySelectorAll('.app-view').forEach(e => e.classList.remove('active'));
    document.querySelectorAll('.mobile-bottom-bar div').forEach(e => e.classList.remove('active'));
    
    const targetView = document.getElementById('view-' + viewName);
    if(targetView) targetView.classList.add('active');
    
    const targetNav = document.getElementById('nav-' + viewName);
    if(targetNav) targetNav.classList.add('active');

    const title = document.getElementById('mainHeaderTitle');
    const dCtrl = document.getElementById('headerDateCtrl');

    if(viewName === 'agenda') { if(title) title.innerText = "Agenda Cabine"; if(dCtrl) dCtrl.style.display = "flex"; }
    if(viewName === 'lista') { if(title) title.innerText = "Lista Completa"; if(dCtrl) dCtrl.style.display = "none"; }
    if(viewName === 'piscina') { if(title) title.innerText = "Piscina e SPA"; if(dCtrl) dCtrl.style.display = "none"; }
    if(viewName === 'chat') { if(title) title.innerText = "Chat Direzione"; if(dCtrl) dCtrl.style.display = "none"; }
    if(viewName === 'menu') { if(title) title.innerText = "Impostazioni"; if(dCtrl) dCtrl.style.display = "none"; }
    if(viewName === 'cabina') { 
        if(title) title.innerText = "Assistente Cabina"; 
        if(dCtrl) dCtrl.style.display = "none"; 
        document.body.style.background = "#000"; 
        if(typeof m_renderMyClients === 'function' && document.getElementById('tab-btn-cliente') && document.getElementById('tab-btn-cliente').classList.contains('active')) m_renderMyClients();
    } 
    else { document.body.style.background = "var(--bg-body)"; }
    
    m_renderAll();
}

function m_renderAll() {
    if(currentView === 'agenda' && typeof m_renderAgenda === 'function') m_renderAgenda();
    if(currentView === 'lista' && typeof m_renderLista === 'function') m_renderLista();
    if(currentView === 'menu' && db.settings) { 
        const waToggle = document.getElementById('waToggle');
        if(waToggle) waToggle.checked = db.settings.waEnabled !== false; 
    }
}

// ---------------------------------------------------------
// NUOVA GESTIONE PWA E INSTALLAZIONE (Risoluzione Definitiva)
// ---------------------------------------------------------

window.tw_deferredPrompt = null;

// Salva l'evento nativo di Android quando il browser è pronto per installare
window.addEventListener('beforeinstallprompt', (e) => { 
    e.preventDefault(); 
    window.tw_deferredPrompt = e; 
    console.log("PWA Install Prompt Ready");
});

// Funzione Globale chiamata dal tasto nell'HTML
window.m_triggerInstall = function() {
    if (window.tw_deferredPrompt) {
        // Se è Android / Chrome e l'evento è pronto: mostra il prompt nativo
        window.tw_deferredPrompt.prompt();
        window.tw_deferredPrompt.userChoice.then((choiceResult) => {
            if (choiceResult.outcome === 'accepted') { console.log('App installata con successo'); }
            window.tw_deferredPrompt = null;
        });
    } else {
        // Fallback: se è iPhone o se è già installata/bloccata dal browser
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
        if(isIOS) {
            alert("📱 UTENTE iPHONE / APPLE:\n\nPer installare l'App sulla tua Home:\n1. Tocca l'icona 'Condividi' (il quadrato con la freccia verso l'alto) in basso nello schermo.\n2. Scorri in giù e tocca 'Aggiungi alla schermata Home'.");
        } else {
            alert("L'App è già installata oppure il tuo browser blocca l'installazione automatica.\n\nPuoi forzarla aprendo il menu del browser (i 3 puntini in alto a destra) e selezionando 'Aggiungi a schermata Home' o 'Installa App'.");
        }
    }
};

if ('serviceWorker' in navigator) {
    window.addEventListener('load', function() {
        navigator.serviceWorker.register('../sw.js').then(function(reg) {
            console.log('SW registrato con successo');
        }).catch(function(err) {
            console.log('SW errore:', err);
        });
    });
}

function m_logout() {
    localStorage.removeItem("tw_token");
    window.location.href="../login.html";
}