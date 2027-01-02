# Life after Life · credits

Afterlife Compassion World Corpus contributors, 2026. Original software AGPL-3.0-only, see COPYING. Original non-code content including world, writing, captures and documentation [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Provide corresponding source to network users if hosting a modified build.

The invented place names, seating capacities and activities illustrate hospitality and learning. They carry no doctrinal claims about ministry functions.

Three.js 0.187.0 and GLTFLoader · MIT, see THREE-LICENSE. meshoptimizer decoder and gltfpack 1.3.0 · MIT, see MESHOPT-LICENSE. Tooling dependencies in pnpm-lock.yaml.

## Poly Haven assets

[CC0 terms](https://polyhaven.com/license). Reused resized source textures for terrain, foliage, stone and sky. Additional sky resized and models simplified, texture resolutions adjusted and GLBs compressed with meshoptimizer. Models and maps remain under their source terms.

* [grass_ground](https://polyhaven.com/a/grass_ground) · Charlotte Baglioni
* [herringbone_parquet](https://polyhaven.com/a/herringbone_parquet) · Jenelle van Heerden, Sergej Majboroda
* [marble_01](https://polyhaven.com/a/marble_01) · Rob Tuytel
* [rock_face_03](https://polyhaven.com/a/rock_face_03) · Dario Barresi, Rico Cilliers
* [sandstone_blocks_08](https://polyhaven.com/a/sandstone_blocks_08) · Rob Tuytel
* [stone_tiles_03](https://polyhaven.com/a/stone_tiles_03) · eye-candy.xyz
* [worn_rock_natural_01](https://polyhaven.com/a/worn_rock_natural_01) · Dimitrios Savva, Rob Tuytel. Colour evened out and paled, so that it can be tinted
* [white_plaster_02](https://polyhaven.com/a/white_plaster_02) · Rob Tuytel
* [ceramic_vase_03](https://polyhaven.com/a/ceramic_vase_03) · James Ray Cock
* [coffee_table_round_01](https://polyhaven.com/a/coffee_table_round_01) · Ulan Cabanilla
* [dining_chair_02](https://polyhaven.com/a/dining_chair_02) · James Ray Cock
* [fern_02](https://polyhaven.com/a/fern_02) · Rob Tuytel, Rico Cilliers
* [flower_gazania](https://polyhaven.com/a/flower_gazania) · James Ray Cock, Jenelle van Heerden
* [jacaranda_tree](https://polyhaven.com/a/jacaranda_tree) · Rob Tuytel, Rico Cilliers
* [mid_century_lounge_chair](https://polyhaven.com/a/mid_century_lounge_chair) · Kuutti Siitonen
* [potted_plant_01](https://polyhaven.com/a/potted_plant_01) · Rico Cilliers
* [potted_plant_02](https://polyhaven.com/a/potted_plant_02) · Rico Cilliers
* [potted_plant_04](https://polyhaven.com/a/potted_plant_04) · James Ray Cock
* [sofa_02](https://polyhaven.com/a/sofa_02) · Kirill Sannikov
* [belfast_sunset_puresky](https://polyhaven.com/a/belfast_sunset_puresky) · Greg Zaal, Dimitrios Savva, Jarod Guest
* [kloppenheim_06_puresky](https://polyhaven.com/a/kloppenheim_06_puresky) · Greg Zaal, Jarod Guest

## People and rooms

People in the life scenes and the valley: [Microsoft Rocketbox avatars](https://github.com/microsoft/Microsoft-Rocketbox), © 2020 Microsoft, MIT ([licence text](public/data/cast/LICENSE-ROCKETBOX.md)), in the glTF conversion by [ch-bas/rocketbox-threejs](https://github.com/ch-bas/rocketbox-threejs) v0.2.1 (MIT, [licence text](public/data/cast/LICENSE-ROCKETBOX-THREEJS.txt)). Bodies and faces are used as published, except for the people of the valley, below. Movement is six clips from the same release and four ways of speaking for each body, cut from the original Rocketbox animations (MIT); they replace a single speaking clip, so that hands follow the line. Hair strands, seated gestures, grey hair, painted age, gaze, speech shapes and rest are added when the game runs. File list and checksums: [cast/index.json](public/data/cast/index.json).

The hundred people of the valley wear these bodies with a head reshaped and repainted from a portrait of each person. Forty-nine of them wear hair adapted from other Rocketbox heads (`faces/hair-*.js`), under the same MIT licence. Each portrait, who made it and its licence are listed in [faces/sources.json](public/data/faces/sources.json) and shown under Sources in the game; most are in the public domain, others CC BY, CC BY-SA, KOGL Type 1 or free with attribution. A face made from a CC BY-SA portrait is shared under the same terms. The portrait of Joseph Rotblat comes from Los Alamos National Laboratory: unless otherwise indicated, this information has been authored by an employee or employees of the Los Alamos National Security, LLC (LANS), operator of the Los Alamos National Laboratory under Contract No. DE-AC52-06NA25396 with the U.S. Department of Energy. The U.S. Government has rights to use, reproduce, and distribute this information. The public may copy and use this information without charge, provided that this Notice and any statement of authorship are reproduced on all copies. Neither the Government nor LANS makes any warranty, express or implied, or assumes any liability or responsibility for the use of this information. Faces are measured with [MediaPipe](https://github.com/google-ai-edge/mediapipe) Face Landmarker and multiclass selfie segmenter (Apache 2.0), used only while building.

Room surfaces and furniture: [Poly Haven](https://polyhaven.com/license), CC0. Textures: Painted Plaster Wall (staining reduced), Laminate Floor 02, Interior Tiles, Old Linoleum Flooring 01, Wool Boucle, Rough Linen, Oak Veneer 01, Red Brick. Models: Ukulele 01, Electric Stove, Hanging Picture Frame 01, Metal Office Desk, Painted Wooden Bench, Tea Set 01, Wooden Bookshelf Worn. Resized and recompressed to WebP; checksums: [set/index.json](public/data/set/index.json).

## Speech

English and Spanish lines are read by [Pocket TTS](https://github.com/kyutai-labs/pocket-tts) 4.0.1 from Kyutai (code MIT, [models](https://huggingface.co/kyutai/pocket-tts) CC BY 4.0), rendered locally; tempo and loudness adjusted. Voices, from [Kyutai's collection](https://huggingface.co/kyutai/tts-voices): peter_yearsley, caro_davy, bill_boerst and stuart_bell (Voice-Zero, CC0); javert and marius (Unmute Voice Donation Project, CC0); estelle (recorded by Kyutai, CC0); alba (Alba MacKenna, CC BY 4.0); daan ([CML-TTS](https://openslr.org/146/), CC BY 4.0); lola and giovanni (Mozilla Common Voice, CC0); anna, azelma, charles, eponine, eve, fantine, george, jane, mary, michael, paul and vera ([VCTK corpus](https://datashare.ed.ac.uk/handle/10283/3443), University of Edinburgh, CC BY 4.0). The people of the valley share these voices, each at a pitch and pace of their own ([people.json](public/tools/people.json)); none is a copy of how the real person sounded.

Hungarian lines, and the simpler voices offered in Settings, are read by [Piper](https://github.com/rhasspy/piper) (MIT) with `rhasspy/piper-voices` models: hu_HU-anna-medium, hu_HU-imre-medium, en_US-ljspeech-high ([LJ Speech](https://keithito.com/LJ-Speech-Dataset/), public domain), en_US-norman-medium (LibriVox, public domain), es_MX-claude-high (Apache 2.0) and es_ES-davefx-medium. In the simpler set the narrator's lines are captions. Who reads whom, and how to render the lines again: `tools/narrate.mjs`.

## Pictures (Life after Life)

The four neighbour portraits were made with OpenAI image generation. The scenery pictures are generated by the project.

## Classical recordings

12 complete tracks, including individual movements, from the [Musopen Kickstarter collection at Internet Archive](https://archive.org/details/MusopenCollectionAsFlac). The [archive metadata](https://archive.org/metadata/MusopenCollectionAsFlac) identifies the recordings as released to the public domain and carries the [Public Domain Mark 1.0](https://creativecommons.org/publicdomain/mark/1.0/). This describes the source's rights assessment. It is not a new license or a guarantee in every jurisdiction.

Performers as credited in file tags include the Czech National Symphony Orchestra, Musopen String Quartet and Paul Pitman. [Track list](src/music.json) includes performers, movement titles and original paths under https://archive.org/download/MusopenCollectionAsFlac/ . Four display labels were corrected for spelling or numbering. MP3 files remain byte-for-byte archive copies. Project content terms do not apply to these recordings.
