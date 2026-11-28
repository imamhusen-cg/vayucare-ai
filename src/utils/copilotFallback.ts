import type { AQIData, UserProfile } from '../types';
import { formatTimeAgo, getCPCBScaleCategory } from './aqi';

/**
 * Generates an accurate, AQI-calibrated offline fallback message when the Copilot backend
 * is unreachable, ensuring Good AQI cities never receive alarmist N95/seal-windows advice.
 */
export function buildClientCopilotFallback(
  aqiData: AQIData,
  profile: UserProfile
): { text: string; followUps: string[] } {
  const aqi = Number.isFinite(aqiData.aqi) ? Number(aqiData.aqi) : null;
  const cat = aqi !== null ? getCPCBScaleCategory(aqi) : 'Unavailable';
  const recordedTime = aqiData.stationRecordedAt || aqiData.lastUpdated;
  const freshness = recordedTime ? formatTimeAgo(recordedTime) : 'Unknown timestamp';
  const demoNote = aqiData.isDemoData ? ' (simulated fallback baseline)' : '';
  const pm25Part = aqiData.pm25 != null ? `, PM2.5 ${aqiData.pm25} µg/m³` : '';

  let advice: string;
  if (aqi === null) {
    advice = 'Current AQI is unavailable; avoid heavy roadside traffic if haze is visible.';
  } else if (aqi <= 50) {
    advice =
      'Air quality is Good, so normal outdoor activity and natural cross-ventilation are safe.';
  } else if (aqi <= 100) {
    advice =
      'Air quality is Satisfactory; outdoor movement is generally fine, with light caution for very sensitive airways.';
  } else if (aqi <= 200) {
    advice = `At Moderate AQI (${aqi}), limit prolonged exertion near traffic; wear a mask on open two-wheelers if dust or smog spikes.`;
  } else {
    advice = `At ${cat} AQI (${aqi}), minimize outdoor exertion, wear a fitted N95 outdoors, and keep roadside windows closed.`;
  }

  const text = `Live AI connection delayed. Based on your active reading for **${aqiData.city}** (${aqiData.stationName || 'local station'})${demoNote}: **${aqi !== null ? `AQI ${aqi} (${cat})` : 'AQI unavailable'}**${pm25Part} (${freshness}).\n\n• ${advice}`;

  const followUps = [
    `What are the current pollutants in ${aqiData.city}?`,
    profile.hasKids
      ? `Is outdoor play safe for children in ${aqiData.city}?`
      : `Should I open windows in ${aqiData.city} right now?`,
    `How should I plan my ${profile.commuteMode} commute in ${aqiData.city}?`,
  ];

  return { text, followUps };
}
