const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';

let stream = null;

/** Starts the front-facing camera for video only; audio is never enabled. */
export async function startCamera(video) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
  stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
    audio: false,
  });
  video.srcObject = stream;
  await video.play();
}

export function stopCamera(video) {
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  if (video) video.srcObject = null;
}

/** Detects the presence of a face without identifying anyone. */
export async function createFaceDetector() {
  const { FilesetResolver, FaceDetector } = await import(`${MP}/vision_bundle.mjs`);
  const fileset = await FilesetResolver.forVisionTasks(`${MP}/wasm`);
  return FaceDetector.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL },
    runningMode: 'VIDEO',
  });
}

/** Calls onPresence after consecutive detections and returns a stop function. */
export function watchPresence(video, detector, onPresence) {
  let alive = true;
  let hits = 0;
  const check = () => {
    if (!alive) return;
    try {
      if (video.readyState >= 2) {
        const found = detector.detectForVideo(video, performance.now()).detections.length > 0;
        hits = found ? hits + 1 : 0;
        if (hits >= 4) {
          alive = false;
          onPresence();
          return;
        }
      }
    } catch (err) {
      console.warn('Face detection interrupted', err);
    }
    setTimeout(check, 120);
  };
  check();
  return () => { alive = false; };
}
