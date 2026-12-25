import {
  AccessoryStyleId,
  AnimationActionId,
  AssetCatalogItem,
  AssetCategoryId,
  CameraPresetId,
  CharacterProfile,
  EnvironmentPresetId,
  FacialExpressionId,
  HatStyleId,
  LightingMood,
  TransitionType,
} from '../types/studio';

export const MAX_PROJECT_DURATION = 60;
export const MIN_SCENE_DURATION = 2;
export const MAX_SCENE_DURATION = 15;

export const ENVIRONMENT_PRESETS: Array<{
  id: EnvironmentPresetId;
  label: string;
  description: string;
  lighting: LightingMood;
  skyColor: string;
  groundColor: string;
  accentColor: string;
}> = [
  {
    id: 'city_day',
    label: 'Kota Cerah',
    description: 'Jalan kota blok cerah dengan gedung warna-warni dan trotoar.',
    lighting: 'day',
    skyColor: '#8ecae6',
    groundColor: '#5c6b73',
    accentColor: '#3b82f6',
  },
  {
    id: 'sunset_obby',
    label: 'Pulau Obby',
    description: 'Lintasan blok melayang dengan langit senja hangat dan piala.',
    lighting: 'sunset',
    skyColor: '#f4a261',
    groundColor: '#4a5568',
    accentColor: '#f97316',
  },
  {
    id: 'night_mystery',
    label: 'Malam Misteri',
    description: 'Suasana malam berkabut dengan lampu jalan dan portal bercahaya.',
    lighting: 'night',
    skyColor: '#131b2e',
    groundColor: '#242b38',
    accentColor: '#6366f1',
  },
  {
    id: 'school_yard',
    label: 'Halaman Sekolah',
    description: 'Lapangan luas dengan rumput hijau, bangku taman, dan pohon.',
    lighting: 'day',
    skyColor: '#90dbf4',
    groundColor: '#52b788',
    accentColor: '#eab308',
  },
  {
    id: 'forest_camp',
    label: 'Hutan Perkemahan',
    description: 'Hutan pinus hangat dengan api unggun dan pagar kayu.',
    lighting: 'sunset',
    skyColor: '#e9c46a',
    groundColor: '#4a7c59',
    accentColor: '#ef4444',
  },
  {
    id: 'stage_studio',
    label: 'Panggung Studio',
    description: 'Lantai studio bersih dengan pencahayaan tiga titik sinematik.',
    lighting: 'studio',
    skyColor: '#222836',
    groundColor: '#313847',
    accentColor: '#f97316',
  },
];

export const LIGHTING_LABELS: Record<LightingMood, string> = {
  day: 'Siang Cerah',
  sunset: 'Senja Hangat',
  night: 'Malam Dramatis',
  studio: 'Studio Netral',
};

export const CAMERA_PRESETS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'wide', label: 'Wide Shot' },
  { id: 'closeup', label: 'Close-Up' },
  { id: 'orbit', label: 'Orbit Pelan' },
  { id: 'low_angle', label: 'Low Angle' },
  { id: 'side_track', label: 'Side Track' },
  { id: 'over_shoulder', label: 'Over Shoulder' },
];

export const TRANSITION_OPTIONS: Array<{ id: TransitionType; label: string }> = [
  { id: 'fade', label: 'Fade' },
  { id: 'cut', label: 'Cut' },
  { id: 'zoom', label: 'Zoom' },
  { id: 'slide', label: 'Slide' },
];

export const ANIMATION_OPTIONS: Array<{ id: AnimationActionId; label: string }> = [
  { id: 'idle', label: 'Diam' },
  { id: 'talk', label: 'Bicara' },
  { id: 'walk', label: 'Jalan' },
  { id: 'run', label: 'Lari' },
  { id: 'wave', label: 'Melambai' },
  { id: 'jump', label: 'Lompat' },
  { id: 'dance', label: 'Menari' },
  { id: 'point', label: 'Menunjuk' },
  { id: 'celebrate', label: 'Selebrasi' },
];

export const EXPRESSION_OPTIONS: Array<{ id: FacialExpressionId; label: string }> = [
  { id: 'happy', label: 'Senyum' },
  { id: 'neutral', label: 'Netral' },
  { id: 'surprised', label: 'Kaget' },
  { id: 'angry', label: 'Marah' },
  { id: 'sad', label: 'Sedih' },
  { id: 'cool', label: 'Keren' },
];

export const HAT_OPTIONS: Array<{ id: HatStyleId; label: string }> = [
  { id: 'none', label: 'Tanpa Topi' },
  { id: 'spiky', label: 'Rambut Spiky' },
  { id: 'cap', label: 'Topi Cap' },
  { id: 'crown', label: 'Mahkota' },
  { id: 'beanie', label: 'Beanie' },
  { id: 'headphones', label: 'Headphone' },
  { id: 'helmet', label: 'Helm Petualang' },
];

export const ACCESSORY_OPTIONS: Array<{ id: AccessoryStyleId; label: string }> = [
  { id: 'none', label: 'Tidak Ada' },
  { id: 'backpack', label: 'Ransel' },
  { id: 'sword', label: 'Pedang Blok' },
  { id: 'glasses', label: 'Kacamata' },
  { id: 'cape', label: 'Jubah' },
];

export const ASSET_CATEGORIES: Array<{ id: AssetCategoryId | 'all'; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'alam', label: 'Alam' },
  { id: 'bangunan', label: 'Bangunan' },
  { id: 'kendaraan', label: 'Kendaraan' },
  { id: 'properti', label: 'Properti' },
  { id: 'dekorasi', label: 'Dekorasi' },
  { id: 'efek', label: 'Efek' },
  { id: 'peternakan', label: 'Peternakan' },
];

export const ASSET_LIBRARY: AssetCatalogItem[] = [
  {
    type: 'tree',
    label: 'Pohon Blok',
    category: 'alam',
    defaultColor: '#3f9d5a',
    defaultScale: 1,
    description: 'Pohon berbatang kayu dengan tajuk daun blok berlapis.',
  },
  {
    type: 'pine_tree',
    label: 'Pohon Pinus',
    category: 'alam',
    defaultColor: '#2d6a4f',
    defaultScale: 1.05,
    description: 'Pohon pinus segitiga khas area hutan pegunungan.',
  },
  {
    type: 'rock',
    label: 'Batu Besar',
    category: 'alam',
    defaultColor: '#6b7280',
    defaultScale: 1,
    description: 'Susunan batu alam bertingkat untuk lanskap luar.',
  },
  {
    type: 'bush',
    label: 'Semak Hijau',
    category: 'alam',
    defaultColor: '#4caf50',
    defaultScale: 1,
    description: 'Semak rendah untuk tepi jalan dan taman.',
  },
  {
    type: 'house',
    label: 'Rumah Mini',
    category: 'bangunan',
    defaultColor: '#e07a5f',
    defaultScale: 1,
    description: 'Rumah blok lengkap dengan atap miring, pintu, dan jendela.',
  },
  {
    type: 'tower_block',
    label: 'Menara Kota',
    category: 'bangunan',
    defaultColor: '#475569',
    defaultScale: 1,
    description: 'Gedung bertingkat dengan barisan jendela bercahaya.',
  },
  {
    type: 'car',
    label: 'Mobil Blok',
    category: 'kendaraan',
    defaultColor: '#ef4444',
    defaultScale: 1,
    description: 'Mobil kotak sporty lengkap dengan roda, kaca, dan lampu.',
  },
  {
    type: 'skateboard',
    label: 'Skateboard',
    category: 'kendaraan',
    defaultColor: '#f59e0b',
    defaultScale: 1,
    description: 'Papan seluncur blok untuk adegan jalanan atau taman.',
  },
  {
    type: 'chest',
    label: 'Peti Harta',
    category: 'properti',
    defaultColor: '#b45309',
    defaultScale: 1,
    description: 'Peti kayu dengan bingkai emas dan kunci logam.',
  },
  {
    type: 'trophy',
    label: 'Piala Emas',
    category: 'properti',
    defaultColor: '#facc15',
    defaultScale: 1,
    description: 'Piala juara berkilau untuk adegan kemenangan.',
  },
  {
    type: 'table',
    label: 'Meja & Bangku',
    category: 'properti',
    defaultColor: '#8d6e63',
    defaultScale: 1,
    description: 'Set meja kayu sederhana untuk kafe atau sekolah.',
  },
  {
    type: 'street_lamp',
    label: 'Lampu Jalan',
    category: 'dekorasi',
    defaultColor: '#fde68a',
    defaultScale: 1,
    description: 'Tiang lampu klasik dengan cahaya hangat untuk malam.',
  },
  {
    type: 'fence',
    label: 'Pagar Kayu',
    category: 'dekorasi',
    defaultColor: '#a47148',
    defaultScale: 1,
    description: 'Pagar batas area taman atau petualangan.',
  },
  {
    type: 'flag',
    label: 'Bendera Cekpoint',
    category: 'dekorasi',
    defaultColor: '#f97316',
    defaultScale: 1,
    description: 'Tiang bendera obby yang berkibar di lintasan.',
  },
  {
    type: 'portal',
    label: 'Portal Dimensi',
    category: 'efek',
    defaultColor: '#6366f1',
    defaultScale: 1,
    description: 'Gerbang energi berputar untuk transisi antar dunia.',
  },
  {
    type: 'campfire',
    label: 'Api Unggun',
    category: 'efek',
    defaultColor: '#fb923c',
    defaultScale: 1,
    description: 'Api unggun hangat dengan kayu silang dan nyala bergerak.',
  },
  {
    type: 'star_orb',
    label: 'Bintang Melayang',
    category: 'efek',
    defaultColor: '#fde047',
    defaultScale: 1,
    description: 'Item bintang mengambang untuk adegan misi atau bonus.',
  },
  { type: 'grass_patch', label: 'Hamparan Rumput', category: 'alam', defaultColor: '#4caf50', defaultScale: 1, description: 'Hamparan rumput rendah bertekstur blok untuk mengisi tanah.' },
  { type: 'flower', label: 'Bunga Warna-warni', category: 'alam', defaultColor: '#ec4899', defaultScale: 1, description: 'Kelompok bunga kecil untuk taman, hutan, dan tepi jalan.' },
  { type: 'mushroom', label: 'Jamur Hutan', category: 'alam', defaultColor: '#ef4444', defaultScale: 1, description: 'Jamur blok berukuran besar untuk hutan fantasi.' },
  { type: 'tent', label: 'Tenda Kemah', category: 'properti', defaultColor: '#d97706', defaultScale: 1, description: 'Tenda perkemahan dengan rangka dan pintu terbuka.' },
  { type: 'bench', label: 'Bangku Taman', category: 'properti', defaultColor: '#a47148', defaultScale: 1, description: 'Bangku kayu untuk taman dan area sekolah.' },
  { type: 'signpost', label: 'Papan Petunjuk', category: 'dekorasi', defaultColor: '#facc15', defaultScale: 1, description: 'Papan arah untuk jalur petualangan atau kota.' },
  { type: 'bridge', label: 'Jembatan Kayu', category: 'bangunan', defaultColor: '#a47148', defaultScale: 1, description: 'Jembatan pendek untuk menyeberangi sungai atau jurang.' },
  { type: 'mountain', label: 'Gunung Blok', category: 'alam', defaultColor: '#64748b', defaultScale: 1, description: 'Gunung latar untuk lanskap pegunungan.' },
  { type: 'waterfall', label: 'Air Terjun', category: 'alam', defaultColor: '#38bdf8', defaultScale: 1, description: 'Aliran air vertikal untuk scene alam.' },
  { type: 'boat', label: 'Perahu', category: 'kendaraan', defaultColor: '#0ea5e9', defaultScale: 1, description: 'Perahu kecil untuk danau atau laut.' },
  { type: 'airplane', label: 'Pesawat Blok', category: 'kendaraan', defaultColor: '#e2e8f0', defaultScale: 1, description: 'Pesawat kecil untuk adegan bandara atau langit.' },
  { type: 'robot_npc', label: 'Robot NPC', category: 'properti', defaultColor: '#94a3b8', defaultScale: 1, description: 'Robot karakter non-pemain untuk kota atau laboratorium.' },
  { type: 'traffic_light', label: 'Lampu Lalu Lintas', category: 'dekorasi', defaultColor: '#22c55e', defaultScale: 1, description: 'Lampu lalu lintas tiga warna untuk jalan kota.' },
  { type: 'storefront', label: 'Toko Kota', category: 'bangunan', defaultColor: '#f97316', defaultScale: 1, description: 'Fasad toko blok dengan kanopi dan etalase.' },
  { type: 'street_food', label: 'Gerobak Makanan', category: 'properti', defaultColor: '#f59e0b', defaultScale: 1, description: 'Gerobak jajanan untuk pasar atau pinggir jalan.' },
  { type: 'dog', label: 'Anjing Blok', category: 'alam', defaultColor: '#c08457', defaultScale: 0.8, description: 'Hewan pendamping bergaya blok untuk adegan petualangan.' },
  { type: 'cat', label: 'Kucing Blok', category: 'alam', defaultColor: '#94a3b8', defaultScale: 0.7, description: 'Kucing kecil bergaya blok untuk adegan rumah atau kota.' },
  { type: 'deer', label: 'Rusa Blok', category: 'alam', defaultColor: '#b77945', defaultScale: 0.95, description: 'Rusa bergaya blok untuk lingkungan hutan.' },
  { type: 'bird', label: 'Burung Blok', category: 'alam', defaultColor: '#38bdf8', defaultScale: 0.55, description: 'Burung kecil bergaya blok untuk latar alam.' },
  { type: 'wolf', label: 'Serigala Blok', category: 'alam', defaultColor: '#64748b', defaultScale: 0.9, description: 'Serigala bergaya blok untuk cerita hutan misteri.' },
  { type: 'cow', label: 'Sapi Blok', category: 'peternakan', defaultColor: '#f8fafc', defaultScale: 1.1, description: 'Sapi ternak dengan bercak hitam dan tanduk kecil.' },
  { type: 'pig', label: 'Babi Blok', category: 'peternakan', defaultColor: '#f9a8d4', defaultScale: 0.85, description: 'Babi merah muda untuk kandang peternakan.' },
  { type: 'chicken', label: 'Ayam Blok', category: 'peternakan', defaultColor: '#fef3c7', defaultScale: 0.65, description: 'Ayam petelur dengan paruh dan jengger.' },
  { type: 'sheep', label: 'Domba Blok', category: 'peternakan', defaultColor: '#f1f5f9', defaultScale: 0.9, description: 'Domba berbulu tebal untuk padang rumput.' },
  { type: 'horse', label: 'Kuda Blok', category: 'peternakan', defaultColor: '#92400e', defaultScale: 1.05, description: 'Kuda untuk ditunggangi dan menarik gerobak.' },
  { type: 'barn', label: 'Lumbung Merah', category: 'peternakan', defaultColor: '#b91c1c', defaultScale: 1.2, description: 'Bangunan lumbung merah dengan atap dan pintu besar.' },
  { type: 'tractor', label: 'Traktor', category: 'peternakan', defaultColor: '#eab308', defaultScale: 1.1, description: 'Traktor pertanian dengan roda besar dan knalpot.' },
  { type: 'hay_bale', label: 'Tumpukan Jerami', category: 'peternakan', defaultColor: '#eab308', defaultScale: 0.85, description: 'Bal jerami kotak untuk pakan ternak.' },
  { type: 'silo', label: 'Silo Pakan', category: 'peternakan', defaultColor: '#cbd5e1', defaultScale: 1.1, description: 'Menara penyimpanan pakan dan hasil panen.' },
  { type: 'windmill', label: 'Kincir Angin', category: 'peternakan', defaultColor: '#f8fafc', defaultScale: 1.1, description: 'Kincir angin pedesaan sebagai landmark peternakan.' },
  { type: 'water_trough', label: 'Bak Minum Ternak', category: 'peternakan', defaultColor: '#64748b', defaultScale: 0.9, description: 'Bak air panjang untuk minum sapi dan kuda.' },
  { type: 'milk_can', label: 'Kaleng Susu', category: 'peternakan', defaultColor: '#cbd5e1', defaultScale: 0.65, description: 'Wadah logam untuk hasil perahan susu.' },
  { type: 'vegetable_crate', label: 'Peti Sayuran', category: 'peternakan', defaultColor: '#16a34a', defaultScale: 0.8, description: 'Peti hasil kebun berisi sayuran segar.' },
];

export const DEFAULT_CHARACTERS: CharacterProfile[] = [
  {
    id: 'char_raka',
    name: 'Raka',
    role: 'Pahlawan Utama',
    skinColor: '#f1c27d',
    shirtColor: '#2563eb',
    pantsColor: '#1e293b',
    hatStyle: 'spiky',
    hatColor: '#1f2937',
    accessory: 'backpack',
    defaultExpression: 'happy',
    voicePitch: 1.0,
    voiceRate: 1.0,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'char_nadia',
    name: 'Nadia',
    role: 'Penjelajah Cerdas',
    skinColor: '#f6d5b0',
    shirtColor: '#f97316',
    pantsColor: '#334155',
    hatStyle: 'headphones',
    hatColor: '#0f172a',
    accessory: 'glasses',
    defaultExpression: 'cool',
    voicePitch: 1.25,
    voiceRate: 1.02,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'char_bima',
    name: 'Bima',
    role: 'Penjaga Obby',
    skinColor: '#e0ac69',
    shirtColor: '#10b981',
    pantsColor: '#1f2937',
    hatStyle: 'cap',
    hatColor: '#dc2626',
    accessory: 'sword',
    defaultExpression: 'surprised',
    voicePitch: 0.88,
    voiceRate: 0.98,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'char_sultan',
    name: 'Raja Blok',
    role: 'Pemimpin Kerajaan',
    skinColor: '#f3cfa4',
    shirtColor: '#7c3aed',
    pantsColor: '#1e1b4b',
    hatStyle: 'crown',
    hatColor: '#facc15',
    accessory: 'cape',
    defaultExpression: 'happy',
    voicePitch: 0.82,
    voiceRate: 0.92,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

export const STORY_THEME_IDEAS = [
  'Petualangan obby mencari piala emas di pulau langit',
  'Misteri portal rahasia di belakang sekolah malam hari',
  'Balapan mobil blok paling seru di pusat kota',
  'Malam api unggun dan cerita peti harta di hutan pinus',
];

export function getAssetMeta(type: string): AssetCatalogItem {
  return (
    ASSET_LIBRARY.find((item) => item.type === type) || ASSET_LIBRARY[0]
  );
}

export function getEnvironmentMeta(id: EnvironmentPresetId) {
  return (
    ENVIRONMENT_PRESETS.find((env) => env.id === id) || ENVIRONMENT_PRESETS[0]
  );
}
