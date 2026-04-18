// ============================================================================
// TOUCH WELNESS - MASTER UPDATER ENGINE v1.0
// MOTORE DI PATCHING SIMULTANEO CON TOLLERANZA ERRORI ZERO
// ============================================================================
const fs = require('fs');
const path = require('path');

// ============================================================================
// 1. IL MANIFESTO DELLA PATCH (LE TUE ISTRUZIONI)
// Qui definiamo esattamente DOVE andare, COSA cercare e COSA inserire/modificare.
// ============================================================================
const PATCH_MANIFEST = {
    patchName: "Aggiornamento_Core_Persistenza_e_UI",
    files: [
        {
            filename: "System.js",
            operations: [
                {
                    // ESEMPIO DI MODIFICA (PUNTO 1: Aggiunta nuova funzione UI)
                    type: "INSERT_BEFORE",
                    target: "window.sysSaveRequest = function() {",
                    payload: `// ======= AUTOMAZIONE UI & FEEDBACK =======\nwindow.sysClosePanelAndNotify = function(msg) {\n    const panel = document.getElementById('editPanel');\n    if(panel) panel.classList.remove('open');\n    if(typeof showToast === 'function') showToast(msg || "Operazione completata");\n};\n\n`
                },
                {
                    // ESEMPIO DI SOSTITUZIONE (PUNTO 2: Fix Persistenza sysSaveRequest)
                    type: "REPLACE",
                    target: `reqRef.update(updateData).then(() => {
        window.sysAuditLog('UPDATE_INFO', \`Modifica dati cliente: \${name} \${cog} (Cam: \${cam})\`, id);
        closeSidebar(null, true);
        showToast("Dati salvati");
    });`,
                    payload: `reqRef.update(updateData).then(() => {
        // Aggiornamento Sincrono nell'Agenda
        return firebase.database().ref(\`MASTER_ADMIN_DB/structures_data/\${window.twStructId}/app/\${date}\`).once('value');
    }).then(snap => {
        let apps = snap.val() || [];
        const idx = apps.findIndex(a => a && a.id === id);
        if(idx !== -1) {
            apps[idx].name = name; apps[idx].cog = cog; apps[idx].cam = cam;
            return firebase.database().ref(\`MASTER_ADMIN_DB/structures_data/\${window.twStructId}/app/\${date}\`).set(apps);
        }
    }).then(() => {
        window.sysClosePanelAndNotify("Appuntamento salvato in Agenda e DB");
    });`
                }
            ]
        }
        // Puoi aggiungere infiniti file qui sotto (es: { filename: "index.html", operations: [...] })
    ]
};

// ============================================================================
// 2. IL MOTORE LOGICO (NON MODIFICARE SOTTO QUESTA LINEA)
// ============================================================================
const logPath = path.join(__dirname, `Update_Report_${Date.now()}.log`);
let reportContent = `🚀 AVVIO PATCH: ${PATCH_MANIFEST.patchName} - ${new Date().toLocaleString('it-IT')}\n======================================================\n`;

function log(msg, isError = false) {
    const icon = isError ? "❌ ERROR:" : "✅ SUCCESS:";
    const out = `[${new Date().toLocaleTimeString()}] ${icon} ${msg}`;
    console.log(isError ? `\x1b[31m${out}\x1b[0m` : `\x1b[32m${out}\x1b[0m`);
    reportContent += out + "\n";
    fs.writeFileSync(logPath, reportContent);
}

function normalizeString(str) {
    return str.replace(/\r\n/g, '\n').trim();
}

function countOccurrences(mainString, subString) {
    return mainString.split(subString).length - 1;
}

console.log(`\n\x1b[36m=== INIZIALIZZAZIONE TOUCH UPDATER ===\x1b[0m\n`);

PATCH_MANIFEST.files.forEach(fileConfig => {
    const filePath = path.join(__dirname, fileConfig.filename);
    
    // Controllo 1: Esistenza File
    if (!fs.existsSync(filePath)) {
        return log(`File non trovato: ${fileConfig.filename} -> IGNORATO`, true);
    }

    let fileContent = fs.readFileSync(filePath, 'utf8');
    let originalContent = fileContent;
    const normalizedContent = fileContent.replace(/\r\n/g, '\n');
    let isFileValid = true;

    log(`Inizio scansione di: ${fileConfig.filename}`);

    // Processa ogni istruzione di modifica
    fileConfig.operations.forEach((op, index) => {
        if (!isFileValid) return; // Se c'è già un errore, skippa le altre operazioni

        const targetNorm = normalizeString(op.target);
        const payloadNorm = normalizeString(op.payload);
        
        // Controllo 2: Idempotenza (Se il payload c'è già, la patch è già stata applicata)
        if (normalizeString(fileContent).includes(payloadNorm)) {
            log(`  -> Op #${index+1} (${op.type}): Già applicata in precedenza. Skip.`);
            return;
        }

        // Controllo 3: Univocità del Target
        const occurrences = countOccurrences(normalizedContent, targetNorm);
        if (occurrences === 0) {
            log(`  -> Op #${index+1} FALLITA: Stringa target non trovata.\n[TARGET CERCATO]:\n${op.target}`, true);
            isFileValid = false;
            return;
        }
        if (occurrences > 1) {
            log(`  -> Op #${index+1} FALLITA: Trovati ${occurrences} cloni della stringa target. Rischio corruzione!`, true);
            isFileValid = false;
            return;
        }

        // Esecuzione Sicura in Memoria
        if (op.type === "REPLACE") {
            fileContent = fileContent.replace(op.target, op.payload);
        } else if (op.type === "INSERT_BEFORE") {
            fileContent = fileContent.replace(op.target, op.payload + "\n" + op.target);
        } else if (op.type === "INSERT_AFTER") {
            fileContent = fileContent.replace(op.target, op.target + "\n" + op.payload);
        } else if (op.type === "DELETE") {
            fileContent = fileContent.replace(op.target, "");
        }
        
        log(`  -> Op #${index+1} (${op.type}): Validata e Simulata con successo.`);
    });

    // Controllo 4: Scrittura Atomica e Backup
    if (isFileValid) {
        if (fileContent !== originalContent) {
            const backupPath = `${filePath}.bak`;
            try {
                fs.copyFileSync(filePath, backupPath); // Crea Backup
                fs.writeFileSync(filePath, fileContent, 'utf8'); // Salva Modifiche
                log(`[FILE SALVATO] ${fileConfig.filename} aggiornato. Backup creato (.bak).`);
            } catch (err) {
                log(`[ERRORE DI SCRITTURA SISTEMA] ${err.message}`, true);
            }
        } else {
            log(`[NESSUNA AZIONE] ${fileConfig.filename} non richiedeva modifiche.`);
        }
    } else {
        log(`[FILE BLOCCATO] Le modifiche su ${fileConfig.filename} sono state annullate per prevenire errori.`, true);
    }
});

console.log(`\n\x1b[36m=== PROCESSO TERMINATO. Leggi il log: ${path.basename(logPath)} ===\x1b[0m\n`);