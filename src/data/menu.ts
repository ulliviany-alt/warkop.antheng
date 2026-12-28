import { MenuCategory, MenuItem } from '../types/order';

export const MENU_CATEGORIES: MenuCategory[] = [
  'Dhaharan',
  'Cemilan',
  'Mie Antheng',
  'Pizza',
  'Milk Based',
  'Seger-Seger',
  'Unjukan',
  'Es Kopsu',
  'Donat',
];

export const OUTLET_INFO = {
  name: 'Warkop Antheng',
  branch: 'Jombang, Jawa Timur',
  address: 'Jl. Mayjend Sungkono No. 59, Sengon, Kabupaten Jombang, Jawa Timur',
  hours: 'Buka Setiap Hari · 24 Jam',
  tagline: 'Ngopi santai, nongkrong tenang, pesan praktis langsung dari meja.',
  qrisMerchant: 'WARKOP ANTHENG JOMBANG',
  qrisNmid: 'ID1025482910384',
  googleLink: 'https://share.google/6s2PS2MvCWAfsMYl7',
  menuPhotoUrl: '/assets/aistudio/image_d7278e1f.png',
} as const;

export const MENU_ITEMS: MenuItem[] = [
  // Dhaharan
  { id: 'dh-01', name: 'Nasi Ayam Sambal Matah', category: 'Dhaharan', price: 17000 },
  { id: 'dh-02', name: 'Nasi Ayam Lada Hitam', category: 'Dhaharan', price: 17000, recommended: true },
  { id: 'dh-03', name: 'Chicken Katsu Saus Madu', category: 'Dhaharan', price: 17000 },
  { id: 'dh-04', name: 'Chicken Katsu Lada Hitam', category: 'Dhaharan', price: 17000, recommended: true },
  { id: 'dh-05', name: 'Ayam Songkem', category: 'Dhaharan', price: 18000, recommended: true },
  { id: 'dh-06', name: 'Nasi Berkatan Ayam', category: 'Dhaharan', price: 17000, recommended: true },
  { id: 'dh-07', name: 'Nasi Telur Cumi - Cumi', category: 'Dhaharan', price: 16000 },
  { id: 'dh-08', name: 'Nasi Telur Cakalang', category: 'Dhaharan', price: 16000, recommended: true },
  { id: 'dh-09', name: 'Ayam Blackpaper', category: 'Dhaharan', price: 16000 },
  { id: 'dh-10', name: 'Ayam Rempah', category: 'Dhaharan', price: 16000, recommended: true },
  { id: 'dh-11', name: 'Ayam Rica - Rica', category: 'Dhaharan', price: 16000 },
  { id: 'dh-12', name: 'Penyetan Tempe Telur', category: 'Dhaharan', price: 14000, recommended: true },
  { id: 'dh-13', name: 'Baso Aci', category: 'Dhaharan', price: 14000 },
  { id: 'dh-14', name: 'Cuanki', category: 'Dhaharan', price: 14000 },
  { id: 'dh-15', name: 'Warmindo Telur', category: 'Dhaharan', price: 13000, recommended: true },
  { id: 'dh-16', name: 'Nasi Pecel', category: 'Dhaharan', price: 12000, recommended: true },
  { id: 'dh-17', name: 'Warmindo', category: 'Dhaharan', price: 10000 },
  { id: 'dh-18', name: 'Pop Mie', category: 'Dhaharan', price: 9000 },

  // Cemilan
  { id: 'cm-01', name: 'Snack Attack', category: 'Cemilan', price: 15000, recommended: true },
  { id: 'cm-02', name: 'Tradisional Platter', category: 'Cemilan', price: 15000 },
  { id: 'cm-03', name: 'Martabak Mercon', category: 'Cemilan', price: 15000, recommended: true },
  { id: 'cm-04', name: 'Martabak', category: 'Cemilan', price: 12000 },
  { id: 'cm-05', name: 'Tahu Cirawit', category: 'Cemilan', price: 12000, recommended: true },
  { id: 'cm-06', name: 'Mendoan', category: 'Cemilan', price: 12000, recommended: true },
  { id: 'cm-07', name: 'Ote - Ote', category: 'Cemilan', price: 12000 },
  { id: 'cm-08', name: 'Siomay Goreng', category: 'Cemilan', price: 10000 },
  { id: 'cm-09', name: 'Dimsum', category: 'Cemilan', price: 12000 },
  { id: 'cm-10', name: 'Tahu Cabe Garam', category: 'Cemilan', price: 12000, recommended: true },
  { id: 'cm-11', name: 'Banana Crunch', category: 'Cemilan', price: 12000, recommended: true },
  { id: 'cm-12', name: 'Tahu Pentol Goreng', category: 'Cemilan', price: 12000 },
  { id: 'cm-13', name: 'Pisang Goreng', category: 'Cemilan', price: 12000, recommended: true },
  { id: 'cm-14', name: 'Cireng', category: 'Cemilan', price: 10000 },
  { id: 'cm-15', name: 'Nugget', category: 'Cemilan', price: 10000 },
  { id: 'cm-16', name: 'Kentang', category: 'Cemilan', price: 10000, recommended: true },
  { id: 'cm-17', name: 'Krupuk Pecel', category: 'Cemilan', price: 10000, recommended: true },

  // Mie Antheng
  { id: 'ma-01', name: 'Mie Pedas Gurih Sedang', category: 'Mie Antheng', price: 15000 },
  { id: 'ma-02', name: 'Mie Pedas Gurih Ngeri', category: 'Mie Antheng', price: 15000, recommended: true },
  { id: 'ma-03', name: 'Mie Pedas Manis Ngeri', category: 'Mie Antheng', price: 15000, recommended: true },
  { id: 'ma-04', name: 'Mie Pedas Manis Sedang', category: 'Mie Antheng', price: 15000 },

  // Pizza
  { id: 'pz-01', name: 'Pizza Original', category: 'Pizza', price: 30000, recommended: true },
  { id: 'pz-02', name: 'Pizza Mozarella', category: 'Pizza', price: 33000, recommended: true },
  { id: 'pz-03', name: 'Burger', category: 'Pizza', price: 13000 },

  // Milk Based
  { id: 'mb-01', name: 'Milky Strawberry', category: 'Milk Based', price: 14000, recommended: true },
  { id: 'mb-02', name: 'Milky Melon', category: 'Milk Based', price: 14000, recommended: true },
  { id: 'mb-03', name: 'Oreo Milk', category: 'Milk Based', price: 14000 },
  { id: 'mb-04', name: 'Banana Milk', category: 'Milk Based', price: 14000 },
  { id: 'mb-05', name: 'Taro Milk', category: 'Milk Based', price: 14000 },
  { id: 'mb-06', name: 'Choco Milk', category: 'Milk Based', price: 14000 },
  { id: 'mb-07', name: 'Strawberry Candy', category: 'Milk Based', price: 16000, recommended: true },
  { id: 'mb-08', name: 'Matcha Strawberry', category: 'Milk Based', price: 16000 },
  { id: 'mb-09', name: 'Matcha Caramel', category: 'Milk Based', price: 15000 },
  { id: 'mb-10', name: 'Choco Bliss', category: 'Milk Based', price: 16000, recommended: true },
  { id: 'mb-11', name: 'Choco Hazelnut', category: 'Milk Based', price: 15000 },
  { id: 'mb-12', name: 'Choco Caramel', category: 'Milk Based', price: 15000, recommended: true },
  { id: 'mb-13', name: 'Choco Oreo', category: 'Milk Based', price: 14000 },
  { id: 'mb-14', name: 'Red Velvet', category: 'Milk Based', price: 14000 },
  { id: 'mb-15', name: 'Matcha', category: 'Milk Based', price: 14000 },

  // Seger-Seger
  { id: 'sg-01', name: 'Candy Sparkult', category: 'Seger-Seger', price: 14000, recommended: true },
  { id: 'sg-02', name: 'Strawberry Sparkult', category: 'Seger-Seger', price: 14000 },
  { id: 'sg-03', name: 'Melon Sparkult', category: 'Seger-Seger', price: 14000 },
  { id: 'sg-04', name: 'Strawberry Squash', category: 'Seger-Seger', price: 13000, recommended: true },
  { id: 'sg-05', name: 'Melon Squash', category: 'Seger-Seger', price: 13000 },
  { id: 'sg-06', name: 'Lychee Squash', category: 'Seger-Seger', price: 13000 },
  { id: 'sg-07', name: 'Sogem', category: 'Seger-Seger', price: 13000, recommended: true },
  { id: 'sg-08', name: 'Lemon Tea', category: 'Seger-Seger', price: 11000 },
  { id: 'sg-09', name: 'Lychee Tea', category: 'Seger-Seger', price: 11000 },
  { id: 'sg-10', name: 'Strawberry Tea', category: 'Seger-Seger', price: 11000, recommended: true },
  { id: 'sg-11', name: 'Es Teh', category: 'Seger-Seger', price: 7000 },

  // Unjukan
  { id: 'uj-01', name: 'Es Tape Susu', category: 'Unjukan', price: 12000, recommended: true },
  { id: 'uj-02', name: 'Es Dawet Antheng', category: 'Unjukan', price: 12000, recommended: true },
  { id: 'uj-03', name: 'Beras Kencur', category: 'Unjukan', price: 11000 },
  { id: 'uj-04', name: 'Kunyit Asam', category: 'Unjukan', price: 11000 },
  { id: 'uj-05', name: 'Kopi Susu', category: 'Unjukan', price: 10000, recommended: true },
  { id: 'uj-06', name: 'Milk Tea', category: 'Unjukan', price: 10000 },
  { id: 'uj-07', name: 'Good Day', category: 'Unjukan', price: 10000 },
  { id: 'uj-08', name: 'Kubisu', category: 'Unjukan', price: 9000 },
  { id: 'uj-09', name: 'Joshua', category: 'Unjukan', price: 9000, recommended: true },
  { id: 'uj-10', name: 'Milo', category: 'Unjukan', price: 9000 },
  { id: 'uj-11', name: 'Susu Jahe', category: 'Unjukan', price: 9000 },
  { id: 'uj-12', name: 'Badeg Susu', category: 'Unjukan', price: 10000, recommended: true },
  { id: 'uj-13', name: 'Badeg', category: 'Unjukan', price: 8000 },
  { id: 'uj-14', name: 'Kopi Hitam', category: 'Unjukan', price: 8000 },
  { id: 'uj-15', name: 'Wedang Jahe', category: 'Unjukan', price: 8000 },
  { id: 'uj-16', name: 'Air Mineral', category: 'Unjukan', price: 7000 },

  // Es Kopsu
  { id: 'ek-01', name: 'Es Kopsu Gula Aren', category: 'Es Kopsu', price: 16000, recommended: true },
  { id: 'ek-02', name: 'Es Kopsu Caramel', category: 'Es Kopsu', price: 16000 },
  { id: 'ek-03', name: 'Es Kopsu Hazelnut', category: 'Es Kopsu', price: 16000, recommended: true },
  { id: 'ek-04', name: 'Es Kopsu Butterscoth', category: 'Es Kopsu', price: 16000, recommended: true },
  { id: 'ek-05', name: 'Es Kopsu Vanilla', category: 'Es Kopsu', price: 16000 },
  { id: 'ek-06', name: 'Es Kopsu Antheng', category: 'Es Kopsu', price: 15000, recommended: true },
  { id: 'ek-07', name: 'Coffee Beer', category: 'Es Kopsu', price: 15000, recommended: true },
  { id: 'ek-08', name: 'Americano', category: 'Es Kopsu', price: 10000 },

  // Donat
  { id: 'dn-01', name: 'Donat Gula Putih', category: 'Donat', price: 6000 },
  { id: 'dn-02', name: 'Donat Red Velvet', category: 'Donat', price: 7000 },
  { id: 'dn-03', name: 'Donat Matcha', category: 'Donat', price: 7000 },
  { id: 'dn-04', name: 'Donat Coklat', category: 'Donat', price: 7000 },
  { id: 'dn-05', name: 'Donat Tiramisu', category: 'Donat', price: 7000 },
];

export const MENU_PRICE_BY_ID = new Map<string, number>(
  MENU_ITEMS.map((item) => [item.id, item.price]),
);
