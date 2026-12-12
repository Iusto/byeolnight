import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './ObservatoryMap.css';
import type { Observatory } from '../../types/observatory';

interface Props {
  sites: Observatory[];
  nationwide: boolean;
  selectedId?: string;
  onSelect: (site: Observatory) => void;
}

const icon = L.divIcon({ className: 'observatory-pin', iconSize: [24, 24], iconAnchor: [12, 12] });

export default function ObservatoryMap({ sites, nationwide, selectedId, onSelect }: Props) {
  const { t } = useTranslation();
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markers = useRef(new Map<string, L.Marker>());
  const [tileError, setTileError] = useState(false);

  useEffect(() => {
    if (!container.current) return;
    const instance = L.map(container.current, { zoomControl: false, scrollWheelZoom: false });
    map.current = instance;
    let failed = false;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
      referrerPolicy: 'strict-origin-when-cross-origin',
    })
      .on('loading', () => { failed = false; })
      .on('tileerror', () => { failed = true; setTileError(true); })
      .on('load', () => setTileError(failed))
      .addTo(instance);
    const resize = new ResizeObserver(() => instance.invalidateSize());
    resize.observe(container.current);
    return () => {
      resize.disconnect();
      instance.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    const zoom = L.control.zoom({
      zoomInTitle: t('observatories.zoomIn'),
      zoomOutTitle: t('observatories.zoomOut'),
    }).addTo(instance);
    return () => { zoom.remove(); };
  }, [t]);

  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    const bounds = L.latLngBounds(sites.map(site => [site.latitude, site.longitude]));
    if (nationwide || !bounds.isValid()) {
      bounds.extend([33.05, 125.8]).extend([38.62, 129.9]);
    }
    instance.fitBounds(bounds, { padding: [25, 25], maxZoom: 10, animate: false });
    const group = L.layerGroup().addTo(instance);
    const pins = new Map<string, L.Marker>();
    for (const site of sites) {
      const marker = L.marker([site.latitude, site.longitude], { icon, title: site.name })
        .on('click', () => onSelect(site))
        .addTo(group);
      marker.getElement()?.setAttribute('aria-label', site.name);
      pins.set(site.id, marker);
    }
    markers.current = pins;
    return () => { group.remove(); pins.clear(); };
  }, [sites, nationwide, onSelect]);

  useEffect(() => {
    for (const [id, marker] of markers.current) {
      const selected = id === selectedId;
      marker.getElement()?.classList.toggle('is-selected', selected);
      marker.getElement()?.setAttribute('aria-pressed', String(selected));
      marker.setZIndexOffset(selected ? 1000 : 0);
      if (selected) map.current?.panInside(marker.getLatLng(), { padding: [20, 20] });
    }
  }, [sites, selectedId]);

  return (
    <div>
      <div ref={container} role="region" aria-label={t('observatories.map')} className="observatory-map isolate z-0 h-[23rem] w-full rounded-2xl sm:h-[32rem]" />
      {tileError && <p role="status" className="mt-2 text-sm text-amber-200">{t('observatories.tilesFailed')}</p>}
    </div>
  );
}
