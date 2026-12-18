import L from 'leaflet';
import '@maplibre/maplibre-gl-leaflet';
import { getWorkerUrl, setWorkerUrl } from 'maplibre-gl';
import workerSource from 'worker:maplibre-gl/dist/maplibre-gl-worker.mjs';
import { VECTOR_TILES, type RasterTiles } from '../model/map-data';

// MapLibre otherwise looks for its worker next to the host's linked module.
let workerUrl: string | undefined;
let users = 0;

export function connectMapWorker(signal: AbortSignal) {
    if (signal.aborted) return;
    if (!getWorkerUrl()) {
        workerUrl ??= URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
        setWorkerUrl(workerUrl);
    }
    // Leave an existing host-provided URL alone.
    if (getWorkerUrl() !== workerUrl) return;
    users++;
    signal.addEventListener('abort', () => {
        if (--users || !workerUrl) return;
        if (getWorkerUrl() === workerUrl) setWorkerUrl('');
        URL.revokeObjectURL(workerUrl);
        workerUrl = undefined;
    }, { once: true });
}

/** What a base layer needs from the map that shows it. */
export interface BaseLayerHost {
    getMap(): L.Map | undefined;
    setUnavailable(layer: L.Layer, unavailable: boolean): void;
    /** Applies the maximum zoom of a base layer unless the author constrained it. */
    useLayerMaxZoom(maxZoom: number): void;
}

export function createRasterLayer(tileDef: Pick<RasterTiles, "url" | "attribution" | "maxZoom">, host: BaseLayerHost): L.TileLayer {
    const layer = L.tileLayer(tileDef.url, { attribution: tileDef.attribution });
    let loaded = 0;
    let failed = 0;
    layer.on('add', () => {
        host.useLayerMaxZoom(tileDef.maxZoom);
        host.setUnavailable(layer, false);
    });
    layer.on('loading', () => { loaded = failed = 0; });
    layer.on('tileload', () => { loaded++; });
    layer.on('tileerror', () => { failed++; });
    // One missing tile should not hide or discredit a working map.
    layer.on('load', () => host.setUnavailable(layer, failed > 0 && !loaded));
    return layer;
}

export function createMaplibreLayer(styleUrl: string, host: BaseLayerHost): L.MaplibreGL {
    const maxZoom = VECTOR_TILES.find((s) => s.url === styleUrl)?.maxZoom ?? 20;
    const layer = L.maplibreGL({ style: styleUrl });
    let attribution: string | null = null;
    layer.on('add', () => {
        host.useLayerMaxZoom(maxZoom);
        host.setUnavailable(layer, false);
        const glMap = (layer as L.MaplibreGL).getMaplibreMap();
        if (glMap) {
            glMap.on('error', () => {
                if (!glMap.isStyleLoaded()) host.setUnavailable(layer, true);
            });
            glMap.on('load', () => host.setUnavailable(layer, false));
            glMap.on('styleimagemissing', (e: { id: string }) => {
                if (!glMap.hasImage(e.id)) {
                    glMap.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) });
                }
            });
            if (!attribution) {
                glMap.once('load', () => {
                    attribution = layer.getAttribution?.() ?? null;
                });
            }
        }
    });
    layer.on('remove', () => {
        if (attribution) {
            host.getMap()?.attributionControl?.removeAttribution(attribution);
        }
    });
    return layer;
}
