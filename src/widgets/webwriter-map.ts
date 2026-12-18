import { checkFileSize } from '@webwriter/widget/messages/shared';
import { LitElementWw } from '@webwriter/lit';
import { jsonData } from '@webwriter/lit/data';
import { localizer } from '@webwriter/lit/localize';
import { Permissions } from '@webwriter/lit/permissions';
import { LitElement, PropertyValueMap, html } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { sourceLocale, targetLocales } from "../../localization/generated/locale-codes.js";

import { styleMap } from 'lit/directives/style-map.js';

import { style } from '../components/ww-map.styles';
import { leafletStyles } from '../components/leaflet.styles';

import { icons } from '../components/icons';

import maximizeIcon from '@tabler/icons/outline/maximize.svg';
import minimizeIcon from '@tabler/icons/outline/minimize.svg';
import { connectMapWorker, createMaplibreLayer, createRasterLayer, type BaseLayerHost } from '../components/base-layers';
import { circleHandles, polygonHandles, polylineHandles, rectangleHandles } from '../components/edit-handles';
import { mapToolbox, pinDialog } from '../components/map-panels';
import { freezeVectorLayers, releaseSnapshots, type Snapshot } from '../components/print-snapshot';
import { bindShapeKeys, drawObject, setShapeAccess, storeObject } from '../components/map-objects';
import { exportFeatures, importFeatures, readFeatures, type ImportedMap } from '../model/geojson';
import { copy, defaultMaxZoom, VECTOR_TILES, RASTER_TILES, type DrawLayer, type DrawnObject, type Pin, type Point, type WithId } from '../model/map-data';

import SlButton from '@shoelace-style/shoelace/dist/components/button/button.component.js';
import SlDetails from '@shoelace-style/shoelace/dist/components/details/details.component.js';
import SlInput from '@shoelace-style/shoelace/dist/components/input/input.component.js';
import SlIcon from '@shoelace-style/shoelace/dist/components/icon/icon.component.js';
import SlDialog from '@shoelace-style/shoelace/dist/components/dialog/dialog.component.js';
import SlMenuLabel from '@shoelace-style/shoelace/dist/components/menu-label/menu-label.component.js';
import SlSwitch from '@shoelace-style/shoelace/dist/components/switch/switch.component.js';
import SlRadioGroup from '@shoelace-style/shoelace/dist/components/radio-group/radio-group.component.js';
import SlRadio from '@shoelace-style/shoelace/dist/components/radio/radio.component.js';

import '@webwriter/lit/shoelace.css';

import L from 'leaflet';
import '@maplibre/maplibre-gl-leaflet';

/**
 * Geographic map with labelled pins, coloured areas and routes, or a GeoJSON overlay: sites, regions and routes for
 * geography, history or an excursion. It presents content and checks no answers.
 * Its content is one JSON data block: start position, pins, shapes, panning box and overlay. The start zoom, size,
 * base map and reader movement are attributes. Readers can move the map, open pins and see shape labels only with
 * `allowpanning`. In edit mode the author pans and zooms to set the start view, adds pins at the map center and
 * drags the handles of existing shapes; there are no tools to draw new shapes or to set the panning box.
 *
 * @data {schemas/map.schema.json} - The map's content: start position, pins, coloured shapes, panning box and GeoJSON overlay.
 * @part map - The map frame.
 * @part pins - The list of pin titles that is shown on paper.
 * @cssprop --ww-text-color - Text color of the widget. Default: inherited.
 * @cssprop --ww-font-family - Font of the widget and of the map labels. Default: inherited.
 * @cssprop --ww-link-color - Color of the links in the map attribution. Default: #0078a8.
 * @cssprop --ww-theme-accent-1 - Color of the pins and of the map's focus outline. Default: red pins, #0078a8 outline.
 */
@customElement('webwriter-map')
export class WebwriterMap extends LitElementWw {
    static dataType = 'application/json';

    static styles = [style, leafletStyles];

    static shadowRootOptions = { ...LitElement.shadowRootOptions, delegatesFocus: true };

    /** @internal */
    static scopedElements = {
        'sl-button': SlButton,
        'sl-icon': SlIcon,
        'sl-input': SlInput,
        'sl-details': SlDetails,
        'sl-switch': SlSwitch,
        'sl-menu-label': SlMenuLabel,
        'sl-dialog': SlDialog,
        'sl-radio-group': SlRadioGroup,
        'sl-radio': SlRadio,
    };

    get options() {
        return {
            allowPanning: { type: "checkbox" as const, permission: true, label: this.msg("Allow student movement") },
            exportGeoJSON: { type: "button" as const, label: { _: "Export GeoJSON", de: "GeoJSON exportieren" } },
            map: {
                label: this.msg("Map settings"),
                open: true,
                controls: {
                    initialZoom: { type: "number" as const, label: this.msg("Initial zoom"), min: 0, max: 20, step: 1 },
                    mapWidth: { type: "number" as const, label: this.msg("Map width (%)"), min: 10, max: 100, step: 1 },
                    mapHeight: { type: "number" as const, label: this.msg("Map height (px)"), min: 200, max: 1200, step: 10 },
                    boundsActive: { type: "checkbox" as const, inverted: true, label: this.msg("Constrain panning to bounds") },
                    customTileUrl: { type: "text" as const, label: this.msg("Custom tile URL") },
                    vectorStyle: { type: "text" as const, label: this.msg("Vector map style URL") },
                    resetBounds: { type: "button" as const, label: this.msg("Reset map bounds"), icon: "Restore", intent: "default" as const },
                    addPin: { type: "button" as const, label: this.msg("Add pin at map center"), icon: "Add", intent: "default" as const },
                    importGeoJSON: {
                        type: "file" as const, accept: ".json,.geojson,application/json,application/geo+json",
                        label: this.msg("Import GeoJSON"),
                        icon: "Upload",
                    },
                },
            },
        };
    }

    // The drawer labels are computed with `msg`, so the editor has to read them again after a language change.
    protected localize = localizer(this, { sourceLocale, targetLocales, load: (locale) => import(`../../localization/generated/${locale}.ts`), drawer: true });
    readonly msg = this.localize.msg;

    #permissions = new Permissions(this);
    #data = jsonData<{
        initialPos: Point;
        mapBounds?: L.LatLngBoundsExpression;
        markers: Pin[];
        objects: Record<string, DrawnObject>;
        geoJSON: string;
    }>(this, {
        defaults: { initialPos: { lat: 51, lng: 10 }, markers: [], objects: {}, geoJSON: '' },
        validate: ({ markers, objects, geoJSON }) =>
            Array.isArray(markers) && !!objects && typeof objects === 'object' && !Array.isArray(objects) && typeof geoJSON === 'string',
        changed: (data) => {
            this.initialPos = copy(data.initialPos);
            this.mapBounds = copy(data.mapBounds);
            this.markers = copy(data.markers);
            this.objects = copy(data.objects);
            this.geoJSON = data.geoJSON;
        },
    });

    /** Center of the start view, the data block's `initialPos`. */
    @property({ type: Object, attribute: false, state: true })
    accessor initialPos: Point = { lat: 51, lng: 10 };

    /** Box that readers cannot pan out of, the data block's `mapBounds`. No editor control sets it; `resetBounds()` removes it. */
    @property({ type: Object, attribute: false, state: true })
    accessor mapBounds: L.LatLngBoundsExpression | undefined;

    /**
     * Highest zoom level readers can reach, an integer from 0 to 20 and at least `initialzoom`. Without it the base map's own
     * maximum applies: 17 for OpenTopoMap, 18 for the other raster maps, 20 for vector styles. Applies unless `no-bounds` is set.
     */
    @property({ type: Number, attribute: true, reflect: true })
    accessor maxZoom: number | undefined;

    /**
     * Lowest zoom level readers can reach, an integer from 0 to 20 and at most `initialzoom`, so that they stay near the region.
     * Without it: 0 (whole world).
     */
    @property({ type: Number, attribute: true, reflect: true })
    accessor minZoom: number | undefined;

    /**
     * Zoom level of the start view, an integer from 0 (whole world) to 20 (buildings): about 3 for a continent, 5 to 6 for a
     * country, 10 to 11 for a city, 15 for streets. Readers without `allowpanning` keep this zoom. When the author zooms the
     * map in edit mode, the new zoom is stored here. To show all pins at the start, put `initialPos` at their middle and take
     * the largest zoom at which they fit with a margin: each step halves the view, and a map W px wide and H px high spans
     * about 1.4 × W / 2^zoom degrees of longitude and, in mid-latitudes, H / 2^zoom degrees of latitude (800 × 500 px:
     * 18° × 8° at zoom 6, 9° × 4° at zoom 7); a narrow screen shows less.
     */
    @property({ type: Number, attribute: true, reflect: true })
    accessor initialZoom = 5;

    /**
     * The zoom level that a reader without `allowpanning` is locked to. The widget sets it to `initialzoom` when it starts,
     * so a value in the markup has no effect.
     * @internal
     */
    @property({ type: Number, attribute: true})
    accessor fixedZoom = 1;

    /** Pins, the data block's `markers`. */
    @property({ type: Array, attribute: false, state: true })
    accessor markers: Pin[] = [];

    /** Coloured shapes keyed by id, the data block's `objects`. */
    @property({ type: Object, attribute: false, state: true })
    accessor objects: Record<string, DrawnObject> = {};

    /**
     * Raster tile URL template with `{z}`, `{x}` and `{y}` (optionally `{s}`), chosen in the toolbox; it replaces the layer
     * switcher while `vectorstyle` is empty. Not saved: it has no attribute and is not in the data block.
     */
    @property({ type: String, attribute: false, state: true })
    accessor customTileUrl: string | undefined = '';

    /**
     * Fixes the base map and hides the layer switcher: `https://tiles.openfreemap.org/styles/` followed by `liberty`, `bright`,
     * `positron` (pale and plain, so pins and shapes stand out), `dark` or `fiord` (dark blue), or another MapLibre style URL.
     * The raster maps (OpenStreetMap, OpenTopoMap, satellite) cannot be fixed. Without it readers choose among these styles and
     * the raster maps, starting with Liberty.
     */
    @property({ type: String, attribute: true, reflect: true })
    accessor vectorStyle: string | undefined = undefined;

    /**
     * Mirror of the data block's `geoJSON`, which replaces it when the map loads.
     * @deprecated Write the overlay in the data block's `geoJSON` key.
     */
    @property({ type: String, attribute: true, reflect: true })
    accessor geoJSON = '';

    /** Width of the map in percent of the widget's width, 10 to 100, but at least 280 px. */
    @property({ type: Number, attribute: true, reflect: true })
    accessor mapWidth = 100;

    /** Height of the map in CSS pixels, 200 to 1200 (smaller values render 200 px high). Fullscreen fills the screen. */
    @property({ type: Number, attribute: true, reflect: true })
    accessor mapHeight = 500;

    /** Enforce `mapBounds` and `maxzoom` by default. The drawer saves an unchecked box as `no-bounds`. */
    @property({
        type: Boolean, attribute: 'no-bounds', reflect: true,
        converter: {
            fromAttribute: (value: string | null) => value === null,
            toAttribute: (active: boolean) => active ? null : '',
        },
    })
    accessor boundsActive = true;

    @query('#map')
    private accessor mapElement!: HTMLElement;

    @query('#pinDialog')
    private accessor pinDialog!: SlDialog;

    private map?: L.Map;
    private previousView?: { center: L.LatLng; zoom: number };

    /** @internal */
    @property({ type: Number })
    private accessor inputLat = 0;

    /** @internal */
    @property({ type: Number })
    private accessor inputLng = 0;

    /** @internal */
    @property({ type: Number })
    private accessor inputZoom = 0;

    /** @internal */
    @property({ type: String })
    private accessor pinTitle = '';

    /** @internal */
    @property({ type: Array })
    private accessor editObjectMarkers: L.Marker[] = [];

    private layerControl: L.Control.Layers | undefined;

    /** @internal */
    @property({ type: Boolean })
    private accessor isFullscreen = false;

    /**
     * Lets readers pan, zoom, switch the base map, open pin popups and see shape labels. Without it they get a fixed view of
     * `initialPos` at `initialzoom` that ignores the pointer; in edit mode the map always moves. The editor's
     * "Allow student movement" switch sets it.
     */
    @property({ type: Boolean, reflect: true })
    accessor allowPanning: boolean | undefined;

    private markerLayer: L.LayerGroup | undefined;

    private resizeObserver: ResizeObserver | undefined;

    private lifetime: AbortController | undefined;

    private printSnapshots: Snapshot[] = [];

    private resizing = false;

    @state()
    private accessor layerUnavailable = false;

    private layerMaxZoom?: number;
    private movementEnabled?: boolean;

    private layerHost: BaseLayerHost = {
        getMap: () => this.map,
        useLayerMaxZoom: (maxZoom) => {
            this.layerMaxZoom = maxZoom;
            if (this.#permissions.can("allowPanning") && (this.maxZoom == null || !this.boundsActive)) this.map?.setMaxZoom(maxZoom);
        },
        setUnavailable: (layer, unavailable) => {
            if (this.map?.hasLayer(layer)) this.layerUnavailable = unavailable;
        },
    };

    protected updated(changedProperties: PropertyValueMap<this>): void {
        super.updated(changedProperties);

        if ((['initialPos', 'mapBounds', 'markers', 'objects', 'geoJSON'] as const).some((key) => changedProperties.has(key))) {
            this.#data.set({
                initialPos: copy(this.initialPos),
                mapBounds: copy(this.mapBounds),
                markers: copy(this.markers),
                objects: copy(this.objects),
                geoJSON: this.geoJSON,
            });
        }

        if (!this.isConnected) return;
        if (!this.map) {
            this.initializeMap();
            return;
        }

        if (changedProperties.has('customTileUrl') || changedProperties.has('vectorStyle')) {
            this.updateBaseLayer();
        }

        if (changedProperties.has('geoJSON')) {
            this.map.eachLayer((layer) => {
                if (layer instanceof L.GeoJSON) this.map?.removeLayer(layer);
            });
            this.drawOverlay();
            this.renderMarkers();
        }

        if (this.map && (changedProperties.has('mapBounds') || changedProperties.has('boundsActive'))) {
            this.map.setMaxBounds(this.mapBounds && this.boundsActive ? this.mapBounds : undefined);
        }

        this.syncMovement();
        if (changedProperties.has('editable')) {
            this.removeEditMarkers();
            this.syncObjectAccess();
        }
    }

    /** Apply permission changes to the current view, including keyboard and touch handlers. */
    private syncMovement() {
        const map = this.map;
        if (!map) return;
        const enabled = this.#permissions.can("allowPanning");
        if (enabled !== this.movementEnabled) {
            this.movementEnabled = enabled;
            this.mapElement.style.pointerEvents = enabled ? '' : 'none';
            for (const handler of [map.dragging, map.touchZoom, map.doubleClickZoom, map.scrollWheelZoom, map.boxZoom, map.keyboard]) {
                if (enabled) handler.enable();
                else handler.disable();
            }
            this.syncObjectAccess();
        }
        if (!enabled) this.fixedZoom = this.initialZoom;
        const max = this.boundsActive && this.maxZoom != null
            ? this.maxZoom : this.layerMaxZoom ?? defaultMaxZoom(this.vectorStyle, this.customTileUrl);
        const low = enabled ? this.minZoom ?? 0 : this.fixedZoom;
        const high = enabled ? max : this.fixedZoom;
        if (map.getMinZoom() !== low) map.setMinZoom(low);
        if (map.getMaxZoom() !== high) map.setMaxZoom(high);
    }

    private drawOverlay() {
        if (!this.map || !this.geoJSON) return;
        const features = readFeatures(this.geoJSON);
        if (!features) return;
        const overlay = { type: 'FeatureCollection' as const, features };
        L.geoJSON(overlay, {
            pointToLayer: (feature, position) => {
                const name = feature.properties?.name ?? feature.properties?.title;
                const label = typeof name === 'string' ? name : this.msg('Shape');
                return L.marker(position, { icon: icons.OVERLAY, title: label, alt: label, keyboard: false });
            },
        }).addTo(this.map);
    }

    private initializeMap() {
        const view = this.previousView;
        this.previousView = undefined;
        this.map = L.map(this.mapElement, {
            trackResize: false,
            maxBounds: this.boundsActive ? this.mapBounds : undefined,
            minZoom: this.minZoom || 0,
            maxZoom: this.boundsActive && this.maxZoom != null ? this.maxZoom : defaultMaxZoom(this.vectorStyle, this.customTileUrl),
        }).setView(view?.center ?? [this.initialPos.lat, this.initialPos.lng], view?.zoom ?? this.initialZoom);
        this.updateBaseLayer();

        this.drawOverlay();

        this.markerLayer = L.layerGroup().addTo(this.map);
        this.renderMarkers();

        this.map.on('moveend', this.setInitialPosition.bind(this));
        this.inputLat = this.initialPos.lat;
        this.inputLng = this.initialPos.lng;
        this.inputZoom = this.initialZoom;

        this.loadObjects();

        this.movementEnabled = undefined;
        this.syncMovement();

        this.resizeObserver = new ResizeObserver(() => {
            this.resizeMap();
            const fullscreen = this.ownerDocument.fullscreenElement === this;
            if (!fullscreen && this.isFullscreen) {
                this.isFullscreen = false;
                this.updateComplete.then(() => this.map?.invalidateSize());
            } else if (fullscreen && !this.isFullscreen) {
                this.isFullscreen = true;
                this.updateComplete.then(() => this.map?.invalidateSize());
            }
        });
        this.resizeObserver.observe(this);
    }

    connectedCallback(): void {
        super.connectedCallback();
        this.resizeObserver?.observe(this);
        this.lifetime = new AbortController();
        connectMapWorker(this.lifetime.signal);
        if (!this.map && this.hasUpdated) this.requestUpdate();
        this.ownerDocument.defaultView?.addEventListener('online', () => {
            if (this.layerUnavailable) this.updateBaseLayer();
        }, { signal: this.lifetime.signal });
        this.ownerDocument.defaultView?.addEventListener('beforeprint', () => this.freezeVectorLayers(), { signal: this.lifetime.signal });
        this.ownerDocument.defaultView?.addEventListener('afterprint', () => this.releaseVectorLayers(), { signal: this.lifetime.signal });
    }

    disconnectedCallback(): void {
        super.disconnectedCallback();
        this.resizeObserver?.disconnect();
        this.lifetime?.abort();
        this.releaseVectorLayers();
        // Keep the live map on synchronous editor moves. A true detach must
        // release Leaflet's listeners, WebGL contexts and the shared worker pool.
        queueMicrotask(() => {
            if (this.isConnected || !this.map) return;
            this.previousView = { center: this.map.getCenter(), zoom: this.map.getZoom() };
            this.removeEditMarkers();
            this.map.remove();
            this.map = undefined;
            this.layerControl = undefined;
            this.markerLayer = undefined;
            this.resizeObserver = undefined;
        });
    }

    /** Keeps the map filling its box when the widget is resized. The view keeps its center and is not stored as a new start position. */
    private resizeMap() {
        if (!this.map) return;
        this.resizing = true;
        try {
            this.map.invalidateSize({ animate: false });
        } finally {
            this.resizing = false;
        }
    }

    private freezeVectorLayers() {
        this.releaseVectorLayers();
        if (this.map) this.printSnapshots = freezeVectorLayers(this.map);
    }

    private releaseVectorLayers() {
        releaseSnapshots(this.printSnapshots);
        this.printSnapshots = [];
    }

    /** Reads and checks a whole GeoJSON file. Nothing changes before the returned function runs. */
    private async prepareImport(file: File): Promise<ImportedMap> {
        await checkFileSize(this, file);
        const imported = importFeatures(await file.text());
        if (!imported) throw new Error(this.msg('The selected file does not contain GeoJSON.'));
        return imported;
    }

    private applyImport({ overlay, pins, objects }: ImportedMap) {
        this.geoJSON = overlay;
        if (pins) {
            this.markers = pins;
            this.renderMarkers();
        }
        if (!objects) return;
        this.removeEditMarkers();
        this.map?.eachLayer((layer) => {
            if (this.objects[(layer as DrawLayer).id ?? '']) this.map?.removeLayer(layer);
        });
        this.objects = objects;
        if (this.map) {
            this.loadObjects();
            this.syncObjectAccess();
        }
    }

    /** Prepare a validated overlay, pins and drawings for one edit. */
    async importGeoJSON([file]: File[]): Promise<() => void> {
        const imported = await this.prepareImport(file);
        return () => this.applyImport(imported);
    }

    /**
     * Exports the overlay, the pins and the drawn shapes as one GeoJSON FeatureCollection.
     * Pins and shapes are tagged with a `kind` property, so that an import of the file restores them.
     * A circle is a point with a `radius` in meters; styles are kept as properties. Base layer, view and bounds are not part of it.
     */
    exportGeoJSON(): File {
        return new File([exportFeatures(this.geoJSON, this.markers, this.objects)], 'map.geojson', { type: 'application/geo+json' });
    }

    /** Opens the pin dialog for a pin at the center of the map. */
    addPin(): void {
        this.loadMapPosition();
        this.pinTitle = '';
        this.pinDialog?.show();
    }

    /** Removes the panning box and the zoom limits: clears `mapBounds`, `maxzoom` and `minzoom` and turns `boundsactive` off. */
    resetBounds(): void {
        this.mapBounds = undefined;
        this.maxZoom = undefined;
        this.minZoom = undefined;
        this.boundsActive = false;
    }

    private updateBaseLayer() {
        if (!this.map) return;
        this.layerUnavailable = false;
        this.layerMaxZoom = undefined;
        this.map.eachLayer((layer) => {
            if (layer instanceof L.TileLayer || 'getMaplibreMap' in layer) {
                this.map?.removeLayer(layer);
            }
        });

        if (this.layerControl) {
            this.map.removeControl(this.layerControl);
            this.layerControl = undefined;
        }

        if (this.vectorStyle) {
            createMaplibreLayer(this.vectorStyle, this.layerHost).addTo(this.map);
        } else if (this.customTileUrl) {
            const tileDef = RASTER_TILES.find(t => t.url === this.customTileUrl);
            createRasterLayer(tileDef ?? {
                url: this.customTileUrl, attribution: '', maxZoom: defaultMaxZoom(undefined, this.customTileUrl),
            }, this.layerHost).addTo(this.map);
        } else {
            const vectorLayers = VECTOR_TILES.map(s => [s.name, createMaplibreLayer(s.url, this.layerHost)] as const);
            const rasterLayers = RASTER_TILES.filter(t => t.userSelect).map(t => [t.name, createRasterLayer(t, this.layerHost)] as const);
            const baseLayers = Object.fromEntries([...vectorLayers, ...rasterLayers]);
            this.layerControl = L.control.layers(baseLayers).addTo(this.map);
            vectorLayers[0][1].addTo(this.map);
        }
    }

    /** Leaflet interprets plain string content as HTML. Keep imported labels as text. */
    private label(text: string) {
        const span = this.ownerDocument.createElement('span');
        span.textContent = text;
        return span;
    }

    /** Draws the pins into one group, so that drawing them again never stacks duplicates. */
    private renderMarkers() {
        this.markerLayer?.clearLayers();
        this.markers?.forEach((marker) => {
            L.marker([marker.lat, marker.lng], { icon: icons.RED, title: marker.title, alt: marker.title }).bindPopup(this.label(marker.title ?? '')).addTo(this.markerLayer!);
        });
    }

    render() {
        return html`
            ${this.#permissions.editing ? html`<div class="toolbox-frame">${mapToolbox(this)}</div>` : ''}
            <div role="status">${this.layerUnavailable
                ? this.msg('The map could not be loaded. Check your internet connection.', { id: 'map-load-error' })
                : ''}</div>
            <div id="map" part="map" style=${styleMap({ height: this.isFullscreen ? '100%' : this.mapHeight + 'px', width: this.mapWidth + '%' })}>
                <div id="overlay">
                    <sl-button id="fsButton" size="small" title=${this.isFullscreen ? this.msg('Exit fullscreen') : this.msg('Enter fullscreen')} @click=${()=>{
                        if (this.ownerDocument.fullscreenElement === this) {
                            this.ownerDocument.exitFullscreen()
                        } else {
                            this.requestFullscreen()
                        }
                    }}>
                    <sl-icon src=${this.isFullscreen ? minimizeIcon : maximizeIcon} label=${this.isFullscreen ? this.msg('Exit fullscreen') : this.msg('Enter fullscreen')}></sl-icon>
                    </sl-button> 
                </div>
            </div>
            ${this.markers?.some((pin) => pin.title) ? html`<section class="print-pins" part="pins">
                <h3>${this.msg('Pins')}</h3>
                <ol>${this.markers.filter((pin) => pin.title).map((pin) => html`<li>${pin.title} <small>${pin.lat.toFixed(4)}, ${pin.lng.toFixed(4)}</small></li>`)}</ol>
            </section>` : ''}

            ${this.#permissions.editing ? pinDialog(this.msg, this.pinTitle, (title) => (this.pinTitle = title), () => this.addLabel()) : ''}
        `;
    }

    /** Shows the handles of the selected shape. A selection by keyboard moves the focus to the first handle. */
    private selectShape<T extends DrawLayer>(e: L.LeafletEvent, handles: (map: L.Map, layer: WithId<T>, save: () => void) => L.Marker[]) {
        if (!this.map || !this.#permissions.editing) return;

        this.removeEditMarkers();
        const layer = e.target as WithId<T>;
        const markers = handles(this.map, layer, () => this.saveObject(layer, layer.id));
        for (const marker of markers) marker.getElement()?.setAttribute('aria-label', this.msg('Move handle'));
        this.editObjectMarkers.push(...markers);
        if ((e as L.LeafletMouseEvent).originalEvent instanceof KeyboardEvent) markers[0]?.getElement()?.focus();
    }

    private selectObject(type: DrawnObject['type'], e: L.LeafletEvent) {
        if (type === 'rectangle') this.selectShape<L.Rectangle>(e, rectangleHandles);
        else if (type === 'circle') this.selectShape<L.Circle>(e, circleHandles);
        else if (type === 'polygon') this.selectShape<L.Polygon>(e, polygonHandles);
        else this.selectShape<L.Polyline>(e, polylineHandles);
    }

    private setInitialPosition() {
        if (this.resizing || !this.#permissions.editing) return;
        this.loadMapPosition()

        this.initialPos = {
            lat: this.inputLat,
            lng: this.inputLng,
        };
        this.initialZoom = this.inputZoom;
    }

    private loadMapPosition() {
        this.inputLat = this.map?.getCenter().lat || 0;
        this.inputLng = this.map?.getCenter().lng || 0;
        this.inputZoom = this.map?.getZoom() || 0;
    }

    private addLabel() {
        if (this.pinTitle) {
            this.pinDialog.hide();
            L.marker([this.inputLat, this.inputLng], { icon: icons.RED, title: this.pinTitle, alt: this.pinTitle })
                .addTo(this.markerLayer!)
                .bindPopup(this.label(this.pinTitle))
                .openPopup();
            this.markers.push({
                lat: this.inputLat,
                lng: this.inputLng,
                title: this.pinTitle,
            });
            this.markers = [...this.markers];
            this.pinTitle = '';
        }
    }

    private removeEditMarkers() {
        this.editObjectMarkers.forEach((marker) => {
            this.map?.removeLayer(marker);
        });
        this.editObjectMarkers = [];
    }

    private saveObject(o: DrawLayer, id?: string) {
        if (!id) o.id = id = crypto.randomUUID();
        this.objects = { ...this.objects, [id]: storeObject(o, id) };
    }

    private loadObjects() {
        if (!this.map) return;
        for (const o of Object.values(this.objects)) {
            const layer = drawObject(o);
            if (!layer) continue;
            layer.addTo(this.map);
            layer.id = o.id;
            layer.on('click', (e: L.LeafletEvent) => this.selectObject(o.type, e));
            if (o.label) layer.bindTooltip(this.label(o.label), { direction: 'center' });
            bindShapeKeys(layer, () => this.#permissions.editing);
        }
    }

    /** Makes the drawn shapes reachable by keyboard: all of them for the author, the labelled ones for a reader who may move the map. */
    private syncObjectAccess() {
        if (!this.map) return;
        const interactive = this.#permissions.can('allowPanning');
        this.map.eachLayer((layer) => {
            const id = (layer as DrawLayer).id;
            const object = id ? this.objects[id] : undefined;
            const element = object && (layer as DrawLayer).getElement?.();
            if (!object || !element) return;
            setShapeAccess(element, interactive && (this.#permissions.editing || !!object.label), this.#permissions.editing, object.label || this.msg('Shape'));
        });
    }
}
