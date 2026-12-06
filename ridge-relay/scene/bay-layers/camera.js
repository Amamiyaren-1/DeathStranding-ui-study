// Blender camera calibration. Classic script also works from file://.
window.GrayridgeBayPlates = {
  "frame": [
    3840,
    2160
  ],
  "plate": [
    4224,
    2376
  ],
  "focalPx": 2933.3333333333335,
  "layers": [
    {
      "file": "sky.png",
      "metres": null
    },
    {
      "file": "mountains.png",
      "metres": 2755.0
    },
    {
      "file": "platform.png",
      "metres": 15.8
    },
    {
      "file": "doorway.png",
      "metres": 9.5
    }
  ],
  "depth": {
    "file": "depth.png",
    "bits": 16,
    "sky": 0,
    "nearMetres": 0.1,
    "farMetres": 46000.0,
    "decode": "metres = nearMetres * (farMetres/nearMetres) ** (1 - sample/65535)"
  }
};
