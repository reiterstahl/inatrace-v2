/**
 * Whisp (FAO): consulta pública de riesgo de deforestación de una parcela por su GeoID.
 * Solo se abre para consultar, con la misma vista que arma la interfaz anterior; el resultado no
 * vuelve a INATrace.
 */
const CAPAS = { CocoaETH: { opacity: 1 }, JRCForestMask: { opacity: 1 }, OilPalmFDAP: { opacity: 1 } };
const MAPA = { zoom: 15, mapType: 'satellite' };
const ANALISIS = { WhispSummary: { dateRange: [null, null], threshold: null, extraThreshold: null, multiCriteriaOption: null, multiCriteriaOptionClass: null } };

export function urlWhisp(geoId: string): string {
  const json = (v: unknown) => encodeURIComponent(JSON.stringify(v));
  return `https://whisp.earthmap.org/?aoi=WHISP&boundary&geoId=${encodeURIComponent(geoId)}&layers=${json(CAPAS)}&map=${json(MAPA)}&scripts=${json(ANALISIS)}&statisticsOpen=true`;
}
