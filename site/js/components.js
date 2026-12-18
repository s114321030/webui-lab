const sharedHeader = `
  <div class="topbar">
    <div class="container topbar-inner">
      <div class="topbar-left">
      </div>
      <div class="topbar-right">
        <div class="google-sign-in" aria-label="Continue with Google"></div>
      </div>
    </div>
  </div>

  <header class="header">
    <div class="container header-inner">
      <a class="logo" href="index.html">
        <div class="logo-mark">R</div>
        <div class="brand-copy">
          <strong>R手交易平台</strong>
        </div>
      </a>


      <div class="header-actions">
        <a class="desktop-seller-link" href="index.html?page=seller">上架商品</a>
        <button class="theme-toggle" type="button" aria-label="切換深色模式" title="切換深色模式" aria-pressed="false">☾</button>
        <button class="sidebar-toggle" type="button" aria-label="開啟功能選單" title="開啟功能選單" aria-controls="mobile-sidebar" aria-expanded="false">☰</button>
        <div class="mobile-bottom-actions">          <div class="chat-bubble-wrap">
            <button class="chat-bubble" type="button" aria-label="聊天" title="聊天" aria-expanded="false">💬</button>
            <span class="chat-badge">0</span>
            <div class="action-panel" hidden>
              <strong>聊天</strong>
              <p>目前沒有新的聊天訊息。</p>
            </div>
          </div>
          <div class="cart-wrap">
            <button class="cart" type="button" aria-label="購物車" title="購物車" aria-expanded="false">🛒</button>
            <div class="action-panel" hidden>
              <strong>購物車</strong>
              <div class="cart-items"></div>
              <p class="cart-empty">目前購物車是空的。</p>
              <div class="cart-total" hidden><span></span><strong></strong></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="container header-search-row">
      <div class="search-box">
        <form class="search-bar" action="index.html" method="get">
          <input name="q" type="search" placeholder="搜尋商品、拍賣品、品牌" />
          <button class="search-btn">搜尋</button>
        </form>
        <div class="hot-search" id="recent-searches" aria-label="最近搜尋"></div>
      </div>
      <div class="mobile-account-links">
        <div class="google-sign-in" aria-label="Continue with Google"></div>
      </div>
    </div>
  </header>`;

const sharedSidebar = `
  <div class="mobile-sidebar-overlay" hidden>
    <button class="mobile-sidebar-scrim" type="button" aria-label="關閉功能選單" tabindex="-1"></button>
    <aside class="mobile-sidebar" id="mobile-sidebar" role="dialog" aria-modal="true" aria-labelledby="mobile-sidebar-title">
      <div class="mobile-sidebar-header">
        <h2 id="mobile-sidebar-title">功能選單</h2>
        <button class="mobile-sidebar-close" type="button" aria-label="關閉功能選單" title="關閉功能選單">×</button>
      </div>
      <button class="mobile-sidebar-item" type="button">上架商品<span aria-hidden="true">＋</span></button>
    </aside>
  </div>`;

const sharedFooter = `
  <footer class="footer">
    <div class="container footer-inner">
      <span>© 2026 Shop Demo</span>
      <span>Customer support 24/7</span>
    </div>
  </footer>`;

document.querySelector('[data-component="header"]').outerHTML = sharedHeader;
document.querySelector('.header').insertAdjacentHTML('afterend', sharedSidebar);
document.querySelector('[data-component="footer"]').outerHTML = sharedFooter;

const chatBadge = document.querySelector('.chat-badge');
chatBadge.hidden = Number(chatBadge.textContent.trim()) === 0;

const themeToggle = document.querySelector('.theme-toggle');

const updateThemeToggle = () => {
  const isDark = document.documentElement.dataset.theme === 'dark';
  const label = isDark ? '切換淺色模式' : '切換深色模式';
  themeToggle.textContent = isDark ? '☀' : '☾';
  themeToggle.setAttribute('aria-label', label);
  themeToggle.setAttribute('title', label);
  themeToggle.setAttribute('aria-pressed', String(isDark));
};

updateThemeToggle();

themeToggle.addEventListener('click', () => {
  const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = nextTheme;

  try {
    localStorage.setItem('theme', nextTheme);
  } catch {
    // Theme switching still works for the current page when storage is unavailable.
  }

  updateThemeToggle();
});

const sidebarToggle = document.querySelector('.sidebar-toggle');
const sidebarOverlay = document.querySelector('.mobile-sidebar-overlay');
const sidebarCloseButton = document.querySelector('.mobile-sidebar-close');
let sidebarCloseTimer;

function openSidebar() {
  window.clearTimeout(sidebarCloseTimer);
  sidebarOverlay.hidden = false;
  sidebarToggle.setAttribute('aria-expanded', 'true');
  document.body.classList.add('has-open-sidebar');
  window.requestAnimationFrame(() => sidebarOverlay.classList.add('is-open'));
  sidebarCloseButton.focus();
}

function closeSidebar() {
  if (sidebarOverlay.hidden) return;
  sidebarOverlay.classList.remove('is-open');
  sidebarToggle.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('has-open-sidebar');
  window.clearTimeout(sidebarCloseTimer);
  sidebarCloseTimer = window.setTimeout(() => {
    sidebarOverlay.hidden = true;
    sidebarToggle.focus();
  }, 220);
}

sidebarToggle.addEventListener('click', openSidebar);
sidebarCloseButton.addEventListener('click', closeSidebar);
document.querySelector('.mobile-sidebar-scrim').addEventListener('click', closeSidebar);
document.querySelector('.mobile-sidebar-item').addEventListener('click', () => {
  closeSidebar();
  window.navigateTo('index.html?page=seller');
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeSidebar();
});

const recentSearchesKey = 'recentSearches';
const recentSearches = document.querySelector('#recent-searches');
const searchForm = document.querySelector('.search-bar');
const searchInput = searchForm.querySelector('input[name="q"]');
recentSearches.className = 'search-autocomplete';
recentSearches.setAttribute('role', 'listbox');
recentSearches.hidden = true;
searchInput.setAttribute('autocomplete', 'off');
searchInput.setAttribute('aria-autocomplete', 'list');
searchInput.setAttribute('aria-controls', 'recent-searches');
searchInput.setAttribute('aria-expanded', 'false');

const readRecentSearches = () => {
  try {
    return JSON.parse(localStorage.getItem(recentSearchesKey)) || [];
  } catch {
    return [];
  }
};

const hideSearchSuggestions = () => {
  recentSearches.hidden = true;
  searchInput.setAttribute('aria-expanded', 'false');
};

const createSearchSuggestionIconContainer = () => {
  const iconContainer = document.createElement('span');
  iconContainer.className = 'search-suggestion-icon';
  iconContainer.setAttribute('aria-hidden', 'true');
  return iconContainer;
};

const createRecentSearchSuggestion = (term) => {
  const link = document.createElement('a');
  link.className = 'search-suggestion';
  link.href = `index.html?page=search&q=${encodeURIComponent(term)}`;
  link.setAttribute('role', 'option');
  const iconContainer = createSearchSuggestionIconContainer();
  iconContainer.textContent = '↺';
  const label = document.createElement('span');
  label.textContent = term;
  link.append(iconContainer, label);
  return link;
};

const createProductSearchSuggestion = (product) => {
  const link = document.createElement('a');
  link.className = 'search-suggestion';
  link.href = `index.html?page=product&id=${product.id}`;
  link.setAttribute('role', 'option');
  const iconContainer = createSearchSuggestionIconContainer();
  const thumbnail = product.images?.[0];
  const isImageUrl = typeof thumbnail === 'string'
    && (thumbnail.startsWith('./') || thumbnail.startsWith('/')
      || thumbnail.startsWith('data:image/') || thumbnail.startsWith('http://')
      || thumbnail.startsWith('https://'));
  if (isImageUrl) {
    const image = document.createElement('img');
    image.src = thumbnail;
    image.alt = '';
    iconContainer.append(image);
  } else {
    iconContainer.textContent = thumbnail || '📦';
  }
  const details = document.createElement('span');
  details.className = 'search-suggestion-details';
  const name = document.createElement('strong');
  name.textContent = product.name;
  const meta = document.createElement('small');
  meta.textContent = `${window.PRODUCT_CATEGORIES[product.category].name} · $${product.price}`;
  details.append(name, meta);
  link.append(iconContainer, details);
  return link;
};

const renderSearchSuggestions = () => {
  const query = searchInput.value.trim();
  recentSearches.replaceChildren();

  if (!query) {
    const searches = readRecentSearches();
    if (!searches.length) {
      hideSearchSuggestions();
      return;
    }
        
    const heading = document.createElement('span');
    heading.className = 'search-autocomplete-heading';
    heading.textContent = '最近搜尋';
    recentSearches.append(heading);
    searches.forEach((term) => {
      recentSearches.append(createRecentSearchSuggestion(term));
    });
  } else {
    const keyword = query.toLocaleLowerCase();
    const matches = window.PRODUCTS.filter((product) =>
      window.matchesProductSearch(product, keyword)
    ).slice(0, 7);

    if (!matches.length) {
      const empty = document.createElement('span');
      empty.className = 'search-autocomplete-empty';
      empty.textContent = '找不到符合的商品';
      recentSearches.append(empty);
    }

    matches.forEach((product) => {
      recentSearches.append(createProductSearchSuggestion(product));
    });
  }

  recentSearches.hidden = false;
  searchInput.setAttribute('aria-expanded', 'true');
};

searchForm.addEventListener('submit', (event) => {
  const term = searchInput.value.trim();
  if (!term) {
    event.preventDefault();
    return;
  }
  const searches = readRecentSearches().filter((item) => item.toLowerCase() !== term.toLowerCase());
  searches.unshift(term);
  localStorage.setItem(recentSearchesKey, JSON.stringify(searches.slice(0, 5)));
});

searchInput.addEventListener('focus', renderSearchSuggestions);
searchInput.addEventListener('input', renderSearchSuggestions);
searchInput.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') hideSearchSuggestions();
});

document.addEventListener('keydown', (event) => {
  const isTextEntry = event.target instanceof HTMLElement
    && (event.target.isContentEditable || event.target.matches('input, textarea, select'));
  if (event.key !== '/' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || isTextEntry) return;
  event.preventDefault();
  searchInput.focus();
});

document.addEventListener('click', (event) => {
  if (!searchForm.contains(event.target)) hideSearchSuggestions();
});

const actionButtons = document.querySelectorAll('.chat-bubble, .cart');
const actionPanels = document.querySelectorAll('.action-panel');
const panelButtons = [...actionButtons];

const closeAllPanels = () => {
  actionPanels.forEach((panel) => panel.hidden = true);
  panelButtons.forEach((button) => button.setAttribute('aria-expanded', 'false'));
};

actionButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const panel = button.parentElement.querySelector('.action-panel');
    const isOpen = !panel.hidden;
    closeAllPanels();
    panel.hidden = isOpen;
    button.setAttribute('aria-expanded', String(!isOpen));
    if (button.classList.contains('cart')) renderCart();
  });
});

let cartAccountId = null;
const getCartStorageKey = () => cartAccountId == null
  ? 'cart:guest'
  : `cart:${cartAccountId}`;
const setCartAccount = (user) => {
  const nextAccountId = user?.id == null ? null : String(user.id);
  if (cartAccountId === nextAccountId) return;
  cartAccountId = nextAccountId;

  if (nextAccountId) {
    try {
      const legacyCart = localStorage.getItem('cart');
      if (legacyCart !== null && localStorage.getItem(getCartStorageKey()) === null) {
        localStorage.setItem(getCartStorageKey(), legacyCart);
      }
      localStorage.removeItem('cart');
    } catch {
      // Account switching still works for the current page when storage is unavailable.
    }
  }

  renderCart();
};
const cartItems = document.querySelector('.cart-items');
const cartEmpty = document.querySelector('.cart-empty');
const cartTotal = document.querySelector('.cart-total');
const cartSnackbar = document.createElement('div');
cartSnackbar.className = 'cart-snackbar';
cartSnackbar.setAttribute('role', 'status');
cartSnackbar.setAttribute('aria-live', 'polite');
cartSnackbar.hidden = true;
const cartSnackbarIcon = document.createElement('span');
cartSnackbarIcon.className = 'cart-snackbar-icon';
cartSnackbarIcon.setAttribute('aria-hidden', 'true');
const cartSnackbarMessage = document.createElement('span');
cartSnackbar.append(cartSnackbarIcon, cartSnackbarMessage);
document.body.append(cartSnackbar);

const getProductStock = (product) => Number.isSafeInteger(product.quantity) && product.quantity > 0
  ? product.quantity
  : 1;

const readCart = () => {
  try {
    const savedCart = JSON.parse(localStorage.getItem(getCartStorageKey()) || '[]');
    if (!Array.isArray(savedCart)) return [];
    return savedCart.flatMap((item) => {
      if (!Number.isInteger(item.productId) || !Number.isInteger(item.quantity) || item.quantity <= 0) return [];
      const product = window.PRODUCTS.find((entry) => entry.id === item.productId);
      if (!product) return [];
      const stock = getProductStock(product);
      return [{ productId: item.productId, quantity: Math.min(item.quantity, stock) }];
    });
  } catch {
    return [];
  }
};

const createCartQuantityControls = (product, quantity) => {
  const quantityControls = document.createElement('div');
  quantityControls.className = 'cart-quantity';
  [
    { delta: -1, label: '−', action: '減少' },
    { delta: 1, label: '+', action: '增加' }
  ].forEach(({ delta, label, action }) => {
    const button = document.createElement('button');
    button.className = 'cart-quantity-button';
    button.type = 'button';
    button.dataset.productId = String(product.id);
    button.dataset.cartDelta = String(delta);
    button.setAttribute('aria-label', `${action}${product.name}數量`);
    if (delta > 0 && quantity >= getProductStock(product)) {
      button.disabled = true;
    }
    button.textContent = label;
    quantityControls.append(button);
  });
  const quantityLabel = document.createElement('span');
  quantityLabel.className = 'cart-quantity-value';
  quantityLabel.textContent = String(quantity);
  quantityControls.insertBefore(quantityLabel, quantityControls.lastChild);
  return quantityControls;
};

const createCartItemRow = (item, product) => {
  const row = document.createElement('div');
  row.className = 'cart-item';
  const link = document.createElement('a');
  link.className = 'cart-item-link';
  link.href = `index.html?page=product&id=${product.id}`;
  link.setAttribute('aria-label', `查看商品：${product.name}`);
  const image = document.createElement('span');
  image.className = 'cart-item-image';
  if (product.images[0].startsWith('./api/products/') || product.images[0].startsWith('/api/products/')) {
    const productImage = document.createElement('img');
    productImage.src = product.images[0];
    productImage.alt = '';
    image.append(productImage);
  } else {
    image.textContent = product.images[0];
  }
  const details = document.createElement('div');
  details.className = 'cart-item-details';
  const name = document.createElement('span');
  name.className = 'cart-item-name';
  name.textContent = product.name;
  const price = document.createElement('small');
  price.textContent = `$${product.price} / 件`;
  details.append(name, price);
  link.append(image, details);

  const actions = document.createElement('div');
  actions.className = 'cart-item-actions';
  actions.append(createCartQuantityControls(product, item.quantity));
  const subtotal = document.createElement('strong');
  subtotal.className = 'cart-item-subtotal';
  subtotal.textContent = `$${product.price * item.quantity}`;
  actions.append(subtotal);
  row.append(link, actions);
  return row;
};

const renderCart = () => {
  const cart = readCart();
  const quantity = cart.reduce((total, item) => total + item.quantity, 0);
  const amount = cart.reduce((total, item) => {
    const product = window.PRODUCTS.find((entry) => entry.id === item.productId);
    return total + product.price * item.quantity;
  }, 0);

  cartEmpty.hidden = quantity > 0;
  cartItems.replaceChildren();

  cart.forEach((item) => {
    const product = window.PRODUCTS.find((entry) => entry.id === item.productId);
    cartItems.append(createCartItemRow(item, product));
  });

  cartTotal.hidden = quantity === 0;
  cartTotal.querySelector('span').textContent = `共 ${quantity} 件`;
  cartTotal.querySelector('strong').textContent = `合計 $${amount}`;
};

let cartFeedbackTimer;

const showCartSnackbar = (text, state) => {
  cartSnackbar.dataset.state = state;
  cartSnackbarIcon.textContent = state === 'success' ? '✓' : '!';
  cartSnackbarMessage.textContent = text;
  cartSnackbar.hidden = false;
  cartSnackbar.classList.remove('show');
  void cartSnackbar.offsetWidth;
  cartSnackbar.classList.add('show');
  window.clearTimeout(cartFeedbackTimer);
  cartFeedbackTimer = window.setTimeout(() => {
    cartSnackbar.hidden = true;
  }, 2900);
};

const changeCartQuantity = (productId, delta) => {
  const product = window.PRODUCTS.find((entry) => entry.id === Number(productId));
  if (!product) {
    showCartSnackbar('加入購物車失敗', 'error');
    return;
  }

  const cart = readCart();
  const existingIndex = cart.findIndex((item) => item.productId === product.id);
  const existingItem = cart[existingIndex];
  if (!existingItem && delta < 0) return;

  const nextQuantity = (existingItem?.quantity || 0) + delta;
  const stock = getProductStock(product);
  if (delta > 0 && nextQuantity > stock) {
    showCartSnackbar(`此商品最多只能加入 ${stock} 件`, 'error');
    return;
  }
  if (nextQuantity <= 0) cart.splice(existingIndex, 1);
  else if (existingItem) existingItem.quantity = nextQuantity;
  else cart.push({ productId: product.id, quantity: nextQuantity });

  try {
    localStorage.setItem(getCartStorageKey(), JSON.stringify(cart));
  } catch {
    showCartSnackbar(delta > 0 ? '加入購物車失敗' : '購物車更新失敗', 'error');
    return;
  }
  renderCart();
  if (delta > 0) showCartSnackbar('成功加入購物車', 'success');
};

cartItems.addEventListener('click', (event) => {
  const button = event.target.closest('.cart-quantity-button');
  if (!button) return;
  event.stopPropagation();
  changeCartQuantity(button.dataset.productId, Number(button.dataset.cartDelta));
});

window.addToCart = (productId) => {
  changeCartQuantity(productId, 1);
};

document.addEventListener('click', (event) => {
  const addToCartButton = event.target.closest('.add-to-cart');
  if (!addToCartButton) return;
  const productId = new URLSearchParams(window.location.search).get('id') || '1';
  window.addToCart(productId);
});

window.addEventListener('storage', (event) => {
  if (event.key === getCartStorageKey()
    || event.key?.startsWith('cart:')
    || event.key === null) renderCart();
});

renderCart();

window.addEventListener('auth:changed', (event) => {
  setCartAccount(event.detail?.user);
});

document.addEventListener('click', (event) => {
  if (!event.target.closest('.chat-bubble-wrap, .cart-wrap')) {
    closeAllPanels();
  }
});

const backToTop = document.querySelector('.back-to-top');

if (backToTop) {
  window.addEventListener('scroll', () => {
    backToTop.classList.toggle('is-visible', window.scrollY > 80);
  });

  backToTop.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

const authScript = document.createElement('script');
authScript.src = 'js/auth.js';
document.body.append(authScript);