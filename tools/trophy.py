"""Render the "arch of light" trophy used in the video.

Usage (from the repository root):
    blender -b -P tools/trophy.py -- <mode> <out_dir> [frame ...]
    e.g. blender -b -P tools/trophy.py -- turn assets/trophy/turn

mode: turn (360 degree turntable), rise (lights coming up), macro (close-up), test
The frames are written as RGBA WebP files named 000.webp, 001.webp, ...
"""
import math
import sys

import bmesh
import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
MODE, OUT = argv[0], argv[1]
ONLY = [int(a) for a in argv[2:]]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def material(name, color, metallic=1.0, roughness=0.2, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1.0)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = roughness
    if coat:
        b.inputs["Coat Weight"].default_value = coat
        b.inputs["Coat Roughness"].default_value = 0.03
    return m


GOLD = material("gold", (1.0, 0.70, 0.30), roughness=0.17)
GOLD_BRIGHT = material("gold_bright", (1.0, 0.78, 0.40), roughness=0.10)
GOLD_SATIN = material("gold_satin", (0.95, 0.64, 0.26), roughness=0.33)
NAVY = material("navy", (0.006, 0.012, 0.062), metallic=0.0, roughness=0.22, coat=1.0)

root = bpy.data.objects.new("trophy", None)
scene.collection.objects.link(root)


def link(obj, mat=None):
    scene.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    obj.parent = root
    return obj


def lathe(name, profile, mat, steps=128, bevel=0.0):
    """Solid of revolution from a list of (radius, z) pairs, bottom to top."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / steps),
                                    r * math.sin(2 * math.pi * i / steps), z)) for i in range(steps)])
    for a, b in zip(rings, rings[1:]):
        for i in range(steps):
            j = (i + 1) % steps
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    ob = link(bpy.data.objects.new(name, me), mat)
    if bevel:
        mod = ob.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 4
        mod.limit_method = "ANGLE"
    me.set_sharp_from_angle(angle=math.radians(35))
    return ob


# base
lathe("foot", [(0.70, 0.00), (0.72, 0.02), (0.72, 0.26), (0.68, 0.30)], NAVY, bevel=0.025)
lathe("band", [(0.728, 0.075), (0.738, 0.085), (0.738, 0.135), (0.728, 0.145)], GOLD, bevel=0.006)
lathe("step", [(0.52, 0.30), (0.52, 0.36), (0.46, 0.39)], GOLD_SATIN, bevel=0.012)
# stem: a flared column
prof = []
for i in range(25):
    t = i / 24
    prof.append((0.085 + 0.20 * (1 - t) ** 2.6 + 0.02 * t ** 4, 0.39 + 0.56 * t))
lathe("stem", prof, GOLD)
lathe("collar", [(0.14, 0.945), (0.17, 0.965), (0.17, 0.995), (0.12, 1.015)], GOLD_BRIGHT, bevel=0.008)


def arch_points(half_w, z0, z1, corner, steps=48):
    """Closed chapel-window outline in the XZ plane."""
    pts = []
    for i in range(7):  # bottom-right corner
        a = math.radians(-90 + 90 * i / 6)
        pts.append((half_w - corner + corner * math.cos(a), z0 + corner + corner * math.sin(a)))
    for i in range(steps + 1):  # semicircle
        a = math.radians(180 * i / steps)
        pts.append((half_w * math.cos(a), z1 + half_w * math.sin(a)))
    for i in range(7):  # bottom-left corner
        a = math.radians(180 + 90 * i / 6)
        pts.append((-half_w + corner + corner * math.cos(a), z0 + corner + corner * math.sin(a)))
    return pts


def tube(name, pts, extrude, bevel, mat):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "NONE"
    cu.extrude = extrude
    cu.bevel_depth = bevel
    cu.bevel_resolution = 6
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for i, (x, z) in enumerate(pts):
        sp.points[i].co = (x, z, 0, 1)
    sp.use_cyclic_u = True
    ob = link(bpy.data.objects.new(name, cu), mat)
    ob.rotation_euler = (math.radians(90), 0, 0)
    return ob


ARCH_Z0, ARCH_Z1, ARCH_W = 1.07, 2.06, 0.74
tube("arch", arch_points(ARCH_W, ARCH_Z0, ARCH_Z1, 0.16), 0.075, 0.042, GOLD)
tube("arch_inner", arch_points(ARCH_W - 0.14, ARCH_Z0 + 0.14, ARCH_Z1, 0.07), 0.012, 0.012, GOLD_BRIGHT)


def star(name, cz, long_r, short_r, inner_r, depth, mat):
    outline = []
    for k in range(16):
        a = math.pi / 2 - k * math.pi / 8
        if k % 4 == 0:
            r = long_r * (1.16 if k == 8 else 1.0)  # longer lower ray
        elif k % 2 == 0:
            r = short_r
        else:
            r = inner_r
        outline.append((r * math.cos(a), r * math.sin(a)))
    bm = bmesh.new()
    ring = [bm.verts.new((x, 0, cz + z)) for x, z in outline]
    front = bm.verts.new((0, -depth, cz))
    back = bm.verts.new((0, depth, cz))
    for i in range(16):
        j = (i + 1) % 16
        bm.faces.new((front, ring[j], ring[i]))
        bm.faces.new((back, ring[i], ring[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me), mat)
    mod = ob.modifiers.new("bevel", "BEVEL")
    mod.width = 0.006
    mod.segments = 2
    return ob


STAR_Z = 2.04
star("star", STAR_Z, 0.47, 0.29, 0.17, 0.17, GOLD_BRIGHT)
rod_lo, rod_hi = ARCH_Z0 + 0.03, STAR_Z - 0.48
lathe("rod", [(0.036, rod_lo), (0.028, rod_hi + 0.05)], GOLD, steps=32)

# ---------------------------------------------------------------- lighting
world = bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.012, 0.016, 0.045, 1)
bg.inputs["Strength"].default_value = 1.0

softboxes = []


def softbox(name, loc, size, color, strength, group):
    me = bpy.data.meshes.new(name)
    w, h = size[0] / 2, size[1] / 2
    me.from_pydata([(-w, -h, 0), (w, -h, 0), (w, h, 0), (-w, h, 0)], [], [(0, 1, 2, 3)])
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    ob.location = loc
    direction = Vector((0, 0, 1.5)) - Vector(loc)
    ob.rotation_euler = direction.to_track_quat("Z", "Y").to_euler()
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.remove(nt.nodes["Principled BSDF"])
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*color, 1)
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    me.materials.append(m)
    ob.visible_camera = False
    softboxes.append((em, strength, group))
    return ob


softbox("key", (-4.2, -3.0, 3.4), (2.6, 3.8), (1.0, 0.93, 0.82), 6.0, "key")
softbox("strip_r", (4.0, -1.6, 2.0), (0.5, 4.6), (1.0, 0.86, 0.66), 7.0, "key")
softbox("top", (0.4, -0.8, 6.0), (3.4, 2.6), (1.0, 0.96, 0.9), 2.4, "key")
softbox("front_low", (0.8, -5.0, -0.6), (4.0, 0.7), (0.62, 0.72, 1.0), 1.1, "fill")
softbox("wall", (-1.2, -6.0, 3.2), (2.4, 1.6), (1.0, 0.9, 0.75), 3.2, "fill")
softbox("wall_r", (2.6, -5.4, 1.2), (1.0, 2.6), (1.0, 0.88, 0.68), 2.6, "fill")
softbox("behind_cam", (0.3, -10.5, 4.4), (6.0, 3.2), (1.0, 0.86, 0.62), 1.5, "fill")
softbox("rim_l", (-2.9, 2.6, 2.4), (0.55, 4.0), (1.0, 0.80, 0.50), 8.0, "rim")
softbox("rim_r", (2.9, 2.6, 2.4), (0.55, 4.0), (0.68, 0.76, 1.0), 6.0, "rim")


def set_levels(**levels):
    for em, strength, group in softboxes:
        em.inputs["Strength"].default_value = strength * levels.get(group, 1.0)


# ---------------------------------------------------------------- camera
cam = bpy.data.cameras.new("cam")
camob = bpy.data.objects.new("cam", cam)
scene.collection.objects.link(camob)
scene.camera = camob


def aim(pos, target, lens):
    camob.location = pos
    camob.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    cam.lens = lens


prefs = bpy.context.preferences.addons["cycles"].preferences
for kind in ("METAL", "OPTIX", "CUDA", "HIP", "ONEAPI"):
    try:
        prefs.compute_device_type = kind
    except TypeError:
        continue
    prefs.get_devices()
    if any(d.type == kind for d in prefs.devices):
        for d in prefs.devices:
            d.use = d.type == kind
        scene.cycles.device = "GPU"
        break

scene.render.engine = "CYCLES"
scene.cycles.samples = 72
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.quality = 90
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.render.use_persistent_data = True


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def render(i):
    scene.render.filepath = f"{OUT}/{i:03d}.webp"
    bpy.ops.render.render(write_still=True)


FULL_AIM = ((0, -9.0, 2.05), (0, 0, 1.42), 85)

if MODE in ("turn", "test"):
    scene.render.resolution_x, scene.render.resolution_y = 760, 1100
    aim(*FULL_AIM)
    frames = ONLY or (range(120) if MODE == "turn" else [0])
    for i in frames:
        root.rotation_euler = (0, 0, math.radians(i * 3))
        render(i)
elif MODE == "rise":
    scene.render.resolution_x, scene.render.resolution_y = 760, 1100
    aim(*FULL_AIM)
    root.rotation_euler = (0, 0, math.radians(-14))
    for i in ONLY or range(48):
        t = i / 47
        set_levels(rim=smooth(0.0, 0.45, t), key=smooth(0.35, 1.0, t), fill=smooth(0.55, 1.0, t))
        render(i)
elif MODE == "macro":
    scene.render.resolution_x, scene.render.resolution_y = 1600, 900
    cam.dof.use_dof = True
    cam.dof.aperture_fstop = 0.22
    for i in ONLY or range(98):  # one frame per video frame
        t = i / 97
        e = t * t * (3 - 2 * t)
        root.rotation_euler = (0, 0, math.radians(-38 + 34 * e))
        pos = (-1.2 + 1.5 * e, -4.3, 2.0 + 0.45 * e)
        target = (-0.22 + 0.3 * e, 0, 2.2 - 0.12 * e)
        aim(pos, target, 135)
        cam.dof.focus_distance = (Vector(pos) - Vector((0, -0.12, STAR_Z))).length
        render(i)
