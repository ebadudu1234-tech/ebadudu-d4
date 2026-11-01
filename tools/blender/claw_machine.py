# The PLAY AREA claw machine, modelled in Blender from code.
# The body follows the upright "SMILEY" claw machine reference: a straight, square body with rounded upright
# edges; the head follows an arcade cabinet: navy side panels with a yellow edge strip that frame a
# marquee box tipping down to the viewer, its black-glass sign showing SMILE; a white ledge over a small frosted display shelf; the big
# window with a two-line chrome edge; a white chin leaning out to a flat yellow control desk wrapped in
# a worn steel band; the lower body with the prize door (left of centre, under the chute) and a small
# chrome coin plate (right). Our colours: white body, navy hood, yellow where the reference is blue
# (the desk top, the button caps, the joystick knob, the box inside, the prize door inside).
# Only the navy hood, the desk's steel band and the prize door's steel frame show wear; the body is
# clean satin paint.
#
# Run:  "E:\Blender\blender.exe" -b --factory-startup --python tools/blender/claw_machine.py
#       (--factory-startup leaves the installed add-ons out; some of them fail without a screen)
# It writes  tools/blender/claw-machine.blend   (to open and keep modelling in Blender)
#            assets/3d/claw-machine.glb          (what play.html shows, with three.js; lights included)
#            assets/3d/floor-shadow.png          (the machine's soft shadow on the floor, baked)
#            tools/blender/claw-machine-preview.png (a straight-on render to set beside the reference)
#
# Units are metres, Z up, the front of the machine faces -Y (Blender's front view). Body width W = 0.80.
# Names the page relies on: Claw carriage, Claw cable, Claw hub, Claw pivot 0-2 (each holding a
# prong), Claw rail, Ball cool (the ball the claw takes), Chute (over the hole the ball drops through),
# Prize spot (inside the chute, where the page slows a falling ball as a padded chute would), Coin
# target (the coin slot), Sign anchor, SMILE, In … (the box's walls), Chute wall …, Chute guard …,
# Door … (the prize door's walls) and Door curve (custom properties "curve" and "width"), Glass,
# Joystick pivot, Button cap / Slot glow (materials the page lights), Shelf cover, Key light,
# Fill light, Rim light (three-point lighting), Inner light (the box's own lamp).
import bpy, bmesh, gzip, math, os, re
import numpy as np
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(os.path.dirname(HERE))
GLB = os.path.join(SITE, 'assets', '3d', 'claw-machine.glb')
HDRI = os.path.join(SITE, 'assets', '3d', 'studio.exr')
BLEND = os.path.join(HERE, 'claw-machine.blend')
PREVIEW = os.path.join(HERE, 'claw-machine-preview.png')

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
rng = np.random.default_rng(7)


# ---------- textures, made here as numbers and saved as PNG (the glTF exporter only carries image files) ----------
TEX_DIR = os.path.join(HERE, 'textures')


def save_image(name, px, color=False):
    """px: rows from the bottom, (h, w, 4) in 0..1. color=True: sRGB colour; else data (Non-Color)"""
    h, w = px.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=True)
    img.pixels.foreach_set(np.ascontiguousarray(np.clip(px, 0, 1), dtype=np.float32).ravel())
    os.makedirs(TEX_DIR, exist_ok=True)
    path = os.path.join(TEX_DIR, f'{name}.png')
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)
    img = bpy.data.images.load(path)
    img.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
    return img


def rgba(rgb):
    h, w = rgb.shape[:2]
    return np.concatenate([rgb, np.ones((h, w, 1))], axis=-1)


def mr_pack(rough, metal):
    """the glTF way: roughness in green, metalness in blue"""
    px = np.ones(rough.shape + (4,))
    px[..., 1] = rough
    px[..., 2] = metal
    return px


def gblur(a, sy, sx=None):
    """a gaussian blur that wraps round (so a texture still tiles)"""
    sx = sy if sx is None else sx
    h, w = a.shape
    fy = np.fft.fftfreq(h)[:, None]
    fx = np.fft.fftfreq(w)[None, :]
    k = np.exp(-2 * np.pi ** 2 * ((sy * fy) ** 2 + (sx * fx) ** 2))
    return np.real(np.fft.ifft2(np.fft.fft2(a) * k))


def noise(size, sy, sx=None):
    n = gblur(rng.normal(0, 1, (size, size)), sy, sx)
    return n / (n.std() + 1e-9)


def scratches(size, n, lmin, lmax):
    """a mask of thin, mostly short lines at all angles"""
    m = np.zeros((size, size))
    for _ in range(n):
        x, y = rng.uniform(0, size, 2)
        a = rng.uniform(0, math.pi)
        ln = rng.uniform(lmin, lmax)
        d = rng.uniform(0.35, 1.0)
        t = np.linspace(0, ln, int(ln * 2) + 2)
        i = (y + np.sin(a) * t).astype(int) % size
        j = (x + np.cos(a) * t).astype(int) % size
        m[i, j] = np.maximum(m[i, j], d)
    return m


def hexc(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def srgb(h):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in hexc(h))


# brushed stainless steel (the sign's thin edge): only a faint brushing
st = noise(512, 0.6, 40)
STEEL_MR = save_image('brushed-steel', mr_pack(0.28 + st * 0.01, 1.0))

# worn steel (the desk's band, the prize door's frame): brushed, fine scratches, dull smudges where
# hands have been
S = 1024
brush = noise(S, 0.8, 60)
smudge = np.clip(noise(S, 70) - 0.9, 0, None)   # a few broad, soft dull patches (no tiling: nothing repeats)
smudge = np.clip(smudge / (smudge.max() + 1e-9) * 1.6, 0, 1)
scr = scratches(S, 150, 5, 50)
WORN_MR = save_image('worn-steel', mr_pack(0.33 + brush * 0.005 + smudge * 0.04 - scr * 0.025, 1.0))
col = hexc('#cfd3d8')[None, None, :] * (1 - smudge[..., None] * 0.035) + scr[..., None] * 0.012
WORN_COL = save_image('worn-steel-color', rgba(col), color=True)

# the box inside and the prize door inside: warm white at the top left, deepening to gold down and to
# the right, darkest at the bottom right (u: left → right, v: bottom → top)
g = 256
u = np.linspace(0, 1, g)[None, :, None]
v = np.linspace(0, 1, g)[:, None, None]
ss = lambda t: t * t * (3 - 2 * t)
TL, TR, BL, BR = hexc('#FFF6D2'), hexc('#FFC93C'), hexc('#FFC93C'), hexc('#F0A800')
top = TL * (1 - ss(u)) + TR * ss(u)
bot = BL * (1 - ss(u)) + BR * ss(u)
GRAD = save_image('inside-gradient', rgba(bot * (1 - ss(v)) + top * ss(v)), color=True)


# ---------- materials ----------
def mat(name, color, rough=0.5, metal=0.0, emit=None, strength=0.0, alpha=1.0, coat=0.0, coat_rough=0.08,
        mr=None, tex=None, emit_tex=False, tile=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if coat:
        b.inputs['Clearcoat'].default_value = coat
        b.inputs['Clearcoat Roughness'].default_value = coat_rough
    if emit:
        b.inputs['Emission'].default_value = (*emit, 1)
    if emit or emit_tex:
        b.inputs['Emission Strength'].default_value = strength
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        m.blend_method = 'BLEND'
        m.shadow_method = 'NONE'
    vec = None
    if mr or tex:   # the object's first UV map, repeated `tile` times (glTF keeps it as a texture transform)
        uvn = nt.nodes.new('ShaderNodeUVMap')
        uvn.uv_map = 'UVMap'
        vec = uvn.outputs['UV']
        if tile != 1.0:
            mp = nt.nodes.new('ShaderNodeMapping')
            mp.inputs['Scale'].default_value = (tile, tile, 1)
            nt.links.new(vec, mp.inputs['Vector'])
            vec = mp.outputs['Vector']
    if tex:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = tex
        nt.links.new(vec, t.inputs['Vector'])
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        if emit_tex:
            nt.links.new(t.outputs['Color'], b.inputs['Emission'])
    if mr:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = mr
        nt.links.new(vec, t.inputs['Vector'])
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(t.outputs['Color'], sep.inputs['Color'])
        nt.links.new(sep.outputs['Green'], b.inputs['Roughness'])
        nt.links.new(sep.outputs['Blue'], b.inputs['Metallic'])
    return m


BALL = dict(rough=0.22, coat=1.0, coat_rough=0.05)
M = {
    # clean satin paint: no noise, no scratches
    'body': mat('White satin paint', srgb('#F2F2EE'), rough=0.38, metal=0.05, coat=0.3),
    # glossy navy paint; its wear (stains, scratches, chips on the edges) is added after the edge bake below
    'navy': mat('Navy paint', srgb('#1B2140'), rough=0.32, metal=0.15, coat=0.6),
    'steel': mat('Stainless steel', srgb('#d3d6da'), metal=1.0, mr=STEEL_MR, tile=2.0),
    'worn': mat('Worn steel', srgb('#cfd3d8'), metal=1.0, mr=WORN_MR, tex=WORN_COL),
    'chrome': mat('Chrome', srgb('#e9ebee'), rough=0.2, metal=1.0),
    'rail': mat('Rail chrome', srgb('#f1e4b8'), rough=0.3, metal=1.0),
    'screen': mat('Sign screen', srgb('#0B0D14'), rough=0.1, coat=1.0, coat_rough=0.03),
    'sign': mat('Sign light', srgb('#fff6dc'), emit=srgb('#ffeaa8'), strength=4.0),
    'blue': mat('Inside yellow', (1, 1, 1), rough=0.7, tex=GRAD, emit_tex=True, strength=0.25),
    'exit': mat('Exit glow', (1, 1, 1), rough=0.7, tex=GRAD, emit_tex=True, strength=0.18),
    'deck': mat('Deck yellow', srgb('#FFD21F'), rough=0.28, coat=0.6),
    'cap': mat('Button cap', srgb('#FFD21F'), rough=0.24, coat=0.8, emit=srgb('#FFC83D'), strength=0.0),
    'knob': mat('Joystick ball', srgb('#FFD21F'), rough=0.22, coat=1.0, coat_rough=0.04),
    'slot': mat('Slot glow', srgb('#FFD21F'), rough=0.4, emit=srgb('#FFC83D'), strength=0.0),
    'dark': mat('Slot dark', srgb('#0e0e10'), rough=0.6),
    'glass': mat('Glass', srgb('#ffffff'), rough=0.04, alpha=0.05),
    'guard': mat('Clear acrylic', srgb('#f2f6f8'), rough=0.05, alpha=0.12),
    'shaft': mat('Chute dark', srgb('#3a2c00'), rough=0.8),
    'shelf': mat('Shelf dark', srgb('#2A2620'), rough=0.7),
    'cover': mat('Frosted cover', srgb('#E8E4DA'), rough=0.5, alpha=0.42),
    'carriage': mat('Carriage white', srgb('#F2F2EE'), rough=0.35, coat=0.3),
    'cable': mat('Cable', srgb('#2b2b2e'), rough=0.4, metal=0.6),
    'yellow': mat('Smiley yellow', srgb('#FFC21A'), **BALL),
    'orange': mat('Warm orange', srgb('#FF9A2E'), **BALL),
    'redor': mat('Red orange', srgb('#EE5A3A'), **BALL),
    'ink': mat('Face brown', srgb('#3A1A0E'), rough=0.35),
    'lens': mat('Sunglasses', srgb('#121214'), rough=0.08, coat=1.0, coat_rough=0.03),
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


def bevel(o, w, segs=4):
    md = o.modifiers.new('bevel', 'BEVEL')
    md.width = w
    md.segments = segs
    md.limit_method = 'ANGLE'
    apply_mods(o)


def box(name, size, loc, material, bevel_w=0.0, segs=4, rot=(0, 0, 0)):
    """a box; with `rot` it is turned (about its own centre) and the turn is kept on the object"""
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    activate(o)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel_w:
        bevel(o, bevel_w, segs)
    o.rotation_euler = rot
    if material:
        o.data.materials.append(material)
    return o


def span(name, x, y, z, material, **kw):
    """a box from its extents: x, y, z are (min, max) pairs"""
    return box(name, (x[1] - x[0], y[1] - y[0], z[1] - z[0]), ((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2), material, **kw)


def beam(name, a, b, w, d, material, segs=4):
    """a bar from point a to point b: w across (horizontal), d thick"""
    a, b = Vector(a), Vector(b)
    o = box(name, (w, d, (b - a).length), (a + b) / 2, material, bevel_w=min(w, d) * 0.3, segs=segs)
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = (b - a).to_track_quat('Z', 'Y')
    activate(o)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    return o


def cut(target, cutter):
    md = target.modifiers.new('cut', 'BOOLEAN')
    md.operation = 'DIFFERENCE'
    md.object = cutter
    md.solver = 'EXACT'
    apply_mods(target)
    bpy.data.objects.remove(cutter, do_unlink=True)


def cyl(name, r, h, loc, material, rot=(0, 0, 0), verts=48, smooth=True):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=h, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(material)
    if smooth:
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


def empty(name, loc, rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    o.location = loc
    o.rotation_euler = rot
    o.empty_display_size = 0.05
    scene.collection.objects.link(o)
    return o


def parent_keep(child, parent):
    child.parent = parent
    child.matrix_parent_inverse = parent.matrix_world.inverted()


def extrude(name, pts, axis, a0, a1, material, bevel_w=0.0, segs=5):
    """a solid from a 2D outline pushed along `axis` from a0 to a1. The outline's two coordinates are the
    other two axes in order: along x → (y, z), along y → (x, z), along z → (x, y)"""
    put = {'x': lambda p, a: (a, p[0], p[1]), 'y': lambda p, a: (p[0], a, p[1]), 'z': lambda p, a: (p[0], p[1], a)}[axis]
    bm = bmesh.new()
    a = [bm.verts.new(put(p, a0)) for p in pts]
    b = [bm.verts.new(put(p, a1)) for p in pts]
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    activate(o)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.02)
    bpy.ops.object.mode_set(mode='OBJECT')
    if bevel_w:
        bevel(o, bevel_w, segs)
    if material:
        o.data.materials.append(material)
    return o


def prism(name, pts, x0, x1, material, bevel_w=0.0):
    """a solid from a side profile (y, z points), between x0 and x1"""
    return extrude(name, pts, 'x', x0, x1, material, bevel_w)


def rrect(w, h, r, n=8, cx=0.0, cy=0.0, radii=None):
    """a rounded rectangle (counter-clockwise); radii: (top right, top left, bottom left, bottom right)"""
    radii = radii or (r, r, r, r)
    pts = []
    for (sx, sy, a0), rr in zip(((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)), radii):
        ox, oy = cx + sx * (w / 2 - rr), cy + sy * (h / 2 - rr)
        for i in range(n + 1):
            t = math.radians(a0 + 90 * i / n)
            pts.append((ox + rr * math.cos(t), oy + rr * math.sin(t)))
    return pts


def ring(name, w, h, r, width, cx, cz, y0, y1, material):
    """a rounded-rectangle frame, `width` wide, round an opening w × h (in the x-z plane)"""
    o = extrude(name, rrect(w + 2 * width, h + 2 * width, r + width, cx=cx, cy=cz), 'y', y0, y1, material, bevel_w=min(width * 0.3, 0.003), segs=3)
    cut(o, extrude(name + '-hole', rrect(w, h, r, cx=cx, cy=cz), 'y', y0 - 0.05, y1 + 0.05, None))
    return o


def world_uv(o, x0, x1, z0, z1):
    """texture coordinates from where the faces are: u left → right, v bottom → top (the warm gradient
    then runs the same way over every wall of a box)"""
    bpy.context.view_layer.update()
    me = o.data
    if not me.uv_layers:
        me.uv_layers.new(name='UVMap')
    uv = me.uv_layers[0]
    mw = o.matrix_world
    for poly in me.polygons:
        for li in poly.loop_indices:
            co = mw @ me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = ((co.x - x0) / (x1 - x0), (co.z - z0) / (z1 - z0))
    o['uv_ready'] = 1   # the AO bake then goes to a second UV map and leaves this one
    return o


# ---------- the body: one upright box, square, its upright edges rounded ----------
W, D = 0.80, 0.62
FRONT = -D / 2                       # the body's front face (y)
BODY_T = 1.60                        # the body's top; the hood sits on it, up to 1.80
body = extrude('Body', rrect(W, D, 0.025, n=6), 'z', 0.0, BODY_T, M['body'], bevel_w=0.008)
# the lower body: as wide as the control desk and flush with its front, from the floor up to under the
# desk (so the desk does not jut out on its own); the prize door and the coin plate sit on its front.
# Above the desk the body stays as it is
DESK_T, DESK_H = 0.82, 0.07
DESK_B = DESK_T - DESK_H
CHIN_Y = FRONT - 0.06                # where the chin meets the desk
FIL = 0.03
DESK_W, DESK_Y0, DESK_Y1 = 0.89, CHIN_Y - FIL - 0.115, FRONT + 0.01
LF = DESK_Y0                         # the lower body's front face (y)
cut(body, span('body-foot', (-0.6, 0.6), (-0.6, 0.6), (-0.1, DESK_B + 0.002), None))
base = extrude('Base', rrect(DESK_W, -FRONT - LF, 0.03, cy=(LF - FRONT) / 2), 'z', 0.0, DESK_B + 0.004, M['body'], bevel_w=0.008)

# the window and the box behind it
WIN_W, WIN_H, WIN_R = 0.61, 0.53, 0.06
WIN_B = 0.945
WIN_Z = WIN_B + WIN_H / 2
IN_X, IN_Y0, IN_Y1, IN_B, IN_T = 0.31, -0.27, 0.19, 0.965, 1.50
cut(body, extrude('window-cut', rrect(WIN_W, WIN_H, WIN_R, cy=WIN_Z), 'y', FRONT - 0.05, IN_Y0 + 0.02, None))
cut(body, box('cavity', (IN_X * 2, IN_Y1 - IN_Y0, IN_T - IN_B), (0, (IN_Y0 + IN_Y1) / 2, (IN_B + IN_T) / 2), None, bevel_w=0.02))

# the prize door: left of the middle, right under the chute, its top 5 cm under the desk
# (the door's back stays under the chute; its opening is on the lower body's front, LF)
DOOR_X, DOOR_W, DOOR_B, DOOR_T, DOOR_D = -0.12, 0.40, 0.41, 0.70, 0.26
back_y = FRONT + DOOR_D
cut(base, extrude('door-cut', rrect(DOOR_W + 0.004, DOOR_T - DOOR_B + 0.004, 0.042, cx=DOOR_X, cy=(DOOR_B + DOOR_T) / 2), 'y', LF - 0.05, LF + 0.03, None))
# (cut half a wall bigger all round than the hollow: the cut's faces then lie inside the door's thick walls,
# never on their visible faces, so nothing flickers)
cut(base, span('hollow-cut', (DOOR_X - DOOR_W / 2 - 0.015, DOOR_X + DOOR_W / 2 + 0.015), (LF + 0.02, back_y + 0.015), (DOOR_B - 0.015, DOOR_T + 0.015), None))

# the chute: a hole at the front left of the box floor and a dark shaft that runs straight down into
# the prize door's hollow (the ball falls from the claw into the hole, down the shaft, into the door)
CH_S = 0.21
CH_X, CH_Y = -0.19, back_y - CH_S / 2         # the shaft's back wall in line with the door's back
HX0, HX1, HY0, HY1 = CH_X - CH_S / 2, CH_X + CH_S / 2, CH_Y - CH_S / 2, CH_Y + CH_S / 2
cut(base, span('shaft-cut-base', (HX0, HX1), (HY0, HY1), (DOOR_T - 0.01, DESK_B + 0.02), None))   # through the lower body's top too
cut(body, span('shaft-cut', (HX0, HX1), (HY0, HY1), (DOOR_T - 0.01, IN_B + 0.02), None))

# the display shelf under the ledge: a slot of a window, a shallow dark space behind it
SH_W, SH_B, SH_T = 0.70, 1.505, 1.57
cut(body, span('shelf-cut', (-SH_W / 2, SH_W / 2), (FRONT - 0.05, FRONT + 0.03), (SH_B, SH_T), None))
cut(body, span('shelf-space', (-SH_W / 2, SH_W / 2), (FRONT + 0.005, FRONT + 0.105), (IN_T, 1.59), None))

# the coin slot: one upright slit, through a small chrome plate and into a pocket in the body
CP_X, CP_Z = 0.22, 0.555
SLOT_Z, SLOT_H, SLOT_W = 0.565, 0.07, 0.009
cut(base, span('slot-pocket', (CP_X - 0.007, CP_X + 0.007), (LF - 0.05, LF + 0.09), (SLOT_Z - 0.04, SLOT_Z + 0.04), None))

# ---------- the box's walls: every wall its own piece (named "In …"), the page makes colliders of them ----------
def inside(o):
    return world_uv(o, -IN_X, IN_X, IN_B, IN_T)


Y_MID = (IN_Y0 + IN_Y1) / 2
FZ = (IN_B, IN_B + 0.01)
inside(span('In floor right', (HX1, IN_X), (IN_Y0, IN_Y1), FZ, M['blue']))
inside(span('In floor front', (-IN_X, HX1), (IN_Y0, HY0), FZ, M['blue']))
inside(span('In floor back', (-IN_X, HX1), (HY1, IN_Y1), FZ, M['blue']))
inside(span('In floor left', (-IN_X, HX0), (HY0, HY1), FZ, M['blue']))
inside(span('In back', (-IN_X, IN_X), (IN_Y1 - 0.01, IN_Y1), (IN_B, IN_T), M['blue']))
inside(span('In top', (-IN_X, IN_X), (IN_Y0, IN_Y1), (IN_T - 0.01, IN_T), M['blue']))
inside(span('In left', (-IN_X, -IN_X + 0.01), (IN_Y0, IN_Y1), (IN_B, IN_T), M['blue']))
inside(span('In right', (IN_X - 0.01, IN_X), (IN_Y0, IN_Y1), (IN_B, IN_T), M['blue']))

# the chute's four dark walls, from the box floor down to the prize door's ceiling
for i, (x, y) in enumerate((((HX0, HX0 + 0.01), (HY0, HY1)), ((HX1 - 0.01, HX1), (HY0, HY1)),
                            ((HX0, HX1), (HY0, HY0 + 0.01)), ((HX0, HX1), (HY1 - 0.01, HY1)))):
    span(f'Chute wall {i + 1}', x, y, (DOOR_T + 0.03, IN_B), M['shaft'])
rim = span('Chute rim', (HX0 - 0.008, HX1 + 0.008), (HY0 - 0.008, HY1 + 0.008), (IN_B + 0.01, IN_B + 0.016), M['chrome'], bevel_w=0.002)
cut(rim, span('rim-hole', (HX0, HX1), (HY0, HY1), (IN_B, IN_B + 0.1), None))
empty('Chute', (CH_X, CH_Y, IN_B))
# a falling ball is slowed here, out of sight (the page does it: a padded chute)
empty('Prize spot', (CH_X, CH_Y, 0.80))
# thin, clear guards on the hole's two open sides (the left wall and the glass close the others)
GUARD_H = 0.07
span('Chute guard 1', (HX1, HX1 + 0.004), (HY0, HY1 + 0.004), (IN_B + 0.01, IN_B + 0.01 + GUARD_H), M['guard'], bevel_w=0.0012)
span('Chute guard 2', (HX0, HX1 + 0.004), (HY1, HY1 + 0.004), (IN_B + 0.01, IN_B + 0.01 + GUARD_H), M['guard'], bevel_w=0.0012)

# ---------- the window's edge: two thin chrome lines, and the glass ----------
ring('Window rim inner', WIN_W, WIN_H, WIN_R, 0.003, 0, WIN_Z, FRONT - 0.003, FRONT + 0.012, M['chrome'])
ring('Window rim outer', WIN_W + 0.014, WIN_H + 0.014, WIN_R + 0.007, 0.008, 0, WIN_Z, FRONT - 0.004, FRONT + 0.002, M['chrome'])
extrude('Glass', rrect(WIN_W - 0.002, WIN_H - 0.002, WIN_R - 0.001, cy=WIN_Z), 'y', FRONT + 0.016, FRONT + 0.02, M['glass'])

# ---------- the navy head, as an arcade cabinet's: two side panels and a marquee box ----------
# The side panels stand outside the body (a 6 mm shadow gap), from the window's bottom edge up; at the
# top they step forward and frame the marquee, which juts out over the ledge and tips down to the
# viewer. A yellow edge strip runs round each panel, like an arcade's T-moulding.
def offset(pts, d):
    """a polygon (2D points) grown outwards by d (mitred corners, kept from spiking)"""
    n = len(pts)
    area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
    s = 1 if area > 0 else -1
    out = []
    for i in range(n):
        a, p, b = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % n])
        e1, e2 = (p - a).normalized(), (b - p).normalized()
        n1, n2 = Vector((e1.y, -e1.x)) * s, Vector((e2.y, -e2.x)) * s
        m = n1 + n2
        m = m.normalized() if m.length > 1e-6 else n1
        k = min(2.5, 1 / max(0.2, m.dot(n1)))
        q = p + m * d * k
        out.append((q.x, q.y))
    return out


LEG, GAP = 0.045, 0.006
HX = W / 2 + GAP + LEG
HEAD_B, HEAD_T = BODY_T, 1.81                       # the marquee box, between the panels
MQ0, MQ1 = (FRONT - 0.065, HEAD_B + 0.02), (FRONT - 0.10, HEAD_T)   # its face: bottom and top edge (y, z)
a_mq = math.atan2(MQ0[0] - MQ1[0], MQ1[1] - MQ0[1])               # the face tips down to the viewer (about 10°)
n_mq = Vector((0, -math.cos(a_mq), -math.sin(a_mq)))              # out of the face
head = prism('Hood', [(-FRONT + 0.005, HEAD_B), (-FRONT + 0.005, HEAD_T), (MQ1[0], HEAD_T), MQ0, (MQ0[0], HEAD_B)], -W / 2 - GAP, W / 2 + GAP, M['navy'], bevel_w=0.01)
# a side panel's outline (y, z): the back, the top (2 cm above the marquee box), the front stepping
# forward past the marquee, back under its overhang, and down along the window
PANEL = [(-FRONT + 0.005, WIN_B), (-FRONT + 0.005, 1.80)]
PANEL += [(-FRONT + 0.005 - 0.03 + 0.03 * math.cos(t), 1.80 + 0.03 * math.sin(t)) for t in (math.radians(90 * i / 6) for i in range(1, 7))]
PANEL += [(MQ1[0] - 0.02, HEAD_T + 0.02), (MQ0[0] - 0.02, HEAD_B), (FRONT - 0.02, HEAD_B - 0.045), (FRONT - 0.02, WIN_B)]
panels, trims = [], []
for s in (-1, 1):
    x0, x1 = sorted((s * (W / 2 + GAP), s * HX))
    panels.append(prism(f'Hood panel {"LR"[s > 0]}', PANEL, x0, x1, M['navy'], bevel_w=0.01))
    xm = (x0 + x1) / 2
    trims.append(prism(f'Panel trim {"LR"[s > 0]}', offset(PANEL, 0.004), xm - 0.007, xm + 0.007, M['deck']))
hood = join([head] + panels, 'Hood')
join(trims, 'Panel trim')
# the sign: black glass set 1 cm into the marquee's face, a thin steel edge round it
SG_W, SG_H = 0.71, 0.12
mq = Vector((0, (MQ0[0] + MQ1[0]) / 2, (MQ0[1] + MQ1[1]) / 2))
cut(hood, box('sign-cut', (SG_W, 0.03, SG_H), mq + n_mq * 0.005, None, rot=(a_mq, 0, 0)))
bezel = box('Sign bezel', (SG_W + 0.012, 0.006, SG_H + 0.012), mq + n_mq * 0.002, M['steel'], bevel_w=0.0015, rot=(a_mq, 0, 0))
cut(bezel, box('bezel-hole', (SG_W, 0.1, SG_H), mq, None, rot=(a_mq, 0, 0)))
box('Sign screen', (SG_W, 0.004, SG_H), mq - n_mq * 0.008, M['screen'], bevel_w=0.001, rot=(a_mq, 0, 0))
# where the page puts the letters: an empty on the glass, facing out of it
anchor = empty('Sign anchor', mq - n_mq * 0.0055, (a_mq, 0, 0))
bpy.ops.object.text_add(location=anchor.location)
txt = bpy.context.active_object
txt.name = 'SMILE'
txt.data.body = 'SMILE'
txt.data.align_x = 'CENTER'
txt.data.align_y = 'CENTER'
txt.data.size = 0.09
txt.data.extrude = 0.002
txt.rotation_euler = (math.radians(90) + a_mq, 0, 0)
txt.data.materials.append(M['sign'])
activate(txt)
bpy.ops.object.convert(target='MESH')

# ---------- the white ledge and the frosted display shelf (decoration only) ----------
span('Ledge', (-W / 2, W / 2), (FRONT - 0.01, FRONT + 0.02), (SH_T, BODY_T), M['body'], bevel_w=0.006)
shelf = span('Shelf inside', (-SH_W / 2, SH_W / 2), (FRONT + 0.004, FRONT + 0.11), (IN_T, 1.592), M['shelf'])
cut(shelf, span('shelf-hollow', (-SH_W / 2 + 0.006, SH_W / 2 - 0.006), (FRONT - 0.01, FRONT + 0.104), (IN_T + 0.004, 1.586), None))
extrude('Shelf cover', rrect(SH_W, SH_T - SH_B, 0.004, cy=(SH_B + SH_T) / 2), 'y', FRONT + 0.006, FRONT + 0.009, M['cover'])

# ---------- the white chin: from under the window, leaning out to the desk, a big round into it ----------
chin = [(FRONT + 0.01, DESK_T - 0.004), (CHIN_Y - FIL, DESK_T - 0.004)]
chin += [(CHIN_Y - FIL + FIL * math.cos(t), DESK_T + FIL + FIL * math.sin(t)) for t in (math.radians(-90 + 90 * i / 8) for i in range(9))]
chin += [(FRONT, WIN_B + 0.006), (FRONT + 0.01, WIN_B + 0.006)]
prism('Chin', chin, -W / 2, W / 2, M['body'], bevel_w=0.006)

# ---------- the control desk: flat, wider than the body, a yellow top, a steel band round it ----------
DESK_YC, DESK_D = (DESK_Y0 + DESK_Y1) / 2, DESK_Y1 - DESK_Y0
extrude('Deck', rrect(DESK_W, DESK_D, 0.03, cy=DESK_YC), 'z', DESK_B + 0.004, DESK_T, M['deck'], bevel_w=0.004)
band = extrude('Deck band', rrect(DESK_W + 0.02, DESK_D + 0.02, 0.04, cy=DESK_YC), 'z', DESK_B, DESK_T + 0.003, M['worn'], bevel_w=0.003, segs=2)
cut(band, extrude('band-in', rrect(DESK_W, DESK_D, 0.03, cy=DESK_YC), 'z', DESK_B - 0.1, DESK_T + 0.1, None))
cut(band, span('band-back', (-0.6, 0.6), (FRONT + 0.005, 0.5), (0, 1.2), None))

KEY_Y = DESK_Y0 + 0.058
for i, x in enumerate((-0.30, -0.19)):
    r = cyl(f'Button {i + 1} ring', 0.035, 0.01, (x, KEY_Y, DESK_T + 0.005), M['chrome'])
    bevel(r, 0.003, 2)
    ball(f'Button {i + 1} cap', 0.026, (x, KEY_Y, DESK_T + 0.011), M['cap'], scale=(1, 1, 0.42))
JX = 0.26
ball('Joystick base', 0.05, (JX, KEY_Y, DESK_T), M['chrome'], scale=(1, 1, 0.22))
jp = empty('Joystick pivot', (JX, KEY_Y, DESK_T + 0.008))
stick = cyl('Joystick stick', 0.0065, 0.085, (JX, KEY_Y, DESK_T + 0.008 + 0.0425), M['chrome'], verts=20)
knob = ball('Joystick knob', 0.03, (JX, KEY_Y, DESK_T + 0.008 + 0.085 + 0.02), M['knob'], segs=40)
bpy.context.view_layer.update()
parent_keep(stick, jp)
parent_keep(knob, jp)

# ---------- the prize door: a hollow lined with the warm gradient, a curve at its back, a worn steel frame ----------
def door_wall(name, x, y, z):
    return world_uv(span(name, x, y, z, M['exit']), DOOR_X - DOOR_W / 2, DOOR_X + DOOR_W / 2, DOOR_B, DOOR_T + 0.5)   # the gradient's golden lower part


DX0, DX1 = DOOR_X - DOOR_W / 2, DOOR_X + DOOR_W / 2
T3 = 0.03     # the walls are 3 cm thick, on their solid side, so the page's colliders are exactly them
door_wall('Door back', (DX0 - T3, DX1 + T3), (back_y, back_y + T3), (DOOR_B - T3, DOOR_T + T3))
door_wall('Door left', (DX0 - T3, DX0), (LF + 0.005, back_y), (DOOR_B - T3, DOOR_T + T3))
door_wall('Door right', (DX1, DX1 + T3), (LF + 0.005, back_y), (DOOR_B - T3, DOOR_T + T3))
# the ceiling, round the chute's opening
door_wall('Door top front', (DX0, DX1), (LF + 0.005, HY0), (DOOR_T, DOOR_T + T3))
door_wall('Door top right', (HX1, DX1), (HY0, back_y), (DOOR_T, DOOR_T + T3))
door_wall('Door top left', (DX0, HX0), (HY0, back_y), (DOOR_T, DOOR_T + T3))
# at the back, a quarter-circle curve from the back wall down to the floor: the ball that drops in
# rolls down it, across the floor and out. The curve is kept on the object (custom property "curve",
# exported as glTF extras) so the page's physics follows the very surface that shows
ARC_R = 0.17
acy, acz = back_y - ARC_R, DOOR_B + ARC_R
ARC = [(acy + ARC_R * math.cos(t), acz + ARC_R * math.sin(t)) for t in (-math.pi / 2 * i / 24 for i in range(25))]
curve = prism('Door curve', ARC + [(back_y, DOOR_B)], DX0 - 0.012, DX1 + 0.012, M['exit'])   # its ends hidden in the side walls
world_uv(curve, DX0, DX1, DOOR_B, DOOR_T + 0.5)
curve['curve'] = [c for p in ARC for c in p]
curve['width'] = DOOR_W
# the floor in front of the curve, out to the opening, falling 2° to the front
fl_back, fl_front = acy, LF + 0.005
door_wall('Door floor', (DX0, DX1), (fl_front, fl_back + 0.01), (DOOR_B - T3, DOOR_B)).rotation_euler = (math.radians(2), 0, 0)
ring('Prize door frame', DOOR_W, DOOR_T - DOOR_B, 0.04, 0.02, DOOR_X, (DOOR_B + DOOR_T) / 2, LF - 0.012, LF + 0.004, M['worn'])

# ---------- the coin plate: small, rounded, chrome, one upright slot (a real opening) ----------
plate = extrude('Coin plate', rrect(0.10, 0.15, 0.02, cx=CP_X, cy=CP_Z), 'y', LF - 0.012, LF + 0.002, M['chrome'], bevel_w=0.003, segs=2)
cut(plate, span('slit-cut', (CP_X - SLOT_W / 2, CP_X + SLOT_W / 2), (LF - 0.05, LF + 0.05), (SLOT_Z - SLOT_H / 2, SLOT_Z + SLOT_H / 2), None))
span('Coin slit', (CP_X - 0.02, CP_X + 0.02), (LF + 0.085, LF + 0.095), (SLOT_Z - 0.045, SLOT_Z + 0.045), M['dark'])
# a yellow strip on the slot's inner side (the page lights it)
span('Slot glow', (CP_X + SLOT_W / 2 - 0.0022, CP_X + SLOT_W / 2), (LF - 0.01, LF + 0.02), (SLOT_Z - SLOT_H / 2 + 0.004, SLOT_Z + SLOT_H / 2 - 0.004), M['slot'])
empty('Coin target', (CP_X, LF - 0.013, SLOT_Z))

# ---------- the claw: a thin rail on the ceiling, a small white carriage, a short cable, a hex hub,
# three folded chrome prongs ----------
RAIL_Z = IN_T - 0.01 - 0.004
CX, CY = CH_X, CH_Y            # it waits over the chute; the rail runs in line with it
box('Claw rail', (IN_X * 2 - 0.03, 0.012, 0.008), (0, CY, RAIL_Z), M['rail'], bevel_w=0.002)
CAR_Z = RAIL_Z - 0.004 - 0.0125
box('Claw carriage', (0.07, 0.05, 0.025), (CX, CY, CAR_Z), M['carriage'], bevel_w=0.009)
CABLE, HUB_H = 0.05, 0.03
HUB_Z = CAR_Z - 0.0125 - CABLE - HUB_H / 2
cyl('Claw cable', 0.003, CABLE, (CX, CY, CAR_Z - 0.0125 - CABLE / 2), M['cable'], verts=12)
hub = cyl('Claw hub', 0.04, HUB_H, (CX, CY, HUB_Z), M['chrome'], verts=6, smooth=False)
bevel(hub, 0.003, 1)
# a prong in its pivot's frame (x out from the middle, z up): A at the pivot, B the fold, C the tip.
# play.js keeps the same three points (PRONG)
PA, PB, PC = Vector((0, 0, 0)), Vector((0.06, 0, -0.06)), Vector((0.03, 0, -0.13))
for k in range(3):
    a = math.radians(90 + k * 120)
    pv = empty(f'Claw pivot {k}', (CX + math.cos(a) * 0.03, CY + math.sin(a) * 0.03, HUB_Z - HUB_H / 2), (0, 0, a))
    rotz = Matrix.Rotation(a, 3, 'Z')
    base = Vector(pv.location)
    A, B, C = (base + rotz @ p for p in (PA, PB, PC))
    over = (B - A).normalized() * 0.004      # the plates overlap a little at the fold
    prong = join([beam(f'prong{k}a', A, B + over, 0.03, 0.006, M['chrome'], segs=1),
                  beam(f'prong{k}b', B - over, C, 0.024, 0.006, M['chrome'], segs=1)], f'Claw prong {k}')
    activate(prong)
    bpy.ops.object.shade_flat()
    bpy.context.view_layer.update()
    parent_keep(prong, pv)

# ---------- the smiley balls ----------
R = 0.085


def on_ball(c, r, u, v, lift=0.0):
    """a point on the front (-Y) of a ball: u across, v up, both in radii"""
    w = math.sqrt(max(0.0, 1 - u * u - v * v))
    return Vector(c) + Vector((u, -w, v)).normalized() * r * (1 + lift)


def stroke(name, c, r, uv, thick, material):
    """a round line lying on the ball (a brow, a mouth), made as a curve and turned into a mesh"""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r * thick
    cu.bevel_resolution = 2
    cu.use_fill_caps = True
    sp = cu.splines.new('POLY')
    sp.points.add(len(uv) - 1)
    for i, (u, v) in enumerate(uv):
        sp.points[i].co = (*on_ball(c, r, u, v), 1)
    o = bpy.data.objects.new(name, cu)
    scene.collection.objects.link(o)
    activate(o)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.active_object
    o.data.materials.clear()
    o.data.materials.append(material)
    return o


def arc(cu, cv, rad, a0, a1, n=14):
    return [(cu + rad * math.cos(t), cv + rad * math.sin(t)) for t in np.linspace(math.radians(a0), math.radians(a1), n)]


def bend(p, q, k, n=8):
    """a short line from p to q, bowed up by k (in radii)"""
    return [(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + k * 4 * t * (1 - t)) for t in np.linspace(0, 1, n)]


def face(name, c, kind, material, r=R, rot_z=0.0):
    """a glossy ball with a face on its front (-Y); rot_z turns it a little left or right"""
    parts = [ball(name, r, c, material, segs=48)]
    ink = M['ink']

    def eye(u, v, sz=1.35):
        parts.append(ball(f'{name}-eye', r * 0.11, on_ball(c, r, u, v, -0.03), ink, scale=(1, 0.5, sz), segs=16))

    def line(uv, t=0.05):
        parts.append(stroke(f'{name}-line', c, r, uv, t, ink))

    def brows(inner, outer, k):
        for s in (-1, 1):
            line(bend((s * inner[0], inner[1]), (s * outer[0], outer[1]), k), 0.045)

    if kind == 'cool':          # sunglasses and a big smile
        for s in (-1, 1):
            parts.append(box(f'{name}-lens', (r * 0.44, r * 0.14, r * 0.30), on_ball(c, r, s * 0.3, 0.2, 0.02), M['lens'], bevel_w=r * 0.1))
        parts.append(stroke(f'{name}-bridge', c, r, [(-0.12, 0.27), (0.12, 0.27)], 0.035, M['lens']))
        line(arc(0, 0.04, 0.4, 202, 338))
    elif kind == 'smile':       # happy: eyes, a wide smile
        eye(-0.3, 0.2)
        eye(0.3, 0.2)
        line(arc(0, 0.02, 0.38, 205, 335))
    elif kind == 'sad':         # brows drooping to the outside, a frown
        eye(-0.28, 0.12)
        eye(0.28, 0.12)
        brows((0.13, 0.47), (0.43, 0.38), 0.02)
        line(arc(0, -0.66, 0.3, 58, 122))
    elif kind == 'worried':     # brows up at the middle, a small crooked mouth
        eye(-0.27, 0.12, 1.5)
        eye(0.27, 0.12, 1.5)
        brows((0.12, 0.55), (0.44, 0.40), 0.05)
        line([(-0.18, -0.37), (-0.07, -0.31), (0.04, -0.34), (0.12, -0.38), (0.2, -0.43)])
    elif kind == 'angry':       # brows pressed down at the middle, a short downturned mouth
        eye(-0.27, 0.07, 1.1)
        eye(0.27, 0.07, 1.1)
        brows((0.11, 0.30), (0.44, 0.45), -0.01)
        line(arc(0, -0.6, 0.22, 42, 138))
    o = join(parts, name)
    activate(o)
    bpy.context.scene.cursor.location = c
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    o.rotation_euler = (0, 0, rot_z)
    return o


FLOOR = IN_B + 0.01 + R


def nest3(a, b, c):
    """where a ball rests on three others lying on the floor (it touches all three)"""
    (ax, ay), (bx, by), (cx, cy) = a, b, c
    d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by))
    ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d
    uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d
    rr = math.hypot(ux - ax, uy - ay)
    return (ux, uy, FLOOR + math.sqrt(4 * R * R - rr * rr) + 0.002)


# five on the floor (none touching another, a wall, the glass or the chute's guard), two on top. The
# happy one in sunglasses sits on top, in front, in the middle of the unhappy ones, where the claw can
# reach it and the camera sees it; one more yellow smile at the back left
F1, F2, F3, F4, F5 = (0.03, -0.10), (0.21, -0.10), (0.155, 0.08), (-0.025, 0.08), (-0.205, 0.08)
wy = IN_Y1 - 0.01 - R - 0.002
top_left = (-0.115, wy, FLOOR + math.sqrt(4 * R * R - 0.09 ** 2 - (wy - 0.08) ** 2) + 0.002)
pile = [
    ('Ball cool', nest3(F1, F2, F3), 'cool', M['yellow'], 0.12),
    ('Ball smile', (*F5, FLOOR), 'smile', M['yellow'], 0.3),
    ('Ball worried 1', (*F1, FLOOR), 'worried', M['orange'], 0.15),
    ('Ball angry', (*F2, FLOOR), 'angry', M['redor'], -0.35),
    ('Ball sad 1', (*F3, FLOOR), 'sad', M['redor'], -0.25),
    ('Ball sad 2', (*F4, FLOOR), 'sad', M['orange'], 0.1),
    ('Ball worried 2', top_left, 'worried', M['redor'], 0.2),
]
for name, c, kind, m_, rz in pile:
    face(name, c, kind, m_, rot_z=rz)

# three small ones on the display shelf, only their upper half showing (their lower half is cut away)
for i, (x, kind, m_) in enumerate(((-0.22, 'smile', M['yellow']), (0.0, 'sad', M['orange']), (0.22, 'angry', M['redor']))):
    o = face(f'Shelf ball {i + 1}', (x, FRONT + 0.06, IN_T + 0.017), kind, m_, r=R * 0.8, rot_z=(i - 1) * -0.2)
    cut(o, span('shelf-ball-cut', (x - 0.1, x + 0.1), (FRONT - 0.1, FRONT + 0.2), (IN_T - 0.2, IN_T + 0.005), None))

# ---------- smooth shading on every fixed part ----------
# The bevels and rounded corners shade smoothly (no faceted stripes); real corners sharper than 40°
# stay crisp (auto smooth), and the big flat faces stay flat (normals weighted by face area). The claw
# keeps its faceted folded plates; the balls are smooth already.
faceted = re.compile(r'^(Claw (prong|hub)|Ball|Shelf ball|SMILE)')
for o in [o for o in scene.objects if o.type == 'MESH' and not faceted.match(o.name)]:
    # every corner still sharp (over 60°: cut edges, openings, thin plates) gets a small round too,
    # up to 6 mm, less on thin parts; edges already rounded are left as they are
    if o.name != 'Glass':
        bv = o.modifiers.new('round', 'BEVEL')
        bv.width = min(0.006, 0.25 * min(d for d in o.dimensions if d > 1e-4))
        bv.segments = 3
        bv.limit_method = 'ANGLE'
        bv.angle_limit = math.radians(60)
        bv.use_clamp_overlap = True
    me = o.data
    me.use_auto_smooth = True
    me.auto_smooth_angle = math.radians(40)
    for p in me.polygons:
        p.use_smooth = True
    wn = o.modifiers.new('weighted normals', 'WEIGHTED_NORMAL')
    wn.keep_sharp = True
    apply_mods(o)

# ---------- the light, shared with the page (exported in the GLB) ----------
def sun(name, energy, rot):
    d = bpy.data.lights.new(name, 'SUN')
    d.energy = energy
    d.angle = math.radians(12)   # soft-edged shadows
    o = bpy.data.objects.new(name, d)
    o.rotation_euler = rot
    scene.collection.objects.link(o)
    return o


def point(name, energy, color, loc, soft):
    d = bpy.data.lights.new(name, 'POINT')
    d.energy = energy
    d.color = color
    d.shadow_soft_size = soft
    o = bpy.data.objects.new(name, d)
    o.location = loc
    scene.collection.objects.link(o)
    return o


# three-point lighting: a key from the upper left front (45° off the camera), a fill from the right at
# about a third of it (it opens the shadows, it adds no highlight of its own), a back light from
# behind and above that draws the head's and the body's outline. Held low, so the white stays white
# and nothing burns out. The box's own lamp is a practical light inside it, kept soft
sun('Key light', 1.05, (math.radians(42), 0, math.radians(-45)))
sun('Fill light', 0.35, (math.radians(65), 0, math.radians(55)))
sun('Rim light', 0.8, (math.radians(-55), 0, math.radians(20)))
point('Inner light', 0.9, (1.0, 0.95, 0.82), (-0.14, -0.10, IN_T - 0.08), 0.2)

# everything (bar the floor) under one parent, so the web page can find the machine
root = bpy.data.objects.new('ClawMachine', None)
scene.collection.objects.link(root)
for o in list(scene.objects):
    if o is not root and o.parent is None:
        o.parent = root

# the world: Blender's studio image (the page uses the same file for its reflections)
world = bpy.data.worlds.new('Studio')
world.use_nodes = True
nt = world.node_tree
env = nt.nodes.new('ShaderNodeTexEnvironment')
env.image = bpy.data.images.load(HDRI)
nt.links.new(env.outputs['Color'], nt.nodes['Background'].inputs['Color'])
nt.nodes['Background'].inputs['Strength'].default_value = 0.65   # (the page holds its reflections back the same)
scene.world = world
scene.view_settings.view_transform = 'Standard'   # the page shows colours the same way (no tone curve)
scene.view_settings.look = 'None'

# ---------- baking: what a real-time page cannot work out itself, Cycles works out here ----------
AO_DIR = os.path.join(TEX_DIR, 'ao')
os.makedirs(AO_DIR, exist_ok=True)
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 48


def bake_to(o, img, kind, margin=6):
    activate(o)
    nodes = []
    for slot in o.material_slots:
        t = slot.material.node_tree.nodes.new('ShaderNodeTexImage')
        t.image = img
        slot.material.node_tree.nodes.active = t
        nodes.append((slot.material, t))
    bpy.ops.object.bake(type=kind, margin=margin, use_clear=True)
    return nodes


# 1. the navy hood's wear. Its outer edges are found by baking Cycles' "pointiness" (high on convex
#    edges): paint chips only show there. Low, broad stains and fine scratches go everywhere. All held
#    back: from afar it is clean navy; close up it has been used.
HS = 1024
hood_mat = M['navy']
mask_mat = bpy.data.materials.new('edge mask')
mask_mat.use_nodes = True
mn = mask_mat.node_tree
mn.nodes.remove(mn.nodes['Principled BSDF'])
geo = mn.nodes.new('ShaderNodeNewGeometry')
ramp = mn.nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].position = 0.52
ramp.color_ramp.elements[1].position = 0.6
em = mn.nodes.new('ShaderNodeEmission')
mn.links.new(geo.outputs['Pointiness'], ramp.inputs['Fac'])
mn.links.new(ramp.outputs['Color'], em.inputs['Color'])
mn.links.new(em.outputs['Emission'], mn.nodes['Material Output'].inputs['Surface'])
hood.material_slots[0].material = mask_mat
eimg = bpy.data.images.new('hood-edges', HS, HS, alpha=False, float_buffer=True)
scene.cycles.samples = 4
bake_to(hood, eimg, 'EMIT', margin=8)
scene.cycles.samples = 48
edge = np.array(eimg.pixels[:], dtype=np.float32).reshape(HS, HS, 4)[..., 0]
edge = np.clip((edge - 0.45) / 0.35, 0, 1)            # only the sharpest outer edges
hood.material_slots[0].material = hood_mat
stain = noise(HS, 60)
spots = (noise(HS, 1.8) > 1.5).astype(float)          # small, few
chips = np.clip(gblur(edge * spots, 0.6) * 1.5, 0, 1)
hscr = scratches(HS, 160, 4, 40) * 0.5
navy, primer = hexc('#1B2140'), hexc('#5A6178')
hc = navy[None, None, :] * (1 + stain[..., None] * 0.05) + hscr[..., None] * 0.02
hc = hc * (1 - chips[..., None]) + primer[None, None, :] * chips[..., None]
HOOD_COL = save_image('navy-wear-color', rgba(hc), color=True)
HOOD_MR = save_image('navy-wear', mr_pack(0.32 + stain * 0.03 + hscr * 0.12 + chips * 0.3, 0.15 + chips * 0.15))
hn = hood_mat.node_tree
hb = hn.nodes['Principled BSDF']
uvn = hn.nodes.new('ShaderNodeUVMap')
uvn.uv_map = 'UVMap'
tc = hn.nodes.new('ShaderNodeTexImage')
tc.image = HOOD_COL
tm = hn.nodes.new('ShaderNodeTexImage')
tm.image = HOOD_MR
sep = hn.nodes.new('ShaderNodeSeparateColor')
for t in (tc, tm):
    hn.links.new(uvn.outputs['UV'], t.inputs['Vector'])
hn.links.new(tc.outputs['Color'], hb.inputs['Base Color'])
hn.links.new(tm.outputs['Color'], sep.inputs['Color'])
hn.links.new(sep.outputs['Green'], hb.inputs['Roughness'])
hn.links.new(sep.outputs['Blue'], hb.inputs['Metallic'])
hood['uv_ready'] = 1
bpy.data.materials.remove(mask_mat)

# 2. ambient occlusion on every fixed part (the soft dark in corners, seams and under edges): one image
#    per part, wired to glTF's occlusion slot, so it travels in the GLB. A part whose first UV map is
#    already in use (the gradient walls, the hood) gets the AO in a second UV map.
world.light_settings.distance = 0.22            # how far the corners darken


def gltf_output():
    """the node group Blender's glTF exporter reads extra slots (here: Occlusion) from"""
    g = bpy.data.node_groups.get('glTF Material Output')
    if not g:
        g = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
        g.inputs.new('NodeSocketFloat', 'Occlusion')
        g.nodes.new('NodeGroupInput')
    return g


def bake_ao(o, size):
    activate(o)
    me = o.data
    second = bool(o.get('uv_ready'))
    if second:
        me.uv_layers.active = me.uv_layers.new(name='AO')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.02)   # its own, non-overlapping UVs
    bpy.ops.object.mode_set(mode='OBJECT')
    safe = re.sub(r'[^A-Za-z0-9]+', '-', o.name).strip('-').lower()
    img = bpy.data.images.new(f'ao-{safe}', size, size, alpha=False)
    img.colorspace_settings.name = 'Non-Color'
    for slot in o.material_slots:                  # its own copies of its materials
        slot.material = slot.material.copy()
    nodes = bake_to(o, img, 'AO')
    path = os.path.join(AO_DIR, f'{img.name}.png')
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    for m, t in nodes:
        nt = m.node_tree
        if second:
            un = nt.nodes.new('ShaderNodeUVMap')
            un.uv_map = 'AO'
            nt.links.new(un.outputs['UV'], t.inputs['Vector'])
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(t.outputs['Color'], sep.inputs['Color'])
        gn = nt.nodes.new('ShaderNodeGroup')
        gn.node_tree = gltf_output()
        nt.links.new(sep.outputs['Red'], gn.inputs['Occlusion'])
    if second:
        me.uv_layers.active = me.uv_layers['UVMap']
        me.uv_layers['UVMap'].active_render = True


# a floor under the machine while baking (it darkens the machine's foot too)
bpy.ops.mesh.primitive_plane_add(size=2.6, location=(0, -0.15, 0))
bake_floor = bpy.context.active_object
bake_floor.name = 'bake floor'
bake_floor.data.materials.append(mat('bake floor white', (1, 1, 1), rough=0.9))
moving = re.compile(r'^(Claw|Ball|Shelf ball|Glass|SMILE|Sign screen|Coin target|Chute guard|Shelf cover|Joystick (stick|knob)|Button . cap|Slot glow|bake floor)')
for o in [o for o in scene.objects if o.type == 'MESH' and not moving.match(o.name)]:
    big = max(o.dimensions)
    bake_ao(o, 1024 if big > 1.0 else 512 if big > 0.25 else 256)

# 3. the floor's own occlusion is the machine's contact shadow: black, its strength in the alpha
world.light_settings.distance = 0.7
fimg = bpy.data.images.new('floor-ao', 1024, 1024, alpha=False)
bake_to(bake_floor, fimg, 'AO', margin=4)
ao = np.array(fimg.pixels[:], dtype=np.float32).reshape(1024, 1024, 4)[..., 0]
shade = np.zeros((1024, 1024, 4), dtype=np.float32)
shade[..., 3] = np.clip((1 - ao) * 1.15, 0, 1) ** 1.1
simg = bpy.data.images.new('floor-shadow', 1024, 1024, alpha=True)
simg.pixels.foreach_set(shade.ravel())
simg.scale(512, 512)                            # a soft shadow loses nothing at half the size
simg.filepath_raw = os.path.join(SITE, 'assets', '3d', 'floor-shadow.png')
simg.file_format = 'PNG'
simg.save()
bpy.data.objects.remove(bake_floor, do_unlink=True)
scene.render.engine = 'BLENDER_EEVEE'

# ---------- export ----------
os.makedirs(os.path.dirname(GLB), exist_ok=True)
# (JPEG textures: the page's model is about a third of the size, and nothing here needs transparency)
bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', export_apply=True, export_yup=True, export_lights=True, export_cameras=False, export_extras=True, export_image_format='JPEG')

with open(GLB, 'rb') as plain, gzip.open(GLB + '.gz', 'wb', 9) as packed:   # what the page actually fetches
    packed.write(plain.read())

# ---------- the preview: straight on, a long lens (70 mm) at the window's height, a white floor ----------
bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, 0))
floor = bpy.context.active_object
floor.name = 'Floor (preview only)'
floor.data.materials.append(mat('Floor white', (1, 1, 1), rough=0.9))
bpy.ops.object.camera_add(location=(0, -4.3, WIN_Z), rotation=(math.radians(90), 0, 0))
cam = bpy.context.active_object
cam.data.lens = 70
cam.data.shift_y = (0.93 - WIN_Z) / 2.1        # the frame centred on the machine, the camera still level
scene.camera = cam
scene.eevee.use_soft_shadows = True
scene.eevee.use_gtao = True
scene.eevee.use_ssr = True
scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y = 900, 1200
scene.render.filepath = PREVIEW
try:
    bpy.ops.render.render(write_still=True)
except Exception as e:
    print('preview render failed:', e)

bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print('WROTE', GLB, BLEND)
