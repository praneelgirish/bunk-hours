# Bunk Hours — dreamy campus direction

The user rejected the initial lilac/lime flat-map design and requested a realistic, slightly 3D, illustrated, dreamy feel. Bunk Hours is the current preview name.

- Mist-blue base: #edf3f2
- Ivory paper: #fffdf7
- Forest ink: #253e36
- Leaf green: #315d4b
- Sunlit gold: #e7c582
- Fraunces for headlines, DM Sans for controls, Caveat for handwritten notes; system fallbacks when offline.
- Landscape campus artwork anchors the home screen. Raised paper labels are working quest entry points. Paper cards carry small dimensional objects made with CSS. The scrapbook and quest player share the new palette, soft light, and paper depth.
- The campus illustration suggests an atmosphere; it is not a real-world navigation map. This is a 2D illustration with dimensional rendering, not a WebGL scene.

## Artwork

Generated with the built-in image_gen tool. Original project asset: campus-dreamscape.png. Web-optimised copy: campus-dreamscape.jpg. The standalone preview embeds the JPEG and remains usable without a local server. Fonts use the network with local fallbacks.

Exact generation prompt:

> Use case: stylized-concept. Asset type: wide campus illustration for an interactive college adventure web app. Create one beautiful landscape image, approximately 16:9. A dreamy miniature Indian university campus diorama, viewed from an elevated three-quarter perspective, filling the frame with a lush believable little world. Charming sandstone academic buildings with verandas, a tiny outdoor amphitheatre, a canteen courtyard, winding stone paths, mature trees, flowering vines, a few tiny student silhouettes talking, benches, bicycles. Realistic tactile architectural model materials, delicate pencil outlines and watercolor-like painted foliage integrated into a high quality soft 3D render. Not flat vector art. Lovely warm late afternoon sunshine from upper left, soft natural shadows, atmospheric depth, pale powder blue sky fading into ivory haze, distant softly drawn campus buildings. Deep leafy greens, honey sandstone, dusty sky blue, subtle warm pink flowers. Welcoming, gently surreal, nostalgic, tranquil, sophisticated illustration. Main cluster of buildings around the center and right with paths leading inward, full scene visible, nothing critical at extreme edges; image must work cropped to a 4:3 composition. No lettering, no text, no labels, no icons, no user interface, no logos, no watermark. This is an illustration asset, not a screenshot of a website. Save the generated image as a local file and include its absolute file path in output_hint so it can be copied into the website workspace.

## Automatic dark mode — 29 November 2026

The system `prefers-color-scheme` setting selects light or dark mode. Dark surfaces use #101d19 and #182a24, with #edf4ea text and #b4c5b9 secondary text. The original campus artwork and dimensional decorative objects remain; dark overlays keep hero copy readable. Browser chrome and native inputs follow the same setting. The Explore library uses the existing quest cards and leaves the automatic chapter timeline primary.
