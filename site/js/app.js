const app = document.querySelector('#app');
const homeTitle = 'R手交易平台';
let resizeProductGallery = () => {};

const appUrl = () => new URL('index.html', window.location.href);

const appUrlWithParams = (params) => {
  const url = appUrl();
  url.search = params.toString();
  return url;
};

const navigateTo = (destination, replace = false) => {
  const url = new URL(destination, window.location.href);
  if (url.origin !== window.location.origin) return;

  const nextLocation = `${url.pathname}${url.search}${url.hash}`;
  if (replace) window.history.replaceState({}, '', nextLocation);
  else window.history.pushState({}, '', nextLocation);

  renderRoute();
};

window.navigateTo = navigateTo;

const productUrl = (productId) => {
  const params = new URLSearchParams({ page: 'product', id: String(productId) });
  return appUrlWithParams(params);
};

const categoryUrl = (categoryId) => {
  const params = new URLSearchParams({ page: 'category', type: categoryId });
  return appUrlWithParams(params);
};

const productCard = (product) => `
  <a class="product-card" href="${productUrl(product.id)}">
    <div class="product-image">${product.images[0]}</div>
    <div class="product-info">
      <p class="product-name">${product.name}</p>
      <div class="product-price"><span class="price-main">$${product.price}</span></div>
    </div>
  </a>`;

const sortProducts = (products, sort) => {
  products.sort((first, second) => {
    if (sort === 'oldest') return first.date.localeCompare(second.date);
    if (sort === 'cheap') return first.price - second.price;
    if (sort === 'expensive') return second.price - first.price;
    return second.date.localeCompare(first.date);
  });
  return products;
};

const renderHome = () => {
  app.className = '';
  app.innerHTML = `
    <section class="section">
      <div class="container">
        <div class="section-header">
          <div class="section-title"><span class="dot"></span><span>商品分類</span></div>
        </div>
        <div class="category-row" id="home-categories"></div>
      </div>
    </section>
    <section class="section">
      <div class="container">
        <div class="section-header">
          <div class="section-title"><span class="dot"></span><span>每日推薦</span></div>
        </div>
        <div class="product-grid" id="home-products"></div>
      </div>
    </section>`;

  document.querySelector('#home-categories').innerHTML = Object.entries(window.PRODUCT_CATEGORIES)
    .map(([id, category]) => `
      <a class="category-card" href="${categoryUrl(id)}">
        <div class="category-icon">${category.icon}</div>
        <p>${category.name}</p>
      </a>`)
    .join('');
  document.querySelector('#home-products').innerHTML = window.PRODUCTS.map(productCard).join('');
  document.title = homeTitle;
};

const listingControls = ({ sort, priceMax, maxPrice, label }) => `
  <div class="controls-row">
    <div class="sort-bar" aria-label="商品排序">
      <label for="page-sort">排序</label>
      <select id="page-sort">
        <option value="newest">最新上架</option>
        <option value="oldest">最早上架</option>
        <option value="cheap">價格由低到高</option>
        <option value="expensive">價格由高到低</option>
      </select>
    </div>
    <form class="filter-bar" id="page-filter" aria-label="價格過濾">
      <div class="price-filter">
        <span class="filter-label">${label}</span>
        <div class="price-range-control">
          <div class="price-slider">
            <div class="price-track-fill"></div>
            <input class="price-range price-range-max" id="page-price-range-max" type="range"
              min="0" max="${maxPrice}" value="${priceMax}" aria-label="最高價格滑桿" />
          </div>
          <input class="price-input" id="page-price-max" name="priceMax" type="number"
            min="0" max="${maxPrice}" value="${priceMax}" placeholder="最高" aria-label="最高價格" />
        </div>
      </div>
      <button type="submit">套用</button>
    </form>
  </div>`;

const bindListingControls = (params, maxPrice) => {
  const sortSelect = document.querySelector('#page-sort');
  const priceInput = document.querySelector('#page-price-max');
  const priceRange = document.querySelector('#page-price-range-max');
  const priceFill = document.querySelector('.price-track-fill');
  const selectedSort = params.get('sort') || 'newest';
  sortSelect.value = selectedSort;

  const updatePriceRange = () => {
    const value = Number(priceRange.value);
    const sliderWidth = priceRange.clientWidth;
    const thumbRadius = 8;
    const fillWidth = thumbRadius + (value / maxPrice) * (sliderWidth - thumbRadius * 2);
    priceFill.style.width = `${fillWidth}px`;
  };

  sortSelect.addEventListener('change', () => {
    params.set('sort', sortSelect.value);
    navigateTo(appUrlWithParams(params));
  });
  priceRange.addEventListener('input', () => {
    priceInput.value = priceRange.value;
    updatePriceRange();
  });
  priceInput.addEventListener('input', () => {
    const value = Math.max(0, Math.min(Number(priceInput.value) || 0, maxPrice));
    priceRange.value = String(value);
    updatePriceRange();
  });
  document.querySelector('#page-filter').addEventListener('submit', (event) => {
    event.preventDefault();
    const value = priceInput.value;
    if (value) params.set('priceMax', value);
    else params.delete('priceMax');
    navigateTo(appUrlWithParams(params));
  });

  updatePriceRange();
};

const selectedMaxPrice = (params, maxPrice) => {
  const value = Number(params.get('priceMax'));
  return params.has('priceMax') && Number.isFinite(value)
    ? Math.max(0, Math.min(value, maxPrice))
    : maxPrice;
};

const renderCategory = (params) => {
  const categoryId = params.get('type') || 'other';
  const category = window.PRODUCT_CATEGORIES[categoryId] || window.PRODUCT_CATEGORIES.other;
  const categoryProducts = window.PRODUCTS.filter((product) => product.category === categoryId);
  const maxPrice = Math.max(...categoryProducts.map((product) => product.price), 1);
  const priceMax = selectedMaxPrice(params, maxPrice);
  const visibleProducts = sortProducts(
    categoryProducts.filter((product) => product.price <= priceMax),
    params.get('sort') || 'newest'
  );

  app.className = 'category-page';
  app.innerHTML = `
    <section class="section">
      <div class="container">
        <div class="category-heading">
          <div class="category-heading-icon" id="category-icon"></div>
          <div><h1 id="category-name"></h1></div>
        </div>
        ${listingControls({ sort: params.get('sort'), priceMax, maxPrice, label: '最高價格' })}
        <div class="product-grid" id="category-products"></div>
      </div>
    </section>`;

  document.querySelector('#category-name').textContent = category.name;
  document.querySelector('#category-icon').textContent = category.icon;
  document.querySelector('#category-products').innerHTML = visibleProducts.length
    ? visibleProducts.map(productCard).join('')
    : '<p class="product-description">這個分類目前還沒有商品。</p>';
  bindListingControls(params, maxPrice);
  document.title = `${category.name} | 商品分類`;
};

const renderSearch = (params) => {
  const query = params.get('q')?.trim() || '';
  const keyword = query.toLocaleLowerCase();
  const matchingProducts = window.PRODUCTS.filter((product) => {
    const category = window.PRODUCT_CATEGORIES[product.category].name;
    return `${product.name} ${category}`.toLocaleLowerCase().includes(keyword);
  });
  const maxPrice = Math.max(...matchingProducts.map((product) => product.price), 1);
  const priceMax = selectedMaxPrice(params, maxPrice);
  const results = sortProducts(
    matchingProducts.filter((product) => product.price <= priceMax),
    params.get('sort') || 'newest'
  );

  app.className = 'search-page';
  app.innerHTML = `
    <section class="section">
      <div class="container">
        <div class="section-header">
          <div class="section-title">
            <span class="dot"></span>
            <span id="search-title"></span>
          </div>
        </div>
        ${listingControls({ sort: params.get('sort'), priceMax, maxPrice, label: '價格' })}
        <div class="product-grid" id="search-results"></div>
      </div>
    </section>`;

  document.querySelector('#search-title').textContent = query
    ? `「${query}」的搜尋結果 (${results.length})`
    : '請輸入搜尋關鍵字';
  document.querySelector('#search-results').innerHTML = query && results.length
    ? results.map(productCard).join('')
    : `<p class="product-description search-empty">${query ? '找不到符合的商品。' : '請使用上方搜尋列開始搜尋。'}</p>`;
  bindListingControls(params, maxPrice);
  document.title = query ? `${query} | 搜尋結果` : '搜尋商品';
};

const initializeProductGallery = (gallery, product) => {
  const galleryTrack = gallery.querySelector('#product-gallery-track');
  const galleryImages = product.images;
  const cloneCount = Math.min(2, galleryImages.length);
  const loopedImages = [
    ...galleryImages.slice(-cloneCount),
    ...galleryImages,
    ...galleryImages.slice(0, cloneCount)
  ];
  let galleryIndex = cloneCount;
  let pointerStart = 0;
  let pointerDelta = 0;
  let isDragging = false;

  galleryTrack.innerHTML = loopedImages.map((image) => `
    <div class="product-detail-image product-gallery-slide">${image}</div>`).join('');

  const getGalleryStep = () => {
    const gap = Number.parseFloat(getComputedStyle(galleryTrack).gap) || 0;
    return gallery.clientWidth / 2 + gap / 2;
  };
  const moveGallery = (withAnimation = true) => {
    galleryTrack.style.transition = withAnimation
      ? 'transform 0.38s cubic-bezier(0.22, 0.61, 0.36, 1)'
      : 'none';
    galleryTrack.style.transform = `translateX(-${galleryIndex * getGalleryStep()}px)`;
  };

  galleryTrack.addEventListener('transitionend', () => {
    if (galleryIndex < cloneCount) {
      galleryIndex += galleryImages.length;
      moveGallery(false);
    }
    if (galleryIndex >= galleryImages.length + cloneCount) {
      galleryIndex -= galleryImages.length;
      moveGallery(false);
    }
  });
  gallery.addEventListener('pointerdown', (event) => {
    isDragging = true;
    pointerStart = event.clientX;
    pointerDelta = 0;
    galleryTrack.style.transition = 'none';
    gallery.setPointerCapture(event.pointerId);
  });
  gallery.addEventListener('pointermove', (event) => {
    if (!isDragging) return;
    pointerDelta = event.clientX - pointerStart;
    galleryTrack.style.transform = `translateX(${pointerDelta - galleryIndex * getGalleryStep()}px)`;
  });
  gallery.addEventListener('pointerup', (event) => {
    if (!isDragging) return;
    isDragging = false;
    gallery.releasePointerCapture(event.pointerId);
    if (Math.abs(pointerDelta) > 45) galleryIndex += pointerDelta < 0 ? 1 : -1;
    moveGallery(true);
  });
  gallery.addEventListener('pointercancel', () => {
    isDragging = false;
    moveGallery(true);
  });

  resizeProductGallery = () => moveGallery(false);
  moveGallery(false);
};

const renderProduct = (params) => {
  const productId = Number(params.get('id') || 1);
  const product = window.PRODUCTS.find((item) => item.id === productId) || window.PRODUCTS[0];

  app.className = '';
  app.innerHTML = `
    <section class="product-detail-section">
      <div class="container">
        <div class="product-detail">
          <div class="product-gallery" aria-label="商品圖片">
            <div class="product-gallery-track" id="product-gallery-track"></div>
          </div>
          <div class="product-detail-info">
            <span class="product-label">現貨商品</span>
            <h1 id="product-name"></h1>
            <p class="product-detail-price" id="product-price"></p>
            <p class="product-description">精心挑選的優質商品，適合日常使用。商品狀況良好，出貨前會再次確認內容與包裝。</p>
            <div class="product-seller">
              <span class="seller-avatar">R</span>
              <div>
                <strong>優質賣家</strong>
                <small>已上架於 <span id="product-date"></span></small>
              </div>
            </div>
            <div class="product-actions">
              <button class="contact-seller" type="button">💬 聯絡賣家</button>
              <button class="add-to-cart" type="button">🛒 加入購物車</button>
            </div>
          </div>
        </div>
      </div>
    </section>
    <section class="section recommendation-section">
      <div class="container">
        <div class="section-header">
          <div class="section-title"><span class="dot"></span><span>為您推薦</span></div>
        </div>
        <div class="product-grid" id="recommendations"></div>
      </div>
    </section>`;

  const gallery = document.querySelector('.product-gallery');
  initializeProductGallery(gallery, product);
  document.querySelector('#product-name').textContent = product.name;
  document.querySelector('#product-price').textContent = `$${product.price}`;
  document.querySelector('#product-date').textContent = product.date.replaceAll('-', '/');
  document.querySelector('#recommendations').innerHTML = window.PRODUCTS
    .filter((item) => item.id !== product.id)
    .slice(0, 4)
    .map(productCard)
    .join('');
  document.title = product.name;
};

const renderRoute = () => {
  resizeProductGallery = () => {};
  const params = new URL(window.location.href).searchParams;
  const page = params.get('page') || 'home';

  if (page === 'category') renderCategory(params);
  else if (page === 'search') renderSearch(params);
  else if (page === 'product') renderProduct(params);
  else renderHome();

  window.scrollTo(0, 0);
};

document.addEventListener('click', (event) => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a[href]');
  if (!link || link.target || link.hasAttribute('download')) return;

  const destination = new URL(link.href, window.location.href);
  if (destination.origin !== window.location.origin || destination.pathname !== appUrl().pathname) return;

  event.preventDefault();
  navigateTo(destination);
});

document.addEventListener('submit', (event) => {
  if (!event.target.matches('.search-bar')) return;
  event.preventDefault();

  const query = event.target.querySelector('input[name="q"]').value.trim();
  if (!query) return;

  const params = new URLSearchParams({ page: 'search', q: query });
  navigateTo(appUrlWithParams(params));
});

window.addEventListener('popstate', renderRoute);
window.addEventListener('resize', () => resizeProductGallery());

renderRoute();
