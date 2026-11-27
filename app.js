// PEGA AQUÍ LA URL DE TU GOOGLE APPS SCRIPT:
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbythkqe5GUjmbacXjBKxnOhRkKB2Ul2S8L4_hoyriNTjXvsjisfF46wEwsTGO8RznqxjQ/exec";
const WHATSAPP_NUMBER = "5492325460892";

let allProducts = [];
let cart = JSON.parse(localStorage.getItem("dtup_cart")) || [];
let currentCategory = "Todas";
let adminSession = JSON.parse(sessionStorage.getItem("dtup_admin")) || null;

// Elementos del DOM
const productsGrid = document.getElementById("products-grid");
const loader = document.getElementById("loader");
const searchInput = document.getElementById("search-input");

// Inicializar
document.addEventListener("DOMContentLoaded", () => {
  fetchProducts();
  updateCartUI();
  checkAdminUI();
});

// 1. Obtener productos desde Google Sheets
async function fetchProducts() {
  loader.style.display = "block";
  try {
    const res = await fetch(SCRIPT_URL);
    allProducts = await res.json();
    renderProducts();
  } catch (error) {
    loader.textContent = "Error al cargar el catálogo. Verifica la URL del Script.";
  } finally {
    loader.style.display = "none";
  }
}

// 2. Renderizar tarjetas de productos
function renderProducts() {
  const searchTerm = searchInput.value.toLowerCase();
  productsGrid.innerHTML = "";

  const filtered = allProducts.filter(p => {
    const matchesCat = currentCategory === "Todas" || p.categoria === currentCategory;
    const matchesSearch = p.nombre.toLowerCase().includes(searchTerm);
    return matchesCat && matchesSearch;
  });

  if (filtered.length === 0) {
    productsGrid.innerHTML = "<p style='grid-column: 1/-1; text-align:center;'>No se encontraron productos.</p>";
    return;
  }

  filtered.forEach(prod => {
    const precioFormateado = Number(prod.precio).toLocaleString("es-AR");
    const msgDirecto = encodeURIComponent(`Hola! Me interesa el producto: *${prod.nombre}* ($${precioFormateado}). ¿Está disponible?`);
    const waLink = `https://wa.me/${WHATSAPP_NUMBER}?text=${msgDirecto}`;

    const card = document.createElement("div");
    card.className = "product-card";
    card.innerHTML = `
      ${adminSession ? `<button class="btn-delete-prod" onclick="deleteProduct('${prod.id}')" title="Eliminar producto"><i class="fas fa-trash"></i></button>` : ""}
      <div class="img-wrapper" onclick="openLightbox('${prod.imagen}', '${prod.nombre} - $${precioFormateado}')">
        <img src="${prod.imagen || 'logo.jpg'}" alt="${prod.nombre}" loading="lazy">
        <span class="zoom-badge"><i class="fas fa-search-plus"></i> Ampliar</span>
      </div>
      <div class="card-body">
        <span class="card-category">${prod.categoria}</span>
        <h3 class="card-title">${prod.nombre}</h3>
        <div class="card-price">$${precioFormateado}</div>
        <div class="card-actions">
          <button class="btn-add-cart" onclick="addToCart('${prod.id}')">
            <i class="fas fa-cart-plus"></i> Agregar
          </button>
          <a href="${waLink}" target="_blank" class="btn-direct-wa" title="Pedir directo por WhatsApp">
            <i class="fab fa-whatsapp"></i>
          </a>
        </div>
      </div>
    `;
    productsGrid.appendChild(card);
  });
}

// 3. Filtros por categoría y búsqueda
document.querySelectorAll(".pill").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelector(".pill.active").classList.remove("active");
    btn.classList.add("active");
    currentCategory = btn.dataset.category;
    renderProducts();
  });
});

searchInput.addEventListener("input", renderProducts);

// 4. Ampliar Imagen (Lightbox)
const lightboxModal = document.getElementById("lightbox-modal");
function openLightbox(imgSrc, caption) {
  document.getElementById("lightbox-img").src = imgSrc;
  document.getElementById("lightbox-caption").textContent = caption;
  lightboxModal.style.display = "flex";
}

document.getElementById("close-lightbox").onclick = () => lightboxModal.style.display = "none";
lightboxModal.onclick = (e) => { if (e.target === lightboxModal) lightboxModal.style.display = "none"; };

// 5. Lógica del Carrito de Compras
function addToCart(id) {
  const product = allProducts.find(p => p.id.toString() === id.toString());
  if (!product) return;

  const existing = cart.find(item => item.id.toString() === id.toString());
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ ...product, qty: 1 });
  }
  saveCart();
  document.getElementById("cart-sidebar").classList.add("open");
}

function changeQty(id, delta) {
  const item = cart.find(i => i.id.toString() === id.toString());
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) {
    cart = cart.filter(i => i.id.toString() !== id.toString());
  }
  saveCart();
}

function saveCart() {
  localStorage.setItem("dtup_cart", JSON.stringify(cart));
  updateCartUI();
}

function updateCartUI() {
  const cartItemsDiv = document.getElementById("cart-items");
  const cartCount = document.getElementById("cart-count");
  const cartTotal = document.getElementById("cart-total-price");

  const totalItems = cart.reduce((acc, item) => acc + item.qty, 0);
  cartCount.textContent = totalItems;

  if (cart.length === 0) {
    cartItemsDiv.innerHTML = `<p class="empty-msg">Tu carrito está vacío.</p>`;
    cartTotal.textContent = "$0";
    return;
  }

  let totalMoney = 0;
  cartItemsDiv.innerHTML = cart.map(item => {
    const subtotal = Number(item.precio) * item.qty;
    totalMoney += subtotal;
    return `
      <div class="cart-item">
        <div>
          <strong>${item.nombre}</strong><br>
          <small>$${Number(item.precio).toLocaleString("es-AR")} c/u</small>
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <button onclick="changeQty('${item.id}', -1)" style="padding:2px 8px;">-</button>
          <span>${item.qty}</span>
          <button onclick="changeQty('${item.id}', 1)" style="padding:2px 8px;">+</button>
        </div>
      </div>
    `;
  }).join("");

  cartTotal.textContent = `$${totalMoney.toLocaleString("es-AR")}`;
}

// Abrir/Cerrar Carrito
document.getElementById("btn-cart").onclick = () => document.getElementById("cart-sidebar").classList.add("open");
document.getElementById("close-cart").onclick = () => document.getElementById("cart-sidebar").classList.remove("open");

// Enviar pedido completo por WhatsApp
document.getElementById("btn-checkout-whatsapp").onclick = () => {
  if (cart.length === 0) return alert("Agrega al menos un producto al carrito.");

  let message = "¡Hola *De Todo un Poco*! Quisiera realizar el siguiente pedido:\n\n";
  let total = 0;

  cart.forEach(item => {
    const sub = Number(item.precio) * item.qty;
    total += sub;
    message += `• ${item.qty}x ${item.nombre} ($${sub.toLocaleString("es-AR")})\n`;
  });

  message += `\n*Total estimado: $${total.toLocaleString("es-AR")}*\n¿Me confirman disponibilidad y forma de pago?`;
  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, "_blank");
};

// 6. Panel de Administración (Dueña)
const adminModal = document.getElementById("admin-modal");
document.getElementById("btn-admin-modal").onclick = () => {
  adminModal.style.display = "flex";
  checkAdminUI();
};
document.getElementById("close-admin").onclick = () => adminModal.style.display = "none";

function checkAdminUI() {
  const loginView = document.getElementById("admin-login-view");
  const dashView = document.getElementById("admin-dashboard-view");
  if (adminSession) {
    loginView.style.display = "none";
    dashView.style.display = "block";
  } else {
    loginView.style.display = "block";
    dashView.style.display = "none";
  }
}

document.getElementById("login-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const email = document.getElementById("admin-email").value.trim();
  const password = document.getElementById("admin-pass").value;

  // Guardamos credenciales en sesión; el servidor Apps Script valida si son reales al publicar
  adminSession = { email, password };
  sessionStorage.setItem("dtup_admin", JSON.stringify(adminSession));
  checkAdminUI();
  renderProducts(); // Muestra los botones de eliminar
});

document.getElementById("btn-logout").onclick = () => {
  adminSession = null;
  sessionStorage.removeItem("dtup_admin");
  checkAdminUI();
  renderProducts();
};

// Subir Producto + Foto en Base64
document.getElementById("add-product-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btnSave = document.getElementById("btn-save-product");
  btnSave.disabled = true;
  btnSave.textContent = "Subiendo foto y publicando...";

  const file = document.getElementById("prod-image").files[0];
  const reader = new FileReader();

  reader.onload = async function() {
    const payload = {
      action: "add",
      email: adminSession.email,
      password: adminSession.password,
      nombre: document.getElementById("prod-name").value,
      categoria: document.getElementById("prod-category").value,
      precio: document.getElementById("prod-price").value,
      imageBase64: reader.result
    };

    try {
      const res = await fetch(SCRIPT_URL, {
        method: "POST",
        body: JSON.stringify(payload)
      });
      const result = await res.json();

      if (result.status === "success") {
        alert("¡Producto publicado con éxito!");
        document.getElementById("add-product-form").reset();
        adminModal.style.display = "none";
        fetchProducts();
      } else {
        alert("Error: " + (result.message || "No autorizado"));
        adminSession = null;
        sessionStorage.removeItem("dtup_admin");
        checkAdminUI();
      }
    } catch (err) {
      alert("Error de conexión al publicar.");
    } finally {
      btnSave.disabled = false;
      btnSave.textContent = "Publicar Producto";
    }
  };

  reader.readAsDataURL(file);
});

// Eliminar producto
async function deleteProduct(id) {
  if (!confirm("¿Segura que quieres eliminar este producto del catálogo?")) return;

  try {
    const res = await fetch(SCRIPT_URL, {
      method: "POST",
      body: JSON.stringify({
        action: "delete",
        email: adminSession.email,
        password: adminSession.password,
        id: id
      })
    });
    const result = await res.json();
    if (result.status === "success") {
      fetchProducts();
    } else {
      alert("No autorizado para eliminar.");
    }
  } catch (err) {
    alert("Error al eliminar el producto.");
  }
}
