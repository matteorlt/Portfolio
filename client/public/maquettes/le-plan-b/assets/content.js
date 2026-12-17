/* =====================================================================
   Le Plan B · contenu modifiable (carte, ardoise, horaires)
   Partagé par le site (index.html) et l'espace propriétaire (admin/).

   Deux modes :
   - Démo (PLANB_CONFIG vide) : les modifications sont gardées dans ce
     navigateur (localStorage). Sert à montrer l'outil au client.
   - Production : renseigner l'URL et la clé publique (anon) Supabase
     ci-dessous. Le site lit alors la table site_content, l'admin se
     connecte par lien magique et envoie les photos dans le bucket
     « photos ». Voir supabase/schema.sql.
   ===================================================================== */
window.PLANB_CONFIG = {
  supabaseUrl: '',      // ex. https://xxxx.supabase.co
  supabaseAnonKey: ''   // clé « anon public » (pas la clé service_role)
};

window.PLANB_DEFAULT = {
  version: 1,
  carte: [
    { id:'entrees', t:'Entrées', h:'Pour <em>commencer</em>', items:[
      { n:"Harengs pomme à l'huile", d:'Harengs, pomme de terre, oignons, carottes', p:'8 €' },
      { n:'Terrine de campagne', d:"Et sa compotée d'oignons", p:'8 €' },
      { n:'Pain perdu au camembert', d:'Et jambon fumé', p:'8 €' },
      { n:'Gaufre de saumon', d:'Au fromage frais et aux herbes', p:'8 €', img:'gaufre-saumon' }]},
    { id:'viandes', t:'Viandes', h:'Côté <em>boucher</em>', items:[
      { n:'Burger du Plan B', d:'Pain burger, tomate, cheddar, lard, steak, sauce burger, salade', p:'15,50 €', img:'burger' },
      { n:'Pièce du boucher', d:'Environ 170 g', p:'16 €' },
      { n:'Tartare de bœuf', d:'Et ses condiments', p:'15,90 €' }]},
    { id:'poissons', t:'Poissons', h:'Côté <em>marée</em>', items:[
      { n:'Fish and chips', d:'', p:'15,90 €' },
      { n:'Aile de raie', d:'Aux câpres ou au camembert', p:'15,50 €', img:'pl-raie' },
      { n:'Poisson du moment', d:"Voir l'ardoise ou demander en salle", p:"à l'ardoise" }]},
    { id:'croques', t:'Croques', h:'Nos <em>croques</em>', items:[
      { n:'Croque monsieur', d:'Pain, jambon, fromage, crème', p:'9,90 €' },
      { n:'Croque madame', d:'Pain, jambon, fromage, crème, œuf à cheval', p:'11,50 €' },
      { n:'Croque poulet', d:'Pain, blanc de volaille, crème, fromage', p:'14 €' },
      { n:'Croque saumon', d:'Pain, saumon fumé, crème, fromage', p:'14 €', img:'pl-croque-saumon' },
      { n:'Croque normand', d:"Pain, andouille, crème, pont-l'évêque, oignons", p:'13 €' }]},
    { id:'salades', t:'Salades', h:'Les <em>salades</em>', items:[
      { n:'Salade normande', d:'Salade, tomate, toast, camembert, lardons', p:'14,50 €' },
      { n:'Salade façon Caesar', d:'Salade, blanc de volaille, croûtons, parmesan, sauce Caesar', p:'14,50 €' }]},
    { id:'desserts', t:'Desserts', h:'Pour <em>finir</em>', items:[
      { n:'Crème brûlée', d:'', p:'6,50 €' },
      { n:'Mi-cuit au chocolat', d:'Et sa crème anglaise', p:'6,50 €' },
      { n:'Île flottante', d:'', p:'6,50 €' },
      { n:'Moelleux aux pommes', d:'', p:'6,50 €' },
      { n:'Dessert du moment', d:'Demandez en salle', p:'6,50 €', img:'sq-poire' },
      { n:'Café ou thé gourmand', d:'+3 € dans la formule du midi', p:'9 €' }]},
    { id:'glaces', t:'Glaces', h:'Les <em>glaces</em>', items:[
      { n:'Une boule', d:'', p:'3 €' }, { n:'Deux boules', d:'', p:'5 €' }, { n:'Trois boules', d:'', p:'7 €' },
      { n:'Les parfums', d:'Vanille, fraise, chocolat, cassis, caramel, menthe, citron, pêche', p:'' }]},
    { id:'enfant', t:'Enfants', h:'Menu <em>enfant</em>', kids:true, p:'10,90 €', items:[
      { n:"Une boisson : coca, jus d'orange, jus de pomme ou limonade" },
      { n:'Steak haché, nuggets ou jambon' },
      { n:'Glace une boule ou gâteau au chocolat' }]}
  ],
  sugg: [
    { n:'Saint-Jacques', d:'sauce chorizo, purée de petits pois', p:'21 €' },
    { n:'Filet de perche', d:'beurre blanc, légumes rôtis', p:'18 €' }
  ],
  formule: { p:'13,50', ep:'16,90', pd:'16,90', epd:'19,90', gourmand:'3' },
  // minutes depuis minuit
  service: { midi:[720, 840], soir:[1140, 1290] },
  // 0 = dimanche
  open: { 0:[], 1:['midi','soir'], 2:['midi','soir'], 3:['midi'], 4:['midi','soir'], 5:['midi','soir'], 6:['soir'] }
};

window.PLANB = (() => {
  const KEY = 'planb-content-v1';
  const cfg = window.PLANB_CONFIG;
  const remote = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
  const clone = o => JSON.parse(JSON.stringify(o));

  // Une image est soit un nom de fichier du dossier assets, soit une URL complète (photo envoyée).
  const img = (v, base = './assets/') => !v ? '' : /^(https?:|data:|blob:)/.test(v) ? v : `${base}${v}.jpg`;

  function local() {
    try { const s = localStorage.getItem(KEY); if (s) return JSON.parse(s); } catch (e) {}
    return clone(window.PLANB_DEFAULT);
  }

  async function fetchRemote() {
    const r = await fetch(`${cfg.supabaseUrl}/rest/v1/site_content?id=eq.1&select=data`, {
      headers: { apikey: cfg.supabaseAnonKey, Authorization: `Bearer ${cfg.supabaseAnonKey}` }
    });
    if (!r.ok) throw new Error('Lecture Supabase impossible');
    const rows = await r.json();
    return rows[0]?.data || clone(window.PLANB_DEFAULT);
  }

  /* Site : rend tout de suite avec le contenu local, puis la version publiée,
     et suit les publications faites depuis l'admin (même navigateur en démo). */
  function subscribe(cb) {
    cb(local());
    if (remote) fetchRemote().then(cb).catch(() => {});
    addEventListener('storage', e => { if (e.key === KEY && e.newValue) cb(JSON.parse(e.newValue)); });
  }

  const fmt = m => `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;
  const DAYS = ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
  // « Fermé le mercredi soir, le samedi midi et le dimanche. »
  function closedSentence(open) {
    const parts = [1,2,3,4,5,6,0].map(d => {
      const o = open[d] || [];
      if (!o.length) return `le ${DAYS[d]}`;
      const off = ['midi','soir'].filter(s => !o.includes(s));
      return off.length ? `le ${DAYS[d]} ${off[0]}` : null;
    }).filter(Boolean);
    if (!parts.length) return 'Ouvert tous les jours, midi et soir.';
    return 'Fermé ' + (parts.length > 1 ? parts.slice(0, -1).join(', ') + ' et ' + parts.at(-1) : parts[0]) + '.';
  }

  /* Réservations : le site les envoie, l'espace propriétaire les reçoit.
     Démo : stockées dans ce navigateur. Production : table reservations. */
  const RKEY = 'planb-resa-v1';
  const localResas = () => { try { return JSON.parse(localStorage.getItem(RKEY)) || []; } catch (e) { return []; } };
  async function sendReservation({ date, service, covers, name, phone }) {
    const r = { date, service, covers, name: name.trim().slice(0, 80), phone: phone.trim().slice(0, 30) };
    if (remote) {
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/reservations`, {
        method: 'POST',
        headers: { apikey: cfg.supabaseAnonKey, Authorization: `Bearer ${cfg.supabaseAnonKey}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify(r)
      });
      if (!res.ok) throw new Error('Envoi de la réservation impossible');
      return;
    }
    const all = localResas();
    all.push({ ...r, id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())), created_at: new Date().toISOString(), status: 'nouvelle' });
    localStorage.setItem(RKEY, JSON.stringify(all));
  }

  return { KEY, RKEY, remote, cfg, img, local, fetchRemote, subscribe, fmt, closedSentence, clone, localResas, sendReservation };
})();
