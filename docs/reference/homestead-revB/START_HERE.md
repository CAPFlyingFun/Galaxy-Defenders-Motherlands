# TOTL: Legacy of the Harvest — Homestead Lab, Revision B

## Intent
Build an isolated, playable farmhouse test scene inside Galaxy Defenders: Motherlands (GDM), then review it before porting reusable pieces into TOTL. Homestead and Harvest League will eventually be two modes of one TOTL application, sharing one career, wallet, characters and calendar. This package does not authorize a farm simulation, storyline or TOTL integration yet.

## Reference priority
1. `03_Geometry/Homestead_RevB.json` — authoritative proposed game-space geometry, in meters, X east, Z south, Y up. Origin at northwest corner of 16 × 10 m bounding box, floor at Y=0. Use the supplied collision polygons with open door gaps, separate door colliders when closed, and glazing that blocks movement. The wall-centerline array is an alternative construction aid, not additional geometry to duplicate.
2. `02_Blueprints/01_Floor_Plan_1-50.svg` and matching PNG — dimensioned plan, furniture footprints and openings. SVG prints at 1:50 on A3 at 100% (no fit-to-page).
3. `02_Blueprints/02_Section_AA_1-50.svg` and `03_Exterior_Elevations_1-100.svg` — section and all four elevations, with PNG counterparts. Elevations show proposed facade projections, not detailed mesh topology.
4. `01_Art/Approved_Interior_Concept_B.png` — primary approved interior appearance. `Detail_*.jpg` are crops of the same original, not separate new renders. `Approved_Exterior_Style.png` and `Approved_Style_Overview.png` are the approved futuristic visual direction; roof ornaments, apparent extra levels, and furniture positions in art are NOT dimensionally binding. No second story in this revision. The drawn geometry deliberately adapts the art to fit a modest starter house.
5. `04_Menu/` — source-based TOTL menu mockup from v0.3.33 (main commit 7436db5c24a525743310b6e7b88b3fc731eddbed). Homestead green, Quick Battle orange, Upgrades purple, Settings blue. Not a deployed change, not a requirement to edit TOTL now. HTML is a design preview; screenshots may show the farmhouse fallback rather than GitHub hero art.

## Revision B decisions
- Single story; 16 × 10 m outer envelope; ~158.71 m² enclosed gross floor area before interior walls. Porch is extra.
- 0.8 m nominal chamfers softened by 0.25 m fillets, 0.20 m exterior shell, 0.15 m partitions. Interior doors 1.00 m clear, front double sliding entry 2.40 m clear. Front opening is flush for testing, with exterior stairs/ramp art deferred.
- 2.8 m standard ceiling; 3.6 m maximum living room ceiling; 3.95 m roof crest. Raised profile is one roof volume, not a second story. Smooth visual meshes may follow the supplied control points.
- Primary bedroom, bathroom, spare room, utility, hall, office, living room and open kitchen/dining. Rounded sectional, kitchen island, panoramic glazing and warm metallic panels.
- Furniture is a proposed arrangement. Static checks confirm all 28 footprints are inside the house and non-overlapping, and each room and porch has a reachable point with doors open and 0.30 m test navigation radius. This is not proof of engine navigation for actual avatar colliders, interaction poses, or all furniture clearances. See Geometry_Checks.txt.

## Out of scope / later farm design
A separate farm environment within the same TOTL app, proposed 1,000 × 1,000 m (1 km²), not a copy of the GDM island. Only load the active scene. A map/overhead management view will let the player inspect plots, arrange the farm, navigate and access upgrades quickly. Starter farm size, land unlocks, roads, terrain, crops, equipment, economy, idle timing, official tournament schedule, and character story progression are not finalized. Do not build them yet. The house prototype can use a simple proposed 40 × 40 m test plot with lightweight background scenery and return/spawn anchors.

Read `GDM_AGENT_PROMPT.txt` for the implementation scope and approval gates. No GDM or TOTL repository modifications were made by this package.
