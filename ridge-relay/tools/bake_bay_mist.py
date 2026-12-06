"""Sample the original Blender volume materials in metres, independently of the trees."""
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
import numpy as np
import OpenImageIO as oiio

from export_bay_layers import enable_render_device


TILE = (192, 64)
SLICES = 40
COLUMNS = 8


def field_material(source):
    material = source.copy()
    tree = material.node_tree
    wind = tree.nodes.new("ShaderNodeAttribute")
    wind.attribute_name = "valley_position"
    for node in list(tree.nodes):
        if node.type == "NEW_GEOMETRY":
            for link in list(node.outputs["Position"].links):
                tree.links.new(wind.outputs["Vector"], link.to_socket)
    # Keep the source noise, distortion and density ramp. The bank boundary
    # and the camera ray are evaluated at runtime, so neither is in this atlas.
    gust = next(n for n in tree.nodes if n.label == "Banks rise and fall with the wind")
    patch = next(n for n in tree.nodes if n.type == "VALTORGB" and
                 n.inputs[0].links[0].from_node.type == "TEX_NOISE")
    channels = tree.nodes.new("ShaderNodeCombineColor")
    tree.links.new(patch.outputs[0], channels.inputs["Red"])
    tree.links.new(gust.outputs["Fac"], channels.inputs["Green"])
    emit = tree.nodes.new("ShaderNodeEmission")
    tree.links.new(channels.outputs[0], emit.inputs["Color"])
    output = next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL")
    tree.links.remove(output.inputs["Volume"].links[0])
    tree.links.new(emit.outputs[0], output.inputs["Surface"])
    return material


def bake_mist(banks, directory):
    width = TILE[0]*COLUMNS
    height = len(banks)*(SLICES//COLUMNS)*TILE[1]
    scene = bpy.data.scenes.new("Valley density slices")
    scene.render.engine = "CYCLES"
    scene.cycles.device = bpy.context.scene.cycles.device
    enable_render_device(scene)
    scene.cycles.samples = 1
    scene.cycles.use_denoising = False
    scene.cycles.pixel_filter_type = "BOX"
    scene.render.filter_size = .01
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.resolution_percentage = 100
    scene.render.dither_intensity = 0
    scene.view_settings.view_transform = "Raw"
    scene.view_settings.look = "None"
    scene.render.image_settings.color_mode = "RGB"
    camera = bpy.data.cameras.new("Slice camera")
    camera.type, camera.ortho_scale = "ORTHO", 1.
    scene.camera = bpy.data.objects.new("Slice camera", camera)
    scene.collection.objects.link(scene.camera)
    scene.camera.location.z = 1.
    verts, faces, values = [], [], []
    for bank, (source, parcel) in enumerate(banks):
        centre, radius = np.array(parcel["centre"]), np.array(parcel["radius"])
        for z in range(SLICES):
            col, row = z % COLUMNS, bank*(SLICES//COLUMNS) + z//COLUMNS
            start = len(verts)
            for u, v in ((0,0),(0,1),(1,1),(1,0)):
                px, py = (col+u)*TILE[0], (row+v)*TILE[1]
                verts.append(((px-width/2)/width, (height/2-py)/width, 0))
                values.append(centre + radius*np.array([4*(u-.5), 2*v-1, 2*(z+.5)/SLICES-1]))
            faces.append(tuple(range(start, start+4)))
    mesh = bpy.data.meshes.new("Slice grid")
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    attr = mesh.attributes.new("valley_position", "FLOAT_VECTOR", "POINT")
    attr.data.foreach_set("vector", np.asarray(values, dtype=np.float32).ravel())
    field = bpy.data.objects.new("Wind fields", mesh)
    scene.collection.objects.link(field)
    for source, _ in banks:
        mesh.materials.append(field_material(source))
    for face in mesh.polygons:
        face.material_index = face.index//SLICES
    with TemporaryDirectory() as temp:
        scene.render.filepath = str(Path(temp)/"slices.png")
        bpy.ops.render.render(scene=scene.name, write_still=True)
        inp = oiio.ImageInput.open(scene.render.filepath)
        pixels = inp.read_image(oiio.UINT8)
        inp.close()
    # The neutral view only uses the middle half of each tile. Join the spare
    # upwind/downwind edges there so the field can travel indefinitely.
    tiles = pixels.reshape(height//TILE[1], TILE[1], COLUMNS, TILE[0], 3)
    edge = (tiles[:,:,:,0].astype(np.float32) - tiles[:,:,:,-1])*.5
    for i in range(20):
        offset = edge*(.5+.5*np.cos(np.pi*i/20))
        tiles[:,:,:,i] = np.rint(np.clip(tiles[:,:,:,i]-offset, 0, 255))
        tiles[:,:,:,-1-i] = np.rint(np.clip(tiles[:,:,:,-1-i]+offset, 0, 255))
    spec = oiio.ImageSpec(width, height, 3, oiio.UINT8)
    out = oiio.ImageOutput.create(str(directory/"valley-wind.png"))
    if not (out.open(str(directory/"valley-wind.png"), spec) and out.write_image(pixels) and out.close()):
        raise IOError(out.geterror())
