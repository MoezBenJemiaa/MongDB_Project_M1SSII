/**
 * Correspondance « type de produit » → recherches d'images réelles sur Wikimedia Commons.
 *
 * Les 800 produits de la base sont construits à partir d'environ 70 types
 * (ex. « Kilim tissé main rouge 120x180 cm », « Kilim tissé main bleu … »).
 * Chaque type reçoit un concept visuel : l'image représente le TYPE de produit
 * (un kilim, une huile d'olive, un smartphone…), pas l'exemplaire exact.
 *
 * `motif` est testé sur le nom du produit (insensible à la casse, sans accents).
 * L'ordre compte : le premier concept qui correspond est retenu.
 * `recherches` : requêtes CirrusSearch envoyées à l'API Commons (fichiers bitmap).
 * `motsCles` : au moins un de ces mots doit figurer dans le titre ou la description
 *              du fichier pour limiter les résultats hors sujet.
 */
export interface ConceptImage {
  id: string;
  motif: RegExp;
  recherches: string[];
  motsCles: string[];
  alt: string;
  /** Mots qui disqualifient un fichier (ex. lanternes japonaises pour « lanterne en cuivre »). */
  exclus?: string[];
}

export const CONCEPTS: ConceptImage[] = [
  // ---------- Alimentation ----------
  { id: "bsissa", motif: /bsissa/, recherches: ["bsissa", "bsisa", "sweet barley flour drink Tunisia"], motsCles: ["bsis", "barley", "flour"], alt: "Bsissa traditionnelle" },
  { id: "epices", motif: /epices|tabel|ras el hanout|kammoun/, recherches: ["spices market Tunisia", "spice market heaps", "ras el hanout", "spices souk"], motsCles: ["spice", "épice", "epice", "ras el hanout", "souk"], alt: "Mélange d'épices tunisiennes" },
  { id: "dattes-fourrees", motif: /dattes fourrees/, recherches: ["stuffed dates", "dates stuffed almond", "dattes fourrées"], motsCles: ["date", "datte"], alt: "Coffret de dattes fourrées" },
  { id: "dattes", motif: /dattes|deglet/, recherches: ["Deglet Nour dates", "deglet nour", "Tunisian dates fruit"], motsCles: ["date", "datte", "deglet", "phoenix"], alt: "Dattes Deglet Nour" },
  { id: "huile-olive", motif: /huile d'olive/, recherches: ["olive oil bottle", "extra virgin olive oil", "olive oil Tunisia"], motsCles: ["olive"], alt: "Huile d'olive extra vierge" },
  { id: "harissa", motif: /harissa/, recherches: ["harissa", "harissa paste", "harissa tunisienne"], motsCles: ["harissa", "chili", "pepper"], alt: "Harissa artisanale" },
  { id: "thon", motif: /thon/, recherches: ["tin of tuna", "canned tuna fish tin", "tuna can opened", "canned tuna"], motsCles: ["tuna", "thon"], exclus: ["dish", "salad", "pasta", "plate"], alt: "Thon à l'huile d'olive" },
  { id: "baklawa", motif: /baklawa|baklava/, recherches: ["baklava", "baklawa", "baklava pastry"], motsCles: ["baklav", "baklaw"], alt: "Baklawa" },
  { id: "makroudh", motif: /makroudh|makrout/, recherches: ["makroudh", "makrout", "maqrout"], motsCles: ["makrou", "makrout", "maqrout", "mak"], alt: "Makroudh de Kairouan" },

  // ---------- Artisanat ----------
  { id: "couffin-alfa", motif: /couffin|alfa/, recherches: ["esparto basket", "alfa grass basket", "couffin"], motsCles: ["basket", "esparto", "alfa", "couffin", "panier"], alt: "Couffin en alfa tressé" },
  { id: "panier-palmier", motif: /panier tresse/, recherches: ["palm leaf basket", "woven palm basket", "basket weaving palm"], motsCles: ["basket", "panier", "woven", "palm"], alt: "Panier tressé en palmier" },
  { id: "mergoum", motif: /mergoum/, recherches: ["mergoum", "margoum", "berber carpet Tunisia", "Tunisian carpet"], motsCles: ["mergoum", "margoum", "carpet", "rug", "tapis", "kilim"], alt: "Mergoum berbère" },
  { id: "kilim", motif: /kilim/, recherches: ["kilim", "kilim rug", "flatweave kilim"], motsCles: ["kilim", "rug", "carpet", "tapis"], alt: "Kilim tissé main" },
  { id: "khomsa", motif: /khomsa/, recherches: ["hamsa pendant silver", "khamsa hand amulet", "hand of Fatima pendant"], motsCles: ["hamsa", "khamsa", "fatima", "khomsa"], alt: "Khomsa en argent" },
  { id: "bracelet-berbere", motif: /bracelet/, recherches: ["berber silver bracelet", "Amazigh bracelet", "berber jewelry bracelet"], motsCles: ["bracelet", "berber", "amazigh"], alt: "Bracelet berbère en argent" },
  { id: "collier-argent", motif: /collier/, recherches: ["berber silver necklace", "silver necklace traditional", "Amazigh necklace"], motsCles: ["necklace", "collier", "jewel", "bijou"], alt: "Collier en argent" },
  { id: "lanterne-cuivre", motif: /lanterne/, recherches: ["Moroccan lantern brass", "lanterns Marrakech souk", "pierced metal lantern", "moroccan lamps"], motsCles: ["lantern", "lanterne", "lamp"], exclus: ["japan", "japanese", "toro", "temple", "shrine", "stone lantern"], alt: "Lanterne en cuivre" },
  { id: "plateau-cuivre", motif: /plateau en cuivre/, recherches: ["hammered copper tray", "engraved brass tray", "copper tray souk", "brass tray"], motsCles: ["tray", "plateau", "copper", "brass"], exclus: ["painting", "portrait", "print", "engraving by", "desk", "table"], alt: "Plateau en cuivre ciselé" },
  { id: "vase-ceramique", motif: /vase en ceramique/, recherches: ["Nabeul pottery vase", "Tunisian ceramic vase", "ceramic vase painted"], motsCles: ["vase", "pottery", "ceramic", "céramique"], alt: "Vase en céramique" },
  { id: "ceramique-nabeul", motif: /ceramique|assiette/, recherches: ["Nabeul pottery", "Tunisian ceramic plate", "hand painted ceramic plate", "Nabeul ceramics"], motsCles: ["pottery", "ceramic", "céramique", "plate", "assiette", "nabeul"], alt: "Céramique peinte à la main" },

  // ---------- Beauté ----------
  { id: "ghassoul", motif: /ghassoul|rhassoul/, recherches: ["rhassoul clay powder", "ghassoul clay", "moroccan clay cosmetic", "rhassoul"], motsCles: ["rhassoul", "ghassoul", "clay", "argile"], exclus: ["road", "route", "sign", "village", "commune"], alt: "Masque au ghassoul" },
  { id: "figue-barbarie", motif: /figue de barbarie/, recherches: ["prickly pear seed oil", "Opuntia ficus-indica fruit", "prickly pear fruits"], motsCles: ["opuntia", "prickly", "figue", "cactus"], alt: "Huile de figue de Barbarie" },
  { id: "kessa", motif: /kessa/, recherches: ["kese glove hammam", "hammam glove", "kessa glove", "exfoliating glove"], motsCles: ["kessa", "kese", "glove", "mitt", "hammam"], exclus: ["mosque", "building"], alt: "Kessa de gommage" },
  { id: "savon-noir", motif: /savon noir/, recherches: ["savon beldi", "black soap hammam", "moroccan black soap", "savon noir"], motsCles: ["soap", "savon", "beldi"], exclus: ["advert", "poster", "lux", "pears", "painting", "dudu"], alt: "Savon noir" },
  { id: "argan", motif: /argan/, recherches: ["argan oil bottle", "argan oil", "argan nuts oil"], motsCles: ["argan"], alt: "Huile d'argan" },
  { id: "jasmin", motif: /jasmin/, recherches: ["jasmine perfume", "Jasminum sambac flowers", "jasmine flowers Tunisia"], motsCles: ["jasmin", "perfume", "parfum"], alt: "Eau de parfum au jasmin" },
  { id: "musc", motif: /musc/, recherches: ["perfume oil bottles", "attar perfume bottles", "musk perfume", "perfume bottles"], motsCles: ["perfume", "parfum", "attar", "bottle"], alt: "Musc traditionnel" },

  // ---------- Maison ----------
  { id: "fouta", motif: /fouta/, recherches: ["fouta towel", "hammam towel striped", "fouta"], motsCles: ["fouta", "towel", "serviette", "pestemal"], alt: "Fouta de hammam" },
  { id: "coussin", motif: /coussin/, recherches: ["decorative cushions", "embroidered cushion", "throw pillows sofa", "cushion cover"], motsCles: ["cushion", "pillow", "coussin"], exclus: ["chair", "costume", "dress"], alt: "Housse de coussin brodée" },
  { id: "cage-sidi-bou-said", motif: /cage/, recherches: ["Sidi Bou Said bird cage", "decorative birdcage", "ornamental bird cage", "empty birdcage"], motsCles: ["cage"], exclus: ["canary", "serinus", "parakeet", "budgie", "finch", "parrot", "boat", "ship"], alt: "Cage décorative Sidi Bou Saïd" },
  { id: "miroir-fer-forge", motif: /miroir/, recherches: ["ornate mirror", "wrought iron mirror", "decorative wall mirror", "mirror frame"], motsCles: ["mirror", "miroir"], exclus: ["building", "house", "interior", "room", "hotel", "ball", "sphere", "clock"], alt: "Miroir en fer forgé" },
  { id: "suspension-osier", motif: /suspension|osier/, recherches: ["rattan pendant lamp", "wicker pendant light", "rattan lamp shade", "wicker lamp"], motsCles: ["wicker", "rattan", "osier", "lamp"], exclus: ["drawing", "illustration", "cart", "horse"], alt: "Suspension en osier" },
  { id: "lampe-cuivre", motif: /lampe en cuivre/, recherches: ["Moroccan lamp brass", "pierced metal lamp", "moroccan lamps souk", "brass lamp"], motsCles: ["lamp", "lampe", "lantern"], exclus: ["archaeolog", "museum", "roman", "oil lamp", "fragment", "bronze age"], alt: "Lampe en cuivre ajourée" },
  { id: "couscoussier", motif: /couscoussier/, recherches: ["couscous steamer", "couscoussier", "couscoussière", "couscous pot"], motsCles: ["couscous"], exclus: ["street", "building", "rue", "woman"], alt: "Couscoussier" },
  { id: "tajine", motif: /tajine/, recherches: ["tajine pot terracotta", "tagine clay pot", "tajine"], motsCles: ["tajine", "tagine"], alt: "Tajine en terre cuite" },

  // ---------- Mode ----------
  { id: "jebba", motif: /jebba/, recherches: ["jebba garment", "Tunisian traditional costume museum", "jebba tunisienne", "jebba"], motsCles: ["jebba", "jubba", "traditional", "tunisi"], alt: "Jebba traditionnelle" },
  { id: "chechia", motif: /chechia/, recherches: ["chechia", "Tunisian chechia hat", "chéchia"], motsCles: ["chechia", "chéchia", "chachia", "fez"], alt: "Chéchia traditionnelle" },
  { id: "babouches", motif: /babouche/, recherches: ["babouche slippers", "leather babouches", "babouches souk"], motsCles: ["babouche", "slipper"], alt: "Babouches en cuir" },
  { id: "baskets", motif: /baskets/, recherches: ["sneakers shoes", "sneakers", "trainers shoes pair"], motsCles: ["sneaker", "shoe", "trainer"], alt: "Baskets" },
  { id: "sandales", motif: /sandales/, recherches: ["handmade leather sandals", "leather sandals pair", "sandals shoes", "sandals"], motsCles: ["sandal"], exclus: ["archaeolog", "ancient", "egypt", "roman", "excavat", "medieval"], alt: "Sandales" },
  { id: "sac-cuir", motif: /sac en cuir/, recherches: ["leather handbag", "leather bag", "leather tote bag"], motsCles: ["bag", "handbag", "sac"], alt: "Sac en cuir" },
  { id: "foulard", motif: /foulard/, recherches: ["silk scarf", "scarf folded", "headscarf fabric", "scarves shop"], motsCles: ["scarf", "foulard", "shawl"], exclus: ["madhubani", "painting"], alt: "Foulard" },
  { id: "pyjama-enfant", motif: /pyjama/, recherches: ["children's pajamas", "kids sleepwear", "pyjamas clothing", "pajamas"], motsCles: ["pajama", "pyjama", "sleepwear"], exclus: ["banana", "costume", "mascot", "bananas"], alt: "Pyjama enfant" },
  { id: "ensemble-enfant", motif: /ensemble enfant/, recherches: ["baby clothes", "children's clothes hanger", "kids clothing store", "toddler clothes"], motsCles: ["child", "children", "kid", "clothing", "clothes"], alt: "Ensemble enfant" },
  { id: "robe", motif: /robe/, recherches: ["dress on mannequin", "summer dress", "dress hanger", "linen dress"], motsCles: ["dress", "robe"], exclus: ["wedding", "lamp"], alt: "Robe" },
  { id: "blouse", motif: /blouse/, recherches: ["blouse clothing", "women's blouse", "blouse"], motsCles: ["blouse", "shirt"], alt: "Blouse" },
  { id: "chemise", motif: /chemise/, recherches: ["men's shirt", "dress shirt", "button shirt"], motsCles: ["shirt", "chemise"], alt: "Chemise" },
  { id: "pull", motif: /pull/, recherches: ["sweater knitwear", "wool sweater", "pullover sweater"], motsCles: ["sweater", "pullover", "jumper", "knit"], alt: "Pull" },

  // ---------- Électronique ----------
  { id: "chargeur", motif: /chargeur/, recherches: ["USB phone charger", "fast charger USB-C", "USB charger adapter"], motsCles: ["charger", "chargeur", "adapter"], alt: "Chargeur rapide" },
  { id: "cable-usbc", motif: /cable usb/, recherches: ["USB-C cable", "USB Type-C cable", "USB cable"], motsCles: ["usb", "cable"], alt: "Câble USB-C" },
  { id: "coque", motif: /coque/, recherches: ["smartphone case", "phone case cover", "mobile phone case"], motsCles: ["case", "cover", "coque"], alt: "Coque de protection" },
  { id: "smartphone", motif: /smartphone/, recherches: ["smartphone", "Android smartphone", "smartphone front"], motsCles: ["smartphone", "phone", "galaxy", "iphone", "xiaomi"], alt: "Smartphone" },
  { id: "aspirateur", motif: /aspirateur/, recherches: ["vacuum cleaner", "canister vacuum cleaner", "upright vacuum cleaner"], motsCles: ["vacuum", "aspirateur"], alt: "Aspirateur" },
  { id: "robot-cuisine", motif: /robot de cuisine/, recherches: ["food processor", "kitchen food processor", "stand mixer"], motsCles: ["food processor", "mixer", "blender", "processor"], alt: "Robot de cuisine" },
  { id: "cafetiere", motif: /cafetiere/, recherches: ["coffee maker", "drip coffee maker", "coffee machine"], motsCles: ["coffee"], alt: "Cafetière" },
  { id: "ecouteurs", motif: /ecouteurs/, recherches: ["wireless earbuds", "true wireless earphones", "earbuds"], motsCles: ["earbud", "earphone", "headphone", "airpods"], alt: "Écouteurs sans fil" },
  { id: "enceinte", motif: /enceinte/, recherches: ["bluetooth speaker", "portable speaker", "wireless speaker"], motsCles: ["speaker"], alt: "Enceinte Bluetooth" },
  { id: "ordinateur", motif: /ordinateur portable/, recherches: ["laptop computer", "notebook computer open", "laptop"], motsCles: ["laptop", "notebook", "computer"], alt: "Ordinateur portable" }
];

/** Normalise un nom produit pour l'appariement (minuscules, sans accents). */
export const normaliser = (texte: string): string =>
  texte
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’]/g, "'");

export const conceptPour = (nomProduit: string): ConceptImage | undefined => {
  const nom = normaliser(nomProduit);
  return CONCEPTS.find((c) => c.motif.test(nom));
};
