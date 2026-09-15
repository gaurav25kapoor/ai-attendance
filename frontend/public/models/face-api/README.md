# face-api.js model weights

Place these unmodified files from the official `face-api.js` `weights/` release directory here before running the application:

- `tiny_face_detector_model-weights_manifest.json`
- `tiny_face_detector_model-shard1`
- `face_landmark_68_model-weights_manifest.json`
- `face_landmark_68_model-shard1`
- `face_recognition_model-weights_manifest.json`
- `face_recognition_model-shard1`
- `face_recognition_model-shard2`

They are intentionally served as local Next.js static assets at `/models/face-api`. The development environment could not resolve `raw.githubusercontent.com` while this change was made, so the binary model files could not be downloaded and verified here. Until they are supplied, the app falls back to the version-pinned jsDelivr source to avoid breaking existing deployments. Do not replace them with different model families: the backend requires face-api.js-compatible 128-dimensional descriptors.
