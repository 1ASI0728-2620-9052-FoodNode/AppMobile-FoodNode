import { IHuariqueSummaryProvider } from '../domain/IHuariqueSummaryProvider.js';
import { DEMO_HUARIQUES } from '../../../shared/demo/demoHuariques.js';

const CUISINE_LABELS = Object.freeze({
  CRIOLLA: 'Criolla',
  MARINA: 'Marina',
  CHIFA: 'Chifa',
  OTHER: 'Otros',
});

function formatPriceRange(priceRange) {
  if (!priceRange) return 'Precio por confirmar';
  if (typeof priceRange === 'string') return priceRange;
  const min = Number(priceRange.min);
  const max = Number(priceRange.max);
  if (Number.isFinite(min) && Number.isFinite(max)) {
    return min === max ? `S/ ${min}` : `S/ ${min} - S/ ${max}`;
  }
  return 'Precio por confirmar';
}

function toSummary(huarique) {
  const cuisineLabel = CUISINE_LABELS[huarique.cuisineType] ?? huarique.cuisineType ?? 'Criolla';
  const isOpen =
    typeof huarique.openStatus?.isOpen === 'function'
      ? huarique.openStatus.isOpen()
      : huarique.openStatus?.value === 'OPEN' || Boolean(huarique.isOpen);

  return {
    id: huarique.id,
    name: huarique.name,
    address: huarique.address,
    photo: huarique.photoUris?.[0] ?? null,
    photoUris: huarique.photoUris ?? [],
    cuisineType: cuisineLabel,
    category: cuisineLabel,
    priceRange: formatPriceRange(huarique.priceRange),
    isOpen,
    rating: 4.8,
    reviewCount: 0,
    tags: huarique.tags ?? [],
  };
}

/**
 * Completa los IDs devueltos por Radar con la ficha real de Business-Service.
 * En modo mock (EXPO_PUBLIC_MOCK_BUSINESS=true) usa el catálogo demo (h1…h10).
 */
export class BusinessCommunitySummaryAdapter extends IHuariqueSummaryProvider {
  constructor(businessRepository = null, { useMock = true } = {}) {
    super();
    this._businessRepository = businessRepository;
    this._useMock = useMock;
  }

  async getSummaries(ids) {
    if (!ids || ids.length === 0) return [];

    if (this._useMock || !this._businessRepository) {
      const catalog = new Map(DEMO_HUARIQUES.map((place) => [place.id, place]));
      return ids.map((id) => catalog.get(id)).filter(Boolean);
    }

    const uniqueIds = [...new Set(ids)];
    const settled = await Promise.allSettled(
      uniqueIds.map((id) => this._businessRepository.getHuariqueById(id)),
    );

    const summaries = [];
    for (const result of settled) {
      if (result.status === 'fulfilled' && result.value) {
        summaries.push(toSummary(result.value));
      }
    }
    return summaries;
  }
}
