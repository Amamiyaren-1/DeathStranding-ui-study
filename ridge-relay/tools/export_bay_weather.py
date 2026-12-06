"""blender -b scene/grayridge-bay.blend -P tools/export_bay_weather.py"""
import argparse
import json
import math
from pathlib import Path
import sys
import tempfile

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from export_bay_layers import PADDING, depth_output, enable_render_device, pad_optical_image
from bake_bay_mist import bake_mist, TILE, SLICES, COLUMNS


def write_still(scene, path):
    scene.render.filepath = str(path)
    print("Rendering", path.name, flush=True)
    bpy.ops.render.render(write_still=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only", choices=("terrain", "sky", "mist", "calibration"))
    parser.add_argument("--output", type=Path, default=Path(bpy.data.filepath).parent / "bay-layers")
    parser.add_argument("--panorama-cache", type=Path, help="Keep intermediate panoramas for registration checks")
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    out = args.output.resolve()
    out.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    cam, render = scene.camera, scene.render
    enable_render_device(scene)
    base_w, base_h = render.resolution_x, render.resolution_y
    plate = (round(base_w*PADDING), round(base_h*PADDING))
    focal = base_w * cam.data.lens / cam.data.sensor_width
    rotation = cam.matrix_world.to_quaternion()
    relief = next(col for col in scene.collection.children if col.name.startswith("01 "))
    banks = []
    for obj in relief.all_objects:
        materials = getattr(obj.data, "materials", ())
        for mat in materials:
            scatter = next((n for n in mat.node_tree.nodes if n.type == "VOLUME_SCATTER"), None) if mat else None
            if not scatter:
                continue
            coords = [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]
            bounds = [[min(v[i] for v in coords), max(v[i] for v in coords)] for i in range(3)]
            strength = scatter.inputs["Density"].links[0].from_node.inputs[1].default_value
            banks.append((mat, {"centre": [round((a+b)/2, 2) for a, b in bounds],
                                "radius": [round((b-a)/2, 2) for a, b in bounds],
                                "extinction": round(strength, 7)}))
            obj.hide_render = True
    assert len(banks) == 4
    visible = {o: o.visible_camera for o in scene.objects if o.type not in ("LIGHT", "CAMERA")}
    render.resolution_percentage = 100
    if args.only in (None, "sky"):
        from bake_bay_clouds import bake_clouds
        with tempfile.TemporaryDirectory() as tmp:
            cache = args.panorama_cache or Path(tmp)
            cache.mkdir(exist_ok=True, parents=True)
            for o in visible:
                o.visible_camera = False
            settings = render.image_settings
            original_samples = scene.cycles.samples
            original_fstop = cam.data.dof.use_dof
            cam.data.type, cam.data.panorama_type = "PANO", "EQUIRECTANGULAR"
            cam.data.latitude_min, cam.data.latitude_max = -math.pi/4, math.pi/4
            cam.data.dof.use_dof = False
            render.resolution_x, render.resolution_y = 4096, 1024
            render.use_compositing, render.film_transparent = False, False
            scene.cycles.samples = 4
            settings.file_format, settings.color_mode, settings.color_depth = "OPEN_EXR", "RGB", "16"
            write_still(scene, cache/"sky-radiance.exr")
            settings.file_format, settings.color_mode, settings.color_depth = "PNG", "RGB", "8"
            bpy.data.images["Render Result"].save_render(str(cache/"sky-display.png"), scene=scene)
            bake_clouds(cache, out, plate, focal)
            cam.data.type, cam.data.dof.use_dof = "PERSP", original_fstop
            scene.cycles.samples = original_samples
            render.use_compositing = True
    if args.only in (None, "terrain", "mist"):
        render.resolution_x, render.resolution_y = plate
        cam.data.sensor_width *= plate[0] / base_w
        pad_optical_image(scene, *plate)
        scenery = set(relief.all_objects)
        for obj, camera_visible in visible.items():
            obj.visible_camera = camera_visible and obj in scenery
        render.film_transparent = True
        settings = render.image_settings
        settings.file_format, settings.color_mode, settings.color_depth = "PNG", "RGBA", "8"
    if args.only in (None, "mist"):
        # Surface lighting with the source terrain material. The four volumes
        # are absent. Compare with the clear plate to control aerial perspective.
        write_still(scene, out/"mountains-daylight.png")
        bake_mist(banks, out)
    if args.only in (None, "terrain"):
        # The terrain also mixes in camera-distance haze at its material output.
        # Bypass that final mix only; retain the survey colours and shadow lighting.
        material = bpy.data.materials["18 · Glacial rock and snow / USDA orthophoto"]
        tree = material.node_tree
        surface = next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL").inputs["Surface"]
        haze_mix = surface.links[0].from_node
        assert haze_mix.inputs[2].links[0].from_node.label == "Scattered daylight between ridges"
        tree.links.new(haze_mix.inputs[1].links[0].from_socket, surface)
        write_still(scene, out/"mountains-clean.png")
        render.film_transparent = False
        depth_output(scene, cam.data.clip_start, cam.data.clip_end)
        write_still(scene, out/"mountains-depth.png")
    calibration = {
        "eye": list(cam.matrix_world.translation),
        "right": list(rotation @ Vector((1, 0, 0))),
        "up": list(rotation @ Vector((0, 1, 0))),
        "forward": list(rotation @ Vector((0, 0, -1))),
        "valleys": [p for _, p in banks],
        "windGrid": {"tile": TILE, "slices": SLICES, "columns": COLUMNS},
    }
    (out/"weather-camera.js").write_text("// Camera axes and the four original valley volumes, in metres.\n"
        + "window.GrayridgeWeatherCamera = " + json.dumps(calibration, indent=2) + ";\n", encoding="utf-8")


if __name__ == "__main__":
    main()
