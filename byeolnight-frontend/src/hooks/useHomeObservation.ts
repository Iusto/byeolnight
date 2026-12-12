import { useCurrentLocation } from './useCurrentLocation';
import { useIssObservation, useWeatherObservation } from './useWeatherData';

export function useHomeObservation() {
  const location = useCurrentLocation();
  const { coordinates } = location;
  const weather = useWeatherObservation(coordinates?.lat, coordinates?.lon);
  const iss = useIssObservation(coordinates?.lat, coordinates?.lon);

  return { location, weather, iss };
}

export type HomeObservation = ReturnType<typeof useHomeObservation>;
