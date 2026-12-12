"""Renders the booq storyboard as a 3D scene: every panel is a picture on a plane in front of the camera, with a camera move.

Run by the backend as: blender -b -P scene.py -- props.json out.mp4
props.json: {"panels": [{"id", "image" (absolute path or null), "text", "frames", "motion", "transition", "textPosition", "accent"}]}
"""
import json
import sys

import bpy

argv = sys.argv[sys.argv.index("--") + 1:]
props_file, out_file = argv[0], argv[1]
panels = json.load(open(props_file))["panels"]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
# Cycles on the CPU: the render machine has no graphics card, and EEVEE needs OpenGL.
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 6
scene.cycles.use_denoising = False
scene.view_settings.view_transform = "Standard"  # Filmic would wash the pictures out
# Half size at 15 fps: on a CPU-only machine a full-size frame takes seconds. The backend scales it back to 1080x1920 at 30 fps.
scene.render.resolution_x = 540
scene.render.resolution_y = 960
scene.render.fps = 15
scene.render.image_settings.file_format = "FFMPEG"
scene.render.ffmpeg.format = "MPEG4"
scene.render.ffmpeg.codec = "H264"
scene.render.ffmpeg.constant_rate_factor = "MEDIUM"
scene.render.filepath = out_file

cam_data = bpy.data.cameras.new("cam")
cam_data.sensor_fit = "VERTICAL"
cam_data.angle = 1.0386  # 59.5 degrees: frames a 16 unit tall plane from 14 units away
cam = bpy.data.objects.new("cam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam

world = bpy.data.worlds.new("w")
scene.world = world


def hex_rgba(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (1.0,)


def emission_material(name, image_path, color):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    if image_path:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(image_path)
        nt.links.new(tex.outputs["Color"], em.inputs["Color"])
    else:
        em.inputs["Color"].default_value = color
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


frame = 1
for i, p in enumerate(panels):
    z = -i * 12  # each panel sits further back, so the camera flies through the scene
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, z))
    plane = bpy.context.active_object
    plane.scale = (9, 16, 1)
    plane.data.materials.append(emission_material(f"m{i}", p.get("image"), hex_rgba(p["accent"])))

    if p.get("text"):
        bpy.ops.object.text_add(location=(0, {"top": 5.5, "center": 0, "bottom": -5.5}[p["textPosition"]], z + 0.2))
        txt = bpy.context.active_object
        txt.data.body = p["text"]
        txt.data.align_x = "CENTER"
        txt.data.size = 1.3
        tm = bpy.data.materials.new(f"t{i}")
        tm.use_nodes = True
        tm.node_tree.nodes.clear()
        tout = tm.node_tree.nodes.new("ShaderNodeOutputMaterial")
        tem = tm.node_tree.nodes.new("ShaderNodeEmission")
        tem.inputs["Color"].default_value = (1, 1, 1, 1)
        tem.inputs["Strength"].default_value = 2.0
        tm.node_tree.links.new(tem.outputs["Emission"], tout.inputs["Surface"])
        txt.data.materials.append(tm)

    n = max(1, int(p["frames"]) // 2)
    start, end = frame, frame + n
    base = z + 14  # camera distance that frames the plane exactly
    dx = {"pan_left": (2, -2), "pan_right": (-2, 2)}.get(p["motion"], (0, 0))
    dy = {"pan_up": (-3, 3)}.get(p["motion"], (0, 0))
    dz = {"zoom_in": (base + 2, base - 2), "zoom_out": (base - 2, base + 2)}.get(p["motion"], (base, base))
    cam.location = (dx[0], dy[0], dz[0])
    cam.keyframe_insert("location", frame=start)
    cam.location = (dx[1], dy[1], dz[1])
    cam.keyframe_insert("location", frame=end - 1)
    # the gap between two panels is one frame, so the next panel appears as a cut
    frame = end

for fc in (cam.animation_data.action.fcurves if cam.animation_data and cam.animation_data.action else []):
    for kp in fc.keyframe_points:
        kp.interpolation = "LINEAR"

scene.frame_start = 1
scene.frame_end = max(1, frame - 1)
bpy.ops.render.render(animation=True)
