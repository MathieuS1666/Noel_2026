/**
 * NOËL 2026 JARGEAU - LOGIQUE FRONTEND
 */
//===============================================
// -------- 1/ Configuration et État Initial ----
//===============================================

// URL de l'API (Google Script lié au Sheet Noël 2026) et Date de l'événement (26 déc. 2026)
const API_URL = "https://script.google.com/macros/s/AKfycbzA2xJuXWnvIWTkcqus7jF7bmHpbc2hovs49OKn2QKncgV6RiB9Nd9HQPKyp8z8pb75/exec";
const DATE_NOEL = new Date("2026-12-26T18:00:00");

// Variables de stockage
let plats = [];
let commentaires = [];
let listeParticipants = [];
let idEnEditionModale = null;
let platEnEditionModale = null;

// Identifiant unique du navigateur (clé dédiée à Noël 2026 pour ne pas mélanger avec la cousinade)
let browserId = localStorage.getItem('noel_2026_id') || ('user_' + Math.random().toString(36).substr(2, 9));
localStorage.setItem('noel_2026_id', browserId);

//===============================================
// 2/ ------ Initialisation (Le lancement) ------
//===============================================

window.onload = () => {
    chargerDonnees();
    mettreAJourCompteARebours();
    setInterval(mettreAJourCompteARebours, 60000);
};

//===============================================
// --- 3/ Fonctions de Communication (API) ------
//===============================================

async function chargerDonnees() {
    try {
        const [resPlats, resComs, resParts] = await Promise.all([
            fetch(`${API_URL}?action=getPlats&t=${Date.now()}`),
            fetch(`${API_URL}?action=getCommentaires&t=${Date.now()}`),
            fetch(`${API_URL}?action=getParticipants&t=${Date.now()}`)
        ]);

        plats = await resPlats.json();
        commentaires = await resComs.json();
        listeParticipants = await resParts.json();

        renderAll();
    } catch (e) {
        console.error("Erreur chargement:", e);
    }
}

async function envoyerDonnees(data) {
    return await fetch(API_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(data)
    });
    return { ok: true };
}

//===============================================
// --- 4/ LOGIQUE D'AFFICHAGE (LE RENDU) --------
//===============================================

function renderAll() {
    afficherPlats();
    afficherLivreDor();
    calculerStatsGlobales();
    verifierSiDejaInscrit();
    afficherAllergies();
}

function estVrai(val) {
    return (val === true || String(val).toUpperCase() === "TRUE" || String(val).toLowerCase() === "oui");
}

// FONCTION DE CALCUL ET D'AFFICHAGE DES STATS
function calculerStatsGlobales() {
    let stats = {
        soir: 0,
        midi: 0,
        jargeau: 0,
        totalParts: 0,
        apero: 0,
        entree: 0,
        platPrincipal: 0,
        dessert: 0
    };

    // A. CALCUL DES STATS DE PRÉSENCE & COUCHAGE
    listeParticipants.forEach(p => {
        const nb = parseFloat(p.convives || 0);
        if (estVrai(p.soir)) stats.soir += nb;
        if (estVrai(p.midi)) stats.midi += nb;
        if (estVrai(p.jargeau)) stats.jargeau += nb;
    });

    // B. CALCUL DES PLATS APPORTÉS
    plats.forEach(p => {
        if (p.plat && p.plat !== "null" && p.plat !== "") {
            const nbParts = parseFloat(p.parts || 0);
            stats.totalParts += nbParts;
            if (stats.hasOwnProperty(p.categorie)) stats[p.categorie] += nbParts;
        }
    });

    // Mise à jour du bandeau en haut
    const updateText = (id, val) => {
        if (document.getElementById(id)) document.getElementById(id).innerText = val;
    };
    updateText('stat-soir', stats.soir);
    updateText('stat-midi', stats.midi);
    updateText('stat-jargeau', stats.jargeau);
    updateText('stat-total', stats.totalParts);
    updateText('stat-apero', stats.apero);
    updateText('stat-entrees', stats.entree);
    updateText('stat-plats', stats.platPrincipal);
    updateText('stat-desserts', stats.dessert);

    // C. AFFICHAGE DE LA LISTE DES PRÉSENTS (Badges)
    const listeElem = document.getElementById('listePresents');
    if (listeElem) {
        listeElem.innerHTML = listeParticipants.map(p => {
            let labels = [];
            const nbConvives = p.convives || 0;
            if (estVrai(p.soir)) labels.push("🌙 Soir (26)");
            if (estVrai(p.midi)) labels.push("☀️ Midi (27)");
            if (estVrai(p.jargeau)) labels.push("🛏️ Jargeau");

            return `
                <div class="badge-present" style="background:white; padding:10px; border-radius:8px; margin:5px; display:inline-block; border:1px solid #d4af37; min-width:140px;">
                    <strong>${p.nom || "Inconnu"}</strong> : ${nbConvives}<br>
                    <small>${labels.length > 0 ? labels.join(' / ') : 'Non précisé'}</small>
                    ${p.ownerId === browserId ? `<button onclick="ouvrirModifConvivesDepuisPart('${p.ownerId}')" class="btn-edit-small">✏️</button>` : ''}
                </div>`;
        }).join('');
    }
}

// FONCTION D'AFFICHAGE DES PLATS
function afficherPlats() {
    const cats = [
        ['aperoListe', 'apero', '🍹'],
        ['entreeListe', 'entree', '🥗'],
        ['platListe', 'platPrincipal', '🥘'],
        ['dessertListe', 'dessert', '🍰'],
        ['autreListe', 'autre', '📦']
    ];

    cats.forEach(([elemId, key, icon]) => {
        const list = plats.filter(p =>
            p.categorie === key &&
            p.plat &&
            p.plat !== "null" &&
            p.plat !== ""
        );

        const totalCat = list.reduce((s, p) => s + (parseFloat(p.parts) || 0), 0);
        const badge = document.getElementById(`total-${key}`);
        if (badge) {
            badge.innerText = totalCat;
            badge.style.display = totalCat > 0 ? "inline" : "none";
        }

        document.getElementById(elemId).innerHTML = list.map(p => `
            <div class="plat-item" style="border-left-color: var(--${key})">
                <span>${icon} <strong>${p.nom}</strong><br>${p.plat} (${p.parts}p)</span>
                ${p.ownerId === browserId ? `
                    <div style="display:flex; gap:5px;">
                        <button onclick="ouvrirModifPlat(${p.id})" class="btn-action">✏️</button>
                        <button onclick="supprimerPlat(${p.id})" class="btn-action">🗑️</button>
                    </div>` : ''}
            </div>`).join('') || '<div style="color:gray; font-size:0.8em; padding:5px;">Rien pour le moment</div>';
    });
}

//===============================================
// --- 5/ GESTION DES ACTIONS UTILISATEURS ------
//===============================================

async function ajouterParticipant() {
    const btn = document.getElementById('btnInscrire');
    const nom = document.getElementById('nomPersonne').value.trim();
    let convivesInput = document.getElementById('nbConvives').value.replace(',', '.');
    const convives = parseFloat(convivesInput);
    const soir = document.getElementById('checkSoir').checked;
    const midi = document.getElementById('checkMidi').checked;
    const jargeau = document.getElementById('checkJargeau').checked;
    const allergies = document.getElementById('allergieSaisieSeule') ? document.getElementById('allergieSaisieSeule').value.trim() : "";

    if (!nom) {
        alert("Veuillez saisir votre prénom.");
        return;
    }
    if (isNaN(convives) || convives <= 0) {
        alert("Veuillez indiquer combien de personnes seront présentes (ex: 1 ou 2).");
        return;
    }
    if (!soir && !midi && !jargeau) {
        alert("Veuillez cocher au moins une option (Soir, Midi ou Dort à Jargeau) pour confirmer votre présence.");
        return;
    }

    const fields = {
        action: "insert",
        browserId: browserId,
        nom: nom,
        convives: convives,
        midi: midi,
        soir: soir,
        jargeau: jargeau,
        plat: "null",
        parts: 0,
        categorie: "autre",
        allergies: allergies
    };

    btn.disabled = true;
    btn.innerText = "Inscription en cours...";

    try {
        const response = await envoyerDonnees(fields);
        if (response.ok) {
            await chargerDonnees();
            alert("Votre inscription a bien été enregistrée !");
        }
    } catch (e) {
        alert("Erreur de connexion lors de l'inscription.");
    } finally {
        btn.disabled = false;
        btn.innerText = "Valider ma présence";
    }
}

function ouvrirModifConvivesDepuisPart(oId) {
    const p = listeParticipants.find(x => x.ownerId === oId);
    if (!p) return;

    platEnEditionModale = p;
    document.getElementById('titreModalConvives').innerText = p.nom;
    document.getElementById('editNbConvives').value = p.convives;
    document.getElementById('editCheckSoir').checked = estVrai(p.soir);
    document.getElementById('editCheckMidi').checked = estVrai(p.midi);
    document.getElementById('editCheckJargeau').checked = estVrai(p.jargeau);
    document.getElementById('modalConvives').style.display = "block";
}

// FONCTION AJOUT DE PLATS
async function ajouterPlat() {
    const btn = document.getElementById('btnAjouter');
    const nom = document.getElementById('nomPersonne').value.trim();
    const platNom = document.getElementById('nouveauPlat').value.trim();
    const parts = parseInt(document.getElementById('nombreParts').value, 10) || 0;

    if (!nom) return alert("Veuillez d'abord saisir votre prénom.");
    if (!platNom) return alert("Quel plat souhaitez-vous apporter ?");

    const inscrit = listeParticipants.find(p => String(p.ownerId).trim() === String(browserId).trim());

    const fields = {
        action: "insert",
        browserId: browserId,
        nom: nom,
        plat: platNom,
        parts: parts,
        categorie: document.querySelector('input[name="categoriePlat"]:checked').value,
        convives: inscrit ? inscrit.convives : (document.getElementById('nbConvives').value || 0),
        midi: inscrit ? estVrai(inscrit.midi) : document.getElementById('checkMidi').checked,
        soir: inscrit ? estVrai(inscrit.soir) : document.getElementById('checkSoir').checked,
        jargeau: inscrit ? estVrai(inscrit.jargeau) : document.getElementById('checkJargeau').checked,
        allergies: document.getElementById('allergieSaisieSeule') ? document.getElementById('allergieSaisieSeule').value.trim() : ""
    };

    btn.disabled = true;
    const texteOriginal = btn.innerText;
    btn.innerText = "Ajout en cours...";

    try {
        const response = await envoyerDonnees(fields);
        if (response.ok) {
            annulerEdition();
            await chargerDonnees();
            alert("Votre plat a bien été ajouté !");
        }
    } catch (e) {
        alert("Erreur lors de l'ajout du plat");
    } finally {
        btn.disabled = false;
        btn.innerText = texteOriginal;
    }
}

async function validerModifConvives() {
    const data = {
        action: "update",
        rowId: platEnEditionModale.id,
        browserId: browserId,
        nom: platEnEditionModale.nom,
        convives: document.getElementById('editNbConvives').value,
        soir: document.getElementById('editCheckSoir').checked,
        midi: document.getElementById('editCheckMidi').checked,
        jargeau: document.getElementById('editCheckJargeau').checked,
        plat: platEnEditionModale.plat || "null",
        parts: platEnEditionModale.parts || 0,
        categorie: platEnEditionModale.categorie || "autre",
        allergies: platEnEditionModale.allergies || ""
    };
    document.getElementById('modalConvives').style.display = "none";
    await envoyerDonnees(data);
    await chargerDonnees();
}

// FONCTION MODIFIER UN PLAT (ouvre la modale)
function ouvrirModifPlat(id) {
    const p = plats.find(x => x.id === id);
    if (!p) return;

    idEnEditionModale = id;
    document.getElementById('editPlatNom').value = p.plat;
    document.getElementById('editPlatParts').value = p.parts;
    document.getElementById('editPlatCat').value = p.categorie;
    document.getElementById('modalEdition').style.display = "block";
}

// VALIDATION DE LA MODIF DE PLAT
async function validerModifModale() {
    const btn = document.querySelector('#modalEdition button[onclick="validerModifModale()"]');
    const pOriginal = plats.find(x => x.id === idEnEditionModale);
    const nouveauNomPlat = document.getElementById('editPlatNom').value.trim();
    const nouvellesParts = parseInt(document.getElementById('editPlatParts').value, 10);

    if (!nouveauNomPlat) {
        alert("Le nom du plat ne peut pas être vide.");
        return;
    }
    if (isNaN(nouvellesParts) || nouvellesParts <= 0) {
        alert("Veuillez indiquer un nombre de parts.");
        return;
    }

    const data = {
        action: "update",
        rowId: idEnEditionModale,
        browserId: browserId,
        nom: pOriginal.nom,
        convives: pOriginal.convives,
        midi: pOriginal.midi,
        soir: pOriginal.soir,
        jargeau: pOriginal.jargeau,
        plat: nouveauNomPlat,
        parts: nouvellesParts,
        categorie: document.getElementById('editPlatCat').value,
        allergies: pOriginal.allergies
    };

    if (btn) {
        btn.disabled = true;
        btn.innerText = "Mise à jour...";
    }

    try {
        const response = await envoyerDonnees(data);
        if (response.ok) {
            fermerModale();
            await chargerDonnees();
            alert("Modification enregistrée !");
        }
    } catch (e) {
        alert("Erreur lors de la modification.");
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerText = "Enregistrer";
        }
    }
}

// FONCTION SUPPRIMER PLAT
async function supprimerPlat(id) {
    if (!confirm("Supprimer ce plat ?")) return;
    await fetch(API_URL, {
        method: 'POST',
        body: JSON.stringify({ action: "delete", rowId: id, browserId: browserId })
    });
    await chargerDonnees();
}

//=========================================================
// --- 6/ MODULES SPÉCIALISÉS (ALLERGIES & LIVRE D'OR) ----
//=========================================================

// A. LIVRE D'OR
async function ajouterCommentaireDirect() {
    const com = document.getElementById('commentaireSaisieSeule').value.trim();
    const nom = document.getElementById('nomPersonne').value.trim();
    if (!nom) return alert("Indiquez votre prénom en haut de page !");
    if (!com) return alert("Le message est vide...");

    const btn = document.getElementById('btnCom');
    const texteOriginal = btn.innerText;

    btn.disabled = true;
    btn.innerText = "Envoi...";

    try {
        await envoyerDonnees({
            action: "insertCommentaire",
            nom,
            commentaire: com,
            browserId: browserId
        });
        document.getElementById('commentaireSaisieSeule').value = "";
        await chargerDonnees();
    } catch (e) {
        alert("Erreur lors de l'envoi");
    } finally {
        btn.disabled = false;
        btn.innerText = texteOriginal;
    }
}

function afficherLivreDor() {
    const container = document.getElementById('livreDor');
    if (!container) return;
    container.innerHTML = commentaires.map(m => `
        <div class="com-card"
        style="background:rgba(255,253,240,0.85);
        padding:15px; border-radius:10px;
        margin-bottom:10px;
        position:relative;">
            <p style="font-style:italic;">"${m.commentaire}"</p>
            <p style="text-align:right; font-weight:bold; margin-bottom:0;">— ${m.nom}</p>

            ${m.ownerId === browserId ? `
                <button onclick="ouvrirModifCom('${m.messageId}')"
                        style="position:absolute; top:5px; right:5px; width:auto; background:none; color:gray; font-size:0.8em; padding:5px;">
                    ✏️
                </button>` : ''}
        </div>`).reverse().join('');
}

function ouvrirModifCom(messageId) {
    const com = commentaires.find(c => c.messageId === messageId);
    if (!com) return;

    idEnEditionModale = messageId;
    document.getElementById('editCom').value = com.commentaire;
    document.getElementById('modalLivreDor').style.display = "block";
}

async function validerModifCom() {
    const nouveauTexte = document.getElementById('editCom').value.trim();
    if (!nouveauTexte) return alert("Le message ne peut pas être vide.");

    const btn = document.querySelector("#modalLivreDor button");
    const texteOriginal = btn.innerText;

    btn.disabled = true;
    btn.innerText = "Mise à jour...";

    const data = {
        action: "updateCommentaire",
        messageId: idEnEditionModale,
        browserId: browserId,
        commentaire: nouveauTexte
    };

    try {
        const response = await envoyerDonnees(data);
        if (response.ok) {
            fermerModaleLivreDor();
            await chargerDonnees();
            alert("Modification enregistrée !");
        }
    } catch (e) {
        alert("Erreur lors de la modification");
    } finally {
        btn.disabled = false;
        btn.innerText = texteOriginal;
    }
}

function fermerModaleLivreDor() {
    document.getElementById('modalLivreDor').style.display = "none";
}

// B. ALLERGIES ET RÉGIMES ALIMENTAIRES
async function mettreAJourAllergies() {
    const allergie = document.getElementById('allergieSaisieSeule').value.trim();
    const nom = document.getElementById('nomPersonne').value.trim();

    if (!nom) return alert("Veuillez d'abord saisir votre prénom en haut.");

    const btn = document.getElementById('btnAllergie');
    btn.disabled = true;
    btn.innerText = "Mise à jour...";

    try {
        const response = await envoyerDonnees({
            action: "updateAllergies",
            browserId,
            allergies: allergie
        });
        if (response.ok) {
            alert("Vos préférences alimentaires ont été mises à jour !");
            await chargerDonnees();
        }
    } catch (e) {
        alert("Erreur lors de la mise à jour.");
    } finally {
        btn.disabled = false;
        btn.innerText = "Enregistrer mes préférences";
    }
}

function afficherAllergies() {
    const conteneur = document.getElementById('allergieListe');
    const badgeTotal = document.getElementById('total-allergies');

    const avecAllergies = listeParticipants.filter(p => p.allergies && p.allergies.trim() !== "");

    if (badgeTotal) badgeTotal.innerText = avecAllergies.length;

    if (avecAllergies.length === 0) {
        conteneur.innerHTML = '<p style="color:gray; font-size:0.8em; font-style:italic; padding:10px;">Aucune allergie signalée.</p>';
        return;
    }

    conteneur.innerHTML = avecAllergies.map(p => `
        <div class="plat-item" 
        style="border-left: 4px solid #8b1e24;
        background: rgba(139, 30, 36, 0.12);
        margin-bottom: 8px;
        padding: 10px;
        display: flex;
        flex-direction: column;
        align-items: flex-start;">
            <div style="font-weight: bold; color: #8b1e24; font-size: 1.0em;">${p.nom}</div>
            <div style="font-size: 1.0em; color: #333;">🚫 ${p.allergies}</div>
        </div>
    `).join('');
}

//===============================================
// --- 7/ ADMINISTRATION ET UTILITAIRES ---------
//===============================================

function fermerModale() {
    document.getElementById('modalEdition').style.display = "none";
}

function fermerModaleConvives() {
    document.getElementById('modalConvives').style.display = "none";
}

function annulerEdition() {
    document.getElementById('nouveauPlat').value = "";
    document.getElementById('nombreParts').value = "";
}

function mettreAJourCompteARebours() {
    const diff = DATE_NOEL - new Date();
    const jours = Math.ceil(diff / (1000 * 60 * 60 * 24));
    if (document.getElementById("countdown")) {
        document.getElementById("countdown").innerText = diff > 0
            ? `🎄 J-${jours} avant Noël à Jargeau ! 🎅`
            : "🎄 Joyeux Noël à Jargeau ! 🎁";
    }
}

function verifierSiDejaInscrit() {
    const inscrit = listeParticipants.find(p => String(p.ownerId).trim() === String(browserId).trim());
    const boxConvives = document.getElementById('boxConvives');
    const msgOk = document.getElementById('msgConvivesOk');
    const inputNom = document.getElementById('nomPersonne');

    if (inscrit) {
        if (boxConvives) boxConvives.style.display = "none";
        if (msgOk) msgOk.style.display = "block";
        inputNom.value = inscrit.nom;
        inputNom.readOnly = true;
        inputNom.style.background = "#f0f0f0";
        document.getElementById('allergieSaisieSeule').value = inscrit.allergies || "";
    } else {
        if (boxConvives) boxConvives.style.display = "block";
        if (msgOk) msgOk.style.display = "none";
        inputNom.readOnly = false;
        inputNom.style.background = "white";
    }
}

function ouvrirAdmin() {
    const pass = prompt("Accès réservé. Veuillez saisir le mot de passe :");

    if (pass === "1234") {
        const urlSheet = "https://docs.google.com/spreadsheets/d/118v8ZaVU9Af1xvR6ZjikKa2x2OHJCwfTQU85k9cqwbM/edit";
        window.open(urlSheet, "_blank");
    } else if (pass !== null) {
        alert("Mot de passe incorrect.");
    }
}

function basculerFAQ(afficher) {
    const mainContent = document.querySelectorAll('.intro-box, .container, .liste-presents, .livre-dor-section');
    const faqSection = document.getElementById('pageFAQ');

    if (afficher) {
        mainContent.forEach(el => el.style.display = 'none');
        faqSection.style.display = 'block';
        window.scrollTo(0, 0);
    } else {
        location.reload();
    }
}
