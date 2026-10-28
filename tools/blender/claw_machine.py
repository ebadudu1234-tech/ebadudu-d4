# The PLAY AREA claw machine, modelled in Blender from code (after the "SMILE" claw machine reference).
# Run:  "E:\Blender\blender.exe" -b --python tools/blender/claw_machine.py
# It writes  tools/blender/claw-machine.blend   (to open and keep modelling in Blender)
#            assets/3d/claw-machine.glb          (what play.html shows, with three.js)
#            tools/blender/claw-machine-preview.png (a quick render to check the model)
# Units are metres, Z up, the front of the machine faces -Y (Blender's front view).
import bpy, bmesh, math, os

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(os.path.dirname(HERE))
FONT = os.path.join(SITE, 'assets', 'fonts', 'sticky.ttf')
GLB = os.path.join(SITE, 'assets', '3d', 'claw-machine.glb')
BLEND = os.path.join(HERE, 'claw-machine.blend')
PREVIEW = os.path.join(HERE, 'claw-machine-preview.png')

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


# ---------- materials ----------
def mat(name, color, rough=0.5, metal=0.0, emit=None, strength=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = strength
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        m.blend_method = 'BLEND'
        m.shadow_method = 'NONE'
    return m


def srgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


M = {
    'body': mat('Body', srgb('#dfe1e4'), rough=0.42),
    'metal': mat('Metal', srgb('#c3c7cc'), rough=0.28, metal=1.0),
    'navy': mat('Navy', srgb('#1b2346'), rough=0.45),
    # the reference's bright blue parts are yellow here (the inside, the deck, the prize door); metal and plastic as they are
    'blue': mat('Inside yellow', srgb('#ffd84d'), rough=0.6, emit=srgb('#ffcf3a'), strength=0.45),
    'deck': mat('Deck yellow', srgb('#ffcc1f'), rough=0.35),
    'sign': mat('Sign light', srgb('#fff6dc'), rough=0.3, emit=srgb('#ffeaa8'), strength=4.0),
    'glass': mat('Glass', srgb('#ffffff'), rough=0.05, alpha=0.05),
    'yellow': mat('Smiley yellow', srgb('#ffbe1a'), rough=0.38),
    'ink': mat('Face black', srgb('#1c1c1c'), rough=0.4),
    'pink': mat('Blush pink', srgb('#ff7aa8'), rough=0.5),
    'red': mat('Tongue red', srgb('#ff4f6d'), rough=0.45),
    'white': mat('Eye white', srgb('#ffffff'), rough=0.3),
    'button': mat('Button grey', srgb('#9aa0a8'), rough=0.3, metal=0.6),
}


# ---------- helpers ----------
def activate(o):
    for x in bpy.context.selected_objects:
        x.select_set(False)
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def apply_mods(o):
    activate(o)
    for md in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=md.name)


def box(name, size, loc, material, bevel=0.0, segs=4, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    activate(o)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        md = o.modifiers.new('bevel', 'BEVEL')
        md.width = bevel
        md.segments = segs
        md.limit_method = 'ANGLE'
        apply_mods(o)
    if material:
        o.data.materials.append(material)
    return o


def cut(target, cutter):
    md = target.modifiers.new('cut', 'BOOLEAN')
    md.operation = 'DIFFERENCE'
    md.object = cutter
    md.solver = 'EXACT'
    apply_mods(target)
    bpy.data.objects.remove(cutter, do_unlink=True)


def cyl(name, r, h, loc, material, rot=(0, 0, 0), verts=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(material)
    bpy.ops.object.shade_smooth()
    return o


def ball(name, r, loc, material, scale=(1, 1, 1), segs=32):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=segs // 2, radius=r, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    activate(o)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(material)
    bpy.ops.object.shade_smooth()
    return o


def join(parts, name):
    activate(parts[0])
    for p in parts[1:]:
        p.select_set(True)
    bpy.ops.object.join()
    o = bpy.context.active_object
    o.name = name
    return o


def smooth_all(o):
    for p in o.data.polygons:
        p.use_smooth = True


# ---------- the cabinet ----------
W, D = 0.80, 0.72                       # body width and depth
BASE_H, DECK_Z, TOP_Z, SIGN_Z = 0.95, 1.03, 1.66, 1.88
FRONT = -D / 2

# lower body, with the prize door cut into its front
base = box('Base', (W, D, BASE_H), (0, 0, BASE_H / 2), M['body'], bevel=0.035)
door = box('door-cut', (0.44, 0.40, 0.36), (0, FRONT, 0.36), None, bevel=0.03)
cut(base, door)
door_in = box('Prize door inside', (0.42, 0.18, 0.34), (0, FRONT + 0.14, 0.36), M['blue'], bevel=0.02)
door_frame = box('Prize door frame', (0.47, 0.02, 0.39), (0, FRONT - 0.002, 0.36), M['metal'], bevel=0.012)
cut(door_frame, box('frame-hole', (0.42, 0.1, 0.34), (0, FRONT, 0.36), None, bevel=0.02))

# the control deck: a deep blue top on a metal rim, sticking out in front
deck = box('Deck', (W + 0.06, D * 0.5, 0.09), (0, FRONT + D * 0.17, DECK_Z - 0.035), M['metal'], bevel=0.025)
deck_top = box('Deck top', (W - 0.02, D * 0.46, 0.012), (0, FRONT + D * 0.17, DECK_Z + 0.012), M['deck'], bevel=0.005)
for i, x in enumerate((-0.27, -0.13)):
    cyl(f'Button {i + 1} ring', 0.042, 0.016, (x, FRONT - 0.03, DECK_Z + 0.022), M['metal'])
    cyl(f'Button {i + 1}', 0.032, 0.026, (x, FRONT - 0.03, DECK_Z + 0.03), M['button'])
cyl('Joystick base', 0.055, 0.018, (0.24, FRONT - 0.02, DECK_Z + 0.024), M['metal'])
cyl('Joystick stick', 0.009, 0.12, (0.24, FRONT - 0.02, DECK_Z + 0.09), M['metal'], verts=16)
ball('Joystick knob', 0.032, (0.24, FRONT - 0.02, DECK_Z + 0.16), M['ink'])

# upper body: a hollow box with a rounded window in front
UP_D = D * 0.86
up_front = -UP_D / 2
upper = box('Upper body', (W - 0.04, UP_D, TOP_Z - DECK_Z), (0, 0.02, (DECK_Z + TOP_Z) / 2), M['body'], bevel=0.03)
WIN_W, WIN_B, WIN_T = 0.60, DECK_Z + 0.07, TOP_Z - 0.07
cavity = box('cavity', (WIN_W, UP_D - 0.08, WIN_T - WIN_B), (0, 0.02 - 0.03, (WIN_B + WIN_T) / 2), None, bevel=0.05)
window = box('window', (WIN_W, 0.2, WIN_T - WIN_B), (0, up_front, (WIN_B + WIN_T) / 2), None, bevel=0.05)
cut(upper, cavity)
cut(upper, window)
# the blue inside: back wall, floor, ceiling, sides
IN_Y0, IN_Y1 = up_front + 0.04, 0.02 + (UP_D - 0.08) / 2 - 0.03
inside = [
    box('in-back', (WIN_W, 0.01, WIN_T - WIN_B), (0, IN_Y1 - 0.005, (WIN_B + WIN_T) / 2), M['blue']),
    box('in-floor', (WIN_W, IN_Y1 - IN_Y0, 0.01), (0, (IN_Y0 + IN_Y1) / 2, WIN_B + 0.005), M['blue']),
    box('in-top', (WIN_W, IN_Y1 - IN_Y0, 0.01), (0, (IN_Y0 + IN_Y1) / 2, WIN_T - 0.005), M['blue']),
    box('in-left', (0.01, IN_Y1 - IN_Y0, WIN_T - WIN_B), (-WIN_W / 2 + 0.005, (IN_Y0 + IN_Y1) / 2, (WIN_B + WIN_T) / 2), M['blue']),
    box('in-right', (0.01, IN_Y1 - IN_Y0, WIN_T - WIN_B), (WIN_W / 2 - 0.005, (IN_Y0 + IN_Y1) / 2, (WIN_B + WIN_T) / 2), M['blue']),
]
join(inside, 'Inside')
# a metal frame round the window and the glass in it
frame = box('Window frame', (WIN_W + 0.05, 0.02, WIN_T - WIN_B + 0.05), (0, up_front - 0.005, (WIN_B + WIN_T) / 2), M['metal'], bevel=0.04)
cut(frame, box('frame-cut', (WIN_W, 0.1, WIN_T - WIN_B), (0, up_front, (WIN_B + WIN_T) / 2), None, bevel=0.05))
glass = box('Glass', (WIN_W, 0.004, WIN_T - WIN_B), (0, up_front + 0.012, (WIN_B + WIN_T) / 2), M['glass'], bevel=0.05)

# dark side posts, from the deck up to the sign
for s in (-1, 1):
    box(f'Side post {"LR"[s > 0]}', (0.035, UP_D * 0.55, SIGN_Z + 0.14 - DECK_Z), (s * (W / 2 + 0.005), up_front + UP_D * 0.22, (DECK_Z + SIGN_Z + 0.14) / 2), M['navy'], bevel=0.016)

# the sign: a dark hood on top, SMILE lit in front (set in the site's Sticky face)
hood = box('Sign hood', (W + 0.02, UP_D * 0.75, SIGN_Z + 0.16 - TOP_Z), (0, up_front + UP_D * 0.3, (TOP_Z + SIGN_Z + 0.16) / 2), M['navy'], bevel=0.035)
panel = box('Sign panel', (W - 0.06, 0.012, 0.17), (0, up_front - 0.04, (TOP_Z + SIGN_Z + 0.16) / 2), M['navy'], bevel=0.02)
panel.data.materials[0] = mat('Sign panel', srgb('#141c3c'), rough=0.3, emit=srgb('#14205a'), strength=0.6)
bpy.ops.object.text_add(location=(0, up_front - 0.05, (TOP_Z + SIGN_Z + 0.16) / 2))
txt = bpy.context.active_object
txt.name = 'SMILE'
txt.data.body = 'SMILE'
if os.path.exists(FONT):
    txt.data.font = bpy.data.fonts.load(FONT)
txt.data.align_x = 'CENTER'
txt.data.align_y = 'CENTER'
txt.data.size = 0.13
txt.data.extrude = 0.006
txt.rotation_euler = (math.radians(90), 0, 0)
txt.data.materials.append(M['sign'])
activate(txt)
bpy.ops.object.convert(target='MESH')
# the face's letters overlap themselves: merge the doubles and turn every face outwards
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=0.0004)
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode='OBJECT')
txt.data.materials[0].use_backface_culling = False

# ---------- the claw, on a rail under the ceiling ----------
RAIL_Z = WIN_T - 0.03
box('Claw rail', (WIN_W - 0.04, 0.02, 0.016), (0, IN_Y0 + 0.12, RAIL_Z), M['metal'], bevel=0.004)
CX, CY = -0.15, IN_Y0 + 0.12
box('Claw carriage', (0.07, 0.05, 0.03), (CX, CY, RAIL_Z - 0.02), M['metal'], bevel=0.008)
HUB_Z = RAIL_Z - 0.12
cyl('Claw cable', 0.004, RAIL_Z - HUB_Z, (CX, CY, (RAIL_Z + HUB_Z) / 2), M['ink'], verts=12)
hub = cyl('Claw hub', 0.04, 0.05, (CX, CY, HUB_Z), M['metal'])
prongs = [hub]
for k in range(3):
    a = math.radians(90 + k * 120)
    ux, uy = math.cos(a), math.sin(a)
    # out and down, then hooking back in under the ball
    p1 = box(f'prong{k}a', (0.016, 0.012, 0.075), (CX + ux * 0.05, CY + uy * 0.05, HUB_Z - 0.045), M['metal'], bevel=0.004)
    p1.rotation_euler = (math.radians(-28) * uy * -1, math.radians(28) * ux, 0)
    p2 = box(f'prong{k}b', (0.016, 0.012, 0.07), (CX + ux * 0.07, CY + uy * 0.07, HUB_Z - 0.11), M['metal'], bevel=0.004)
    p2.rotation_euler = (math.radians(22) * uy * -1, math.radians(-22) * ux, 0)
    prongs += [p1, p2]
for p in prongs:
    activate(p)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
join(prongs, 'Claw')


# ---------- the smiley balls ----------
R = 0.072


def mouth(r, cx, cy, cz, kind, mat_):
    """an arc on the front of a ball: 'smile' (lower half of a ring) or 'sad' (upper half)"""
    bpy.ops.mesh.primitive_torus_add(major_radius=r * 0.36, minor_radius=r * 0.045, major_segments=40, minor_segments=8,
                                     location=(0, 0, 0), rotation=(math.radians(90), 0, 0))
    o = bpy.context.active_object
    activate(o)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    gone = [v for v in bm.verts if (v.co.z > r * 0.02 if kind == 'smile' else v.co.z < -r * 0.02)]
    bmesh.ops.delete(bm, geom=gone, context='VERTS')
    bm.to_mesh(o.data)
    bm.free()
    o.location = (cx, cy - r * 0.93, cz + (-r * 0.12 if kind == 'smile' else -r * 0.42))
    o.data.materials.append(mat_)
    return o


def face(name, c, kind, rot_z=0.0):
    """a yellow ball with a face on its front (-Y); rot_z turns it a little left or right"""
    x, y, z = c
    parts = [ball(name, R, c, M['yellow'], segs=48)]
    eye_y = y - R * 0.9
    if kind == 'cool':      # sunglasses
        for s in (-1, 1):
            parts.append(box(f'{name}-lens', (R * 0.42, R * 0.12, R * 0.3), (x + s * R * 0.3, eye_y - R * 0.05, z + R * 0.18), M['ink'], bevel=R * 0.1))
        parts.append(box(f'{name}-bridge', (R * 0.3, R * 0.06, R * 0.05), (x, eye_y - R * 0.06, z + R * 0.26), M['ink']))
        parts.append(mouth(R, x, y, z, 'smile', M['ink']))
    elif kind == 'wink':    # one eye shut, tongue out, blush
        parts.append(ball(f'{name}-eye', R * 0.11, (x - R * 0.3, eye_y, z + R * 0.22), M['ink'], scale=(1, 0.5, 1.35)))
        parts.append(box(f'{name}-shut', (R * 0.26, R * 0.05, R * 0.05), (x + R * 0.3, eye_y - R * 0.01, z + R * 0.22), M['ink'], bevel=R * 0.02))
        parts.append(mouth(R, x, y, z, 'smile', M['ink']))
        parts.append(ball(f'{name}-tongue', R * 0.15, (x + R * 0.08, eye_y - R * 0.04, z - R * 0.42), M['red'], scale=(1, 0.5, 1.2)))
        for s in (-1, 1):
            parts.append(ball(f'{name}-blush', R * 0.14, (x + s * R * 0.55, eye_y + R * 0.2, z - R * 0.02), M['pink'], scale=(1.2, 0.3, 0.7)))
    elif kind == 'calm':    # eyes closed, a small smile, blush
        for s in (-1, 1):
            parts.append(box(f'{name}-lid', (R * 0.24, R * 0.05, R * 0.05), (x + s * R * 0.3, eye_y - R * 0.01, z + R * 0.2), M['ink'], bevel=R * 0.02))
            parts.append(ball(f'{name}-blush', R * 0.13, (x + s * R * 0.55, eye_y + R * 0.2, z - R * 0.04), M['pink'], scale=(1.2, 0.3, 0.7)))
        parts.append(mouth(R, x, y, z, 'smile', M['ink']))
    else:                   # 'smile' or 'sad'
        for s in (-1, 1):
            parts.append(ball(f'{name}-eye', R * 0.11, (x + s * R * 0.3, eye_y, z + R * 0.22), M['ink'], scale=(1, 0.5, 1.35)))
        parts.append(mouth(R, x, y, z, 'smile' if kind == 'smile' else 'sad', M['ink']))
        if kind == 'grin':
            pass
    o = join(parts, name)
    # turn the whole ball about its own centre, so the faces do not all look straight ahead
    activate(o)
    bpy.context.scene.cursor.location = c
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    o.rotation_euler = (0, 0, rot_z)
    return o


FLOOR = WIN_B + 0.01 + R
mid_y = (IN_Y0 + IN_Y1) / 2
pile = [
    ('Ball smile', (-0.17, mid_y - 0.02, FLOOR), 'smile', 0.15),
    ('Ball wink', (-0.03, mid_y - 0.05, FLOOR), 'wink', -0.1),
    ('Ball calm', (0.11, mid_y - 0.03, FLOOR), 'calm', -0.25),
    ('Ball sad', (0.22, mid_y + 0.06, FLOOR), 'sad', -0.35),
    ('Ball back 1', (-0.08, mid_y + 0.09, FLOOR), 'smile', 0.3),
    ('Ball back 2', (0.06, mid_y + 0.1, FLOOR), 'calm', 0.0),
    ('Ball top 1', (0.04, mid_y + 0.02, FLOOR + R * 1.55), 'sad', 0.2),
    ('Ball top 2', (0.17, mid_y + 0.0, FLOOR + R * 1.5), 'calm', -0.4),
    ('Ball top 3', (-0.1, mid_y + 0.03, FLOOR + R * 1.5), 'smile', 0.25),
]
for name, c, kind, rz in pile:
    face(name, c, kind, rz)
# the one in the claw, with sunglasses
face('Ball cool', (CX, CY - 0.005, HUB_Z - 0.11), 'cool', 0.1)

# everything (bar the floor) under one parent, so the web page can find the machine
root = bpy.data.objects.new('ClawMachine', None)
scene.collection.objects.link(root)
for o in list(scene.objects):
    if o is not root and o.parent is None:
        o.parent = root

# ---------- export ----------
os.makedirs(os.path.dirname(GLB), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', export_apply=True, export_yup=True, export_lights=False, export_cameras=False)

# ---------- a quick look: white floor, soft light, a camera in front ----------
bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, 0))
floor = bpy.context.active_object
floor.name = 'Floor (preview only)'
floor.data.materials.append(mat('Floor white', (1, 1, 1), rough=0.9))
bpy.ops.object.light_add(type='AREA', location=(-1.6, -2.2, 3.2))
key = bpy.context.active_object
key.data.energy = 260
key.data.size = 3
key.rotation_euler = (math.radians(50), 0, math.radians(-35))
bpy.ops.object.light_add(type='AREA', location=(2.2, -1.5, 2.2))
fill = bpy.context.active_object
fill.data.energy = 90
fill.data.size = 3
fill.rotation_euler = (math.radians(60), 0, math.radians(55))
# like the reference, the box itself is lit from inside: a warm light under its ceiling
bpy.ops.object.light_add(type='POINT', location=(0, mid_y - 0.05, WIN_T - 0.08))
inner = bpy.context.active_object
inner.data.energy = 3
inner.data.color = (1.0, 0.92, 0.7)
inner.data.shadow_soft_size = 0.2
world = bpy.data.worlds.new('White')
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (1, 1, 1, 1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.6
scene.world = world
bpy.ops.object.camera_add(location=(0.9, -3.3, 1.55), rotation=(math.radians(88), 0, math.radians(15)))
cam = bpy.context.active_object
cam.data.lens = 50
scene.camera = cam
scene.render.engine = 'BLENDER_EEVEE'
scene.eevee.use_soft_shadows = True
scene.eevee.use_gtao = True
scene.eevee.use_bloom = True
scene.render.resolution_x, scene.render.resolution_y = 900, 1200
scene.render.filepath = PREVIEW
scene.view_settings.view_transform = 'Filmic'
try:
    bpy.ops.render.render(write_still=True)
except Exception as e:
    print('preview render failed:', e)

bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print('WROTE', GLB, BLEND)
