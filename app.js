// Configuration Supabase : renseigner les deux valeurs publiques après création du projet.

const SUPABASE_URL = "https://zyqmfdompchwjsjlmcjq.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_OfRLMO36OfD1bt0VsbCKxQ_ckFEJPTf";

const TEAM = {
  Majid: { color: "#3478f6", pin: "3434" },
  Hafsa: { color: "#e65b9a", pin: "3434" },
  Kawthar: { color: "#239b75", pin: "3434" },
  Halima: { color: "#9466d8", pin: "3434" }
};

const ITEMS = [
  { name: "Cacahuète", price: 7 },
  { name: "Noisette", price: 7 },
  { name: "Pécan", price: 8 },
  { name: "Pistache", price: 8 },
  { name: "Citron", price: 6 },
  { name: "Framboise", price: 6 }
];

let db = null;
let current = null;
let products = [];
let orders = [];
let presenceChannel = null;
let activityChannel = null;

const $ = id => document.getElementById(id);
const money = n => new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR"
}).format(Number(n) || 0);

const configured = () =>
  SUPABASE_URL.startsWith("https://") &&
  SUPABASE_ANON_KEY.length > 20;

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function log(message) {
  if (!db || !current) return;
  db.from("activity").insert({
    actor: current,
    message
  }).then(() => {});
}

// STOCKS MODIFIABLES
function renderProducts() {
  $("products").innerHTML = products.map(p => `
    <div class="product">
      <div>
        <strong>${escapeHtml(p.name)}</strong>
        <span class="price">${money(p.price)} / pièce</span>
      </div>
      <div class="counter">
        <input
          type="number"
          min="0"
          value="${Number(p.stock)}"
          data-stock-input="${escapeHtml(p.name)}"
          style="width:75px"
        >
        <button data-save-stock="${escapeHtml(p.name)}">Enregistrer</button>
      </div>
    </div>
  `).join("");
}

// FORMULAIRE DE COMMANDE
function buildOrderForm() {
  $("orderForm").innerHTML = `
    <label class="wide">
      Nom du profil Snapchat
      <input id="snap" required placeholder="@pseudo">
    </label>

    <div class="wide">
      <strong>Produits commandés</strong>
      <div id="orderLines"></div>
      <button type="button" id="addProduct">+ Ajouter un produit</button>
    </div>

    <label>
      Livraison
      <select id="delivery">
        <option value="false">Non — retrait</option>
        <option value="true">Oui — livraison</option>
      </select>
    </label>

    <label>
      Prix de la livraison (€)
      <input id="deliveryFee" type="number" min="0" step="0.01" value="0">
    </label>

    <label>
      Personne responsable
      <select id="assignedTo">
        <option value="">À attribuer</option>
        ${Object.keys(TEAM).map(n =>
          `<option value="${n}">${n}</option>`
        ).join("")}
      </select>
    </label>

    <label class="wide">
      Notes (facultatif)
      <input id="notes" placeholder="Adresse, précision…">
    </label>

    <button class="wide" type="submit">Ajouter la commande</button>
  `;

  addProductLine();
  $("addProduct").onclick = addProductLine;

  $("delivery").onchange = () => {
    if ($("delivery").value === "false") {
      $("deliveryFee").value = "0";
    }
  };
}

function addProductLine() {
  const line = document.createElement("div");
  line.className = "formgrid";
  line.style.marginBottom = "10px";

  line.innerHTML = `
    <label>
      Produit
      <select class="line-product">
        ${ITEMS.map(p =>
          `<option value="${p.name}">${p.name} — ${money(p.price)}</option>`
        ).join("")}
      </select>
    </label>
    <label>
      Quantité
      <input class="line-quantity" type="number" min="1" value="1">
    </label>
    <button type="button" class="remove-line">Retirer</button>
  `;

  line.querySelector(".remove-line").onclick = () => {
    if ($("orderLines").children.length > 1) line.remove();
  };

  $("orderLines").appendChild(line);
}

// CHARGEMENT DES DONNÉES
async function loadAll() {
  const [p, o] = await Promise.all([
    db.from("products").select("*").order("name"),
    db.from("orders").select("*").order("created_at", { ascending: false })
  ]);

  if (p.error || o.error) {
    alert("Erreur de lecture Supabase. Vérifie le script SQL et les accès.");
    return;
  }

  products = p.data || [];
  orders = o.data || [];

  renderProducts();
  renderOrders();
  renderStats();
  loadHistory();
}

// STATISTIQUES
function orderTotal(o) {
  if (Array.isArray(o.items) && o.items.length) {
    return o.items.reduce((sum, item) =>
      sum + (Number(item.price) || 0) * (Number(item.quantity) || 0), 0
    ) + (Number(o.delivery_fee) || 0);
  }

  return (Number(o.price) || 0) * (Number(o.quantity) || 0)
    + (Number(o.delivery_fee) || 0);
}

function renderStats() {
  const activeOrders = orders.filter(o => o.status !== "Annulée");

  $("revenue").textContent = money(
    activeOrders.reduce((sum, o) => sum + orderTotal(o), 0)
  );

  $("orderCount").textContent = activeOrders.length;
}

// AFFICHAGE DES COMMANDES
function renderOrders() {
  $("orders").innerHTML = orders.length
    ? orders.map(o => {
        let details = "";

        if (Array.isArray(o.items) && o.items.length) {
          details = o.items.map(item =>
            `${Number(item.quantity)} × ${escapeHtml(item.name)}`
          ).join("<br>");
        } else {
          details = `${Number(o.quantity)} × ${escapeHtml(o.product)}`;
        }

        return `
          <article class="order">
            <div>
              <strong>${escapeHtml(o.snap_name)}</strong><br>
              ${details}
              <br><b>${money(orderTotal(o))}</b>
              <br>
              <small>
                ${o.delivery ? "Livraison" : "Retrait"}
                ${Number(o.delivery_fee) > 0
                  ? ` · Livraison : ${money(o.delivery_fee)}`
                  : ""}
                · Créée par ${escapeHtml(o.created_by)}
                · Responsable : ${escapeHtml(o.assigned_to || "Non attribuée")}
                · ${new Date(o.created_at).toLocaleString("fr-FR")}
              </small>
              <br>
              <span class="pill">${escapeHtml(o.status)}</span>
              ${o.notes
                ? `<span class="pill">${escapeHtml(o.notes)}</span>`
                : ""}
            </div>
            <div>
              <select data-status="${o.id}">
                ${["À préparer", "Prête", "Terminée", "Annulée"].map(s =>
                  `<option value="${s}" ${o.status === s ? "selected" : ""}>${s}</option>`
                ).join("")}
              </select>
            </div>
          </article>
        `;
      }).join("")
    : '<p class="muted">Aucune commande pour le moment.</p>';
}

// HISTORIQUE
async function loadHistory() {
  const { data } = await db
    .from("activity")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(25);

  $("history").innerHTML = (data || []).map(a => `
    <p>
      <b>${escapeHtml(a.actor)}</b> — ${escapeHtml(a.message)}
      <span class="muted">· ${new Date(a.created_at).toLocaleString("fr-FR")}</span>
    </p>
  `).join("") || '<p class="muted">Aucune action enregistrée.</p>';
}

// PRÉSENCE DE L'ÉQUIPE
function startPresence() {
  presenceChannel = db.channel("team-presence", {
    config: { presence: { key: current } }
  });

  presenceChannel.on("presence", { event: "sync" }, () => {
    const state = presenceChannel.presenceState();
    const names = Object.keys(state);

    $("onlineCount").textContent = `${names.length} / 4`;

    $("onlinePeople").innerHTML = names.map(n => `
      <span class="person" style="border-left:3px solid ${TEAM[n]?.color || "#aaa"}">
        ${escapeHtml(n)}
      </span>
    `).join("");

    $("presence").innerHTML =
      '<i style="background:#239b75"></i> Synchronisé';
  });

  presenceChannel.subscribe(async status => {
    if (status === "SUBSCRIBED") {
      await presenceChannel.track({
        online_at: new Date().toISOString()
      });
    }
  });

  activityChannel = db.channel("db-changes")
    .on("postgres_changes", {
      event: "*",
      schema: "public",
      table: "products"
    }, loadAll)
    .on("postgres_changes", {
      event: "*",
      schema: "public",
      table: "orders"
    }, loadAll)
    .on("postgres_changes", {
      event: "*",
      schema: "public",
      table: "activity"
    }, loadHistory)
    .subscribe();
}

// CONNEXION
$("loginBtn").onclick = async () => {
  if (!configured()) {
    $("loginError").textContent = "Configuration Supabase incorrecte.";
    return;
  }

  const name = $("profile").value;
  const pin = $("pin").value;

  const { data, error } = await db.rpc("verify_team_pin", {
    p_name: name,
    p_pin: pin
  });

  if (error || !data) {
    $("loginError").textContent = "Profil ou code PIN incorrect.";
    return;
  }

  current = name;
  $("login").hidden = true;
  $("app").hidden = false;

  $("who").innerHTML =
    `<span style="color:${TEAM[name].color};font-weight:800">${name}</span> connecté(e)`;

  buildOrderForm();

  const { data: sale } = await db
    .from("settings")
    .select("value")
    .eq("key", "sale_date")
    .maybeSingle();

  $("saleDate").value = sale?.value || new Date().toISOString().slice(0, 10);

  await loadAll();
  startPresence();
  log("s'est connecté(e)");
};

// DÉCONNEXION
$("logout").onclick = async () => {
  if (presenceChannel) await db.removeChannel(presenceChannel);
  if (activityChannel) await db.removeChannel(activityChannel);

  current = null;
  $("app").hidden = true;
  $("login").hidden = false;
  $("pin").value = "";
};

// ENREGISTRER UN STOCK MANUELLEMENT
$("products").addEventListener("click", async e => {
  const button = e.target.closest("[data-save-stock]");
  if (!button) return;

  const name = button.dataset.saveStock;
  const input = document.querySelector(`[data-stock-input="${name}"]`);
  const stock = Number(input.value);

  if (!Number.isInteger(stock) || stock < 0) {
    return alert("Entre un nombre entier positif ou zéro.");
  }

  const { error } = await db
    .from("products")
    .update({ stock, updated_by: current })
    .eq("name", name);

  if (error) {
    alert(error.message);
  } else {
    log(`a modifié le stock de ${name} : ${stock}`);
    await loadAll();
  }
});

// CRÉER UNE COMMANDE ET DÉDUIRE LE STOCK
$("orderForm").onsubmit = async e => {
  e.preventDefault();

  const snap = $("snap").value.trim();
  const delivery = $("delivery").value === "true";
  const deliveryFee = delivery ? Number($("deliveryFee").value) : 0;
  const assignedTo = $("assignedTo").value || null;
  const notes = $("notes").value.trim();

  if (!snap) return alert("Entre le pseudo Snapchat.");
  if (!Number.isFinite(deliveryFee) || deliveryFee < 0) {
    return alert("Prix de livraison invalide.");
  }

  const items = [];

  document.querySelectorAll("#orderLines > div").forEach(line => {
    const name = line.querySelector(".line-product").value;
    const quantity = Number(line.querySelector(".line-quantity").value);
    const product = ITEMS.find(p => p.name === name);

    if (quantity > 0 && Number.isInteger(quantity) && product) {
      items.push({
        name,
        quantity,
        price: product.price
      });
    }
  });

  if (!items.length) return alert("Ajoute au moins un produit avec une quantité valide.");

  for (const item of items) {
    const stock = products.find(p => p.name === item.name)?.stock ?? 0;
    if (item.quantity > stock) {
      return alert(`Stock insuffisant pour ${item.name} : ${stock} disponible(s).`);
    }
  }

  const { error } = await db.rpc("create_team_order", {
    p_snap_name: snap,
    p_items: items,
    p_delivery: delivery,
    p_delivery_fee: deliveryFee,
    p_notes: notes,
    p_created_by: current,
    p_assigned_to: assignedTo
  });

  if (error) {
    alert("Impossible de créer la commande : " + error.message);
    return;
  }

  log(`a créé une commande pour ${snap}`);
  $("orderForm").reset();
  buildOrderForm();
  await loadAll();
};

// MODIFIER LE STATUT D'UNE COMMANDE
$("orders").addEventListener("change", async e => {
  if (!e.target.dataset.status) return;

  const id = Number(e.target.dataset.status);
  const status = e.target.value;

  const { error } = await db.rpc("set_team_order_status", {
    p_order_id: id,
    p_status: status,
    p_updated_by: current
  });

  if (error) {
    alert(error.message);
  } else {
    log(`a changé le statut d'une commande : ${status}`);
    await loadAll();
  }
});

// DATE DE LA VENTE
$("saleDate").onchange = async () => {
  const { error } = await db.from("settings").upsert({
    key: "sale_date",
    value: $("saleDate").value,
    updated_by: current
  });

  if (error) {
    alert(error.message);
  } else {
    log(`a modifié la date de vente flash : ${$("saleDate").value}`);
  }
};

if (configured()) {
  db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}
