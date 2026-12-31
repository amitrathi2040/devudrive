# Gesture driving experiment (#57)

During a ride, tap **Drag** or **Camera** directly. The gear button opens options. Settings → Gesture driving remembers steering direction, sensitivity and dead zone. Start each session explicitly. Neutral steering assists on gentle bends while accelerating; move sideways to steer independently.

- **Use drag**: hold the green part of the driving pad and slide sideways within green to steer while moving. Slide into red to brake, or release to centre and coast. You can also start a drag on the road and move up for drive, down for brake. No camera permission or model download.
- **Camera**: use HTTPS or localhost, allow video, hold one open palm still at neutral for about 260 ms. Hold a fist or thumbs-up for 240 ms to drive. Move that hand sideways; use Unmirrored if steering feels backwards. Relax to coast, open to brake. Use automatic transmission for hands-only driving.
- **Stop** or tap the road in camera mode to stop. Driving keys and existing pedals/wheel take over. Loss of the hand, an extra detected hand, or samples over 400 ms old stop the vehicle. Show an open palm briefly to recalibrate without clicking, then a fist or thumbs-up to accelerate. After 30 seconds without recovery, the camera turns off. Leaving the ride or hiding the page also stops it.

After video permission, the browser loads [MediaPipe Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.22-rc.20250304) and WASM from jsDelivr and Google's [Gesture Recognizer](https://ai.google.dev/edge/mediapipe/solutions/vision/gesture_recognizer/web_js) float16 model v1 from Google Storage. These are external downloads, not bundled assets. The app uses a detached muted video element, no audio capture, recording, preview or frame/landmark uploads. The recognizer runs locally in VIDEO mode at most once per 84 ms, sampling the latest frame without queuing. Synchronous inference may slow rendering.

## Repeatable checks

Serve `python3 -m http.server 8757 --bind 127.0.0.1 --directory public`. With Chrome and `playwright-core` available, run `node tools/gestures.cjs`. `MODEL=1` additionally loads the real model on a synthetic canvas stream and reports timing. `EVIDENCE=1` refreshes the after, options and emulated phone captures. The before image is from `caecdf7`. No webcam input is needed.

Physical laptop and phone/tablet review is pending. In normal and low light, try the bus-stop turn, overtake and controlled stop without keys. Repeat with occlusion and a second hand. Record device/browser, frame rate, latency, missed turns, unintended acceleration and stop/disarm outcomes as counts or timings only. Compare one-hand steering with a two-wrist prototype before considering a second steering mode.
