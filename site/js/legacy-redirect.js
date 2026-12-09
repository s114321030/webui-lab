const page = document.currentScript.dataset.page;
const params = new URLSearchParams(window.location.search);
params.set('page', page);
window.location.replace(new URL(`index.html?${params}`, window.location.href));