// Minden adat a Pingrumba-blokkról (2026. 11. 30. 22:08, Asztal 32/3).
// Tételek nettó összege 89 750 Ft + 13% szervízdíj 11 668 Ft = 101 418 Ft.

const PHOTO = "https://pingrumba.hu/wp-content/uploads/";

export const DATA = {
  title: "Harsi Szülinapi Számlaszétosztója",
  venue: "Pingrumba",
  date: "2026. november 30.",
  birthday: "Harsi",
  serviceRate: 0.13,
  receiptNet: 89750,
  receiptTotal: 101418,
  menuUrl: "https://pingrumba.hu/etlap/",

  // Aki a számlát kifizette: neki nem kell utalnia, mindenki más neki utal.
  payee: {
    id: "vidi",
    fullName: "Vidos Péter",
    revtag: "petervidos",
    account: "10918001-00000114-56930009",
  },

  // A közös ajándék (étteremen kívül vásárolva, nincs rajta szervízdíj).
  gift: { label: "torta + virág", amount: 20000, paidBy: "petra" },

  // Ábécérendben (magyar rendezés).
  people: [
    { id: "adam", name: "Ádám" },
    { id: "bori", name: "Bori" },
    { id: "eszter", name: "Eszter" },
    { id: "gabor", name: "Gábor" },
    { id: "geszti-gabor", name: "Geszti Gábor" },
    { id: "lovics-gabor", name: "Lovics Gábor" },
    { id: "orsi", name: "Orsi" },
    { id: "petra", name: "Petra" },
    { id: "roland", name: "Roland" },
    { id: "vadi", name: "Vadi" },
    { id: "vidi", name: "Vidi" },
    { id: "zsofi", name: "Zsófi" },
  ],

  categories: [
    { id: "etel", label: "Ételek" },
    { id: "desszert", label: "Desszertek" },
    { id: "ital", label: "Italok" },
  ],

  // Egyénileg bejelölhető tételek. qty = ennyi adag van a blokkon, price = egységár.
  items: [
    { id: "hummusz-husgolyo", cat: "etel", name: "Hummusz & datolyás húsgolyó + pita", qty: 3, price: 6800, photo: PHOTO + "hummusz-datolyas-husgolyo-768x1152.jpg", desc: "Hummusz, fűszeres borjúhúsgolyó, datolyaszósz, mandula, pita" },
    { id: "mejadra", cat: "etel", name: "Mejadra", qty: 2, price: 4500, photo: PHOTO + "mejadra-768x1152.jpg", desc: "Lencse, basmati rizs, kucsmagomba, mángold, pisztácia, joghurt" },
    { id: "kecskesajt", cat: "etel", name: "Kemencében sült kecskesajt", qty: 2, price: 5000, photo: PHOTO + "kemenceben-sult-kecskesajt-768x1152.jpg", desc: "Érlelt kecskesajt, grillezett szilva, salátalevél, menta, gránátalma" },
    { id: "csirkemaj", cat: "etel", name: "Gránátalmás csirkemáj + pita", qty: 1, price: 4800, photo: PHOTO + "granatalmas-csirkemaj-768x1151.jpg", desc: "Gránátalmás máz, tahini, savanyított lilahagyma, pita" },
    { id: "shawarma", cat: "etel", name: "Csirke shawarma", qty: 1, price: 5800, photo: PHOTO + "csirke-shawarma-768x1152.jpg", desc: "Grillezett csirkecomb lavasban, tahini, amba, fermentált zöldség" },
    { id: "edesburgonya", cat: "etel", name: "Kemencében sült édesburgonya", qty: 1, price: 4500, photo: PHOTO + "kemenceben-sult-edesburgonya-768x1152.jpg", desc: "Fetakrém, csiliszósz, friss fűszernövények, pirított hajdina" },
    { id: "jeruzsalemi", cat: "etel", name: "Jeruzsálemi saláta", qty: 1, price: 2500, photo: PHOTO + "jeruzsalem_salata-768x1152.jpg", desc: "Köretsaláta" },
    { id: "pita", cat: "etel", name: "Házi kovászos pita", qty: 1, price: 700, photo: PHOTO + "hazi-kovaszos-pita-768x768.jpg", desc: "Köret" },

    { id: "kunefe", cat: "desszert", name: "Künefe", qty: 1, price: 4000, photo: PHOTO + "kunefe-768x1152.jpg", desc: "Vajas kadayif tészta, ricotta, pisztácia, rózsa" },
    { id: "brownie", cat: "desszert", name: "Tahini brownie", qty: 1, price: 3000, photo: PHOTO + "tahini-brownie-768x1152.jpg", desc: "Meleg brownie, tahini, szeder, mogyoró" },
    { id: "fagyi", cat: "desszert", name: "Vanília fagyi", qty: 2, price: 1000, desc: "Nincs fent az online étlapon" },

    { id: "cappuccino", cat: "ital", kind: "coffee", name: "Cappuccino", qty: 2, price: 1350 },
    { id: "espresso", cat: "ital", kind: "coffee", name: "Espresso", qty: 1, price: 850 },
    { id: "kurkuma-gyomber", cat: "ital", kind: "hot", name: "Meleg kurkuma-gyömbér 0,5 l", qty: 2, price: 1900 },
    { id: "szorp", cat: "ital", name: "Szörp 0,3 l", qty: 2, price: 1200 },
    { id: "zahra", cat: "ital", name: "Zahra", qty: 1, price: 2250, desc: "Ribizli-sumac szirup, hibiszkusz, szóda" },
    { id: "turmeric", cat: "ital", name: "Turmeric Twist", qty: 1, price: 1600, desc: "Kurkuma, gyömbér, verjus, szóda" },
    { id: "preselt", cat: "ital", name: "Préselt lé 0,3 l", qty: 1, price: 1450 },
    { id: "shrubbie", cat: "ital", name: "Shrubbie", qty: 1, price: 1300, desc: "Zöldfűszeres balzsamecet, rozmaring, narancs, szóda" },
    { id: "hibiszkusz", cat: "ital", name: "Jeges hibiszkusz 0,3 l", qty: 1, price: 1200 },
    { id: "ipa", cat: "ital", kind: "beer", name: "Borsodi IPA 0,5 l", qty: 1, price: 1750, desc: "Sör – az egyetlen alkoholos tétel" },
    { id: "szoda", cat: "ital", name: "Házmester-szóda", qty: 1, price: 200, desc: "Egy pohár szóda" },
  ],

  // Harsi fogyasztása (fix): ezt mindenki közösen állja, 12 felé.
  harsi: { edesburgonya: 1 },

  // Közös tétel a blokkon: mindenki egyenlően fizeti (szervízdíjjal).
  shared: [
    { id: "torta-felszolgalas", name: "Torta felszolgálása", qty: 1, price: 2500 },
  ],

  // Ezt Vidi állja (nem osztjuk szét): az asztalra kért ásványvíz.
  payeeExtras: [
    { id: "viz", name: "ásványvíz", qty: 1, price: 1050 },
  ],
};
