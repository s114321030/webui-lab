window.PRODUCT_CATEGORIES = {
  textbooks: { name: '教科書', icon: '📚' },
  'dorm-appliances': { name: '宿舍家電', icon: '🏠' },
  digital: { name: '數位週邊', icon: '💻' },
  transportation: { name: '交通', icon: '🚌' },
  sports: { name: '運動休閒', icon: '⚽' },
  other: { name: '其他', icon: '📦' }
};

window.PRODUCTS = [
  { id: 1, category: 'sports', images: ['👟', '🏃', '🛣️'], name: 'Casual running shoes', price: 39, date: '2026-09-18' },
  { id: 2, category: 'digital', images: ['📱', '🛡️'], name: 'Smartphone case', price: 18, date: '2026-09-16' },
  { id: 3, category: 'other', images: ['🧴', '✨'], name: 'Hydrating skincare set', price: 29, date: '2026-09-14' },
  { id: 4, category: 'other', images: ['👜', '👝'], name: 'Minimalist shoulder bag', price: 45, date: '2026-09-12' },
  { id: 5, category: 'digital', images: ['⌚', '⏱️'], name: 'Classic digital watch', price: 64, date: '2026-09-10' },
  { id: 6, category: 'textbooks', images: ['📖', '🧮'], name: 'College calculus textbook', price: 32, date: '2026-09-08' },
  { id: 7, category: 'textbooks', images: ['📘', '✍️'], name: 'English writing handbook', price: 24, date: '2026-09-06' },
  { id: 8, category: 'dorm-appliances', images: ['☕', '🔌'], name: 'Compact dorm coffee maker', price: 55, date: '2026-09-04' },
  { id: 9, category: 'dorm-appliances', images: ['🪭', '🌬️'], name: 'Portable desk fan', price: 22, date: '2026-09-02' },
  { id: 10, category: 'transportation', images: ['🚲', '⛑️'], name: 'Bicycle helmet', price: 28, date: '2026-08-30' },
  { id: 11, category: 'transportation', images: ['🚌', '💳'], name: 'Transit card holder', price: 12, date: '2026-08-28' },
  { id: 12, category: 'sports', images: ['🏀', '⛹️'], name: 'Indoor basketball', price: 26, date: '2026-08-26' },
  { id: 13, category: 'sports', images: ['🎒', '🥾'], name: 'Weekend hiking backpack', price: 58, date: '2026-08-24' },
  { id: 14, category: 'other', images: ['🕯️', '🌿'], name: 'Scented study room candle', price: 16, date: '2026-08-22' },
  { id: 15, category: 'digital', images: ['🎧', '🎵'], name: 'Wireless study headphones', price: 72, date: '2026-08-20' }
];

window.matchesProductSearch = (product, keyword) => {
  const category = window.PRODUCT_CATEGORIES[product.category].name;
  return `${product.name} ${category} ${product.description || ''}`.toLocaleLowerCase().includes(keyword);
};