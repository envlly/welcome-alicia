const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';

let stream = null;

/** Démarre la caméra frontale (vidéo seulement, jamais le micro). */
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

/** Détecte seulement la présence d'un visage : aucune identification. */
export async function createFaceDetector() {
  const { FilesetResolver, FaceDetector } = await import(`${MP}/vision_bundle.mjs`);
  const fileset = await FilesetResolver.forVisionTasks(`${MP}/wasm`);
  return FaceDetector.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL },
    runningMode: 'VIDEO',
  });
}

/** Appelle onPresence après quelques détections consécutives. Retourne une fonction d'arrêt. */
export function watchPresence(video, detector, onPresence) {
  let alive = true;
  let hits = 0;
  if (!detector) {
    const id = setTimeout(onPresence, 1200);
    return () => clearTimeout(id);
  }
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
      console.warn('Détection interrompue', err);
    }
    setTimeout(check, 120);
  };
  check();
  return () => { alive = false; };
}
