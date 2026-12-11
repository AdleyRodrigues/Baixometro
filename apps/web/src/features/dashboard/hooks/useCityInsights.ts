import { useCallback, useEffect, useState } from 'react';
import type { PublicCity, PublicCityInsights } from '@baixometro/shared-types';
import { api } from '../../../api';

export const STORAGE_KEY_CITY = 'baixometro_selected_city_v2';
export const STORAGE_KEY_STATE = 'baixometro_selected_state_v2';

export const DEFAULT_CITY = 'Fortaleza';
export const DEFAULT_STATE = 'CE';

const FALLBACK_CITIES: PublicCity[] = [
  {
    id: 'default-fortaleza-ce',
    name: 'FORTALEZA',
    state: 'CE',
  },
];

export function useCityInsights() {
  const [city, setCityState] = useState<string>(() => {
    if (typeof window === 'undefined') return DEFAULT_CITY;
    return localStorage.getItem(STORAGE_KEY_CITY) || DEFAULT_CITY;
  });

  const [state, setStateValue] = useState<string>(() => {
    if (typeof window === 'undefined') return DEFAULT_STATE;
    return localStorage.getItem(STORAGE_KEY_STATE) || DEFAULT_STATE;
  });

  const [cities, setCities] = useState<PublicCity[]>(FALLBACK_CITIES);
  const [insights, setInsights] = useState<PublicCityInsights | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setCity = useCallback((newCity: string) => {
    setCityState(newCity);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_CITY, newCity);
    }
  }, []);

  const setState = useCallback((newState: string) => {
    const formatted = newState.trim().toUpperCase().slice(0, 2);
    setStateValue(formatted);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_STATE, formatted);
    }
  }, []);

  const fetchCities = useCallback(async () => {
    try {
      const list = await api.getPublicCities();
      if (list.length > 0) {
        setCities(list);
      }
    } catch {
      // Mantém Fortaleza/CE como fallback caso a rede falhe momentaneamente
    }
  }, []);

  const fetchInsights = useCallback(async (c: string, s: string) => {
    if (!c.trim() || !s.trim()) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.getPublicInsights(c.trim(), s.trim());
      setInsights(res);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar os dados públicos da cidade selecionada.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCities().catch(() => {});
  }, [fetchCities]);

  useEffect(() => {
    fetchInsights(city, state).catch(() => {});
  }, [city, state, fetchInsights]);

  const reload = useCallback(() => {
    fetchCities().catch(() => {});
    fetchInsights(city, state).catch(() => {});
  }, [city, state, fetchCities, fetchInsights]);

  return {
    city,
    setCity,
    state,
    setState,
    cities,
    insights,
    loading,
    error,
    reload,
  };
}
