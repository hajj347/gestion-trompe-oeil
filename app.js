
// ======================================================
// TROMPE-L'ŒIL — GESTION DES VENTES
// ======================================================

const SUPABASE_URL = "https://zyqmfdompchwjsjlmcjq.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_OfRLMO36OfD1bt0VsbCKxQ_ckFEJPTf";

const TEAM = {
  Majid:   { color: "#3478f6", pin: "3434" },
  Hafsa:   { color: "#e65b9a", pin: "3434" },
  Kawthar: { color: "#239b75", pin: "3434" },
  Halima:  { color: "#9466d8", pin: "3434" }
};

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentUser = null;
let products = [];
let orders = [];

const $ = id => document.getElementById(id);
const money = n => Number(n || 0).toFixed(2).replace(".", ",") + " €";

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[c]);
}

async function logActivity(message) {
  if (!currentUser) return;
  await db.from("activity").insert({
    actor: currentUser,
    message
  });
}

// ======================================================
// CONNEXION
// ======================================================

$("loginBtn").addEventListener("click", async () => {
  const name = $("profile").value;

  if (!TEAM[name]) {
    alert("Choisis un profil valide.");
    return;
  }

  currentUser = name;

  $("login").hidden = true;
  $("app").hidden = false;
  $("who").textContent = "Connecté : " + name;
  $("presence").innerHTML = '<i></i> En ligne';

  await loadAll();
  await startTeamPresence();
});
// ======================================================
// CHARGEMENT DES DONNÉES
// ======================================================

async function loadAll() {
  await loadProducts();
  await loadOrders();
  await loadHistory();
  await loadSaleDate();
}

async function loadProducts() {
  const { data, error } = await db
    .from("products")
    .select("*")
    .order("name");

  if (error) {
    alert("Erreur de chargement des stocks : " + error.message);
    return;
  }

  products = data || [];
  renderProducts();

  document.querySelectorAll(".line-product").forEach(select => {
    const selected = select.value;

    select.innerHTML = products.map(p => `
      <option value="${escapeHTML(p.name)}">
        ${escapeHTML(p.name)} — ${money(p.price)} (stock : ${p.stock})
      </option>
    `).join("");

    if (products.some(p => p.name === selected)) {
      select.value = selected;
    }
  });

  updateTotal();
}



function renderProducts() {
  const PRODUCT_IMAGES = {
    cacahuete: "https://zyqmfdompchwjsjlmcjq.supabase.co/storage/v1/object/public/photos-produits/cacahuete.jpg",
    noisette: "https://zyqmfdompchwjsjlmcjq.supabase.co/storage/v1/object/public/photos-produits/noisette.jpg",
    pecan: "https://zyqmfdompchwjsjlmcjq.supabase.co/storage/v1/object/public/photos-produits/pecan.jpg",
    pistache: "https://zyqmfdompchwjsjlmcjq.supabase.co/storage/v1/object/public/photos-produits/pistache.jpg",
    citron: "https://zyqmfdompchwjsjlmcjq.supabase.co/storage/v1/object/public/photos-produits/citron.jpg",
    framboise: "https://zyqmfdompchwjsjlmcjq.supabase.co/storage/v1/object/public/photos-produits/framboise.jpg"
  };

  $("products").innerHTML = products.map(p => {
    const key = p.name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");

    const photo = PRODUCT_IMAGES[key];

    return `
      <div class="product">
        <div style="display:flex;align-items:center;gap:12px;min-width:0">
          ${photo ? `
            <img
              src="${photo}"
              alt="${escapeHTML(p.name)}"
              loading="lazy"
              style="width:90px;height:90px;object-fit:cover;border-radius:12px;flex-shrink:0"
            >
          ` : ""}
          <div>
            <strong>${escapeHTML(p.name)}</strong>
            <div class="muted">${money(p.price)} / pièce</div>
          </div>
        </div>

        <div class="stock-editor">
          <input
            type="number"
            min="0"
            step="1"
            id="stock-${escapeHTML(p.name)}"
            value="${Number(p.stock)}"
            aria-label="Stock ${escapeHTML(p.name)}"
            style="width:85px"
          >
          <button type="button"
            onclick="saveStock('${escapeHTML(p.name)}')">
            Enregistrer
          </button>
        </div>
      </div>
    `;
  }).join("");
}


async function saveStock(name) {
  const input = document.getElementById("stock-" + name);
  const quantity = Number(input.value);

  if (!Number.isInteger(quantity) || quantity < 0) {
    alert("Entre un stock entier égal ou supérieur à zéro.");
    return;
  }

  const { error } = await db.from("products")
    .update({
      stock: quantity,
      updated_by: currentUser,
      updated_at: new Date().toISOString()
    })
    .eq("name", name);

  if (error) {
    alert("Impossible de modifier le stock : " + error.message);
    return;
  }

  await logActivity("Stock de " + name + " modifié : " + quantity);
  await loadProducts();
}

function renderProductChoices() {
  $("productSelect").innerHTML = products.map(p => `
    <option value="${escapeHTML(p.name)}">
      ${escapeHTML(p.name)} — ${money(p.price)} (stock : ${p.stock})
    </option>
  `).join("");
}

// ======================================================
// FORMULAIRE DE COMMANDE MULTI-PRODUITS
// ======================================================

const form = $("orderForm");

form.innerHTML = `
  <label class="wide">
    Nom du profil Snapchat
    <input id="snap" required placeholder="@pseudo">
  </label>

  <div class="wide">
    <strong>Produits de la commande</strong>
    <div id="orderItems"></div>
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
    Date souhaitée de la commande
    <input id="desiredDate" type="date" required>
  </label>

  <label>
    Heure souhaitée
    <input id="desiredTime" type="time" required>
  </label>


  <label>
    Prix de la livraison (€)
    <input id="deliveryFee" type="number" min="0" step="0.01" value="0">
  </label>

  <label>
    Personne responsable
    <select id="assignedTo">
      ${Object.keys(TEAM).map(n =>
        `<option value="${n}">${n}</option>`
      ).join("")}
    </select>
  </label>

  <label class="wide">
    Notes (facultatif)
    <input id="notes" placeholder="Adresse, précision...">
  </label>

  <div class="wide" id="orderTotal">Total : 0,00 €</div>

  <button class="wide" type="submit">Ajouter la commande</button>
`;

function addProductLine() {
  const line = document.createElement("div");
  line.className = "order-product-line";
  line.style.cssText =
    "display:flex;gap:8px;align-items:center;margin:10px 0;flex-wrap:wrap";

  const select = document.createElement("select");
  select.className = "line-product";
  select.style.flex = "2";

  products.forEach(p => {
    const option = document.createElement("option");
    option.value = p.name;
    option.textContent = `${p.name} — ${money(p.price)} (stock : ${p.stock})`;
    select.appendChild(option);
  });

  const quantity = document.createElement("input");
  quantity.type = "number";
  quantity.min = "1";
  quantity.step = "1";
  quantity.value = "1";
  quantity.className = "line-quantity";
  quantity.style.width = "75px";

  const remove = document.createElement("button");
  remove.type = "button";
  remove.textContent = "Supprimer";
  remove.addEventListener("click", () => {
    line.remove();
    updateTotal();
  });

  select.addEventListener("change", updateTotal);
  quantity.addEventListener("input", updateTotal);

  line.append(select, quantity, remove);
  $("orderItems").appendChild(line);
  updateTotal();
}

function updateTotal() {
  let total = 0;

  document.querySelectorAll(".order-product-line").forEach(line => {
    const name = line.querySelector(".line-product").value;
    const quantity = Number(line.querySelector(".line-quantity").value);
    const product = products.find(p => p.name === name);

    if (product && quantity > 0) {
      total += Number(product.price) * quantity;
    }
  });

  const delivery = $("delivery").value === "true";
  const fee = delivery ? Number($("deliveryFee").value || 0) : 0;

  $("orderTotal").textContent = "Total : " + money(total + fee);
}

$("addProduct").addEventListener("click", addProductLine);
$("delivery").addEventListener("change", updateTotal);
$("deliveryFee").addEventListener("input", updateTotal);

addProductLine();

form.addEventListener("submit", async event => {
  event.preventDefault();

  const snapName = $("snap").value.trim();
  const delivery = $("delivery").value === "true";
  const deliveryFee = delivery ? Number($("deliveryFee").value || 0) : 0;
  const assignedTo = $("assignedTo").value;
  const notes = $("notes").value.trim();
  const desiredDate = $("desiredDate").value;
  const desiredTime = $("desiredTime").value;

  if (!snapName) {
    alert("Entre le pseudo Snapchat.");
    return;
  }

  if (!Number.isFinite(deliveryFee) || deliveryFee < 0) {
    alert("Le prix de livraison est invalide.");
    return;
  }

  const items = [];
  document.querySelectorAll(".order-product-line").forEach(line => {
    items.push({
      name: line.querySelector(".line-product").value,
      quantity: Number(line.querySelector(".line-quantity").value)
    });
  });

  if (!items.length || items.some(i =>
    !Number.isInteger(i.quantity) || i.quantity < 1
  )) {
    alert("Vérifie les produits et les quantités.");
    return;
  }

  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = "Enregistrement...";

  const { error } = await db.rpc("create_team_order", {
    p_snap_name: snapName,
p_items: items,
p_delivery: delivery,
p_delivery_fee: deliveryFee,
p_notes: notes,
p_created_by: currentUser,
p_assigned_to: assignedTo,
p_desired_date: desiredDate,
p_desired_time: desiredTime
  });

  button.disabled = false;
  button.textContent = "Ajouter la commande";

  if (error) {
    alert("La commande n'a pas été créée : " + error.message);
    return;
  }

  alert("Commande créée ! Les stocks ont été déduits.");
  await logActivity("Nouvelle commande pour " + snapName +
    " — responsable : " + assignedTo);

  form.reset();
  $("orderItems").innerHTML = "";
  addProductLine();
  await loadAll();
});

// ======================================================
// COMMANDES ET STATUTS
// ======================================================

async function loadOrders() {
  const { data, error } = await db
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    alert("Erreur de chargement des commandes : " + error.message);
    return;
  }

  orders = data || [];
  renderOrders();
}

function orderItemsText(order) {
  if (Array.isArray(order.items) && order.items.length) {
    return order.items.map(i =>
      `${escapeHTML(i.name)} × ${Number(i.quantity)}`
    ).join(", ");
  }

  return `${escapeHTML(order.product || "Produit")} × ${Number(order.quantity || 1)}`;
}

function orderTotal(order) {
  let total = 0;

  if (Array.isArray(order.items) && order.items.length) {
    total = order.items.reduce((sum, item) =>
      sum + Number(item.price || 0) * Number(item.quantity || 0), 0
    );
  } else {
    total = Number(order.price || 0) * Number(order.quantity || 0);
  }

  return total + (order.delivery ? Number(order.delivery_fee || 0) : 0);
}
async function deleteCompletedOrder(id) {
  if (!confirm(`Supprimer définitivement la commande #${id} ?`)) {
    return;
  }

  const { error } = await db.rpc("delete_completed_team_order", {
    p_order_id: id,
    p_deleted_by: currentUser
  });

  if (error) {
    alert("Erreur : " + error.message);
    return;
  }

  alert("Commande supprimée !");
  await loadOrders();
  await loadHistory();
}
function renderOrders() {
  $("orders").innerHTML = orders.map(o => `
    <div class="order">
      <strong>Commande #${o.id} — ${escapeHTML(o.snap_name)}</strong>
      <p>${orderItemsText(o)}</p>
      <p>Date souhaitée : ${o.desired_date ? new Date(o.desired_date + "T00:00:00").toLocaleDateString("fr-FR") : "Non précisée"}</p>
<p>Heure souhaitée : ${o.desired_time ? String(o.desired_time).slice(0,5) : "Non précisée"}</p>
      <p>Total : <strong>${money(orderTotal(o))}</strong></p>
      <p>Livraison : ${o.delivery ? "Oui (" + money(o.delivery_fee) + ")" : "Non"}</p>
      <p>Responsable : ${escapeHTML(o.assigned_to || "Non attribué")}</p>
      <p>Créée par : ${escapeHTML(o.created_by || "")}</p>
      <p>Statut : <strong>${escapeHTML(o.status)}</strong></p>
      ${o.status === "Terminée" ? `
  <button type="button" onclick="deleteCompletedOrder(${o.id})">
    Supprimer
  </button>
` : ""}
      <p>${escapeHTML(o.notes || "")}</p>
      <label>Changer le statut
        <select onchange="changeStatus(${o.id}, this.value)">
          ${["À préparer", "Prête", "Terminée", "Annulée"].map(s =>
            `<option value="${s}" ${o.status === s ? "selected" : ""}>${s}</option>`
          ).join("")}
        </select>
      </label>
    </div>
  `).join("") || '<p class="muted">Aucune commande.</p>';

  $("orderCount").textContent = orders.length;

  const revenue = orders
    .filter(o => o.status !== "Annulée")
    .reduce((sum, o) => sum + orderTotal(o), 0);

  $("revenue").textContent = money(revenue);
}

async function changeStatus(id, status) {
  const { error } = await db.rpc("set_team_order_status", {
    p_order_id: id,
    p_status: status,
    p_updated_by: currentUser
  });

  if (error) {
    alert("Impossible de changer le statut : " + error.message);
    await loadOrders();
    return;
  }

  await logActivity("Commande #" + id + " passée au statut : " + status);
  await loadAll();
}

// ======================================================
// HISTORIQUE
// ======================================================

async function loadHistory() {
  const { data, error } = await db
    .from("activity")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) {
    $("history").textContent = "Historique indisponible.";
    return;
  }

  $("history").innerHTML = (data || []).map(a => `
    <p>
      <strong>${escapeHTML(a.actor)}</strong> :
      ${escapeHTML(a.message)}
      <small>${new Date(a.created_at).toLocaleString("fr-FR")}</small>
    </p>
  `).join("");
}

// ======================================================
// DATE DE LA VENTE
// ======================================================

async function loadSaleDate() {
  const { data } = await db
    .from("settings")
    .select("value")
    .eq("key", "sale_date")
    .maybeSingle();

  if (data?.value) {
    $("saleDate").value = data.value;
  } else {
    $("saleDate").value = new Date().toISOString().slice(0, 10);
  }
}

$("saleDate").addEventListener("change", async () => {
  const { error } = await db.from("settings").upsert({
    key: "sale_date",
    value: $("saleDate").value,
    updated_by: currentUser
  });

  if (error) {
    alert("Impossible d'enregistrer la date : " + error.message);
  } else {
    await logActivity("Date de vente modifiée : " + $("saleDate").value);
  }
});// ======================================================
// PRESENCE DE L'EQUIPE EN TEMPS REEL
// ======================================================

let teamPresenceChannel = null;

function showTeamPresence(state) {
  const members = [...new Set(
    Object.values(state)
      .flat()
      .map(member => member.name)
      .filter(Boolean)
  )];

  $("teamPresence").innerHTML = members.length
    ? members.map(name =>
        `<span style="display:inline-block;margin:4px;padding:6px 10px;border-radius:12px;background:#e8f5e9">
          🟢 ${escapeHTML(name)}
        </span>`
      ).join("")
    : "Personne en ligne";
}

async function startTeamPresence() {
  if (!currentUser) return;

  if (teamPresenceChannel) {
    await db.removeChannel(teamPresenceChannel);
  }

  if (!$("teamPresence")) {
    $("presence").insertAdjacentHTML(
      "afterend",
      '<div id="teamPresence" style="margin:10px 0">Chargement des présences...</div>'
    );
  }

  teamPresenceChannel = db.channel("equipe-en-ligne", {
    config: {
      presence: { key: currentUser }
    }
  });

  teamPresenceChannel
    .on("presence", { event: "sync" }, () => {
      showTeamPresence(teamPresenceChannel.presenceState());
    })
    .subscribe(async status => {
      if (status === "SUBSCRIBED") {
        await teamPresenceChannel.track({
          name: currentUser,
          online_at: new Date().toISOString()
        });
      }
    });
}

$("loginBtn").addEventListener("click", () => {
  setTimeout(startTeamPresence, 500);
});

window.addEventListener("pagehide", () => {
  if (teamPresenceChannel) {
    teamPresenceChannel.untrack();
  }
});
