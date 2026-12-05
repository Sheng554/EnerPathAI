import research from '../../../docs/EnerPath_AI_Johor_Solar_Supplier_Dataset.json';

export type SolarSupplier = typeof research.suppliers[number];
export type SupplierRoute = 'purchase' | 'ppa';
const catalog = research.suppliers;
const johor = /johor|kulai|senai|sedenak|masai|nusajaya|kluang|iskandar puteri|batu pahat|seri alam/i;

// The older RFQ form still sends these fixture aliases. Keep them outside the
// public directory and resolve them to supplier IDs without reading any quotes.
const demoSuppliers = [
  { id: 'DEMO-SUPPLIER-A', alias: 'QUOTE-A', name: 'Demo Installer A (fictional)' },
  { id: 'DEMO-SUPPLIER-B', alias: 'QUOTE-B', name: 'Demo Installer B (fictional)' },
  { id: 'DEMO-SUPPLIER-C', alias: 'QUOTE-C', name: 'Demo Installer C (fictional)' },
];

export function legacyDemoSupplier(id: string) {
  return demoSuppliers.find((supplier) => supplier.id === id || supplier.alias === id);
}

export function publicSupplier(id: string) {
  return catalog.find((supplier) => supplier.id === id);
}

export function supplierWorkspaceKey(projectId: string, version: string, scenarioId: string, route: SupplierRoute) {
  return [projectId, version, scenarioId, route].join(':');
}

export function matchSuppliers({ capacity, future, route, siteArea }: {
  capacity: number | null;
  future: boolean;
  route: SupplierRoute;
  siteArea?: string;
}) {
  const area = siteArea ?? (future ? 'Sedenak' : 'Kulai');
  if (!johor.test(area) || capacity == null || !Number.isFinite(capacity) || capacity <= 0) return [];
  const focus = area.match(/kulai|senai|sedenak|masai|nusajaya|kluang|iskandar puteri|batu pahat|seri alam|johor bahru/i)?.[0].toLowerCase();
  return catalog
    .filter((supplier) => route === 'ppa'
      ? supplier.deliveryModels.includes('ppa')
      : supplier.deliveryModels.includes('epcc'))
    .map((supplier) => {
      const regional = supplier.projects.filter((project) =>
        johor.test(project.area)
        && !['contract_award_announced', 'mou_projected_development_capacity'].includes(project.status),
      );
      const capacities = regional.flatMap((project) =>
        'exampleCapacitiesKwp' in project ? project.exampleCapacitiesKwp ?? []
          : project.capacityKwp == null ? [] : [project.capacityKwp],
      );
      const closest = [...capacities].sort((a, b) => Math.abs(a - capacity) - Math.abs(b - capacity))[0];
      const matchesFocus = (text: string) => focus != null && text.toLowerCase().includes(focus);
      const sameArea = matchesFocus(supplier.area) || supplier.projects.some((project) => matchesFocus(project.area));
      const local = johor.test(supplier.area) || regional.length > 0;
      const close = closest != null && Math.abs(closest - capacity) <= capacity * 0.3;
      const sedenakEvidence = focus === 'sedenak' && supplier.projects.some((project) => matchesFocus(project.area));
      const score = (close ? 3 : 0) + (sameArea ? 2 : 0) + (local ? 1 : 0) + (sedenakEvidence ? 5 : 0);
      return { supplier, closest, local, close, score, sedenakEvidence, confirmedForPlan: false as const };
    })
    .sort((a, b) => b.score - a.score || a.supplier.name.localeCompare(b.supplier.name));
}
