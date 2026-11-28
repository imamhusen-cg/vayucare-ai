import { getCPCBScaleCategory } from './aqi';

export interface NearbyStation {
  id: string;
  name: string;
  areaType: string;
  distanceKm: number;
  direction: string;
  aqiDelta: number;
  aqi: number;
  category: string;
  radarX: number;
  radarY: number;
  dominantPol: string;
}

interface PocketTemplate {
  id: string;
  name: string;
  areaType: string;
  distanceKm: number;
  direction: string;
  aqiDelta: number;
  radarX: number;
  radarY: number;
  dominantPol: string;
}

const CITY_POCKET_TEMPLATES: Record<string, PocketTemplate[]> = {
  delhi: [
    {
      id: 'delhi-anand-vihar',
      name: 'Anand Vihar',
      areaType: 'Interstate Transit Corridor',
      distanceKm: 4.8,
      direction: 'East',
      aqiDelta: 34,
      radarX: 80,
      radarY: 35,
      dominantPol: 'PM10 & PM2.5',
    },
    {
      id: 'delhi-lodhi-road',
      name: 'Lodhi Road',
      areaType: 'Central Institutional Green',
      distanceKm: 3.2,
      direction: 'South',
      aqiDelta: -22,
      radarX: 50,
      radarY: 82,
      dominantPol: 'PM2.5',
    },
    {
      id: 'delhi-punjabi-bagh',
      name: 'Punjabi Bagh',
      areaType: 'Ring Road Arterial Hub',
      distanceKm: 6.5,
      direction: 'West',
      aqiDelta: 18,
      radarX: 20,
      radarY: 48,
      dominantPol: 'NO2 & PM2.5',
    },
    {
      id: 'delhi-igi-t3',
      name: 'IGI Airport T3',
      areaType: 'Aviation Open Airshed',
      distanceKm: 9.1,
      direction: 'South-West',
      aqiDelta: -14,
      radarX: 25,
      radarY: 75,
      dominantPol: 'O3 & PM2.5',
    },
  ],
  mumbai: [
    {
      id: 'mumbai-bkc',
      name: 'Bandra Kurla Complex',
      areaType: 'Commercial Financial Center',
      distanceKm: 3.8,
      direction: 'North-East',
      aqiDelta: 16,
      radarX: 75,
      radarY: 30,
      dominantPol: 'NO2 & PM2.5',
    },
    {
      id: 'mumbai-colaba',
      name: 'Colaba Coastal',
      areaType: 'Marine Sea-Breeze Belt',
      distanceKm: 7.2,
      direction: 'South',
      aqiDelta: -28,
      radarX: 48,
      radarY: 88,
      dominantPol: 'PM2.5',
    },
    {
      id: 'mumbai-andheri',
      name: 'Andheri East',
      areaType: 'Metro Junction & Highway',
      distanceKm: 5.4,
      direction: 'North',
      aqiDelta: 24,
      radarX: 52,
      radarY: 15,
      dominantPol: 'PM10 & PM2.5',
    },
    {
      id: 'mumbai-worli',
      name: 'Worli Sea Face',
      areaType: 'Coastal Promenade',
      distanceKm: 2.9,
      direction: 'West',
      aqiDelta: -12,
      radarX: 18,
      radarY: 55,
      dominantPol: 'PM2.5',
    },
  ],
  bengaluru: [
    {
      id: 'blr-silk-board',
      name: 'Silk Board Junction',
      areaType: 'High Traffic Chokepoint',
      distanceKm: 4.2,
      direction: 'South-East',
      aqiDelta: 38,
      radarX: 78,
      radarY: 72,
      dominantPol: 'NO2 & PM10',
    },
    {
      id: 'blr-btm',
      name: 'BTM Layout',
      areaType: 'Residential Lake Pocket',
      distanceKm: 2.6,
      direction: 'South',
      aqiDelta: -10,
      radarX: 45,
      radarY: 75,
      dominantPol: 'PM2.5',
    },
    {
      id: 'blr-peenya',
      name: 'Peenya Industrial Area',
      areaType: 'Manufacturing Cluster',
      distanceKm: 8.5,
      direction: 'North-West',
      aqiDelta: 28,
      radarX: 22,
      radarY: 25,
      dominantPol: 'PM10',
    },
    {
      id: 'blr-cubbon',
      name: 'Cubbon Park Area',
      areaType: 'Canopy Urban Forest',
      distanceKm: 3.1,
      direction: 'North',
      aqiDelta: -24,
      radarX: 52,
      radarY: 22,
      dominantPol: 'PM2.5',
    },
  ],
};

function buildGenericTemplates(city: string, slug: string): PocketTemplate[] {
  return [
    {
      id: `${slug}-ring-road`,
      name: `${city} Outer Ring Road`,
      areaType: 'Freight & Arterial Corridor',
      distanceKm: 4.5,
      direction: 'East',
      aqiDelta: 25,
      radarX: 82,
      radarY: 45,
      dominantPol: 'PM10 & NO2',
    },
    {
      id: `${slug}-civic-center`,
      name: `${city} Central Plaza`,
      areaType: 'Commercial Downtown Core',
      distanceKm: 2.1,
      direction: 'North',
      aqiDelta: 12,
      radarX: 52,
      radarY: 20,
      dominantPol: 'PM2.5',
    },
    {
      id: `${slug}-green-belt`,
      name: `${city} University Campus`,
      areaType: 'Canopy Green Buffer',
      distanceKm: 5.2,
      direction: 'South-West',
      aqiDelta: -19,
      radarX: 25,
      radarY: 78,
      dominantPol: 'PM2.5',
    },
    {
      id: `${slug}-industrial`,
      name: `${city} Industrial Phase-1`,
      areaType: 'Manufacturing & Warehousing',
      distanceKm: 7.8,
      direction: 'North-West',
      aqiDelta: 36,
      radarX: 20,
      radarY: 30,
      dominantPol: 'PM10 & SO2',
    },
  ];
}

/**
 * Generates spatial micro-climate station pocket comparisons relative to `baseAQI`.
 */
export function getCityPockets(city: string, baseAQI: number): NearbyStation[] {
  const normCity = (city || '').toLowerCase().trim();
  const matchedKey = normCity.includes('delhi')
    ? 'delhi'
    : normCity.includes('mumbai')
      ? 'mumbai'
      : normCity.includes('bengaluru') || normCity.includes('bangalore')
        ? 'bengaluru'
        : null;

  const templates = matchedKey
    ? CITY_POCKET_TEMPLATES[matchedKey]
    : buildGenericTemplates(city, normCity || 'city');

  return templates.map((tpl) => {
    const aqi = Math.min(500, Math.max(20, baseAQI + tpl.aqiDelta));
    return {
      ...tpl,
      aqi,
      category: getCPCBScaleCategory(aqi),
    };
  });
}
