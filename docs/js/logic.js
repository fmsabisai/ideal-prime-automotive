// Pure rules shared by every page. No Firebase and no DOM here, so it can be tested in Node.
export const DAY_MS = 24 * 3600 * 1000;
export const MAX_PHOTOS = 5;
/** What a seller can buy. The price of each is in the settings, so the admin can change it. firestore.rules has the same ids and days. */
export const PLANS = [{ id: 'd7', days: 7, name: '1 week' }, { id: 'd14', days: 14, name: '2 weeks' }, { id: 'd30', days: 30, name: '30 days' }];

export const DEFAULT_SETTINGS = {
  plans: { d7: { price: 100 }, d14: { price: 175 }, d30: { price: 300 } },
  walletNumber: '0810387732',
  walletName: 'Ideal Prime Automotive Cc',
  methods: [
    { name: 'FNB eWallet', on: true, details: '' },
    { name: 'Bank Windhoek EasyWallet', on: true, details: '' },
    { name: 'Standard Bank BlueWallet / PayPulse', on: true, details: '' },
    { name: 'PayToday', on: true, details: '' },
    { name: 'WayaMe instant payment', on: true, details: '' },
    { name: 'Other wallet', on: true, details: '' },
    { name: 'Bank transfer (EFT)', on: false, details: '' },
  ],
  boardPrice: 50, // N$ for one week on the billboard
  contactPhone: '0810387732',
  contactEmail: 'wshaumbwa@gmail.com',
  instagram: 'ideal_prime_automotive_cc',
};

export const MAKES = {
  Audi: ['A1', 'A3', 'A4', 'A5', 'A6', 'Q2', 'Q3', 'Q5', 'Q7'],
  BMW: ['1 Series', '2 Series', '3 Series', '4 Series', '5 Series', 'X1', 'X3', 'X5', 'X6'],
  Chery: ['Tiggo 4', 'Tiggo 7', 'Tiggo 8'],
  Chevrolet: ['Aveo', 'Cruze', 'Spark', 'Trailblazer', 'Utility'],
  Datsun: ['Go', 'Go+'],
  Ford: ['EcoSport', 'Everest', 'Fiesta', 'Figo', 'Focus', 'Kuga', 'Ranger', 'Territory'],
  GWM: ['P-Series', 'Steed', 'Tank 300'],
  Haval: ['H2', 'H6', 'Jolion'],
  Honda: ['Amaze', 'Ballade', 'BR-V', 'Civic', 'CR-V', 'Fit', 'HR-V', 'Jazz'],
  Hyundai: ['Accent', 'Creta', 'Grand i10', 'H100', 'i10', 'i20', 'ix35', 'Santa Fe', 'Tucson', 'Venue'],
  Isuzu: ['D-Max', 'KB', 'MU-X', 'N-Series'],
  Jeep: ['Cherokee', 'Compass', 'Grand Cherokee', 'Renegade', 'Wrangler'],
  Kia: ['Cerato', 'K2700', 'Picanto', 'Rio', 'Seltos', 'Sonet', 'Sorento', 'Sportage'],
  'Land Rover': ['Defender', 'Discovery', 'Discovery Sport', 'Freelander', 'Range Rover', 'Range Rover Evoque', 'Range Rover Sport'],
  Lexus: ['ES', 'IS', 'LX', 'NX', 'RX'],
  Mahindra: ['KUV100', 'Pik Up', 'Scorpio', 'XUV300', 'XUV500'],
  Mazda: ['BT-50', 'CX-3', 'CX-5', 'Demio', 'Mazda2', 'Mazda3'],
  'Mercedes-Benz': ['A-Class', 'B-Class', 'C-Class', 'E-Class', 'GLA', 'GLC', 'GLE', 'ML', 'Sprinter', 'Vito', 'V-Class'],
  Mitsubishi: ['ASX', 'Colt', 'Outlander', 'Pajero', 'Pajero Sport', 'Triton'],
  Nissan: ['Almera', 'Hardbody NP300', 'Juke', 'Magnite', 'Micra', 'Navara', 'NP200', 'Patrol', 'Qashqai', 'X-Trail'],
  Opel: ['Astra', 'Corsa', 'Mokka'],
  Peugeot: ['208', '2008', '3008', 'Landtrek'],
  Renault: ['Clio', 'Duster', 'Kiger', 'Kwid', 'Sandero', 'Triber'],
  Subaru: ['Forester', 'Impreza', 'Legacy', 'Outback', 'XV'],
  Suzuki: ['Baleno', 'Celerio', 'Dzire', 'Ertiga', 'Fronx', 'Grand Vitara', 'Jimny', 'S-Presso', 'Swift', 'Vitara Brezza'],
  Toyota: ['Agya', 'Auris', 'Avanza', 'Corolla', 'Corolla Cross', 'Corolla Quest', 'Etios', 'Fortuner', 'Hiace', 'Hilux', 'Land Cruiser 70', 'Land Cruiser 200', 'Land Cruiser 300', 'Prado', 'Quantum', 'RAV4', 'Rumion', 'Runx', 'Starlet', 'Urban Cruiser', 'Vitz', 'Yaris'],
  Volkswagen: ['Amarok', 'Caddy', 'Golf', 'Jetta', 'Kombi', 'Passat', 'Polo', 'Polo Vivo', 'T-Cross', 'Tiguan', 'Touareg', 'Transporter', 'Up!'],
  Volvo: ['S40', 'S60', 'V40', 'XC40', 'XC60', 'XC90'],
  Other: [],
};
export const TOWNS = ['Arandis', 'Eenhana', 'Gobabis', 'Grootfontein', 'Helao Nafidi', 'Henties Bay', 'Karasburg', 'Karibib', 'Katima Mulilo', 'Keetmanshoop', 'Khorixas', 'Lüderitz', 'Mariental', 'Nkurenkuru', 'Okahandja', 'Okahao', 'Okakarara', 'Omaruru', 'Omuthiya', 'Ondangwa', 'Ongwediva', 'Opuwo', 'Oranjemund', 'Oshakati', 'Oshikango', 'Oshikuku', 'Otavi', 'Otjiwarongo', 'Outapi', 'Outjo', 'Rehoboth', 'Rundu', 'Swakopmund', 'Tsumeb', 'Usakos', 'Walvis Bay', 'Windhoek', 'Other'];
export const BODIES = ['Hatchback', 'Sedan', 'SUV', 'Bakkie (single cab)', 'Bakkie (extended cab)', 'Bakkie (double cab)', 'Station wagon', 'Coupe / convertible', 'Bus / van', 'Truck', 'Other'];
export const FUELS = ['Petrol', 'Diesel', 'Hybrid', 'Electric'];
export const GEARS = ['Manual', 'Automatic'];

export const ms = t => t == null ? 0 : typeof t === 'number' ? t : t.toMillis ? t.toMillis() : +new Date(t);
export const group = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
export const money = n => 'N$' + group(n);
export const carTitle = l => [l.year, l.make === 'Other' ? '' : l.make, l.model].filter(Boolean).join(' ');
export const payRef = id => 'IP-' + String(id).replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase();

/** What people see: a live advert past its paid time is 'expired'. */
export function statusOf(l, now = Date.now()) {
  if (l.status === 'live' && ms(l.expiresAt) <= now) return 'expired';
  return l.status;
}
export function daysLeft(l, now = Date.now()) {
  return Math.max(0, Math.ceil((ms(l.expiresAt) - now) / 86400000));
}
export const daysText = n => (n === 1 ? '1 day' : n + ' days');
export function amountDue(settings, planId) {
  const p = PLANS.some(x => x.id === planId) && settings.plans[planId];
  if (!p) throw new Error('Choose how long to advertise.');
  return p.price;
}
/** Days a payment bought. The first adverts were sold by the week. */
export const paidDays = p => p.days ?? (p.weeks || 0) * 7;
/** Paid days waiting for the advert to be published. */
export const creditOf = l => (l.creditDays || 0) + (l.creditWeeks || 0) * 7;
/** Paid time starts at approval, or adds on to time still running. */
export function newExpiry(currentExpiry, days, now = Date.now()) {
  return Math.max(ms(currentExpiry), now) + days * DAY_MS;
}

/** Namibian numbers to international digits: 081 038 7732 -> 264810387732. Returns '' if it is not a phone number. */
export function intlPhone(raw) {
  let d = String(raw || '').trim();
  const plus = d.startsWith('+');
  d = d.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  else if (!plus && d.startsWith('0')) d = '264' + d.slice(1);
  else if (!plus && d.length === 9 && /^[68]/.test(d)) d = '264' + d;
  if (d.startsWith('2640')) d = '264' + d.slice(4);
  return d.length >= 10 && d.length <= 15 ? d : '';
}
export const waLink = (phone, text) => `https://wa.me/${intlPhone(phone)}?text=${encodeURIComponent(text)}`;
export const telLink = phone => 'tel:+' + intlPhone(phone);

/* ---------- the billboard for businesses ---------- */
export const TURN_MS = 60000, BOARD_W = 1600, BOARD_H = 800;
/** Which of n adverts starts. It follows the clock, so visitors who stay for less than a minute do not all see the same one. */
export const turnAt = (n, now = Date.now()) => (n ? Math.floor(now / TURN_MS) % n : 0);
export const boardStatus = (a, now = Date.now()) => (ms(a.expiresAt) <= now ? 'ended' : a.on ? 'live' : 'paused');
export function checkAd(a) {
  const e = {};
  if (!a.business) e.business = 'Enter the business name.';
  if (!a.headline) e.headline = 'Say in one line what they offer.';
  for (const k of ['whatsapp', 'phone', 'sms']) if (a[k] && !intlPhone(a[k])) e[k] = 'This number does not look right.';
  if (a.email && !/^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(a.email)) e.email = 'This email address does not look right.';
  if (a.instagram && !/^[A-Za-z0-9._]{1,30}$/.test(a.instagram)) e.instagram = 'Enter the name only, for example ideal_prime.';
  if (!['whatsapp', 'phone', 'sms', 'email', 'instagram'].some(k => a[k])) e.contact = 'Fill in at least one way to reach them.';
  return e;
}

const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export function applyFilters(list, f = {}, now = Date.now()) {
  const num = v => v === '' || v == null || isNaN(Number(v)) ? null : Number(v);
  const words = norm(f.q).split(/\s+/).filter(Boolean);
  const eq = (a, b) => !b || norm(a) === norm(b);
  const out = list.filter(l => {
    if (statusOf(l, now) !== 'live') return false;
    if (!eq(l.make, f.make) || !eq(l.town, f.town) || !eq(l.gearbox, f.gearbox) || !eq(l.fuel, f.fuel) || !eq(l.body, f.body)) return false;
    if (f.model && !norm(l.model).includes(norm(f.model))) return false;
    for (const [key, lo, hi] of [['price', f.minPrice, f.maxPrice], ['year', f.minYear, f.maxYear], ['mileage', null, f.maxKm]]) {
      if (num(lo) !== null && l[key] < num(lo)) return false;
      if (num(hi) !== null && l[key] > num(hi)) return false;
    }
    const hay = norm([l.year, l.make, l.model, l.body, l.colour, l.town, l.fuel, l.gearbox].join(' '));
    return words.every(w => hay.includes(w));
  });
  const newest = (a, b) => ms(b.publishedAt) - ms(a.publishedAt);
  const by = {
    priceLow: (a, b) => a.price - b.price, priceHigh: (a, b) => b.price - a.price,
    yearNew: (a, b) => b.year - a.year, kmLow: (a, b) => a.mileage - b.mileage,
  }[f.sort];
  return out.sort(by ? (a, b) => by(a, b) || newest(a, b) : newest);
}

/** Returns { field: message } for anything that must be fixed before sending an advert for review. */
export function checkCar(v, now = new Date()) {
  const e = {}, int = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
  if (!v.make) e.make = 'Choose the make.';
  if (!String(v.model || '').trim()) e.model = 'Enter the model.';
  if (!int(v.year, 1950, now.getFullYear() + 1)) e.year = 'Enter the year, for example 2018.';
  if (!int(v.price, 1000, 50000000)) e.price = 'Enter the price in N$, for example 185000.';
  if (!int(v.mileage, 0, 2000000)) e.mileage = 'Enter the kilometres on the clock.';
  if (!v.gearbox) e.gearbox = 'Choose manual or automatic.';
  if (!v.fuel) e.fuel = 'Choose the fuel.';
  if (!v.body) e.body = 'Choose the body type.';
  if (!v.town) e.town = 'Choose the town.';
  if (!intlPhone(v.phone)) e.phone = 'Enter a phone number buyers can call.';
  if (v.whatsapp && !intlPhone(v.whatsapp)) e.whatsapp = 'This WhatsApp number does not look right.';
  return e;
}
/** "N$ 185 000,00" or "185,000" -> 185000 */
export function parseAmount(s) {
  const t = String(s ?? '').replace(/n\$|km/gi, '').replace(/\s/g, '').replace(/[.,]\d{2}$/, '').replace(/[.,]/g, '');
  return /^\d+$/.test(t) ? Number(t) : NaN;
}
