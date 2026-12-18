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

const escapeHtml = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;');

const isProductImageUrl = (image) => image.startsWith('./api/products/')
  || image.startsWith('/api/products/')
  || image.startsWith('data:image/');

const productImageMarkup = (image, alt = '') => isProductImageUrl(image)
  ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(alt)}" draggable="false" />`
  : escapeHtml(image);

const productCard = (product) => `
  <a class="product-card" href="${escapeHtml(productUrl(product.id))}">
    <div class="product-image">${productImageMarkup(product.images[0])}</div>
    <div class="product-info">
      <p class="product-name">${escapeHtml(product.name)}</p>
      <div class="product-price"><span class="price-main">$${escapeHtml(product.price)}</span></div>
    </div>
  </a>`;

const sortProductsInPlace = (products, sort) => {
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
  const visibleProducts = sortProductsInPlace(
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
  const matchingProducts = window.PRODUCTS.filter((product) =>
    window.matchesProductSearch(product, keyword)
  );
  const maxPrice = Math.max(...matchingProducts.map((product) => product.price), 1);
  const priceMax = selectedMaxPrice(params, maxPrice);
  const results = sortProductsInPlace(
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
  const galleryImages = product.originalImages || [product.originalImage || product.images[0]];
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
    <div class="product-detail-image product-gallery-slide">${productImageMarkup(image)}</div>`).join('');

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
  const productId = params.get('id') || String(window.PRODUCTS[0]?.id || '');
  const product = window.PRODUCTS.find((item) => String(item.id) === productId);
  if (!product) {
    app.className = '';
    app.innerHTML = '<section class="section"><div class="container"><p class="product-description">找不到這項商品。</p></div></section>';
    document.title = '找不到商品 | R手交易平台';
    return;
  }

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
            <p class="product-description" id="product-description"></p>
            <div class="product-seller">
              <span class="seller-avatar">R</span>
              <div>
                <strong id="product-seller-name"></strong>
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
  document.querySelector('#product-seller-name').textContent = product.sellerName || '賣家';
  document.querySelector('#product-description').textContent = product.description
    || '此商品尚未提供詳細說明。';
  document.querySelector('#product-date').textContent = product.date.replaceAll('-', '/');
  document.querySelector('#recommendations').innerHTML = window.PRODUCTS
    .filter((item) => item.id !== product.id)
    .slice(0, 4)
    .map(productCard)
    .join('');
  document.title = product.name;
};

let sellerProducts = [];
let publicProductsLoaded = false;
let publicProductsError = null;

const refreshPublicProducts = async () => {
  const response = await fetch('./api/products', { cache: 'no-store' });
  const result = await response.json();
  if (!response.ok) throw new Error(result.detail || '無法載入商品目錄。');
  if (!Array.isArray(result.products)) throw new Error('商品目錄資料格式錯誤。');

  window.PRODUCTS = result.products.map((product) => {
    const defaultProduct = window.PRODUCTS.find((item) => item.id === product.id);
    const thumbnail = product.thumbnailImage || product.image || '📦';
    const original = product.originalImage || thumbnail;
    const productImages = Array.isArray(product.productImages) ? product.productImages : [];
    const originalImages = productImages.length
      ? productImages.map((item) => item.originalImage || item.thumbnailImage).filter(Boolean)
      : (isProductImageUrl(original) ? [original] : (defaultProduct?.images || [original]));
    const thumbnails = productImages.length
      ? productImages.map((item) => item.thumbnailImage || item.originalImage).filter(Boolean)
      : (isProductImageUrl(thumbnail) ? [thumbnail] : (defaultProduct?.images || [thumbnail]));

    return {
      ...product,
      images: thumbnails,
      originalImage: original,
      originalImages,
      date: product.updatedAt.slice(0, 10)
    };
  });
  publicProductsError = null;
  publicProductsLoaded = true;
};

const renderCatalogState = (message, canRetry = false) => {
  app.className = '';
  app.replaceChildren();
  const section = document.createElement('section');
  section.className = 'section';
  const container = document.createElement('div');
  container.className = 'container';
  const status = document.createElement('p');
  status.className = 'product-description';
  status.setAttribute('role', 'status');
  status.textContent = message;
  container.append(status);
  if (canRetry) {
    const retry = document.createElement('button');
    retry.className = 'filter-bar';
    retry.type = 'button';
    retry.textContent = '重新載入商品';
    retry.addEventListener('click', async () => {
      retry.disabled = true;
      status.textContent = '正在載入商品…';
      try {
        await refreshPublicProducts();
        renderRoute();
      } catch (error) {
        console.error('Failed to reload public products:', error);
        status.textContent = '商品載入失敗，請稍後再試。';
        retry.disabled = false;
      }
    });
    container.append(retry);
  }
  section.append(container);
  app.append(section);
};

const requestSellerApi = async (endpoint, options = {}) => {
  const response = await fetch(`./api/products${endpoint}`, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.detail || '商品操作失敗，請稍後再試。');
  return result;
};

const formatUpdatedAt = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '時間未知' : date.toLocaleString('zh-TW');
};

const createSellerProductImage = (image, className) => {
  const container = document.createElement('span');
  container.className = className;
  container.setAttribute('aria-hidden', 'true');

  if (isProductImageUrl(image)) {
    const img = document.createElement('img');
    img.src = image;
    img.alt = '';
    container.append(img);
  } else {
    container.textContent = image;
  }
  return container;
};

const createSellerProductRow = (product) => {
  const row = document.createElement('article');
  row.className = 'seller-product-row';
  row.append(createSellerProductImage(
    product.thumbnailImage || product.image,
    'seller-product-thumbnail'
  ));

  const details = document.createElement('div');
  details.className = 'seller-product-details';
  const name = document.createElement('h2');
  name.textContent = product.name;
  const meta = document.createElement('p');
  meta.textContent = `${window.PRODUCT_CATEGORIES[product.category].name} · $${product.price} · 數量 ${product.quantity ?? 1}`;
  const updated = document.createElement('small');
  updated.textContent = `最後更新：${formatUpdatedAt(product.updatedAt)}`;
  details.append(name, meta, updated);

  const actions = document.createElement('div');
  actions.className = 'seller-product-actions';
  const editButton = document.createElement('button');
  editButton.className = 'seller-edit-button';
  editButton.type = 'button';
  editButton.dataset.productId = String(product.id);
  editButton.textContent = '編輯';
  const deleteButton = document.createElement('button');
  deleteButton.className = 'seller-delete-button';
  deleteButton.type = 'button';
  deleteButton.dataset.productId = String(product.id);
  deleteButton.textContent = '刪除';
  actions.append(editButton, deleteButton);
  row.append(details, actions);
  return row;
};

const renderSeller = () => {
  app.className = 'seller-page';
  app.innerHTML = `
    <section class="section">
      <div class="container seller-container">
        <div class="seller-heading">
          <div>
            <h1>商品管理</h1>
            <p>管理已上架的商品，也可以新增商品。</p>
          </div>
          <span class="seller-product-count" id="seller-product-count"></span>
        </div>
        <p class="seller-status" id="seller-status" role="status" aria-live="polite"></p>
        <div class="seller-product-list" id="seller-product-list"></div>
      </div>
    </section>
    <button class="seller-add-button" type="button">＋ 上架商品</button>
    <dialog class="seller-editor" aria-labelledby="seller-editor-title">
      <form class="seller-editor-form">
        <div class="seller-editor-heading">
          <h2 id="seller-editor-title">上架商品</h2>
          <button class="seller-editor-close" type="button" aria-label="關閉">×</button>
        </div>
        <div class="seller-editor-preview">
          <div class="seller-editor-images" id="seller-editor-images" aria-hidden="true"></div>
          <div>
            <strong>商品圖片預覽</strong>
            <small>最多上傳 10 張圖片；編輯時選擇圖片會取代目前照片</small>
          </div>
        </div>
        <label class="seller-image-field">
          商品圖片（最多 10 張）
          <input name="image" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple />
        </label>
        <label>
          商品名稱
          <input name="name" type="text" maxlength="80" required />
        </label>
        <label>
          商品分類
          <select name="category" required></select>
        </label>
        <label>
          商品價格
          <input name="price" type="number" min="1" step="1" required />
        </label>
        <label>
          商品數量
          <input name="quantity" type="number" min="1" step="1" required />
        </label>
        <label>
          商品說明（選填）
          <textarea name="description" rows="4" maxlength="2000"></textarea>
        </label>
        <p class="seller-updated-at" id="seller-updated-at"></p>
        <p class="seller-form-error" id="seller-form-error" role="alert"></p>
        <div class="seller-editor-actions">
          <button class="seller-cancel-button" type="button">取消</button>
          <button class="seller-save-button" type="submit">確認上架</button>
        </div>
      </form>
    </dialog>
    <dialog class="seller-delete-dialog" aria-labelledby="seller-delete-dialog-title">
      <form class="seller-delete-dialog-form" method="dialog">
        <h2 id="seller-delete-dialog-title">確定要刪除商品？</h2>
        <p>確定要刪除「<strong id="seller-delete-product-name"></strong>」嗎？此操作無法復原。</p>
        <div class="seller-delete-dialog-actions">
          <button class="seller-delete-cancel-button" value="cancel" type="submit">取消</button>
          <button class="seller-delete-confirm-button" value="confirm" type="submit">刪除商品</button>
        </div>
      </form>
    </dialog>`;
  document.title = '商品管理 | R手交易平台';

  const list = document.querySelector('#seller-product-list');
  const count = document.querySelector('#seller-product-count');
  const status = document.querySelector('#seller-status');
  const editor = document.querySelector('.seller-editor');
  const form = document.querySelector('.seller-editor-form');
  const title = document.querySelector('#seller-editor-title');
  const preview = document.querySelector('#seller-editor-images');
  const updatedAt = document.querySelector('#seller-updated-at');
  const deleteDialog = document.querySelector('.seller-delete-dialog');
  const deleteProductName = document.querySelector('#seller-delete-product-name');
  const deleteCancelButton = document.querySelector('.seller-delete-cancel-button');
  const formError = document.querySelector('#seller-form-error');
  const imageInput = form.elements.image;
  const categorySelect = form.elements.category;
  const saveButton = form.querySelector('.seller-save-button');
  let editingProductId = null;
  let selectedImages = null;
  let isProcessingImages = false;

  const getExistingProductImages = (product) => product?.productImages?.map((item) =>
    item.originalImage || item.thumbnailImage
  ).filter(Boolean) || (product && isProductImageUrl(product.originalImage)
    ? [product.originalImage]
    : []);

  Object.entries(window.PRODUCT_CATEGORIES).forEach(([id, category]) => {
    const option = document.createElement('option');
    option.value = id;
    option.textContent = category.name;
    categorySelect.append(option);
  });

  const updatePreview = (images) => {
    preview.replaceChildren();
    if (!images.length) {
      preview.textContent = window.PRODUCT_CATEGORIES[categorySelect.value].icon;
      return;
    }
    images.forEach((image, index) => {
      const item = document.createElement('span');
      item.className = 'seller-editor-image';
      const img = document.createElement('img');
      img.src = image;
      img.alt = `商品圖片 ${index + 1} 預覽`;
      item.append(img);
      preview.append(item);
    });
  };

  const renderProductList = () => {
    count.textContent = `共 ${sellerProducts.length} 件`;
    list.replaceChildren();

    if (!sellerProducts.length) {
      const empty = document.createElement('p');
      empty.className = 'seller-empty';
      empty.textContent = '目前沒有商品，點選右下角「上架商品」開始新增。';
      list.append(empty);
      return;
    }

    sellerProducts.forEach((product) => list.append(createSellerProductRow(product)));
  };

  const loadProducts = async () => {
    status.textContent = '正在載入商品…';
    try {
      const result = await requestSellerApi('/mine', { cache: 'no-store' });
      sellerProducts = result.products;
      status.textContent = '';
      renderProductList();
    } catch (error) {
      status.textContent = error.message === '請先登入'
        ? '請先登入後管理商品。'
        : '商品載入失敗，請稍後重新整理。';
      console.error('Failed to load seller listings:', error);
    }
  };

  const openEditor = (product = null) => {
    editingProductId = product ? product.id : null;
    selectedImages = null;
    form.reset();
    formError.textContent = '';
    imageInput.value = '';
    title.textContent = product ? '編輯商品' : '上架商品';
    form.elements.name.value = product ? product.name : '';
    categorySelect.value = product ? product.category : Object.keys(window.PRODUCT_CATEGORIES)[0];
    form.elements.price.value = product ? String(product.price) : '';
    form.elements.quantity.value = product ? String(product.quantity) : '';
    form.elements.description.value = product ? product.description : '';
    const existingImages = getExistingProductImages(product);
    updatePreview(existingImages);
    updatedAt.textContent = product
      ? `目前最後更新：${formatUpdatedAt(product.updatedAt)}（儲存後自動更新）`
      : '上架時間由系統自動記錄';
    form.querySelector('.seller-save-button').textContent = product ? '儲存變更' : '確認上架';
    editor.showModal();
    form.elements.name.focus();
  };

  const closeEditor = () => editor.close();
  const confirmDelete = (productName) => new Promise((resolve) => {
    deleteProductName.textContent = productName;
    deleteDialog.returnValue = '';
    deleteDialog.addEventListener('close', () => {
      resolve(deleteDialog.returnValue === 'confirm');
    }, { once: true });
    deleteDialog.showModal();
    deleteCancelButton.focus();
  });
  const refreshPreview = () => {
    if (selectedImages === null) {
      const product = sellerProducts.find((item) => item.id === editingProductId);
      const images = getExistingProductImages(product);
      updatePreview(images);
    }
  };

  const readFileAsDataUrl = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('讀取圖片失敗。'));
    });
    reader.addEventListener('error', () => reject(new Error('讀取圖片失敗。')));
    reader.readAsDataURL(file);
  });

  const createThumbnail = async (file) => {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 320 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.82));
    if (!blob) throw new Error('無法產生商品縮圖。');
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.addEventListener('load', () => {
        if (typeof reader.result === 'string') resolve(reader.result);
        else reject(new Error('讀取商品縮圖失敗。'));
      });
      reader.addEventListener('error', () => reject(new Error('讀取商品縮圖失敗。')));
      reader.readAsDataURL(blob);
    });
  };

  imageInput.addEventListener('change', async () => {
    const files = Array.from(imageInput.files);
    if (files.length > 10) {
      formError.textContent = '每個商品最多上傳 10 張圖片。';
      imageInput.value = '';
      return;
    }
    if (files.some((file) => !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)
      || file.size > 1024 * 1024)) {
      formError.textContent = '請選擇 JPG、PNG、WebP 或 GIF 圖片，且每張需小於 1 MB。';
      imageInput.value = '';
      return;
    }

    isProcessingImages = true;
    saveButton.disabled = true;
    try {
      selectedImages = await Promise.all(files.map(async (file) => ({
        originalImage: await readFileAsDataUrl(file),
        thumbnailImage: await createThumbnail(file)
      })));
      formError.textContent = '';
      updatePreview(selectedImages.map((item) => item.originalImage));
    } catch (error) {
      formError.textContent = error.message || '處理商品圖片失敗。';
      imageInput.value = '';
      selectedImages = null;
    } finally {
      isProcessingImages = false;
      saveButton.disabled = false;
    }
  });
  categorySelect.addEventListener('change', refreshPreview);

  document.querySelector('.seller-add-button').addEventListener('click', () => openEditor());
  document.querySelector('.seller-editor-close').addEventListener('click', closeEditor);
  document.querySelector('.seller-cancel-button').addEventListener('click', closeEditor);
  list.addEventListener('click', async (event) => {
    const editButton = event.target.closest('.seller-edit-button');
    const deleteButton = event.target.closest('.seller-delete-button');

    if (editButton) {
      const product = sellerProducts.find((item) => String(item.id) === editButton.dataset.productId);
      if (product) openEditor(product);
    }
    if (deleteButton) {
      const product = sellerProducts.find((item) => String(item.id) === deleteButton.dataset.productId);
      if (!product || !(await confirmDelete(product.name))) return;
      deleteButton.disabled = true;
      try {
        await requestSellerApi(`/${encodeURIComponent(deleteButton.dataset.productId)}`, {
          method: 'DELETE'
        });
        sellerProducts = sellerProducts.filter((item) => item.id !== product.id);
        status.textContent = `已刪除「${product.name}」。`;
        renderProductList();
        refreshPublicProducts().catch((error) => {
          status.textContent = '商品已刪除，但公開商品目錄更新失敗，請重新整理。';
          console.error('Failed to refresh public product catalog:', error);
        });
      } catch (error) {
        status.textContent = error.message === '請先登入'
          ? '登入狀態已失效，請重新登入。'
          : error.message;
        console.error('Failed to delete seller listing:', error);
        deleteButton.disabled = false;
      }
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    formError.textContent = '';
    const formData = new FormData(form);
    const name = String(formData.get('name')).trim();
    const category = String(formData.get('category'));
    const price = Number(formData.get('price'));
    const quantity = Number(formData.get('quantity'));

    if (isProcessingImages) return;
    if (!name || !window.PRODUCT_CATEGORIES[category]
      || !Number.isSafeInteger(price) || price < 1
      || !Number.isSafeInteger(quantity) || quantity < 1) {
      formError.textContent = '請填寫有效的商品名稱、分類、價格與數量。';
      return;
    }

    const existing = sellerProducts.find((product) => product.id === editingProductId);
    const product = {
      name,
      price,
      quantity,
      description: String(formData.get('description')).trim(),
      category,
      image: existing ? existing.image : window.PRODUCT_CATEGORIES[category].icon,
      images: selectedImages
    };
    saveButton.disabled = true;
    try {
      const result = await requestSellerApi(
        existing ? `/${encodeURIComponent(existing.id)}` : '',
        {
          method: existing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(product)
        }
      );
      if (existing) {
        sellerProducts = sellerProducts.map((item) => item.id === existing.id ? result.product : item);
      } else {
        sellerProducts.unshift(result.product);
      }
      status.textContent = existing ? `已更新「${name}」。` : `已上架「${name}」。`;
      renderProductList();
      closeEditor();
      refreshPublicProducts().catch((error) => {
        status.textContent = '商品已儲存，但公開商品目錄更新失敗，請重新整理。';
        console.error('Failed to refresh public product catalog:', error);
      });
    } catch (error) {
      formError.textContent = error.message === '請先登入'
        ? '登入狀態已失效，請重新登入。'
        : error.message;
      console.error('Failed to save seller listing:', error);
    } finally {
      saveButton.disabled = false;
    }
  });

  loadProducts();
};

const renderRoute = () => {
  resizeProductGallery = () => {};
  const params = new URL(window.location.href).searchParams;
  const page = params.get('page') || 'home';
  document.body.classList.toggle('is-seller-page', page === 'seller');

  if (page !== 'seller' && !publicProductsLoaded) {
    renderCatalogState('正在載入商品…');
    return;
  }
  if (page !== 'seller' && publicProductsError) {
    renderCatalogState('商品載入失敗，請稍後再試。', true);
    return;
  }

  if (page === 'category') renderCategory(params);
  else if (page === 'search') renderSearch(params);
  else if (page === 'product') renderProduct(params);
  else if (page === 'seller') renderSeller();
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
window.addEventListener('auth:changed', () => {
  refreshPublicProducts()
    .then(renderRoute)
    .catch((error) => {
      publicProductsError = error;
      console.error('Failed to refresh public product catalog after sign-in:', error);
      renderRoute();
    });
});

refreshPublicProducts()
  .catch((error) => {
    publicProductsError = error;
    console.error('Failed to load public product catalog:', error);
  })
  .finally(() => {
    publicProductsLoaded = true;
    renderRoute();
  });
