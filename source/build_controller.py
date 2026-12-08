"""Build the GRID game controller (a DualSense-style PS5 pad) in Blender and export it.

Run:
    blender --background --factory-startup --python build_controller.py -- <out_dir> [--views]

Writes into <out_dir>:
    controller.blend   editable source scene
    controller.glb     web model used by js/controller3d.js
    controller.png     transparent front-3/4 render (the no-WebGL fallback)
    view_*.png         with --views: front, three-quarter, back and side checks

How it is built
- The front outline, the black centre section, the touchpad and the light-bar line were
  measured from a front product photo (model width 1.6; left half traced, mirrored).
- Each outline is filled, extruded and bevelled, voxel-remeshed for even density, then
  sculpted by `deform()`: thicker grips that sweep backwards, as in the side photos.
- Small parts are placed by ray-casting onto the curved surface so they sit flush.
- Axes: X = width, Z = up (front view), -Y = towards the viewer. glTF export makes it Y-up
  facing +Z.
- No third-party logos or button symbols are modelled.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = ARGS[0] if ARGS else os.path.dirname(os.path.abspath(__file__))
VIEWS = "--views" in ARGS
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
col = bpy.data.collections.new("Controller")
scene.collection.children.link(col)


# ======================================================================= materials
def material(name, rgb, rough, emit=None, strength=0.0, coat=0.0, transmission=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*rgb, 1)
    p.inputs["Roughness"].default_value = rough
    if coat and "Coat Weight" in p.inputs:
        p.inputs["Coat Weight"].default_value = coat
        p.inputs["Coat Roughness"].default_value = 0.08
    if transmission and "Transmission Weight" in p.inputs:
        p.inputs["Transmission Weight"].default_value = transmission
        p.inputs["IOR"].default_value = 1.46
    if emit:
        p.inputs["Emission Color"].default_value = (*emit, 1)
        p.inputs["Emission Strength"].default_value = strength
    return m


WHITE = material("Shell White", (0.80, 0.80, 0.82), 0.42)
CORE = material("Core Black", (0.016, 0.017, 0.022), 0.38)
PAD = material("Touchpad", (0.83, 0.83, 0.85), 0.3)
CLEAR = material("Button Black", (0.01, 0.01, 0.012), 0.12, coat=0.8)  # d-pad and face buttons: glossy black
STICK = material("Stick Rubber", (0.022, 0.022, 0.026), 0.72)
GLOSS = material("Gloss Black", (0.008, 0.008, 0.01), 0.14, coat=0.6)
HOLE = material("Grille", (0.0, 0.0, 0.0), 0.9)
TRIG = material("Trigger Black", (0.02, 0.02, 0.024), 0.55)
LIGHT = material("Light Bar", (0.15, 0.35, 1.0), 0.3, emit=(0.15, 0.35, 1.0), strength=10.0)


# ======================================================================= measured outlines
def mirror_left(left):
    """Left half from top-centre down to bottom-centre -> full closed outline (clockwise)."""
    right = [(-u, v) for (u, v) in left]
    return right + [(u, v) for (u, v) in reversed(left[1:-1])]


SHELL = mirror_left([
    (0.0, 0.5233), (-0.1782, 0.5186), (-0.272, 0.5111), (-0.347, 0.4999), (-0.58, 0.492),
    (-0.625, 0.465), (-0.665, 0.39), (-0.7062, 0.2842), (-0.7447, 0.1623), (-0.7784, 0.0122),
    (-0.7953, -0.1004), (-0.8, -0.2504), (-0.7897, -0.3536), (-0.7662, -0.438), (-0.745, -0.478),
    (-0.718, -0.512), (-0.672, -0.532), (-0.615, -0.528), (-0.5787, -0.5215), (-0.5093, -0.3461),
    (-0.4652, -0.2532), (-0.4314, -0.1998), (-0.4089, -0.1763), (-0.393, -0.1651), (-0.3648, -0.1529),
    (-0.3414, -0.1482), (-0.317, -0.1491), (-0.2635, -0.1585), (0.0, -0.1566),
])
CORE_OUT = mirror_left([
    (0.0, 0.1763), (-0.197, 0.1763), (-0.235, 0.186), (-0.262, 0.201), (-0.287, 0.196),
    (-0.306, 0.172), (-0.3301, 0.1463), (-0.3995, 0.0638), (-0.4483, -0.0131),
    (-0.5064, -0.1238), (-0.5571, -0.2382), (-0.5955, -0.3404), (-0.6396, -0.4746), (-0.658, -0.508),
    (-0.628, -0.528), (-0.5899, -0.5252), (-0.5787, -0.5215), (-0.5093, -0.3461), (-0.4652, -0.2532),
    (-0.4314, -0.1998), (-0.4089, -0.1763), (-0.393, -0.1651), (-0.3648, -0.1529), (-0.3414, -0.1482),
    (-0.317, -0.1491), (-0.2635, -0.1585), (0.0, -0.1566),
])
TOUCHPAD = mirror_left([
    (0.0, 0.508), (-0.20, 0.506), (-0.298, 0.499), (-0.314, 0.472), (-0.309, 0.42), (-0.301, 0.36),
    (-0.293, 0.30), (-0.284, 0.255), (-0.268, 0.215), (-0.242, 0.19), (-0.20, 0.18), (0.0, 0.179),
])
LIGHTBAR_L = [
    (-0.3212, 0.4746), (-0.3254, 0.452), (-0.3226, 0.437), (-0.3184, 0.4145), (-0.3132, 0.392),
    (-0.3086, 0.3695), (-0.3039, 0.347), (-0.2992, 0.3245), (-0.2945, 0.302), (-0.2898, 0.272),
    (-0.2842, 0.242), (-0.275, 0.215), (-0.258, 0.196),
]


# ======================================================================= helpers
def activate(ob):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob


def apply_mod(ob, mod):
    activate(ob)
    bpy.ops.object.modifier_apply(modifier=mod.name)


def smooth_shade(ob, angle=1.2):
    activate(ob)
    try:
        bpy.ops.object.shade_auto_smooth(angle=angle)
        for m in list(ob.modifiers):
            if m.type == "NODES":
                apply_mod(ob, m)
    except Exception:
        bpy.ops.object.shade_smooth()


def outline_solid(name, pts, extrude, bevel, y, mat, res=16, grow=0.0):
    """Filled bezier outline in the face plane, extruded along Y, bevel kept inside the outline.
    `grow` pushes the whole outline outwards (used so the black centre wraps the body's edge)."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.resolution_u = res
    cu.extrude = extrude
    cu.bevel_depth = bevel
    cu.bevel_resolution = 5
    cu.offset = -bevel + grow  # keep the measured silhouette
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(len(pts) - 1)
    for bp, (u, v) in zip(sp.bezier_points, pts):
        bp.co = (u, v, 0)
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    sp.use_cyclic_u = True
    ob = bpy.data.objects.new(name, cu)
    col.objects.link(ob)
    ob.rotation_euler = (math.radians(90), 0, 0)
    ob.location = (0, y, 0)
    activate(ob)
    bpy.ops.object.convert(target="MESH")
    ob = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    ob.data.materials.clear()
    ob.data.materials.append(mat)
    return ob


def remesh(ob, voxel):
    m = ob.modifiers.new("Remesh", "REMESH")
    m.mode = "VOXEL"
    m.voxel_size = voxel
    m.adaptivity = 0.0
    apply_mod(ob, m)


def relax(ob, factor=0.6, iters=6):
    m = ob.modifiers.new("Smooth", "SMOOTH")
    m.factor = factor
    m.iterations = iters
    apply_mod(ob, m)


def decimate(ob, ratio):
    m = ob.modifiers.new("Decimate", "DECIMATE")
    m.ratio = ratio
    apply_mod(ob, m)


def sstep(a, b, x):
    t = (x - a) / (b - a)
    t = min(max(t, 0.0), 1.0)
    return t * t * (3 - 2 * t)


def deform_xyz(x, y, z):
    """The side profile: fatter grips that sweep back, a softly rounded back."""
    au = abs(x)
    grip = sstep(0.30, 0.62, au) * sstep(0.22, -0.50, z)
    lower = sstep(0.05, -0.20, z) * (1 - sstep(0.30, 0.55, au))  # centre bottom, behind the arch
    fat = 1.0 + 0.42 * grip
    sweep = 0.36 * grip ** 1.15 + 0.05 * lower
    # the back bulges more than the front (the controller sits face-up in the hands)
    back_bias = 1.0 + (0.35 * grip if y > 0 else 0.0)
    return x, y * fat * back_bias + sweep, z


def deform(ob):
    me = ob.data
    for v in me.vertices:
        x, y, z = v.co
        v.co = deform_xyz(x, y, z)
    me.update()


def surface(target, u, v, from_back=False):
    """Ray-cast onto a target's front (or back) surface at face-plane point (u, v)."""
    origin = Vector((u, 6.0 if from_back else -6.0, v))
    direction = Vector((0, -1 if from_back else 1, 0))
    hit, loc, nor, _ = target.ray_cast(origin, direction)
    if not hit:
        return None, None
    return loc, nor


def orient(ob, normal, outward=Vector((0, -1, 0)), spin=0.0):
    ob.rotation_mode = "QUATERNION"
    q = outward.rotation_difference(normal)
    if spin:
        from mathutils import Quaternion
        q = q @ Quaternion(outward, spin)
    ob.rotation_quaternion = q


def link(ob):
    for c in list(ob.users_collection):
        c.objects.unlink(ob)
    col.objects.link(ob)
    return ob


def prim_bevel(ob, width, seg=3):
    m = ob.modifiers.new("Bevel", "BEVEL")
    m.width = width
    m.segments = seg
    m.limit_method = "ANGLE"
    apply_mod(ob, m)


def disc(name, r, depth, mat, bw, verts=40):
    """Cylinder whose axis points along -Y (outwards from the face)."""
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, rotation=(math.radians(90), 0, 0))
    ob = link(bpy.context.active_object)
    ob.name = name
    activate(ob)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)  # bake the axis into the mesh
    ob.data.materials.append(mat)
    prim_bevel(ob, bw, 3)
    smooth_shade(ob)
    return ob


def ring(name, major, minor, mat, seg=48):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=seg,
                                     minor_segments=10, rotation=(math.radians(90), 0, 0))
    ob = link(bpy.context.active_object)
    ob.name = name
    activate(ob)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    ob.data.materials.append(mat)
    smooth_shade(ob)
    return ob


def box(name, sx, sy, sz, mat, bw, seg=3):
    bpy.ops.mesh.primitive_cube_add(size=2)
    ob = link(bpy.context.active_object)
    ob.name = name
    ob.scale = (sx, sy, sz)
    activate(ob)
    bpy.ops.object.transform_apply(scale=True)
    ob.data.materials.append(mat)
    prim_bevel(ob, bw, seg)
    smooth_shade(ob)
    return ob


def place(ob, target, u, v, lift=0.0, from_back=False, spin=0.0, forward=0.0):
    """Sit a part on the surface. `forward` leans it from the surface normal towards
    facing straight out (buttons on the real pad face the player, not the curve)."""
    loc, nor = surface(target, u, v, from_back)
    if loc is None:
        print("MISS", ob.name, u, v)
        return ob
    out = Vector((0, 1, 0)) if from_back else Vector((0, -1, 0))
    if forward:
        nor = (nor + out * forward).normalized()
    ob.location = loc + nor * lift
    orient(ob, nor, out, spin)
    return ob


# ======================================================================= body
body = outline_solid("Body", SHELL, 0.09, 0.075, 0.0, WHITE)
remesh(body, 0.009)
deform(body)
relax(body, 0.55, 8)

# Black centre section: the same outline sculpt, set proud at the front and ending inside
# the body at the back, so the back panel stays white and a seam line shows. It is grown a
# little so it wraps the body's inner grip edge cleanly instead of fighting it.
# front face at y = -0.172 (7 mm proud of the body), back at +0.12 (inside the white back panel),
# so the underside between the grips reads black from the front, as on the real pad
core = outline_solid("Core", CORE_OUT, 0.076, 0.07, -0.026, CORE, grow=0.007)
remesh(core, 0.009)
deform(core)
relax(core, 0.55, 8)

# Touchpad: thin slab draped onto the body, curving over the top edge
pad = outline_solid("Touchpad", TOUCHPAD, 0.004, 0.012, 0.0, PAD, res=20)
remesh(pad, 0.008)
for vtx in pad.data.vertices:
    x, y, z = vtx.co
    loc, nor = surface(body, x, z)
    if loc is not None:
        # back face (y = +0.016) sits on the body, front face (y = -0.016) stands proud
        vtx.co = loc + nor * (0.002 + (0.016 - y) * 0.9)
relax(pad, 0.4, 3)

# ======================================================================= details
# Light bars along both touchpad sides
for s in (-1, 1):
    cu = bpy.data.curves.new(f"LightBar{s}", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 0.0075
    cu.bevel_resolution = 3
    cu.resolution_u = 8
    sp = cu.splines.new("POLY")
    pts = []
    for (u, v) in LIGHTBAR_L:
        loc, nor = surface(body, s * -u, v)
        if loc is not None:
            pts.append(loc + nor * 0.004)
    sp.points.add(len(pts) - 1)
    for p, co in zip(sp.points, pts):
        p.co = (*co, 1)
    lb = bpy.data.objects.new(f"Light Bar {'R' if s > 0 else 'L'}", cu)
    col.objects.link(lb)
    activate(lb)
    bpy.ops.object.convert(target="MESH")
    lb = bpy.context.view_layer.objects.active
    lb.data.materials.append(LIGHT)
    smooth_shade(lb)

# D-pad: four clear keys pointing at the centre
DPAD_C = (-0.497, 0.230)
key_shape = [(-0.043, 0.148), (0.043, 0.148), (0.043, 0.082), (0.0, 0.048), (-0.043, 0.082)]
for i, ang in enumerate((0, 90, 180, 270)):
    a = math.radians(ang)
    pts = [(DPAD_C[0] + px * math.cos(a) - py * math.sin(a), DPAD_C[1] + px * math.sin(a) + py * math.cos(a))
           for (px, py) in key_shape]
    k = outline_solid(f"DPad {i}", pts, 0.008, 0.012, 0.0, CLEAR, res=8)
    for vtx in k.data.vertices:
        x, y, z = vtx.co
        loc, nor = surface(body, x, z)
        if loc is not None:
            nor = (nor + Vector((0, -1, 0)) * 1.2).normalized()
            vtx.co = loc + nor * (0.003 + (0.02 - y) * 0.8)
    smooth_shade(k)

# Face buttons: four clear domes (no symbols)
BTN_C = (0.497, 0.230)
for i, (du, dv) in enumerate(((0, 1), (0, -1), (-1, 0), (1, 0))):
    b = disc(f"Button {i}", 0.053, 0.03, CLEAR, 0.016, 48)
    place(b, body, BTN_C[0] + du * 0.117, BTN_C[1] + dv * 0.117, lift=0.012, forward=1.4)

# Create / Options pills
for s in (-1, 1):
    pill = box(f"Menu {'L' if s < 0 else 'R'}", 0.018, 0.01, 0.043, PAD, 0.017, 4)
    place(pill, body, s * 0.371, 0.403, lift=0.01, forward=0.8)

# Sticks: rim of the well, stem, rubber cap with a grippy edge
for s in (-1, 1):
    tag = "L" if s < 0 else "R"
    u, v = s * 0.255, 0.009
    # chunky raised well, thick stem, big domed cap with a grippy rim
    well = ring(f"Stick Well {tag}", 0.152, 0.024, GLOSS, 56)
    place(well, core, u, v, lift=0.008, forward=0.6)
    stem = disc(f"Stick Stem {tag}", 0.058, 0.1, CORE, 0.012, 32)
    place(stem, core, u, v, lift=0.045, forward=0.6)
    cap = disc(f"Stick Cap {tag}", 0.122, 0.05, STICK, 0.024, 64)
    place(cap, core, u, v, lift=0.108, forward=0.6)
    rim = ring(f"Stick Rim {tag}", 0.106, 0.016, STICK, 64)
    place(rim, core, u, v, lift=0.133, forward=0.6)

# Home button (round, plain), speaker grille, mute bar
home = disc("Home Button", 0.032, 0.02, GLOSS, 0.008, 36)
place(home, core, 0.0, 0.025, lift=0.006)
for row_v, us in ((0.127, (-0.062, -0.031, 0.0, 0.031, 0.062)), (0.101, (-0.0465, -0.0155, 0.0155, 0.0465))):
    for j, u in enumerate(us):
        h = disc(f"Grille {row_v}-{j}", 0.0088, 0.006, HOLE, 0.002, 16)
        place(h, core, u, row_v, lift=0.0)
mute = box("Mute Button", 0.04, 0.008, 0.0105, GLOSS, 0.0095, 4)
place(mute, core, 0.0, -0.077, lift=0.006)

# Back: shoulder buttons (L1/R1) and triggers (L2/R2), USB-C port
for s in (-1, 1):
    tag = "L" if s < 0 else "R"
    bump = box(f"Bumper {tag}1", 0.12, 0.07, 0.03, TRIG, 0.026, 4)
    loc, nor = surface(body, s * 0.49, 0.46, from_back=True)
    if loc is not None:
        bump.location = loc + Vector((0, -0.045, 0.012))
        bump.rotation_euler = (math.radians(-18), 0, s * math.radians(-6))
    trig = box(f"Trigger {tag}2", 0.1, 0.05, 0.11, TRIG, 0.045, 5)
    loc, nor = surface(body, s * 0.49, 0.33, from_back=True)
    if loc is not None:
        trig.location = loc + Vector((0, 0.07, -0.01))
        trig.rotation_euler = (math.radians(-28), 0, s * math.radians(-6))
usb = box("USB-C", 0.032, 0.02, 0.01, GLOSS, 0.0095, 4)
place(usb, body, 0.0, 0.36, lift=-0.008, from_back=True)

# ======================================================================= web budget
decimate(body, 0.3)
decimate(core, 0.38)
decimate(pad, 0.45)
for ob in (body, core, pad):
    smooth_shade(ob, 1.4)

root = bpy.data.objects.new("GRID Controller", None)
col.objects.link(root)
for ob in list(col.objects):
    if ob is not root:
        ob.parent = root

# ======================================================================= render setup
world = bpy.data.worlds.new("World")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.92, 0.92, 0.93, 1)
bg.inputs["Strength"].default_value = 0.42


def area_light(name, loc, rot, energy, size):
    ld = bpy.data.lights.new(name, "AREA")
    ld.energy = energy
    ld.size = size
    lo = bpy.data.objects.new(name, ld)
    scene.collection.objects.link(lo)
    lo.location = loc
    lo.rotation_euler = [math.radians(a) for a in rot]


area_light("Key", (-2.5, -3.5, 4.0), (40, 0, -35), 460, 3.0)
area_light("Fill", (3.5, -3.0, 1.0), (75, 0, 50), 170, 4.0)
area_light("Rim", (0.0, 3.5, 3.0), (-55, 0, 180), 260, 3.0)
area_light("Top", (0.0, -0.5, 5.0), (5, 0, 0), 170, 5.0)

cam_data = bpy.data.cameras.new("Camera")
cam_data.lens = 85
cam = bpy.data.objects.new("Camera", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam


def aim(loc, target=(0, 0.1, 0.0)):
    cam.location = loc
    d = Vector(target) - Vector(loc)
    cam.rotation_mode = "QUATERNION"
    cam.rotation_quaternion = d.to_track_quat("-Z", "Y")


r = scene.render
r.film_transparent = True
r.resolution_x, r.resolution_y = 1400, 1000
r.image_settings.file_format = "PNG"
r.image_settings.color_mode = "RGBA"
try:
    r.engine = "BLENDER_EEVEE_NEXT"
except TypeError:
    r.engine = "BLENDER_EEVEE"
scene.view_settings.view_transform = "AgX"
scene.view_settings.exposure = 0.55


def shot(name, loc, target=(0, 0.1, 0.0)):
    aim(loc, target)
    r.filepath = os.path.join(OUT, name)
    bpy.ops.render.render(write_still=True)


# ======================================================================= save / export / render
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "controller.blend"))
bpy.ops.object.select_all(action="DESELECT")
for ob in col.objects:
    ob.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=os.path.join(OUT, "controller.glb"),
    export_format="GLB",
    use_selection=True,
    export_apply=True,
    export_yup=True,
    export_materials="EXPORT",
    export_cameras=False,
    export_lights=False,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=7,
)

# hero pose: face tilted up towards the viewer, grips coming forward
root.rotation_euler = (math.radians(-24), 0, 0)
shot("controller.png", (0.0, -6.0, 2.2), (0, 0.0, -0.05))
root.rotation_euler = (0, 0, 0)
if VIEWS:
    shot("view_front.png", (0.0, -7.0, 0.0), (0, 0, 0))
    shot("view_threequarter.png", (2.6, -5.6, 1.6))
    shot("view_back.png", (0.0, 6.8, 0.9), (0, 0.2, 0))
    shot("view_side.png", (-7.0, 0.3, 0.5), (0, 0.15, -0.05))

tris = 0
dg = bpy.context.evaluated_depsgraph_get()
for ob in col.objects:
    if ob.type == "MESH":
        me = ob.evaluated_get(dg).to_mesh()
        me.calc_loop_triangles()
        tris += len(me.loop_triangles)
        ob.evaluated_get(dg).to_mesh_clear()
print("GRID_CONTROLLER_DONE", {"tris": tris, "out": OUT})
