# Homestead Revision B — starter material add-on

Use with the existing Homestead RevB handoff; do not replace the geometry or the approved Concept B art. `materials.json` maps architecture and all 28 existing furniture IDs to material roles. Assign these to the corresponding mesh sub-parts. This pack provides tileable procedural albedo and tangent-space normal maps, plus scalar PBR roughness and metalness recipes for other surfaces. It contains no new 3D meshes, custom UV unwraps, reflection environment, or baked scene lighting.

## Three.js integration
- Use MeshStandardMaterial (or existing equivalent). Load albedo as SRGBColorSpace and normal maps as NoColorSpace. Use RepeatWrapping and mipmaps; repeat using the actual mesh UV scale in meters. Normal maps are OpenGL +Y. Apply the supplied normalScale. For color-only materials use their color directly, no map needed.
- Metallic materials need a shared environment map or other suitable environment lighting to look right. Glass is a simple mobile-friendly transparent recipe; sort and test glazing. Emissive strips should use separate small meshes; do not create one dynamic light per strip. Add a few shared room lights and optional bloom at higher quality.
- Keep wood grain oriented along the furniture surface. Use separate trim, upholstery, and cushion mesh/material slots, not a single texture over an entire sofa. `tileSize_m` refers to the entire texture repeat. Avoid applying floor grout to kitchen counters: use the stone tint as a smooth solid countertop variant or use pearl ceramic if preferred.
- Reuse materials and texture instances, and keep existing GDM furniture assets where suitable. Build only missing geometry, rounding visible edges and preserving collision footprints. Do not duplicate the entire GDM renderer. Reuse a shared atlas/texture compression pipeline if available.
- Preview is a flat unlit swatch sheet, not an in-engine PBR render. Texture colors and shader values are initial art-direction choices; compare actual room screenshots with approved Concept B, tune under GDM lighting, and test on iPhone before approval. No game repo changes.

## Handoff
Keep the original approved house dimensions. No farm simulation or TOTL integration in this stage.
