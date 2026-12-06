"""blender -b scene/grayridge-bay.blend -P tools/export_bay_timefall.py"""
import argparse
from contextlib import closing
import math
from pathlib import Path
import sys
import tempfile

import bpy
import numpy as np
import OpenImageIO as oiio
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from bake_bay_clouds import bake_clouds, png
from export_bay_layers import PADDING, enable_render_device, pad_optical_image, plate_objects


def wet_surface(material, albedo, roughness, coat=.36):
    tree = material.node_tree
    shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    for key, factor in (("Base Color", albedo), ("Roughness", roughness)):
        socket = shader.inputs[key]
        if not socket.is_linked:
            if key == "Roughness":
                socket.default_value *= factor
            else:
                socket.default_value = [v*factor for v in socket.default_value[:3]] + [1]
            continue
        source = socket.links[0].from_socket
        node = tree.nodes.new("ShaderNodeVectorMath" if key == "Base Color" else "ShaderNodeMath")
        node.operation = "SCALE" if key == "Base Color" else "MULTIPLY"
        node.inputs["Scale" if key == "Base Color" else 1].default_value = factor
        tree.links.new(source, node.inputs[0])
        tree.links.new(node.outputs[0], socket)
    shader.inputs["Coat Weight"].default_value = coat
    shader.inputs["Coat Roughness"].default_value = .18
    shader.inputs["Coat IOR"].default_value = 1.333
    return shader


def puddled_concrete(material):
    """Water over damp aggregate. The same scalar field is rendered for the browser."""
    base = wet_surface(material, .64, 1., .20)
    tree = material.node_tree
    new, link = tree.nodes.new, tree.links.new
    position = new("ShaderNodeNewGeometry").outputs["Position"]
    # Aggregate is visible through the damp coat; water has its own normal.
    grit = new("ShaderNodeTexNoise")
    grit.inputs["Scale"].default_value = 172
    grit.inputs["Detail"].default_value = 2.1
    link(position, grit.inputs["Vector"])
    concrete_rough = new("ShaderNodeMapRange")
    concrete_rough.inputs["To Min"].default_value, concrete_rough.inputs["To Max"].default_value = .30, .50
    link(grit.outputs["Fac"], concrete_rough.inputs["Value"])
    link(concrete_rough.outputs[0], base.inputs["Roughness"])
    grain = new("ShaderNodeBump")
    grain.inputs["Strength"].default_value, grain.inputs["Distance"].default_value = .32, .0018
    link(grit.outputs["Fac"], grain.inputs["Height"])
    if base.inputs["Normal"].is_linked:
        link(base.inputs["Normal"].links[0].from_socket, grain.inputs["Normal"])
    link(grain.outputs[0], base.inputs["Normal"])
    link(grain.outputs[0], base.inputs["Coat Normal"])
    base.inputs["Coat Roughness"].default_value = .30
    scale = new("ShaderNodeVectorMath")
    scale.operation = "MULTIPLY"
    scale.inputs[1].default_value = (.49, .71, .2)
    link(position, scale.inputs[0])
    noise = new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 1
    noise.inputs["Detail"].default_value = 3.3
    noise.inputs["Roughness"].default_value = .58
    noise.inputs["Distortion"].default_value = .24
    link(scale.outputs[0], noise.inputs["Vector"])
    pools = new("ShaderNodeValToRGB")
    pools.color_ramp.interpolation = "EASE"
    pools.color_ramp.elements[0].position = .461
    pools.color_ramp.elements[1].position = .484
    link(noise.outputs["Fac"], pools.inputs[0])
    # Let the water drain before the edge of the apron and the sill gutter.
    centred = new("ShaderNodeVectorMath")
    centred.operation = "SUBTRACT"
    centred.inputs[1].default_value = (.5, .5, 0)
    link(new("ShaderNodeTexCoord").outputs["Generated"], centred.inputs[0])
    distance = new("ShaderNodeVectorMath")
    distance.operation = "ABSOLUTE"
    link(centred.outputs[0], distance.inputs[0])
    axes = new("ShaderNodeSeparateXYZ")
    link(distance.outputs[0], axes.inputs[0])
    edge = new("ShaderNodeMath")
    edge.operation = "MAXIMUM"
    link(axes.outputs["X"], edge.inputs[0])
    link(axes.outputs["Y"], edge.inputs[1])
    margin = new("ShaderNodeMapRange")
    margin.interpolation_type = "SMOOTHERSTEP"
    margin.inputs["From Min"].default_value, margin.inputs["From Max"].default_value = .430, .477
    margin.inputs["To Min"].default_value, margin.inputs["To Max"].default_value = 1, 0
    link(edge.outputs[0], margin.inputs["Value"])
    mask = new("ShaderNodeMath")
    mask.operation = "MULTIPLY"
    link(pools.outputs["Color"], mask.inputs[0])
    link(margin.outputs[0], mask.inputs[1])
    water = new("ShaderNodeBsdfGlossy")
    water.label = "Reflection at the air–water interface"
    rough = new("ShaderNodeMapRange")
    rough.inputs["To Min"].default_value, rough.inputs["To Max"].default_value = .024, .066
    link(noise.outputs["Fac"], rough.inputs["Value"])
    link(rough.outputs[0], water.inputs["Roughness"])
    # Shallow, overlapping capillary slopes break the reflected rail at rest.
    # World-space distances keep the fine pattern registered across slab joins.
    cells = new("ShaderNodeTexVoronoi")
    cells.voronoi_dimensions = "2D"
    cells.inputs["Scale"].default_value = 8.3
    link(position, cells.inputs["Vector"])
    wave = new("ShaderNodeMath")
    wave.operation = "MULTIPLY"
    wave.inputs[1].default_value = 19.
    link(cells.outputs["Distance"], wave.inputs[0])
    crest = new("ShaderNodeMath")
    crest.operation = "SINE"
    link(wave.outputs[0], crest.inputs[0])
    fade = new("ShaderNodeMapRange")
    fade.interpolation_type = "SMOOTHERSTEP"
    fade.inputs["From Min"].default_value, fade.inputs["From Max"].default_value = .22, .76
    fade.inputs["To Min"].default_value, fade.inputs["To Max"].default_value = 1, 0
    link(cells.outputs["Distance"], fade.inputs["Value"])
    train = new("ShaderNodeMath")
    train.operation = "MULTIPLY"
    link(crest.outputs[0], train.inputs[0])
    link(fade.outputs[0], train.inputs[1])
    capillary = new("ShaderNodeBump")
    capillary.inputs["Strength"].default_value, capillary.inputs["Distance"].default_value = .70, .00045
    link(train.outputs[0], capillary.inputs["Height"])
    link(capillary.outputs[0], water.inputs["Normal"])
    fresnel = new("ShaderNodeFresnel")
    fresnel.inputs["IOR"].default_value = 1.333
    link(capillary.outputs[0], fresnel.inputs["Normal"])
    reflection = new("ShaderNodeMath")
    reflection.operation = "MULTIPLY"
    link(mask.outputs[0], reflection.inputs[0])
    link(fresnel.outputs[0], reflection.inputs[1])
    mix = new("ShaderNodeMixShader")
    link(reflection.outputs[0], mix.inputs[0])
    link(base.outputs[0], mix.inputs[1])
    link(water.outputs[0], mix.inputs[2])
    output = next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL")
    link(mix.outputs[0], output.inputs["Surface"])
    return mask.outputs[0]


def rain_albedo(tree, shader, saturation, snow=False):
    socket = shader.inputs["Base Color"]
    source = socket.links[0].from_socket if socket.is_linked else None
    hue = tree.nodes.new("ShaderNodeHueSaturation")
    hue.inputs["Saturation"].default_value = saturation
    if source:
        tree.links.new(source, hue.inputs["Color"])
    else:
        hue.inputs["Color"].default_value = socket.default_value
    tint = tree.nodes.new("ShaderNodeVectorMath")
    tint.operation = "MULTIPLY"
    tint.inputs[1].default_value = (.88, .99, 1.06)
    tree.links.new(hue.outputs[0], tint.inputs[0])
    colour = tint.outputs[0]
    if snow:
        value = tree.nodes.new("ShaderNodeRGBToBW")
        tree.links.new(colour, value.inputs[0])
        shoulder = tree.nodes.new("ShaderNodeMapRange")
        shoulder.interpolation_type = "SMOOTHERSTEP"
        shoulder.inputs["From Min"].default_value, shoulder.inputs["From Max"].default_value = .15, .79
        shoulder.inputs["To Min"].default_value, shoulder.inputs["To Max"].default_value = 1., .72
        tree.links.new(value.outputs[0], shoulder.inputs["Value"])
        attenuate = tree.nodes.new("ShaderNodeVectorMath")
        attenuate.operation = "SCALE"
        tree.links.new(colour, attenuate.inputs[0])
        tree.links.new(shoulder.outputs[0], attenuate.inputs["Scale"])
        colour = attenuate.outputs[0]
    tree.links.new(colour, socket)


def storm_surfaces(scene):
    # Several indoor parts share the rail enamel. Only replace exterior slots.
    apron = bpy.data.objects["Apron wear plates"]
    puddles = apron.material_slots[0].material.copy()
    apron.material_slots[0].material = puddles
    mask = puddled_concrete(puddles)
    exterior = next(c for c in scene.collection.children if c.name.startswith("05 "))
    wet = {}
    for obj in [*exterior.all_objects, bpy.data.objects["Sill frame 1"]]:
        if obj == apron:
            continue
        for slot in obj.material_slots:
            source = slot.material
            if source is None:
                continue
            if source not in wet:
                clone = source.copy()
                wet_surface(clone, .65 if source.name.startswith(("04", "15")) else .78, .59, .48)
                wet[source] = clone
            slot.material = wet[source]

    terrain = next(m for m in bpy.data.materials if m.name.startswith("18 ·"))
    shader = wet_surface(terrain, .75, .77, .045)
    tree = terrain.node_tree
    rain_albedo(tree, shader, .52, snow=True)
    shader.inputs["Specular IOR Level"].default_value = .22
    shader.inputs["Emission Strength"].default_value = 0
    # The survey material fills shaded gullies with emitted daylight. Let the
    # storm world illuminate the actual orthophoto, including its pine crowns.
    output = next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL")
    survey = next(n for n in tree.nodes if n.label == "Survey colour in shaded gullies")
    survey.inputs["Strength"].default_value = .25
    tree.links.new(shader.inputs["Base Color"].links[0].from_socket, survey.inputs["Color"])
    fill = output.inputs["Surface"].links[0].from_node.inputs[1].links[0].from_node
    fill.inputs[0].links[0].from_node.inputs[1].default_value = .28
    tree.links.new(fill.outputs[0], output.inputs["Surface"])
    # The instanced trees and moraine rocks have their own camera-distance
    # emission shaders. A fog-free terrain mesh alone leaves every crown grey.
    for prefix, colour, rough, coat in (("25 ·", .78, .89, .018), ("24 ·", .66, .71, .13)):
        mat = next(m for m in bpy.data.materials if m.name.startswith(prefix))
        surface = wet_surface(mat, colour, rough, coat)
        rain_albedo(mat.node_tree, surface, .40 if prefix.startswith("25") else .60)
        surface.inputs["Specular IOR Level"].default_value = .22
        out = next(n for n in mat.node_tree.nodes if n.type == "OUTPUT_MATERIAL")
        mat.node_tree.links.new(surface.outputs[0], out.inputs["Surface"])
    return mask


def rain_light(scene, environment):
    tree = scene.world.node_tree
    env = next(n for n in tree.nodes if n.type == "TEX_ENVIRONMENT")
    env.image = bpy.data.images.load(str(environment), check_existing=True)
    mapping = next(n for n in tree.nodes if n.type == "MAPPING")
    mapping.inputs["Rotation"].default_value = (0, 0, math.radians(-165))
    # Sample the photographic rain shaft and cloud undersides above the quarry
    # horizon. Keep ground and trees out of the moving sky and its reflections.
    raise_ray = tree.nodes.new("ShaderNodeVectorMath")
    raise_ray.operation = "ADD"
    raise_ray.inputs[1].default_value = (0, 0, .42)
    tree.links.new(mapping.outputs[0], raise_ray.inputs[0])
    clamp_ray = tree.nodes.new("ShaderNodeVectorMath")
    clamp_ray.operation = "MAXIMUM"
    clamp_ray.inputs[1].default_value = (-2, -2, .18)
    tree.links.new(raise_ray.outputs[0], clamp_ray.inputs[0])
    tree.links.new(clamp_ray.outputs[0], env.inputs["Vector"])
    axis = tree.nodes.new("ShaderNodeSeparateXYZ")
    tree.links.new(mapping.outputs[0], axis.inputs[0])
    horizon = tree.nodes.new("ShaderNodeMapRange")
    horizon.interpolation_type = "SMOOTHERSTEP"
    horizon.inputs["From Min"].default_value, horizon.inputs["From Max"].default_value = -.23, .04
    horizon.inputs["To Min"].default_value = .07
    tree.links.new(axis.outputs["Z"], horizon.inputs["Value"])
    diffuse = tree.nodes.new("ShaderNodeHueSaturation")
    diffuse.inputs["Saturation"].default_value = .38
    tree.links.new(env.outputs["Color"], diffuse.inputs["Color"])
    ceiling = tree.nodes.new("ShaderNodeVectorMath")
    ceiling.operation = "MINIMUM"
    ceiling.inputs[1].default_value = (3.1, 3.1, 3.1)
    tree.links.new(diffuse.outputs["Color"], ceiling.inputs[0])
    bg = next(n for n in tree.nodes if n.type == "BACKGROUND")
    tint = tree.nodes.new("ShaderNodeVectorMath")
    tint.operation = "MULTIPLY"
    tint.inputs[1].default_value = (.82, .92, 1)
    tree.links.new(ceiling.outputs[0], tint.inputs[0])
    ground = tree.nodes.new("ShaderNodeVectorMath")
    ground.operation = "SCALE"
    tree.links.new(tint.outputs[0], ground.inputs[0])
    tree.links.new(horizon.outputs[0], ground.inputs["Scale"])
    tree.links.new(ground.outputs[0], bg.inputs["Color"])
    # Match the new HDR's sky radiance to the previous overcast capture, then
    # lower exterior incident light by 1.75 stops. Practicals keep their power.
    exposure = 2**-1.75
    sky_gain = 1.46 * exposure
    power = bg.inputs["Strength"].links[0].from_node
    power.inputs[1].default_value, power.inputs[2].default_value = 0, .36*sky_gain
    for obj in scene.objects:
        if obj.type != "LIGHT":
            continue
        if obj.data.type == "SUN":
            obj.hide_render = True
        elif any(word in obj.name.lower() for word in ("daylight", "sky bounce", "along the dock", "opening reflected")):
            obj.data.energy *= .60 * exposure
            obj.data.color = (.67, .78, .86)
    for obj in scene.objects:
        if any(mat and mat.use_nodes and any(n.type == "VOLUME_SCATTER" for n in mat.node_tree.nodes)
               for mat in getattr(obj.data, "materials", ())):
            obj.hide_render = True
    # The measured near forest is kilometres away. Represent the brighter
    # opening under the cloud shelf with a broad diffuse sky source at its
    # actual landscape scale. Needles keep directional shading and self-shadow.
    landscape = next(c for c in scene.collection.children if c.name.startswith("01 "))
    fill = bpy.data.lights.new("Open sky on the valley side of the firs", "AREA")
    fill.shape, fill.size, fill.energy = "DISK", 2950, 85e6
    fill.color, fill.specular_factor = (.80, .90, .91), 0
    lamp = bpy.data.objects.new(fill.name, fill)
    scene.collection.objects.link(lamp)
    lamp.location = (-440, 2580, 1620)
    lamp.rotation_euler = (Vector((50,3700,145))-lamp.location).to_track_quat("-Z","Y").to_euler()
    lamp.visible_glossy = False
    lamp.light_linking.receiver_collection = landscape


def register_matte(path, original):
    config = oiio.ImageSpec()
    config.attribute("oiio:UnassociatedAlpha", 1)
    def rgba(p):
        with closing(oiio.ImageInput.open(str(p), config)) as source:
            return source.read_image(oiio.UINT8)
    pixels, reference = rgba(path), rgba(original)
    assert pixels.shape == reference.shape and pixels.shape[2] == 4
    # Both plates come from the same geometry. Reuse the delivered subpixel
    # coverage to keep the anti-aliased rail and ridge edges exact at every blend.
    changed = np.mean(np.abs(pixels[..., 3].astype(float) - reference[..., 3]))
    if changed > 1:
        raise ValueError(f"{path.name}: silhouette drift of {changed:.3f}/255")
    pixels[..., 3] = reference[..., 3]
    png(path, pixels)


def main():
    folder = Path(bpy.data.filepath).parent
    opts = argparse.ArgumentParser(description=__doc__)
    opts.add_argument("--environment", type=Path, default=folder / "quarry_cloudy_4k.hdr")
    opts.add_argument("--output", type=Path, default=folder / "bay-layers" / "timefall")
    opts.add_argument("--proof", type=Path, help="Render only a small full-frame lighting proof")
    opts.add_argument("--only", nargs="+", choices=["sky", "mountains", "platform", "doorway", "puddles"])
    args = opts.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    scene = bpy.context.scene
    camera, render = scene.camera.data, scene.render
    enable_render_device(scene)
    rain_light(scene, args.environment)
    puddle_mask = storm_surfaces(scene)
    def save(path):
        render.filepath = str(path)
        print("Rendering", path.name, flush=True)
        bpy.ops.render.render(write_still=True)
    if args.proof:
        render.resolution_percentage = 25
        scene.cycles.samples = 12
        render.film_transparent = False
        save(args.proof)
        return
    args.output.mkdir(parents=True, exist_ok=True)
    w, h = render.resolution_x, render.resolution_y
    plate = round(w*PADDING), round(h*PADDING)
    focal = w*camera.lens/camera.sensor_width
    camera.sensor_width *= plate[0]/w
    render.resolution_x, render.resolution_y = plate
    pad_optical_image(scene, *plate)
    objects = plate_objects(scene)
    settings = render.image_settings
    for name, visible in (("mountains", ("01",)), ("platform", ("05",)), ("doorway", ("02","03","04","06")), ("sky", ())):
        if args.only and name not in args.only:
            continue
        for obj, (group, original, holdout) in objects.items():
            cut = name == "doorway" and group == "05"
            obj.visible_camera = original and (group in visible or cut)
            obj.is_holdout = holdout or cut
        render.film_transparent = name != "sky"
        settings.file_format, settings.color_mode, settings.color_depth = "PNG", "RGBA", "8"
        path = args.output / (name + ".png")
        save(path)
        if visible:
            ref = "mountains-clean.png" if name == "mountains" else name+".png"
            register_matte(path, folder/"bay-layers"/ref)
    if not args.only or "puddles" in args.only:
        # A Cycles value pass gives exactly the wet shader's coverage on the
        # visible deck, clipped by joints, bolts and rails at camera depth.
        aov = scene.view_layers[0].aovs.add()
        aov.name, aov.type = "StandingWater", "VALUE"
        aov_out = puddle_mask.id_data.nodes.new("ShaderNodeOutputAOV")
        aov_out.aov_name = aov.name
        puddle_mask.id_data.links.new(puddle_mask, aov_out.inputs["Value"])
        compositor = scene.compositing_node_group
        result = next(n for n in compositor.nodes if n.type == "GROUP_OUTPUT").inputs["Image"]
        original_output = result.links[0].from_socket
        source = next(n for n in compositor.nodes if n.type == "R_LAYERS")
        scene.view_layers[0].update()
        compositor.links.new(source.outputs[aov.name], result)
        for obj, (group, original, holdout) in objects.items():
            obj.visible_camera = original and group == "05"
            obj.is_holdout = holdout
        render.film_transparent = True
        samples, denoise, dither = scene.cycles.samples, scene.cycles.use_denoising, render.dither_intensity
        view = scene.view_settings
        transform, look, ev = view.view_transform, view.look, view.exposure
        view.view_transform, view.look, view.exposure = "Raw", "None", 0
        scene.cycles.samples, scene.cycles.use_denoising, render.dither_intensity = 8, False, 0
        settings.file_format, settings.color_mode, settings.color_depth = "PNG", "BW", "8"
        save(args.output/"puddles.png")
        mask_path = args.output/"puddles.png"
        with closing(oiio.ImageInput.open(str(mask_path))) as image:
            coverage = image.read_image(oiio.UINT8)[:, :, 0]
        if not np.any(coverage > 240):
            raise ValueError("Apron water coverage is empty")
        matte = np.full((*coverage.shape, 4), 255, dtype=np.uint8)
        matte[:, :, 3] = coverage
        png(mask_path, matte)
        compositor.links.new(original_output, result)
        view.view_transform, view.look, view.exposure = transform, look, ev
        scene.cycles.samples, scene.cycles.use_denoising, render.dither_intensity = samples, denoise, dither
    if not args.only or "sky" in args.only:
        for obj in objects:
            obj.visible_camera = False
        render.film_transparent = False
        camera.type, camera.panorama_type = "PANO", "EQUIRECTANGULAR"
        camera.latitude_min, camera.latitude_max = -math.pi/4, math.pi/4
        camera.dof.use_dof = False
        render.resolution_x, render.resolution_y = 4096, 1024
        render.use_compositing = False
        scene.cycles.samples = 4
        with tempfile.TemporaryDirectory() as tmp:
            cache = Path(tmp)
            settings.file_format, settings.color_mode, settings.color_depth = "OPEN_EXR", "RGB", "16"
            save(cache/"sky-radiance.exr")
            settings.file_format, settings.color_mode, settings.color_depth = "PNG", "RGB", "8"
            bpy.data.images["Render Result"].save_render(str(cache/"sky-display.png"), scene=scene)
            bake_clouds(cache, args.output, plate, focal, direct_sun=False)


if __name__ == "__main__":
    main()
