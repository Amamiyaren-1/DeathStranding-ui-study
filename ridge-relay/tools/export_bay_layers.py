"""From ridge-relay: blender -b scene/grayridge-bay.blend -P tools/export_bay_layers.py"""
import argparse
import json
import sys
from contextlib import closing
from pathlib import Path

import bpy
import numpy as np
import OpenImageIO as oiio
from mathutils import Vector


# Front to back distances are measured along the original camera's local -Z.
# The sky is the world environment, at infinity. Valley mist stays with the relief.
PLATES = (
    ("sky", (), None),
    ("mountains", ("01",), 2755.0),
    ("platform", ("05",), 15.8),
    ("doorway", ("02", "03", "04", "06"), 9.5),
)
PADDING = 1.10


def enable_render_device(scene):
    if scene.cycles.device != "GPU":
        return
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for backend in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
        try:
            prefs.compute_device_type = backend
            prefs.refresh_devices()
        except (TypeError, RuntimeError):
            continue
        if any(device.type == backend for device in prefs.devices):
            for device in prefs.devices:
                device.use = device.type == backend
            return
    scene.cycles.device = "CPU"


def pad_optical_image(scene, width, height):
    # Keep the original compositor's grain and exposure registered pixel for pixel.
    node = next(n for n in scene.compositing_node_group.nodes
                if n.type == "IMAGE" and n.image and n.image.name == "Optical_falloff_and_grain.png")
    image = node.image
    w, h = image.size
    x, y = (width - w) // 2, (height - h) // 2
    rgba = np.empty(w * h * 4, dtype=np.float32)
    image.pixels.foreach_get(rgba)
    expanded = np.pad(rgba.reshape(h, w, 4), ((y, height-h-y), (x, width-w-x), (0, 0)), mode="edge")
    padded = bpy.data.images.new("Overscan optical falloff", width=width, height=height, float_buffer=True)
    padded.colorspace_settings.name = "Non-Color"
    padded.pixels.foreach_set(expanded.ravel())
    padded.update()
    node.image = padded


def keep_doorway_light_wrap(path, original):
    # Fog Glow in the original full frame spills bright sky onto the inside jamb.
    # Recover that light on visible metal only. Transparent edges and the area
    # revealed by parallax use the independently rendered plate.
    config = oiio.ImageSpec()
    config.attribute("oiio:UnassociatedAlpha", 1)
    with closing(oiio.ImageInput.open(str(original), config)) as inp:
        reference = inp.read_image(oiio.UINT8)[:, :, :3]
    with closing(oiio.ImageInput.open(str(path), config)) as inp:
        spec = oiio.ImageSpec(inp.spec())
        plate = inp.read_image(oiio.UINT8)
    h, w = reference.shape[:2]
    y, x = (plate.shape[0] - h) // 2, (plate.shape[1] - w) // 2
    centre = plate[y:y+h, x:x+w]
    # Feather the last 24 pixels of the centre crop into the optical overscan.
    rows, cols = np.arange(h), np.arange(w)
    border = np.minimum(np.minimum(rows, h-1-rows)[:, None], np.minimum(cols, w-1-cols))
    weight = np.clip((centre[:, :, 3].astype(np.float32) - 250) / 5, 0, 1)
    weight *= np.minimum(border / 24, 1)
    for channel in range(3):
        old = centre[:, :, channel].astype(np.float32)
        centre[:, :, channel] = np.rint(old + weight * (reference[:, :, channel] - old))
    temporary = path.with_suffix(".new.png")
    output = oiio.ImageOutput.create(str(temporary))
    if not (output.open(str(temporary), spec) and output.write_image(plate) and output.close()):
        raise RuntimeError(output.geterror())
    temporary.replace(path)


def depth_output(scene, near, far):
    # Store the real Cycles Z pass. Its full range covers the steel floor and peaks
    # kilometres away. A logarithmic 16-bit encoding keeps both ranges useful.
    scene.view_layers[0].use_pass_z = True
    scene.cycles.samples = 1
    scene.cycles.use_denoising = False
    scene.camera.data.dof.use_dof = False
    scene.view_settings.view_transform = "Raw"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0
    scene.view_settings.gamma = 1
    scene.render.dither_intensity = 0
    settings = scene.render.image_settings
    settings.color_mode, settings.color_depth = "BW", "16"
    tree = scene.compositing_node_group
    z = next(n for n in tree.nodes if n.type == "R_LAYERS").outputs["Depth"]
    for operation, value in (("MAXIMUM", near), ("DIVIDE", near), ("LOGARITHM", far/near),
                             ("MULTIPLY_ADD", -1.0)):
        n = tree.nodes.new("ShaderNodeMath")
        n.operation = operation
        tree.links.new(z, n.inputs[0])
        n.inputs[1].default_value = value
        if operation == "MULTIPLY_ADD":
            n.inputs[2].default_value = 1
            n.use_clamp = True
        z = n.outputs[0]
    out = next(n for n in tree.nodes if n.type == "GROUP_OUTPUT")
    tree.links.new(z, out.inputs["Image"])


def plate_objects(scene):
    groups = {c.name[:2]: list(c.all_objects) for c in scene.collection.children}
    objects = {o: (group, o.visible_camera, o.is_holdout) for group, objects in groups.items()
               for o in objects if o.type not in {"LIGHT", "CAMERA"}}
    # This single slab runs from under the indoor floor to the *outside* lip
    # behind the guardrail. Its exposed lip must move together with the apron.
    slab = bpy.data.objects["Solid structural deck"]
    objects[slab] = ("05", slab.visible_camera, slab.is_holdout)
    # All lashing sockets were modelled in collection 04. Use the footprint
    # of the rotated exterior slab to keep each set on its supporting floor.
    apron = bpy.data.objects["Loading apron concrete foundation"]
    to_apron = apron.matrix_world.inverted()
    xmin, ymin, _ = apron.bound_box[0]
    xmax, ymax, _ = apron.bound_box[6]
    for obj, (group, camera_visible, holdout) in objects.items():
        if group == "04" and obj.name.startswith(("Lashing socket rim", "Lashing well", "Flush lashing bar")):
            centre = (Vector(obj.bound_box[0]) + Vector(obj.bound_box[6])) * .5
            point = to_apron @ (obj.matrix_world @ centre)
            if xmin <= point.x <= xmax and ymin <= point.y <= ymax:
                objects[obj] = ("05", camera_visible, holdout)

    return objects


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=Path(bpy.data.filepath).parent / "bay-layers")
    parser.add_argument("--only", nargs="+", choices=[p[0] for p in PLATES] + ["depth"])
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    directory = args.output.resolve()
    directory.mkdir(exist_ok=True, parents=True)
    scene = bpy.context.scene
    camera, render = scene.camera.data, scene.render
    w, h = render.resolution_x, render.resolution_y
    assert render.resolution_percentage == 100 and w > h and camera.type == "PERSP"
    width, height = round(w * PADDING), round(h * PADDING)
    assert width / w == height / h and (width - w) % 2 == (height - h) % 2 == 0
    focal_px = w * camera.lens / camera.sensor_width
    camera.sensor_width *= width / w
    render.resolution_x, render.resolution_y = width, height
    pad_optical_image(scene, width, height)
    enable_render_device(scene)
    settings = render.image_settings
    settings.file_format, settings.color_mode, settings.color_depth = "PNG", "RGBA", "8"
    objects = plate_objects(scene)

    def save(name):
        render.filepath = str(directory / (name + ".png"))
        print("Rendering bay plate:", name, flush=True)
        bpy.ops.render.render(write_still=True)

    for name, visible, _ in PLATES:
        if args.only and name not in args.only:
            continue
        render.film_transparent = name != "sky"
        for obj, (group, originally_visible, originally_holdout) in objects.items():
            # Camera visibility only. The rest of the bay still casts shadows,
            # lights the scene indirectly and appears in reflections.
            # Where the exterior covers the threshold, it cuts the buried parts
            # out of the doorway's alpha.
            apron_matte = name == "doorway" and group == "05"
            obj.visible_camera = originally_visible and (group in visible or apron_matte)
            obj.is_holdout = originally_holdout or apron_matte
        save(name)
        if name == "doorway":
            keep_doorway_light_wrap(directory / "doorway.png", Path(bpy.data.filepath).with_suffix(".png"))

    near, far = float(camera.clip_start), float(camera.clip_end)
    if not args.only or "depth" in args.only:
        for obj, (_, originally_visible, originally_holdout) in objects.items():
            obj.visible_camera = originally_visible
            obj.is_holdout = originally_holdout
        render.film_transparent = False
        depth_output(scene, near, far)
        save("depth")
    calibration = {
        "frame": [w, h], "plate": [width, height], "focalPx": focal_px,
        "layers": [{"file": name + ".png", "metres": distance} for name, _, distance in PLATES],
        "depth": {"file": "depth.png", "bits": 16, "sky": 0, "nearMetres": round(near, 5),
                  "farMetres": far, "decode": "metres = nearMetres * (farMetres/nearMetres) ** (1 - sample/65535)"},
    }
    (directory / "camera.js").write_text(
        "// Blender camera calibration. Classic script also works from file://.\n"
        "window.GrayridgeBayPlates = " + json.dumps(calibration, indent=2) + ";\n", encoding="utf-8")


if __name__ == "__main__":
    main()
