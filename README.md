<!-- webwriter:metadata:start -->
# Map (`@webwriter/map@3.1.2`)
[License: MIT](LICENSE) · Version 3.1.2 · `npm install @webwriter/map`

Explore geographic maps with terrain options, custom tiles, and GeoJSON support.
<!-- webwriter:metadata:end -->

<!-- webwriter:manual:start -->
`<webwriter-map>` shows an online map (Leaflet with OpenFreeMap, OpenStreetMap, OpenTopoMap and Esri tiles) with pins, coloured shapes and an optional GeoJSON overlay: places, regions and routes for geography, history or excursions. It presents content; it has no tasks or answer checking.

### Writing a map
- Put the content in the data block, which the schema describes, and the view in attributes, written in lowercase: `initialzoom`, `minzoom`, `maxzoom`, `allowpanning`, `vectorstyle`, `mapwidth`, `mapheight`.
- Set `allowpanning` whenever pins or labels carry information or readers should explore; without it the map is a fixed picture (a printout still lists the pin titles). Then keep readers near the region with `minzoom`, `maxzoom` and `mapBounds`, with `initialzoom` between the zoom limits and `initialPos` inside the box.
- Let the start view show every pin: `initialPos` at the middle of the pins and an `initialzoom` at which their spread fits, as its description computes.
- Use `objects` for coloured or labelled areas and routes, `markers` for points, and the `geoJSON` overlay only for existing GeoJSON data.
- The bundled terrain and satellite maps cannot be fixed in markup: `vectorstyle` takes a MapLibre style URL, and the toolbox's raster choice and custom tile URL are not saved.

### Editing
Shapes come from the data block or from a GeoJSON file this widget exported, and the panning box only from the data block. Authors can also import and export GeoJSON, and **Reset map bounds** removes the box and the zoom limits.

### Keyboard, files and print
- With `allowpanning`, and always in edit mode, the focused map pans with the arrow keys and zooms with + and -. Pins are focusable and open their popup on Enter; labelled shapes show their label on focus. In edit mode Enter or Space selects a shape, and the arrow keys move its focused handle. Touch works as the mouse does.
- GeoJSON files (`.geojson`, `application/geo+json`) import and export. The export holds the overlay, the pins and the shapes, and importing it restores them; features from other sources become the overlay. The base map, the view and the bounds are not part of the file.
- In print the controls are hidden, a vector map is printed as a picture of its current view, and the pin titles are listed below the map.
- The map is at least 280 px wide and follows its container when it is resized.
<!-- webwriter:manual:end -->

<!-- webwriter:reference:start -->
## Usage
Each widget is a custom element with a script and a stylesheet. From a CDN:

```html
<link href="https://cdn.jsdelivr.net/npm/@webwriter/map/dist/widgets/webwriter-map.css" rel="stylesheet">
<script type="module" src="https://cdn.jsdelivr.net/npm/@webwriter/map/dist/widgets/webwriter-map.js"></script>
<webwriter-map></webwriter-map>
```

With a bundler, run `npm install @webwriter/map` and import `@webwriter/map/widgets/webwriter-map.js`.

## `WebwriterMap` (`<webwriter-map>`)

Geographic map with labelled pins, coloured areas and routes, or a GeoJSON overlay: sites, regions and routes for
geography, history or an excursion. It presents content and checks no answers.
Its content is one JSON data block: start position, pins, shapes, panning box and overlay. The start zoom, size,
base map and reader movement are attributes. Readers can move the map, open pins and see shape labels only with
`allowpanning`. In edit mode the author pans and zooms to set the start view, adds pins at the map center and
drags the handles of existing shapes; there are no tools to draw new shapes or to set the panning box.

| Name (Attribute Name) | Type | Description | Default |
| :-- | :-- | :-- | :-- |
| `maxzoom` | `number \| undefined` | Highest zoom level readers can reach, an integer from 0 to 20 and at least `initialzoom`. Without it the base map's own maximum applies: 17 for OpenTopoMap, 18 for the other raster maps, 20 for vector styles. Applies while `boundsactive` is on. | - |
| `minzoom` | `number \| undefined` | Lowest zoom level readers can reach, an integer from 0 to 20 and at most `initialzoom`, so that they stay near the region. Without it: 0 (whole world). | - |
| `initialzoom` | `number` | Zoom level of the start view, an integer from 0 (whole world) to 20 (buildings): about 3 for a continent, 5 to 6 for a country, 10 to 11 for a city, 15 for streets. Readers without `allowpanning` keep this zoom. When the author zooms the map in edit mode, the new zoom is stored here. To show all pins at the start, put `initialPos` at their middle and take the largest zoom at which they fit with a margin: each step halves the view, and a map W px wide and H px high spans about 1.4 × W / 2^zoom degrees of longitude and, in mid-latitudes, H / 2^zoom degrees of latitude (800 × 500 px: 18° × 8° at zoom 6, 9° × 4° at zoom 7); a narrow screen shows less. | `5` |
| `vectorstyle` | `string \| undefined` | Fixes the base map and hides the layer switcher: `https://tiles.openfreemap.org/styles/` followed by `liberty`, `bright`, `positron` (pale and plain, so pins and shapes stand out), `dark` or `fiord` (dark blue), or another MapLibre style URL. The raster maps (OpenStreetMap, OpenTopoMap, satellite) cannot be fixed. Without it readers choose among these styles and the raster maps, starting with Liberty. | `undefined` |
| `mapwidth` | `number` | Width of the map in percent of the widget's width, 10 to 100, but at least 280 px. | `100` |
| `mapheight` | `number` | Height of the map in CSS pixels, 200 to 1200 (smaller values render 200 px high). Fullscreen fills the screen. | `500` |
| `boundsactive` | `boolean` | Whether `mapBounds` and `maxzoom` are enforced. An absent attribute also means on, so markup cannot switch it off: for an unconstrained map, leave out `mapBounds` and `maxzoom`. `resetBounds()` turns it off for the session. | `true` |
| `allowpanning` | `boolean \| undefined` | Lets readers pan, zoom, switch the base map, open pin popups and see shape labels. Without it they get a fixed view of `initialPos` at `initialzoom` that ignores the pointer; in edit mode the map always moves. The editor's "Allow student movement" switch sets it. | - |

**Legacy attributes:** `geojson` (read in old documents; do not use them).

**Data block:** The map's content: start position, pins, coloured shapes, panning box and GeoJSON overlay.

<details>
<summary>JSON Schema</summary>

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://cdn.jsdelivr.net/npm/@webwriter/map@3/schemas/map.schema.json",
  "title": "Map content",
  "description": "The content of a <webwriter-map>: start position, pins, coloured shapes, panning box and GeoJSON overlay. Every key is optional and a missing key takes its default; unknown keys are kept. Positions are decimal degrees written as {\"lat\": …, \"lng\": …} (north and east positive); mapBounds also takes [lat, lng], and only the geoJSON text uses GeoJSON's [lng, lat] order. The start zoom, size, base map and reader movement are attributes of the widget, not part of this block. A block whose markers is not an array, whose objects is not an object or whose geoJSON is not a string is ignored as a whole.",
  "type": "object",
  "properties": {
    "initialPos": {
      "$ref": "#/$defs/point",
      "description": "Center of the start view. When the author pans the map in edit mode, the new center is stored here.",
      "default": {
        "lat": 51,
        "lng": 10
      }
    },
    "markers": {
      "description": "Pins, drawn in the theme's accent color (red by default).",
      "type": "array",
      "items": {
        "$ref": "#/$defs/pin"
      },
      "default": []
    },
    "objects": {
      "description": "Coloured shapes, keyed by their id.",
      "type": "object",
      "additionalProperties": {
        "$ref": "#/$defs/shape"
      },
      "default": {}
    },
    "mapBounds": {
      "description": "Box that readers cannot pan out of: two opposite corners, usually [[south, west], [north, east]]; the box around all given points applies. Enforced while boundsactive is on (the default). Keep initialPos inside the box and leave some margin around the region: where the box is smaller than the visible map, the view stays centered on it. Leave the key out for no box.",
      "type": "array",
      "minItems": 2,
      "items": {
        "description": "A corner, as [lat, lng] or {\"lat\": …, \"lng\": …}.",
        "oneOf": [
          {
            "type": "array",
            "prefixItems": [
              {
                "type": "number"
              },
              {
                "type": "number"
              }
            ],
            "minItems": 2
          },
          {
            "$ref": "#/$defs/point"
          }
        ]
      },
      "examples": [
        [
          [
            47.2,
            5.8
          ],
          [
            55.1,
            15.1
          ]
        ]
      ]
    },
    "geoJSON": {
      "description": "A GeoJSON overlay as JSON text inside the JSON (escape its quotes): a FeatureCollection, Feature or geometry with [lng, lat] coordinates. Empty: no overlay. It is drawn in one blue style without labels, popups or per-feature styles, and Point features show a broken default marker image, so use objects for coloured or labelled areas and markers for points. Text that is not valid JSON breaks the map.",
      "type": "string",
      "contentMediaType": "application/geo+json",
      "default": "",
      "examples": [
        "{\"type\":\"Feature\",\"properties\":{},\"geometry\":{\"type\":\"LineString\",\"coordinates\":[[2.2945,48.8584],[2.3376,48.8606]]}}"
      ]
    }
  },
  "$defs": {
    "point": {
      "description": "A position in decimal degrees.",
      "type": "object",
      "required": [
        "lat",
        "lng"
      ],
      "properties": {
        "lat": {
          "description": "Latitude, -90 (south) to 90 (north).",
          "type": "number",
          "minimum": -90,
          "maximum": 90
        },
        "lng": {
          "description": "Longitude, usually -180 (west) to 180 (east).",
          "type": "number"
        }
      }
    },
    "pin": {
      "description": "A pin at a position.",
      "type": "object",
      "required": [
        "lat",
        "lng"
      ],
      "properties": {
        "lat": {
          "description": "Latitude, -90 (south) to 90 (north).",
          "type": "number",
          "minimum": -90,
          "maximum": 90
        },
        "lng": {
          "description": "Longitude, usually -180 (west) to 180 (east).",
          "type": "number"
        },
        "title": {
          "description": "Plain text, a sentence or two, and the pin's only text, so name the place in it: the pin's popup when it is clicked (readers need allowpanning), its hover text and its entry in the list printed below the map. Avoid <, because the popup reads the text as HTML. A pin without a title opens an empty popup and is not listed.",
          "type": "string",
          "examples": [
            "Eiffel Tower (1889)"
          ]
        }
      }
    },
    "shape": {
      "description": "A shape. Lines and outlines are solid and 3 px wide; other style keys, such as a width or dashes, are ignored. Missing style keys are not filled in: without borderColor a shape has no outline and a polyline is invisible, without fillColor an area is filled with the border color (black without either), without fillOpacity the fill is opaque, and without borderOpacity the line is opaque. So always give borderColor, fillColor and fillOpacity (a polyline needs only borderColor). In edit mode the author drags the shape's handles: the corners, the center and radius, or the outline's points.",
      "type": "object",
      "required": [
        "id",
        "type",
        "latlngs"
      ],
      "properties": {
        "id": {
          "description": "The shape's key in objects. Editing a shape stores it under this id, so a missing or different id duplicates the shape.",
          "type": "string",
          "minLength": 1,
          "examples": [
            "old-town"
          ]
        },
        "type": {
          "description": "The kind of shape, which sets the form of latlngs: rectangle (a rough box), circle (also needs radius), polygon (any outline, such as a park, a lake or a country, with optional holes) or polyline (a route, river or border line). Shapes of other types are not drawn.",
          "enum": [
            "rectangle",
            "circle",
            "polygon",
            "polyline"
          ]
        },
        "latlngs": {
          "description": "Where the shape is. Rectangle: {\"_northEast\": point, \"_southWest\": point}. Circle: its center point. Polygon: a list of rings, each a list of at least three points; the first ring is the outline, further rings are holes, and a ring closes by itself. Polyline: a list of points, or a list of such lists for several lines (the editor cannot move their handles). Points are joined by straight lines and nothing follows roads, so put a point at every bend of a route or outline."
        },
        "radius": {
          "description": "Circle radius in meters; required for a circle.",
          "type": "number",
          "exclusiveMinimum": 0
        },
        "borderColor": {
          "description": "Color of the outline or line, a CSS color.",
          "type": "string",
          "examples": [
            "#c62828"
          ]
        },
        "borderOpacity": {
          "description": "Opacity of the outline or line, 0 to 1.",
          "type": "number",
          "minimum": 0,
          "maximum": 1,
          "examples": [
            1
          ]
        },
        "fillColor": {
          "description": "Fill color of an area, a CSS color; ignored for a polyline.",
          "type": "string",
          "examples": [
            "#c62828"
          ]
        },
        "fillOpacity": {
          "description": "Opacity of the fill, 0 to 1; about 0.2 to 0.4 keeps the map readable. Ignored for a polyline.",
          "type": "number",
          "minimum": 0,
          "maximum": 1,
          "examples": [
            0.25
          ]
        },
        "label": {
          "description": "Plain text centered on the shape on hover or keyboard focus (readers need allowpanning); avoid <, which is read as HTML. In edit mode, dragging a handle of the shape clears its label in the block.",
          "type": "string",
          "examples": [
            "Île de la Cité"
          ]
        }
      },
      "allOf": [
        {
          "if": {
            "properties": {
              "type": {
                "const": "rectangle"
              }
            },
            "required": [
              "type"
            ]
          },
          "then": {
            "properties": {
              "latlngs": {
                "type": "object",
                "required": [
                  "_northEast",
                  "_southWest"
                ],
                "properties": {
                  "_northEast": {
                    "$ref": "#/$defs/point",
                    "description": "North-east corner."
                  },
                  "_southWest": {
                    "$ref": "#/$defs/point",
                    "description": "South-west corner."
                  }
                }
              }
            }
          }
        },
        {
          "if": {
            "properties": {
              "type": {
                "const": "circle"
              }
            },
            "required": [
              "type"
            ]
          },
          "then": {
            "required": [
              "radius"
            ],
            "properties": {
              "latlngs": {
                "$ref": "#/$defs/point"
              }
            }
          }
        },
        {
          "if": {
            "properties": {
              "type": {
                "const": "polygon"
              }
            },
            "required": [
              "type"
            ]
          },
          "then": {
            "properties": {
              "latlngs": {
                "type": "array",
                "minItems": 1,
                "items": {
                  "type": "array",
                  "minItems": 3,
                  "items": {
                    "$ref": "#/$defs/point"
                  }
                }
              }
            }
          }
        },
        {
          "if": {
            "properties": {
              "type": {
                "const": "polyline"
              }
            },
            "required": [
              "type"
            ]
          },
          "then": {
            "properties": {
              "latlngs": {
                "oneOf": [
                  {
                    "type": "array",
                    "minItems": 2,
                    "items": {
                      "$ref": "#/$defs/point"
                    }
                  },
                  {
                    "type": "array",
                    "minItems": 1,
                    "items": {
                      "type": "array",
                      "minItems": 2,
                      "items": {
                        "$ref": "#/$defs/point"
                      }
                    }
                  }
                ]
              }
            }
          }
        }
      ]
    }
  },
  "examples": [
    {
      "initialPos": {
        "lat": 48.857,
        "lng": 2.33
      },
      "mapBounds": [
        [
          48.8,
          2.2
        ],
        [
          48.92,
          2.47
        ]
      ],
      "markers": [
        {
          "lat": 48.8584,
          "lng": 2.2945,
          "title": "Eiffel Tower (1889)"
        },
        {
          "lat": 48.8606,
          "lng": 2.3376,
          "title": "Louvre"
        }
      ],
      "objects": {
        "cite": {
          "id": "cite",
          "type": "circle",
          "latlngs": {
            "lat": 48.8546,
            "lng": 2.3477
          },
          "radius": 450,
          "borderColor": "#c62828",
          "fillColor": "#c62828",
          "borderOpacity": 1,
          "fillOpacity": 0.25,
          "label": "Île de la Cité"
        },
        "seine": {
          "id": "seine",
          "type": "polyline",
          "latlngs": [
            {
              "lat": 48.8597,
              "lng": 2.2926
            },
            {
              "lat": 48.8637,
              "lng": 2.3197
            },
            {
              "lat": 48.8574,
              "lng": 2.3413
            }
          ],
          "borderColor": "#1565c0",
          "borderOpacity": 0.8,
          "label": "Seine"
        },
        "louvre": {
          "id": "louvre",
          "type": "rectangle",
          "latlngs": {
            "_northEast": {
              "lat": 48.8625,
              "lng": 2.3413
            },
            "_southWest": {
              "lat": 48.8595,
              "lng": 2.3304
            }
          },
          "borderColor": "#6a1b9a",
          "fillColor": "#6a1b9a",
          "borderOpacity": 1,
          "fillOpacity": 0.3
        }
      }
    }
  ]
}
```

</details>

**Properties:**
- `initialPos`: Center of the start view, the data block's `initialPos`.
- `mapBounds`: Box that readers cannot pan out of, the data block's `mapBounds`. No editor control sets it; `resetBounds()` removes it.
- `markers`: Pins, the data block's `markers`.
- `objects`: Coloured shapes keyed by id, the data block's `objects`.
- `customTileUrl`: Raster tile URL template with `{z}`, `{x}` and `{y}` (optionally `{s}`), chosen in the toolbox; it replaces the layer switcher while `vectorstyle` is empty. Not saved: it has no attribute and is not in the data block.

**CSS parts:**
- `map`: The map frame.
- `pins`: The list of pin titles that is shown on paper.

**CSS properties:**
- `--ww-text-color`: Text color of the widget. Default: inherited.
- `--ww-font-family`: Font of the widget and of the map labels. Default: inherited.
- `--ww-link-color`: Color of the links in the map attribution. Default: #0078a8.
- `--ww-theme-accent-1`: Color of the pins and of the map's focus outline. Default: red pins, #0078a8 outline.

**Methods:**
- `importFile(file)`: Reads a GeoJSON file for WebWriter's file conversion and returns a function that applies it like `importGeoJSON()`. Nothing changes before that function runs; a file without GeoJSON is rejected with an error.
- `importGeoJSON(files)`: GeoJSON import of an action: the first file replaces the overlay, and replaces the pins and drawings too when the file holds them (nothing is merged).
- `exportGeoJSON()`: Exports the overlay, the pins and the drawn shapes as one GeoJSON FeatureCollection. Pins and shapes are tagged with a `kind` property, so that an import of the file restores them. A circle is a point with a `radius` in meters; styles are kept as properties. Base layer, view and bounds are not part of it.
- `addPin()`: Opens the pin dialog for a pin at the center of the map.
- `resetBounds()`: Removes the panning box and the zoom limits: clears `mapBounds`, `maxzoom` and `minzoom` and turns `boundsactive` off.

**Editing config:** `label: Map` · `importFormats: .geojson, application/geo+json` · `exportFormats: application/geo+json`

## Examples
Markup from the package's snippets: the most complete example of each widget variant, and one from each snippet. `…` marks a data URL shortened to its media type. Copy the structure and attribute encoding, then replace the content.

<details>
<summary>Example-Location: <code>&lt;webwriter-map&gt;</code></summary>

```html
<webwriter-map initialzoom="14"><script type="application/json" slot="data">{"initialPos":{"lat":50.77538727660424,"lng":6.085137849061182}}</script></webwriter-map>
```

</details>

## Snippets
Examples and templates that WebWriter inserts as they are: Example-Location (`@webwriter/map/snippets/Example-Location.html`).

*Attributes configure a widget in HTML; properties, methods and events are its JavaScript API. Editing config describes how [WebWriter](https://webwriter.app) treats the widget.*
<!-- webwriter:reference:end -->

---
*Generated with @webwriter/build@1.16.0*
