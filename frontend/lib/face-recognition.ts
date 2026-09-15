"use client";

// Versioned project assets keep attendance usable when a public model CDN is unavailable.
const LOCAL_MODEL_URL = "/models/face-api";
const CDN_MODEL_URL = "https://cdn.jsdelivr.net/npm/face-api.js@0.22.2/weights";

let loadPromise: Promise<typeof import("face-api.js")> | null = null;

async function loadFaceApi() {
  if (!loadPromise) {
    loadPromise = (async () => {
      const faceapi = await import("face-api.js");
      const loadModels = (baseUrl: string) => Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(baseUrl),
        faceapi.nets.faceLandmark68Net.loadFromUri(baseUrl),
        faceapi.nets.faceRecognitionNet.loadFromUri(baseUrl),
      ]);
      try {
        await loadModels(LOCAL_MODEL_URL);
      } catch {
        // Supports existing deployments until the checked-in local model assets are added.
        await loadModels(CDN_MODEL_URL);
      }
      return faceapi;
    })();
  }
  return loadPromise;
}

export type FaceDescriptorResult = {
  descriptor: number[];
  faceCount: number;
};

/** Generates the 128-D face-api.js descriptor required by the LMS API. */
export async function getFaceDescriptor(
  image: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
): Promise<FaceDescriptorResult> {
  const faceapi = await loadFaceApi();
  const detections = await faceapi
    .detectAllFaces(image, new faceapi.TinyFaceDetectorOptions({ inputSize: 416 }))
    .withFaceLandmarks()
    .withFaceDescriptors();

  if (detections.length !== 1) {
    throw new Error(
      detections.length === 0
        ? "No face detected. Face the camera in good lighting and try again."
        : "More than one face detected. Ensure only you are in the frame.",
    );
  }

  const descriptor = Array.from(detections[0].descriptor, Number);
  if (descriptor.length !== 128) {
    throw new Error("Face embedding generation failed: expected a 128-D descriptor.");
  }
  return { descriptor, faceCount: detections.length };
}

export async function warmFaceRecognitionModels(): Promise<void> {
  await loadFaceApi();
}
