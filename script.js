/* Sweet Bakery - script.js
 * One script for the whole site. It contains three parts:
 *   1) site.js    menu button, product filters, contact form
 *   2) cart.js    shopping cart (WhatsApp number is set at the top of that part)
 *   3) social.js  Instagram link (username is set at the top of that part)
 */

/* ===================== 1) Site ===================== */
(function () {
  'use strict';

  // Mobile menu
  var header = document.querySelector('.site-header');
  var menuBtn = document.querySelector('.menu-btn');
  if (header && menuBtn) {
    var setOpen = function (open) {
      header.classList.toggle('nav-open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
    };
    menuBtn.addEventListener('click', function () { setOpen(!header.classList.contains('nav-open')); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
    header.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('.main-nav a')) setOpen(false);
    });
  }

  // Product filters
  var filterBar = document.querySelector('.filters');
  if (filterBar) {
    var cards = Array.prototype.slice.call(document.querySelectorAll('.product[data-category]'));
    var status = document.getElementById('filter-status');
    filterBar.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-filter]') : null;
      if (!btn) return;
      var wanted = btn.getAttribute('data-filter');
      Array.prototype.forEach.call(filterBar.querySelectorAll('[data-filter]'), function (b) {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      var shown = 0;
      cards.forEach(function (card) {
        var match = wanted === 'all' || card.getAttribute('data-category') === wanted;
        card.hidden = !match;
        if (match) shown++;
      });
      if (status) status.textContent = shown + (shown === 1 ? ' product shown' : ' products shown');
    });
  }

  // Contact form: opens the visitor's email app with the message filled in
  var form = document.getElementById('contact-form');
  if (form) {
    var note = document.getElementById('form-note');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = form.elements;
      var subject = 'Sweet Bakery: ' + f['topic'].value;
      var body = 'Name: ' + f['name'].value + '\nEmail: ' + f['email'].value + '\n\n' + f['message'].value;
      if (note) note.hidden = false;
      window.location.href = 'mailto:hello@sweetbakery.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    });
  }
})();

/* ===================== 2) Cart ===================== */

/* Sweet Bakery - shopping cart
 * Include on EVERY page (before </body>):
 *   <link rel="stylesheet" href="cart.css">
 *   <script src="cart.js"></script>
 * No other change is needed: the "Order" buttons on the product cards
 * are picked up automatically and turned into "add to cart" buttons.
 */
(function () {
  'use strict';

  /* ---------------- Settings ---------------- */
  // Bakery WhatsApp number with country code, digits only (e.g. '905551234567').
  // When set, "Place order" opens WhatsApp with the order text filled in.
  var WHATSAPP_NUMBER = '';

  var STORAGE_KEY = 'sweetBakeryCart';
  var CART_PAGE = 'cart.html';
  var CONTACT_PAGE = 'contact.html';
  var PRODUCTS_PAGE = 'products.html';
  var CURRENCY = '\u20BA'; // ₺

  /* ---------------- Helpers ---------------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function slug(s) {
    return String(s).toLowerCase().trim().replace(/[^a-z0-9\u00c0-\u024f]+/gi, '-').replace(/^-+|-+$/g, '');
  }

  function money(n) {
    return CURRENCY + Number(n).toLocaleString('tr-TR');
  }

  function parsePrice(str) {
    var m = String(str).match(/\u20BA\s*([\d.,]+)/);
    if (!m) return NaN;
    var s = m[1].replace(/[.,]+$/, '');
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(',', '.');
    return parseFloat(s);
  }

  /* ---------------- Storage ---------------- */
  var memory = [];

  function load() {
    var data;
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      data = raw ? JSON.parse(raw) : [];
    } catch (e) {
      data = memory;
    }
    if (!Array.isArray(data)) return [];
    return data.filter(function (it) {
      return it && typeof it.name === 'string' && isFinite(it.price) && it.qty > 0;
    });
  }

  function save(items) {
    memory = items;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch (e) { /* private mode */ }
    refreshBadges();
  }

  function countItems(items) {
    return items.reduce(function (n, it) { return n + it.qty; }, 0);
  }

  function totalOf(items) {
    return items.reduce(function (n, it) { return n + it.price * it.qty; }, 0);
  }

  function addItem(p) {
    var items = load();
    var id = slug(p.name);
    var found = null;
    for (var i = 0; i < items.length; i++) if (items[i].id === id) found = items[i];
    if (found) found.qty = Math.min(99, found.qty + 1);
    else items.push({ id: id, name: p.name, price: p.price, emoji: p.emoji, qty: 1 });
    save(items);
  }

  function changeQty(id, delta) {
    var items = load();
    items.forEach(function (it) { if (it.id === id) it.qty = Math.min(99, it.qty + delta); });
    save(items.filter(function (it) { return it.qty > 0; }));
  }

  function removeItem(id) {
    save(load().filter(function (it) { return it.id !== id; }));
  }

  /* ---------------- Badge, floating button, toast ---------------- */
  function refreshBadges() {
    var n = countItems(load());
    var badges = document.querySelectorAll('.sb-count');
    for (var i = 0; i < badges.length; i++) {
      badges[i].textContent = n;
      badges[i].hidden = n === 0;
    }
  }

  var isCartPage = false;

  function injectNavLink() {
    // The page already has its own cart link in the header: just use it.
    if (document.querySelector('.sb-nav-cart')) return true;
    var contact = document.querySelector('header a[href$="' + CONTACT_PAGE + '"], nav a[href$="' + CONTACT_PAGE + '"]');
    if (!contact) return false;
    var a = document.createElement('a');
    a.href = CART_PAGE;
    a.className = 'sb-nav-cart';
    a.innerHTML = '\uD83D\uDED2 Cart <span class="sb-count" hidden>0</span>';
    if (isCartPage) a.setAttribute('aria-current', 'page');
    var li = contact.closest('li');
    if (li && li.parentNode) {
      var newLi = document.createElement('li');
      newLi.appendChild(a);
      li.parentNode.insertBefore(newLi, li.nextSibling);
    } else {
      contact.parentNode.insertBefore(a, contact.nextSibling);
    }
    return true;
  }

  function injectFab() {
    var a = document.createElement('a');
    a.href = CART_PAGE;
    a.className = 'sb-fab';
    a.setAttribute('aria-label', 'Open cart');
    a.innerHTML = '\uD83D\uDED2<span class="sb-count" hidden>0</span>';
    document.body.appendChild(a);
  }

  var toastTimer = null;
  function showToast(message) {
    var t = document.getElementById('sb-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'sb-toast';
      t.setAttribute('role', 'status');
      t.setAttribute('aria-live', 'polite');
      document.body.appendChild(t);
    }
    t.innerHTML = '<span>' + esc(message) + '</span> <a href="' + CART_PAGE + '">View cart</a>';
    t.classList.add('sb-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('sb-show'); }, 2800);
  }

  /* ---------------- Product detection ---------------- */
  function isOrderButton(el) {
    // A button showing "Added ✓" is still an add button (fast double clicks).
    if (el.hasAttribute('data-sb-busy')) return true;
    if (el.hasAttribute('data-add-to-cart') || el.classList.contains('add-to-cart')) return true;
    var label = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!label || label.length > 30) return false;
    if (!/\b(order|add to cart|add to basket|sepete ekle)|sipari\u015F/i.test(label)) return false;
    if (el.tagName === 'A') {
      var href = el.getAttribute('href') || '';
      return href === '' || href === '#' || /contact\.html/i.test(href) || /^javascript:/i.test(href);
    }
    return el.tagName === 'BUTTON';
  }

  // Climb from the button to the smallest block holding exactly one price + a heading.
  function readProduct(btn) {
    var node = btn.parentElement;
    while (node && node !== document.body) {
      var prices = (node.textContent || '').match(/\u20BA\s*[\d.,]+/g);
      if (prices && prices.length > 1) return null;
      if (prices && prices.length === 1) {
        var h = node.querySelector('h1,h2,h3,h4,h5,h6');
        if (h) {
          var price = parsePrice(prices[0]);
          var name = (h.textContent || '').replace(/\s+/g, ' ').trim();
          if (!name || !isFinite(price)) return null;
          var emoji = '\uD83E\uDDC1';
          try {
            var m = (node.textContent || '').match(/\p{Extended_Pictographic}/u);
            if (m) emoji = m[0];
          } catch (e) { /* old browser: keep default */ }
          return { name: name, price: price, emoji: emoji };
        }
      }
      node = node.parentElement;
    }
    return null;
  }

  function onDocumentClick(e) {
    var el = e.target.closest ? e.target.closest('a, button') : null;
    if (!el || el.closest('#cart-root')) return;
    if (!isOrderButton(el)) return;
    var product = readProduct(el);
    if (!product) return; // not on a product card: let the link behave normally
    e.preventDefault();
    addItem(product);
    showToast(product.name + ' added to cart');
    flash(el);
  }

  function flash(el) {
    if (el.getAttribute('data-sb-busy')) return;
    var original = el.innerHTML;
    el.setAttribute('data-sb-busy', '1');
    el.classList.add('sb-added');
    el.textContent = 'Added \u2713';
    setTimeout(function () {
      el.innerHTML = original;
      el.classList.remove('sb-added');
      el.removeAttribute('data-sb-busy');
    }, 1200);
  }

  /* ---------------- Cart page ---------------- */
  var view = 'cart'; // 'cart' | 'summary' | 'sent'
  var lastMessage = '';
  var lastName = '';

  function lineHtml(it) {
    var n = esc(it.name);
    return '<li class="sb-line" data-id="' + esc(it.id) + '">' +
      '<span class="sb-emoji" aria-hidden="true">' + esc(it.emoji || '\uD83E\uDDC1') + '</span>' +
      '<div class="sb-info"><strong>' + n + '</strong><span class="sb-unit">' + money(it.price) + ' each</span></div>' +
      '<div class="sb-qty">' +
        '<button type="button" data-action="dec" aria-label="Decrease quantity of ' + n + '">\u2212</button>' +
        '<span aria-live="polite">' + it.qty + '</span>' +
        '<button type="button" data-action="inc" aria-label="Increase quantity of ' + n + '">+</button>' +
      '</div>' +
      '<strong class="sb-line-total">' + money(it.price * it.qty) + '</strong>' +
      '<button type="button" class="sb-remove" data-action="remove" aria-label="Remove ' + n + '">\u2715</button>' +
    '</li>';
  }

  var FULL_HTML =
    '<div class="sb-cart-grid">' +
      '<section class="sb-card" aria-labelledby="sb-items-title">' +
        '<div class="sb-card-head"><h2 id="sb-items-title">Items</h2>' +
        '<button type="button" class="sb-link" data-action="clear">Clear cart</button></div>' +
        '<ul id="sb-lines" class="sb-lines"></ul>' +
        '<a class="sb-link" href="' + PRODUCTS_PAGE + '">\u2190 Keep shopping</a>' +
      '</section>' +
      '<aside class="sb-card sb-summary" aria-labelledby="sb-sum-title">' +
        '<h2 id="sb-sum-title">Order summary</h2>' +
        '<div class="sb-total-row"><span>Total</span><strong id="sb-total"></strong></div>' +
        '<form id="sb-checkout" novalidate>' +
          '<label>Name<input name="name" required autocomplete="name"></label>' +
          '<label>Phone<input name="phone" type="tel" required autocomplete="tel"></label>' +
          '<fieldset><legend>Receive your order</legend>' +
            '<label class="sb-radio"><input type="radio" name="method" value="pickup" checked> Pick up at the bakery</label>' +
            '<label class="sb-radio"><input type="radio" name="method" value="delivery"> Delivery</label>' +
          '</fieldset>' +
          '<label id="sb-addr-wrap" hidden>Delivery address<textarea name="address" rows="2" autocomplete="street-address"></textarea></label>' +
          '<label>Note (optional)<textarea name="note" rows="2" placeholder="Writing on the cake, allergies, time..."></textarea></label>' +
          '<p class="sb-error" id="sb-error" role="alert" hidden></p>' +
          '<button class="sb-btn" type="submit">Place order</button>' +
        '</form>' +
      '</aside>' +
    '</div>';

  var EMPTY_HTML =
    '<div class="sb-empty"><div class="sb-empty-icon" aria-hidden="true">\uD83E\uDDFA</div>' +
    '<h2>Your cart is empty</h2><p>Add something sweet and it will show up here.</p>' +
    '<a class="sb-btn" href="' + PRODUCTS_PAGE + '">Browse products</a></div>';

  function renderCartPage() {
    var root = document.getElementById('cart-root');
    if (!root) return;
    var items = load();
    var mode = view !== 'cart' ? view : (items.length ? 'full' : 'empty');

    if (root.getAttribute('data-mode') !== mode) {
      root.setAttribute('data-mode', mode);
      if (mode === 'full') root.innerHTML = FULL_HTML;
      else if (mode === 'empty') root.innerHTML = EMPTY_HTML;
      else if (mode === 'sent') {
        root.innerHTML = '<div class="sb-empty"><div class="sb-empty-icon" aria-hidden="true">\uD83C\uDF82</div>' +
          '<h2>Thank you' + (lastName ? ', ' + esc(lastName) : '') + '!</h2>' +
          '<p>Your order was opened in WhatsApp. Press send there to complete it.</p>' +
          '<a class="sb-btn" href="' + PRODUCTS_PAGE + '">Back to products</a></div>';
      } else if (mode === 'summary') {
        root.innerHTML = '<div class="sb-card sb-summary-view"><h2>Your order</h2>' +
          '<p>Online ordering is not connected yet. Copy your order below and send it to us from the Contact page.</p>' +
          '<textarea id="sb-order-text" readonly rows="10"></textarea>' +
          '<div class="sb-actions">' +
            '<button type="button" class="sb-btn" data-action="copy">Copy order</button>' +
            '<a class="sb-btn sb-btn-alt" href="' + CONTACT_PAGE + '">Go to Contact</a>' +
            '<button type="button" class="sb-link" data-action="back">\u2190 Back to cart</button>' +
          '</div><p class="sb-ok" id="sb-copied" role="status" hidden>Copied!</p></div>';
        root.querySelector('#sb-order-text').value = lastMessage;
      }
    }

    if (mode === 'full') {
      root.querySelector('#sb-lines').innerHTML = items.map(lineHtml).join('');
      root.querySelector('#sb-total').textContent = money(totalOf(items));
    }
  }

  function buildMessage(items, f) {
    var lines = ['New order - Sweet Bakery', ''];
    items.forEach(function (it) {
      lines.push('\u2022 ' + it.qty + ' x ' + it.name + ' - ' + money(it.price * it.qty));
    });
    lines.push('', 'Total: ' + money(totalOf(items)), '');
    lines.push('Name: ' + f.name);
    lines.push('Phone: ' + f.phone);
    lines.push(f.method === 'delivery' ? 'Delivery to: ' + f.address : 'Pick up at the bakery');
    if (f.note) lines.push('Note: ' + f.note);
    return lines.join('\n');
  }

  function onCartSubmit(e) {
    if (!e.target || e.target.id !== 'sb-checkout') return;
    e.preventDefault();
    var form = e.target;
    var err = form.querySelector('#sb-error');
    var f = {
      name: form.elements.name.value.trim(),
      phone: form.elements.phone.value.trim(),
      method: form.elements.method.value,
      address: form.elements.address.value.trim(),
      note: form.elements.note.value.trim()
    };
    var problem = '';
    if (!f.name) problem = 'Please enter your name.';
    else if (f.phone.replace(/\D/g, '').length < 7) problem = 'Please enter a valid phone number.';
    else if (f.method === 'delivery' && !f.address) problem = 'Please enter your delivery address.';
    if (problem) {
      err.textContent = problem;
      err.hidden = false;
      return;
    }
    err.hidden = true;

    var items = load();
    if (!items.length) return;
    lastMessage = buildMessage(items, f);
    lastName = f.name;

    if (WHATSAPP_NUMBER) {
      window.open('https://wa.me/' + WHATSAPP_NUMBER.replace(/\D/g, '') + '?text=' + encodeURIComponent(lastMessage), '_blank');
      save([]);
      view = 'sent';
    } else {
      view = 'summary';
    }
    renderCartPage();
    window.scrollTo(0, 0);
  }

  function copyOrder() {
    var ta = document.getElementById('sb-order-text');
    var done = function () {
      var ok = document.getElementById('sb-copied');
      if (ok) ok.hidden = false;
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(ta.value).then(done, function () { ta.select(); });
    } else {
      ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { /* user can copy manually */ }
    }
  }

  function onCartClick(e) {
    var btn = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!btn) return;
    var action = btn.getAttribute('data-action');
    var line = btn.closest('[data-id]');
    var id = line ? line.getAttribute('data-id') : null;
    if (action === 'inc' && id) changeQty(id, 1);
    else if (action === 'dec' && id) changeQty(id, -1);
    else if (action === 'remove' && id) removeItem(id);
    else if (action === 'clear') save([]);
    else if (action === 'copy') { copyOrder(); return; }
    else if (action === 'back') view = 'cart';
    else return;
    renderCartPage();
  }

  function onCartChange(e) {
    if (e.target && e.target.name === 'method') {
      var wrap = document.getElementById('sb-addr-wrap');
      if (wrap) wrap.hidden = e.target.value !== 'delivery';
    }
  }

  /* ---------------- Init ---------------- */
  function init() {
    isCartPage = !!document.getElementById('cart-root');
    var navOk = injectNavLink();
    if (!isCartPage && !navOk) injectFab();
    if (navOk) document.body.classList.add('sb-has-nav-cart');
    refreshBadges();

    document.addEventListener('click', onDocumentClick, true);
    // Keep the badge in sync when the cart changes in another tab.
    window.addEventListener('storage', function (e) {
      if (e.key === STORAGE_KEY) { refreshBadges(); if (isCartPage && view === 'cart') renderCartPage(); }
    });

    if (isCartPage) {
      var root = document.getElementById('cart-root');
      root.addEventListener('click', onCartClick);
      root.addEventListener('submit', onCartSubmit);
      root.addEventListener('change', onCartChange);
      renderCartPage();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();


/* ===================== 3) Instagram ===================== */
/* Sweet Bakery - social media links (social.js)
 * Add to EVERY page, next to cart.js (before </body>):
 *   <link rel="stylesheet" href="social.css">
 *   <script src="social.js"></script>
 * It adds the links to the footer of every page and a "Follow us" box on contact.html.
 */
(function () {
  'use strict';

  /* ---------------- Settings ---------------- */
  // Placeholder account: replace with the real Instagram username (without @).
  var INSTAGRAM_USERNAME = 'sweetbakery_demo';

  var INSTAGRAM_ICON =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
    '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/>' +
    '<circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>';

  var SOCIALS = [
    {
      name: 'Instagram',
      handle: '@' + INSTAGRAM_USERNAME,
      url: 'https://www.instagram.com/' + encodeURIComponent(INSTAGRAM_USERNAME) + '/',
      icon: INSTAGRAM_ICON
    }
  ];

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function linksHtml() {
    return SOCIALS.map(function (s) {
      return '<a class="sb-social-link" href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer" ' +
        'aria-label="' + esc(s.name) + ' ' + esc(s.handle) + '">' + s.icon + '<span>' + esc(s.handle) + '</span></a>';
    }).join('');
  }

  function init() {
    if (document.querySelector('.sb-social, .sb-social-box')) return; // already added

    // 1) Footer on every page
    var footer = document.querySelector('footer');
    if (footer) {
      var bar = document.createElement('div');
      bar.className = 'sb-social';
      bar.innerHTML = '<span class="sb-social-label">Follow us</span>' + linksHtml();
      var copy = footer.querySelector('.copyright');
      if (copy && copy.parentNode === footer) footer.insertBefore(bar, copy);
      else footer.appendChild(bar);
    }

    // 2) Contact page: a "Follow us" box before the footer
    if (/contact(\.html)?\/?$/i.test(location.pathname)) {
      var box = document.createElement('section');
      box.className = 'sb-social-box';
      box.innerHTML = '<h2>Follow us</h2><p>See fresh bakes, daily specials and behind-the-scenes in the kitchen.</p>' +
        '<div class="sb-social-links">' + linksHtml() + '</div>';
      var anchor = footer || null;
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor);
      else document.body.appendChild(box);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
