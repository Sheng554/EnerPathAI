/**
 * Localisation scaffolding (FR-108, NFR-029). English default, Bahasa Melayu
 * P1. Feature owners add their own keys; missing keys fall back to English.
 * Numbers use Intl with en-MY / ms-MY, RM currency and SI energy units.
 */
import { useSession, type Lang } from '@/stores/session';

const en = {
  'app.name': 'EnerPath AI',
  'app.tagline': 'From Land to Low Carbon',
  'demo.badge': 'DEMO',
  'demo.banner': 'Prototype with synthetic data. Not a bank offer, regulatory approval, engineering design or real company record.',
  'nav.overview': 'Overview',
  'nav.projects': 'Projects',
  'nav.explore': 'Explore Johor',
  'nav.factoryMap': 'Factory map',
  'nav.assessment': 'Assessment',
  'nav.studio': 'Energy Studio',
  'nav.policy': 'Policy Centre',
  'nav.finance': 'Finance Hub',
  'nav.adoption': 'Adoption',
  'nav.monitor': 'Energy Monitor',
  'nav.reports': 'Reports',
  'nav.privacy': 'Privacy',
  'nav.regional': 'Regional Overview',
  'nav.regionalMap': 'Regional Map',
  'nav.interventions': 'Intervention Lab',
  'nav.development': 'Development Portfolio',
  'nav.policyAdmin': 'Policy Administration',
  'nav.shared': 'Shared proposal',
  'nav.section.workspace': 'Workspace',
  'nav.section.project': 'Project',
  'nav.section.account': 'Account',
  'nav.group.planning': 'Energy Planning',
  'nav.group.policyFinance': 'Policy & Finance',
  'nav.group.operations': 'Energy Operations',
  'nav.collapse': 'Collapse sidebar',
  'nav.expand': 'Expand sidebar',
  'top.help': 'Help',
  'top.account': 'Account',
  'top.demoJourneys': 'Demo journeys',
  'top.switchRole': 'Switch demo role',
  'top.allProjects': 'All projects',
  'top.dataNote': 'Prototype · all data is synthetic',
  'top.role': 'Demo role',
  'top.language': 'Language',
  'top.project': 'Project',
  'top.factory': 'Factory',
  'top.allFactories': 'All factories on the map',
  'top.noFactory': 'All factories',
  'top.noProject': 'No project selected',
  'top.freshness': 'Fixture as of',
  'top.resetDemo': 'Reset demo',
  'top.guidedTour': 'Guided tour',
  'common.next': 'Next',
  'common.back': 'Back',
  'common.skip': 'Skip',
  'common.save': 'Save',
  'common.cancel': 'Cancel',
  'common.confirm': 'Confirm',
  'common.retry': 'Retry',
  'common.close': 'Close',
  'common.unknown': 'Unknown',
  'common.markUnknown': "I don't know",
  'common.loading': 'Loading…',
  'common.openProject': 'Open project',
  'common.startAssessment': 'Start assessment',
  'step.site': 'Site & mode',
  'step.documents': 'Documents',
  'step.operations': 'Operations',
  'step.finance': 'Finance',
  'step.goals': 'Goals & ESG',
  'step.enrichment': 'Enrichment',
  'step.review': 'Evidence review',
  'mode.EXISTING': 'Existing Business',
  'mode.FUTURE': 'Future Development',
  'quality.VERIFIED': 'Verified',
  'quality.ESTIMATED': 'Estimated',
  'quality.ASSUMED': 'Assumed',
  'quality.MISSING': 'Missing',
  'explore.title': 'Explore Johor',
  'explore.search': 'Search project or place',
  'explore.layers': 'Layers',
  'explore.selected': 'Selected site',
  'explore.noSelection': 'Select a building or plot on the map',
  'explore.buildingView': 'Building view',
  'explore.offline': 'Offline schematic map — network map tiles unavailable. Geometry is schematic, not a cadastral map.',
  'reset.title': 'Reset demo session?',
  'reset.body': 'This clears demo drafts, created projects, map selections and uploaded files in this browser. Canonical fixtures stay unchanged.',
  'unauth.title': 'Not available for this role',
  'unauth.body': 'Switch demo role to view this page. Prototype role checks are UX only, not production security.',
};

type Dict = Record<keyof typeof en, string>;

const ms: Partial<Dict> = {
  'app.tagline': 'Dari Tanah ke Karbon Rendah',
  'demo.banner': 'Prototaip dengan data sintetik. Bukan tawaran bank, kelulusan kawal selia, reka bentuk kejuruteraan atau rekod syarikat sebenar.',
  'nav.overview': 'Gambaran',
  'nav.projects': 'Projek',
  'nav.explore': 'Teroka Johor',
  'nav.factoryMap': 'Peta kilang',
  'nav.assessment': 'Penilaian',
  'nav.studio': 'Studio Tenaga',
  'nav.policy': 'Pusat Dasar',
  'nav.finance': 'Hab Kewangan',
  'nav.adoption': 'Penerimagunaan',
  'nav.monitor': 'Pemantau Tenaga',
  'nav.reports': 'Laporan',
  'nav.privacy': 'Privasi',
  'nav.regional': 'Gambaran Wilayah',
  'nav.regionalMap': 'Peta Wilayah',
  'nav.interventions': 'Makmal Intervensi',
  'nav.development': 'Portfolio Pembangunan',
  'nav.policyAdmin': 'Pentadbiran Dasar',
  'nav.shared': 'Cadangan dikongsi',
  'nav.section.workspace': 'Ruang kerja',
  'nav.section.project': 'Projek',
  'nav.section.account': 'Akaun',
  'nav.group.planning': 'Perancangan Tenaga',
  'nav.group.policyFinance': 'Polisi & Kewangan',
  'nav.group.operations': 'Operasi Tenaga',
  'nav.collapse': 'Kecilkan bar sisi',
  'nav.expand': 'Besarkan bar sisi',
  'top.help': 'Bantuan',
  'top.account': 'Akaun',
  'top.demoJourneys': 'Perjalanan demo',
  'top.switchRole': 'Tukar peranan demo',
  'top.allProjects': 'Semua projek',
  'top.dataNote': 'Prototaip · semua data adalah sintetik',
  'top.role': 'Peranan demo',
  'top.language': 'Bahasa',
  'top.project': 'Projek',
  'top.factory': 'Kilang',
  'top.allFactories': 'Semua kilang pada peta',
  'top.noFactory': 'Semua kilang',
  'top.noProject': 'Tiada projek dipilih',
  'top.freshness': 'Data setakat',
  'top.resetDemo': 'Set semula demo',
  'top.guidedTour': 'Lawatan berpandu',
  'common.next': 'Seterusnya',
  'common.back': 'Kembali',
  'common.skip': 'Langkau',
  'common.save': 'Simpan',
  'common.cancel': 'Batal',
  'common.confirm': 'Sahkan',
  'common.retry': 'Cuba lagi',
  'common.close': 'Tutup',
  'common.unknown': 'Tidak diketahui',
  'common.markUnknown': 'Saya tidak tahu',
  'common.loading': 'Memuatkan…',
  'common.openProject': 'Buka projek',
  'common.startAssessment': 'Mula penilaian',
  'step.site': 'Tapak & mod',
  'step.documents': 'Dokumen',
  'step.operations': 'Operasi',
  'step.finance': 'Kewangan',
  'step.goals': 'Matlamat & ESG',
  'step.enrichment': 'Pengayaan data',
  'step.review': 'Semakan bukti',
  'mode.EXISTING': 'Perniagaan Sedia Ada',
  'mode.FUTURE': 'Pembangunan Masa Depan',
  'quality.VERIFIED': 'Disahkan',
  'quality.ESTIMATED': 'Anggaran',
  'quality.ASSUMED': 'Andaian',
  'quality.MISSING': 'Tiada',
  'explore.title': 'Teroka Johor',
  'explore.search': 'Cari projek atau tempat',
  'explore.layers': 'Lapisan',
  'explore.selected': 'Tapak dipilih',
  'explore.noSelection': 'Pilih bangunan atau plot pada peta',
  'explore.buildingView': 'Paparan bangunan',
  'explore.offline': 'Peta skematik luar talian — jubin peta rangkaian tidak tersedia. Geometri adalah skematik, bukan peta kadaster.',
  'reset.title': 'Set semula sesi demo?',
  'reset.body': 'Ini mengosongkan draf demo, projek dicipta, pilihan peta dan fail dimuat naik dalam pelayar ini. Fixture kanonik kekal.',
  'unauth.title': 'Tidak tersedia untuk peranan ini',
  'unauth.body': 'Tukar peranan demo untuk melihat halaman ini. Semakan peranan prototaip hanya UX, bukan keselamatan produksi.',
};

export type TKey = keyof typeof en;
const dictionaries: Record<Lang, Partial<Dict>> = { en, ms };

export function translate(lang: Lang, key: TKey): string {
  return dictionaries[lang][key] ?? en[key] ?? key;
}

export function useT() {
  const lang = useSession((s) => s.lang);
  return (key: TKey) => translate(lang, key);
}

const LOCALE: Record<Lang, string> = { en: 'en-MY', ms: 'ms-MY' };

export function useFormat() {
  const lang = useSession((s) => s.lang);
  return makeFormat(lang);
}

export function makeFormat(lang: Lang) {
  const locale = LOCALE[lang];
  const num = (v: number | null | undefined, digits = 0) =>
    v === null || v === undefined || !Number.isFinite(v) ? '—' : new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(v);
  return {
    locale,
    number: num,
    rm: (v: number | null | undefined, digits = 2) => (v === null || v === undefined ? '—' : `RM${num(v, digits)}`),
    kwh: (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${num(v)} kWh`),
    pct: (v: number | null | undefined, digits = 2) => (v === null || v === undefined ? '—' : `${num(v, digits)}%`),
    date: (iso: string | null | undefined) => {
      if (!iso) return '—';
      const d = new Date(iso.length === 7 ? `${iso}-01` : iso);
      if (Number.isNaN(d.getTime())) return iso;
      return new Intl.DateTimeFormat(locale, {
        timeZone: 'Asia/Kuala_Lumpur',
        year: 'numeric',
        month: 'short',
        ...(iso.length === 7 ? {} : { day: 'numeric' }),
      }).format(d);
    },
    compact: (v: number | null | undefined) =>
      v === null || v === undefined ? '—' : new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 2 }).format(v),
  };
}
