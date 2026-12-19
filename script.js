// Sweet Bakery: cart (saved in the browser with localStorage) and forms
const KEY = "sweetbakery-cart";
const lira = n => "\u20BA" + n;

function loadCart() {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; }
}
function saveCart(cart) {
  try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) { /* storage blocked */ }
}
function totals(cart) {
  return {
    items: cart.reduce((s, i) => s + i.qty, 0),
    sum: cart.reduce((s, i) => s + i.qty * i.price, 0)
  };
}
function updateBadge() {
  const badge = document.getElementById("cart-count");
  const n = totals(loadCart()).items;
  badge.textContent = n;
  badge.hidden = n === 0;
}

// Products page: "Add to cart" saves the item and opens the cart page
document.querySelectorAll("[data-add]").forEach(btn => {
  btn.addEventListener("click", () => {
    const { id, name, emoji, price } = btn.dataset;
    const cart = loadCart();
    const found = cart.find(i => i.id === id);
    if (found) found.qty++;
    else cart.push({ id, name, emoji, price: Number(price), qty: 1 });
    saveCart(cart);
    window.location.href = "cart.html";
  });
});

// Cart page
const listEl = document.getElementById("cart-items");
if (listEl) {
  const empty = document.getElementById("cart-empty");
  const full = document.getElementById("cart-full");
  const done = document.getElementById("order-done");

  const render = () => {
    const cart = loadCart();
    empty.hidden = cart.length > 0;
    full.hidden = cart.length === 0;
    listEl.innerHTML = "";
    cart.forEach(item => {
      const li = document.createElement("li");
      li.className = "cart-item";
      li.innerHTML = `
        <div class="thumb" aria-hidden="true">${item.emoji}</div>
        <div>
          <h3></h3>
          <p class="unit">${lira(item.price)} each</p>
          <div class="qty">
            <button type="button" data-act="minus" aria-label="Decrease quantity">&minus;</button>
            <output>${item.qty}</output>
            <button type="button" data-act="plus" aria-label="Increase quantity">+</button>
          </div>
        </div>
        <div>
          <p class="line">${lira(item.qty * item.price)}</p>
          <button type="button" class="remove" data-act="remove">Remove</button>
        </div>`;
      li.querySelector("h3").textContent = item.name;
      li.addEventListener("click", e => {
        const act = e.target.dataset.act;
        if (!act) return;
        if (act === "plus") item.qty++;
        if (act === "minus") item.qty--;
        const next = (act === "remove" || item.qty < 1) ? cart.filter(i => i.id !== item.id) : cart;
        saveCart(next);
        render();
      });
      listEl.appendChild(li);
    });
    const t = totals(cart);
    document.getElementById("sum-items").textContent = t.items;
    document.getElementById("sum-total").textContent = lira(t.sum);
    updateBadge();
  };

  document.getElementById("clear-cart").addEventListener("click", () => { saveCart([]); render(); });

  document.getElementById("checkout").addEventListener("submit", e => {
    e.preventDefault();
    const msg = document.getElementById("checkout-msg");
    if (!e.target.checkValidity()) {
      msg.textContent = "Please enter your name and phone number.";
      msg.className = "msg error";
      return;
    }
    saveCart([]);
    full.hidden = true;
    empty.hidden = true;
    done.hidden = false;
    updateBadge();
  });
  render();
}

// Contact form (demo: nothing is sent)
const contact = document.getElementById("contact-form");
if (contact) {
  contact.addEventListener("submit", e => {
    e.preventDefault();
    const status = document.getElementById("status");
    if (!contact.checkValidity()) {
      status.textContent = "Please fill in all fields with a valid email address.";
      status.className = "msg error";
      return;
    }
    status.textContent = "Thank you! This is a demo form, so no message was sent.";
    status.className = "msg ok";
    contact.reset();
  });
}

updateBadge();
