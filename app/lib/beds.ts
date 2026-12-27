export type BedGroupId = 'camas' | 'sofas_cama' | 'nido_camarotes' | 'adicionales';

export type BedTypeId =
  | 'cama_king'
  | 'cama_queen'
  | 'cama_doble'
  | 'cama_semidoble'
  | 'cama_sencilla'
  | 'sofa_cama_queen'
  | 'sofa_cama_doble'
  | 'sofa_cama_sencillo'
  | 'cama_nido_sencilla'
  | 'cama_nido_doble'
  | 'camarote_sencillo'
  | 'camarote_doble'
  | 'hamaca'
  | 'cuna'
  | 'colchon_adicional';

export type BedDefinition = {
  id: BedTypeId;
  group: BedGroupId;
  iconKind: 'bed' | 'sofa_bed' | 'trundle' | 'bunk' | 'hammock' | 'crib' | 'mattress';
  singularEs: string;
  pluralEs: string;
  singularEn: string;
  pluralEn: string;
  detailEs?: string;
  detailEn?: string;
};

export const BED_GROUPS: Array<{ id: BedGroupId; titleEs: string; titleEn: string }> = [
  { id: 'camas', titleEs: 'Camas tradicionales', titleEn: 'Standard beds' },
  { id: 'sofas_cama', titleEs: 'Sofás cama', titleEn: 'Sofa beds' },
  { id: 'nido_camarotes', titleEs: 'Camas nido y camarotes', titleEn: 'Trundle & bunk beds' },
  { id: 'adicionales', titleEs: 'Adicionales y descanso', titleEn: 'Additional sleeping' },
];

export const BEDS_CATALOG: BedDefinition[] = [
  {
    id: 'cama_king',
    group: 'camas',
    iconKind: 'bed',
    singularEs: 'Cama King',
    pluralEs: 'Camas King',
    singularEn: 'King bed',
    pluralEn: 'King beds',
    detailEs: '180–200 × 200 cm',
    detailEn: '180–200 × 200 cm',
  },
  {
    id: 'cama_queen',
    group: 'camas',
    iconKind: 'bed',
    singularEs: 'Cama Queen',
    pluralEs: 'Camas Queen',
    singularEn: 'Queen bed',
    pluralEn: 'Queen beds',
    detailEs: '150–160 × 190 cm',
    detailEn: '150–160 × 190 cm',
  },
  {
    id: 'cama_doble',
    group: 'camas',
    iconKind: 'bed',
    singularEs: 'Cama Doble',
    pluralEs: 'Camas Dobles',
    singularEn: 'Double bed',
    pluralEn: 'Double beds',
    detailEs: '135–140 × 190 cm',
    detailEn: '135–140 × 190 cm',
  },
  {
    id: 'cama_semidoble',
    group: 'camas',
    iconKind: 'bed',
    singularEs: 'Cama Semidoble',
    pluralEs: 'Camas Semidobles',
    singularEn: 'Semi-double bed',
    pluralEn: 'Semi-double beds',
    detailEs: '120 × 190 cm',
    detailEn: '120 × 190 cm',
  },
  {
    id: 'cama_sencilla',
    group: 'camas',
    iconKind: 'bed',
    singularEs: 'Cama Sencilla',
    pluralEs: 'Camas Sencillas',
    singularEn: 'Single bed',
    pluralEn: 'Single beds',
    detailEs: '90–105 × 190 cm',
    detailEn: '90–105 × 190 cm',
  },
  {
    id: 'sofa_cama_queen',
    group: 'sofas_cama',
    iconKind: 'sofa_bed',
    singularEs: 'Sofá cama Queen',
    pluralEs: 'Sofás cama Queen',
    singularEn: 'Queen sofa bed',
    pluralEn: 'Queen sofa beds',
    detailEs: 'Para 2 adultos',
    detailEn: 'Sleeps 2 adults',
  },
  {
    id: 'sofa_cama_doble',
    group: 'sofas_cama',
    iconKind: 'sofa_bed',
    singularEs: 'Sofá cama Doble',
    pluralEs: 'Sofás cama Dobles',
    singularEn: 'Double sofa bed',
    pluralEn: 'Double sofa beds',
    detailEs: 'Tamaño matrimonial',
    detailEn: 'Full / double size',
  },
  {
    id: 'sofa_cama_sencillo',
    group: 'sofas_cama',
    iconKind: 'sofa_bed',
    singularEs: 'Sofá cama Sencillo',
    pluralEs: 'Sofás cama Sencillos',
    singularEn: 'Single sofa bed',
    pluralEn: 'Single sofa beds',
    detailEs: 'Para 1 persona',
    detailEn: 'Sleeps 1 guest',
  },
  {
    id: 'cama_nido_sencilla',
    group: 'nido_camarotes',
    iconKind: 'trundle',
    singularEs: 'Cama nido sencilla',
    pluralEs: 'Camas nido sencillas',
    singularEn: 'Single trundle bed',
    pluralEn: 'Single trundle beds',
    detailEs: 'Principal + auxiliar inferior',
    detailEn: 'Main bed + pull-out trundle',
  },
  {
    id: 'cama_nido_doble',
    group: 'nido_camarotes',
    iconKind: 'trundle',
    singularEs: 'Cama nido doble',
    pluralEs: 'Camas nido dobles',
    singularEn: 'Double trundle bed',
    pluralEn: 'Double trundle beds',
    detailEs: 'Doble + cama auxiliar',
    detailEn: 'Double + pull-out trundle',
  },
  {
    id: 'camarote_sencillo',
    group: 'nido_camarotes',
    iconKind: 'bunk',
    singularEs: 'Camarote sencillo',
    pluralEs: 'Camarotes sencillos',
    singularEn: 'Single bunk bed',
    pluralEn: 'Single bunk beds',
    detailEs: '2 niveles sencillos',
    detailEn: '2 single levels',
  },
  {
    id: 'camarote_doble',
    group: 'nido_camarotes',
    iconKind: 'bunk',
    singularEs: 'Camarote doble',
    pluralEs: 'Camarotes dobles',
    singularEn: 'Double bunk bed',
    pluralEn: 'Double bunk beds',
    detailEs: 'Base doble/Queen + nivel superior',
    detailEn: 'Double/Queen lower + upper bunk',
  },
  {
    id: 'hamaca',
    group: 'adicionales',
    iconKind: 'hammock',
    singularEs: 'Hamaca',
    pluralEs: 'Hamacas',
    singularEn: 'Hammock',
    pluralEn: 'Hammocks',
    detailEs: 'Para descanso o dormir',
    detailEn: 'For lounging or sleeping',
  },
  {
    id: 'cuna',
    group: 'adicionales',
    iconKind: 'crib',
    singularEs: 'Cuna / Cuna corral',
    pluralEs: 'Cunas / Cunas corral',
    singularEn: 'Crib / Travel cot',
    pluralEn: 'Cribs / Travel cots',
    detailEs: 'Ideal para bebés',
    detailEn: 'Ideal for infants',
  },
  {
    id: 'colchon_adicional',
    group: 'adicionales',
    iconKind: 'mattress',
    singularEs: 'Colchón adicional',
    pluralEs: 'Colchones adicionales',
    singularEn: 'Floor mattress',
    pluralEn: 'Floor mattresses',
    detailEs: 'Colchoneta auxiliar',
    detailEn: 'Extra floor mattress',
  },
];

const VALID_BED_IDS = new Set<string>(BEDS_CATALOG.map((b) => b.id));

export function normalizeBedsConfig(raw: unknown): Record<string, number> {
  if (!raw) return {};

  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return {};
    }
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return {};
  }

  const result: Record<string, number> = {};
  for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
    if (!VALID_BED_IDS.has(key)) continue;
    const count = Math.floor(Number(value) || 0);
    if (count >= 1) {
      result[key] = Math.min(50, count);
    }
  }

  return result;
}

export function getActiveBedItems(
  raw: unknown,
  locale: 'es' | 'en' = 'es'
): Array<{
  id: BedTypeId;
  count: number;
  iconKind: BedDefinition['iconKind'];
  label: string;
  detail?: string;
}> {
  const normalized = normalizeBedsConfig(raw);
  const isEn = locale === 'en';

  return BEDS_CATALOG.filter((def) => (normalized[def.id] || 0) >= 1).map((def) => {
    const count = normalized[def.id];
    const name = isEn
      ? count === 1
        ? def.singularEn
        : def.pluralEn
      : count === 1
        ? def.singularEs
        : def.pluralEs;

    return {
      id: def.id,
      count,
      iconKind: def.iconKind,
      label: `${count} ${name}`,
      detail: isEn ? def.detailEn : def.detailEs,
    };
  });
}

export function getTotalBedsCount(raw: unknown): number {
  const normalized = normalizeBedsConfig(raw);
  return Object.values(normalized).reduce((sum, count) => sum + count, 0);
}
