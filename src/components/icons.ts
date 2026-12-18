import * as L from 'leaflet';
import iconUrl from 'leaflet/dist/images/marker-icon.png';
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png';
import shadowUrl from 'leaflet/dist/images/marker-shadow.png';

export const icons = {
    // Leaflet normally locates these relative to a global stylesheet. A widget may be
    // running from an embedded script with its own shadow stylesheet.
    OVERLAY: L.icon({ ...L.Icon.Default.prototype.options, iconUrl, iconRetinaUrl, shadowUrl }),
    RED: L.divIcon({
        className: 'marker-icon marker-icon-red',
        iconAnchor: [12, 22],
        iconSize: [24, 24],
    }),
    GREEN: L.divIcon({
        className: 'marker-icon marker-icon-green',
        iconAnchor: [12, 22],
        iconSize: [24, 24],
    }),
};
