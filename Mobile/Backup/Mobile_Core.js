/* Mobile_Core.js - Inizializzazione, PWA e Navigazione */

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
    document.getElementById("toastMsg").innerText = msg; 
    t.classList.add("show"); 
    setTimeout(() => t.classList.remove("show"), 3000); 
}

function normalizeFbArray(val) {
    if(!val) return [];
    if(Array.isArray(val)) return val.filter(x => x && x.id);
    return Object.values(val).filter(x => x && x.id);
}

function sanitizePayload(obj) {
    let cleanObj = { ...obj };
    Object.keys(cleanObj).forEach(key => { if (cleanObj[key] === undefined) delete cleanObj[key]; });
    return cleanObj;
}

// Inizializzazione Dati Base
document.addEventListener('DOMContentLoaded', () => {
    const td = new Date();
    document.getElementById("mainDate").value = td.toISOString().split('T')[0];
    document.getElementById("commMonth").value = `${td.getFullYear()}-${String(td.getMonth()+1).padStart(2,'0')}`;
    document.getElementById('mFDateDal').value = ""; document.getElementById('mFDateAl').value = "";
    if(localStorage.getItem('tw_theme') === 'light') document.documentElement.classList.add('light-theme');
});

// Ascoltatori Firebase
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

// Sistema di Routing
let currentView = 'agenda';
function m_switchView(viewName) {
    currentView = viewName;
    document.querySelectorAll('.app-view').forEach(e => e.classList.remove('active'));
    document.querySelectorAll('.mobile-bottom-bar div').forEach(e => e.classList.remove('active'));
    document.getElementById('view-' + viewName).classList.add('active');
    document.getElementById('nav-' + viewName).classList.add('active');

    const title = document.getElementById('mainHeaderTitle');
    const dCtrl = document.getElementById('headerDateCtrl');

    if(viewName === 'agenda') { title.innerText = "Agenda Cabine"; dCtrl.style.display = "flex"; }
    if(viewName === 'lista') { title.innerText = "Lista Completa"; dCtrl.style.display = "none"; }
    if(viewName === 'piscina') { title.innerText = "Piscina e SPA"; dCtrl.style.display = "none"; }
    if(viewName === 'chat') { title.innerText = "Chat Direzione"; dCtrl.style.display = "none"; }
    if(viewName === 'menu') { title.innerText = "Impostazioni"; dCtrl.style.display = "none"; }
    if(viewName === 'cabina') { title.innerText = "Assistente Cabina"; dCtrl.style.display = "none"; document.body.style.background = "#000"; } 
    else { document.body.style.background = "var(--bg-body)"; }
    
    m_renderAll();
}

function m_renderAll() {
    if(currentView === 'agenda' && typeof m_renderAgenda === 'function') m_renderAgenda();
    if(currentView === 'lista' && typeof m_renderLista === 'function') m_renderLista();
    if(currentView === 'menu' && db.settings) { document.getElementById('waToggle').checked = db.settings.waEnabled !== false; }
}

// Service Worker e Installazione App
let deferredPrompt;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; document.getElementById('btn-installa-app').style.display = 'flex'; });
window.installaAppMobile = function() { if (!deferredPrompt) return; deferredPrompt.prompt(); deferredPrompt = null; };

if ('serviceWorker' in navigator) {
    window.addEventListener('load', function() {
        navigator.serviceWorker.register('../sw.js').then(function(registration) {
            console.log('SW registrato:', registration.scope);
        }).catch(function(err) {
            console.log('SW errore:', err);
        });
    });
}