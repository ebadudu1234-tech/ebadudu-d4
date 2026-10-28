# The PLAY AREA claw machine, modelled in Blender from code.
# Its colours and light follow the "SMILE" claw machine reference (with the bright blue made yellow);
# its body follows an arcade cabinet: cut from an arcade side profile, with the control panel jutting
# out and rising to the screen, the window leaning back like an arcade screen, the head overhanging
# and tipping forward with a display showing SMILE, and dark side panels a little larger than the body.
# Materials: brushed stainless steel and frosted plastic (textures made here, packed the way glTF
# keeps them: roughness in green, metalness in blue), glossy smiley balls, the glowing yellow box.
#
# Run:  "E:\Blender\blender.exe" -b --factory-startup --python tools/blender/claw_machine.py
#       (--factory-startup leaves the installed add-ons out; some of them fail without a screen)
# It writes  tools/blender/claw-machine.blend   (to open and keep modelling in Blender)
#            assets/3d/claw-machine.glb          (what play.html shows, with three.js; lights included)
#            tools/blender/claw-machine-preview.png (a render to check the model)
#
# So that Blender and the page look alike, both use the same light: Blender's own studio image
# (assets/3d/studio.exr, from Blender's studiolights) for the reflections, the same sun and point
# lights (exported in the GLB), and the plain "Standard" colour transform (no Filmic curve).
#
# Units are metres, Z up, the front of the machine faces -Y (Blender's front view).
# Names the page relies on: Claw carriage, Claw cable, Claw hub, Claw pivot 0-2 (each holding a
# prong), Ball cool (the ball the claw takes), Chute (above the hole the ball drops through),
# Prize spot (the floor of the prize door), Coin target (the coin slot), Sign anchor, Inside,
# Key light, Fill light, Rim light, Inner light.
import bpy, bmesh, math, os, re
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


# ---------- textures: roughness (G) and metalness (B) packed as glTF reads them ----------
TEX_DIR = os.path.join(HERE, 'textures')


def mr_texture(name, rough, metal):
    """written to tools/blender/textures/<name>.png and loaded back like any texture file (the glTF
    exporter does not carry images made in memory)"""
    h, w = rough.shape
    img = bpy.data.images.new(name, w, h, alpha=False)
    px = np.ones((h, w, 4), dtype=np.float32)
    px[..., 1] = np.clip(rough, 0, 1)
    px[..., 2] = metal
    img.pixels.foreach_set(px.ravel())
    os.makedirs(TEX_DIR, exist_ok=True)
    path = os.path.join(TEX_DIR, f'{name}.png')
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)
    img = bpy.data.images.load(path)
    img.colorspace_settings.name = 'Non-Color'
    return img


def smooth_rows(a, n):
    k = np.ones(n) / n
    h = n // 2
    return np.apply_along_axis(lambda r: np.convolve(np.r_[r[-h:], r, r[:h]], k, 'valid')[:len(r)], 1, a)


# brushed stainless steel: only a faint brushing (fine, low-contrast streaks)
streaks = smooth_rows(rng.normal(0, 1, (512, 1)) * 0.5 + rng.normal(0, 1, (512, 512)) * 0.5, 61)
STEEL_MR = mr_texture('brushed-steel', 0.30 + streaks * 0.022, 1.0)


def scratched(size, base, scratch, n_lines):
    """frosted plastic: an even satin roughness with a faint grain, and fine scratches (thin, a
    little glossier lines, mostly short, at all angles)"""
    g = rng.normal(0, 1, (size, size))
    g = sum(np.roll(np.roll(g, dx, 0), dy, 1) for dx in (-1, 0, 1) for dy in (-1, 0, 1)) / 9
    r = base + g * 0.012
    for _ in range(n_lines):
        x, y = rng.uniform(0, size, 2)
        a = rng.uniform(0, math.pi)
        ln = rng.uniform(8, 70) if rng.random() < 0.85 else rng.uniform(80, 220)
        depth = rng.uniform(0.35, 1.0)
        for t in np.linspace(0, ln, int(ln * 2)):
            i, j = int(y + math.sin(a) * t) % size, int(x + math.cos(a) * t) % size
            r[i, j] = min(r[i, j], base - (base - scratch) * depth)
    return r


FROST_MR = mr_texture('frosted-plastic', scratched(1024, 0.5, 0.3, 420), 0.0)


def normal_texture(name, height, k):
    """a tangent-space normal map from a height field (the frosted plastic's fine bumps)"""
    gy, gx = np.gradient(height)
    n = np.stack([-gx * k, -gy * k, np.ones_like(height)], axis=-1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    h, w = height.shape
    img = bpy.data.images.new(name, w, h, alpha=False)
    px = np.ones((h, w, 4), dtype=np.float32)
    px[..., :3] = n * 0.5 + 0.5
    img.pixels.foreach_set(px.ravel())
    path = os.path.join(TEX_DIR, f'{name}.png')
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)
    img = bpy.data.images.load(path)
    img.colorspace_settings.name = 'Non-Color'
    return img


bumps = rng.normal(0, 1, (256, 256))
bumps = sum(np.roll(np.roll(bumps, dx, 0), dy, 1) for dx in (-1, 0, 1) for dy in (-1, 0, 1)) / 9
FROST_N = normal_texture('frosted-plastic-normal', bumps, 1.0)   # the frosting's very fine tooth


# ---------- materials ----------
def mat(name, color, rough=0.5, metal=0.0, emit=None, strength=0.0, alpha=1.0, coat=0.0, mr=None, nrm=None, tile=1.0, bump=0.06):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if coat:
        b.inputs['Clearcoat'].default_value = coat
        b.inputs['Clearcoat Roughness'].default_value = 0.08
    if emit:
        b.inputs['Emission'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = strength
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        m.blend_method = 'BLEND'
        m.shadow_method = 'NONE'
    vec = None
    if (mr or nrm) and tile != 1.0:   # repeat the texture `tile` times (glTF keeps it as a texture transform)
        uv = nt.nodes.new('ShaderNodeTexCoord')
        mp = nt.nodes.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = (tile, tile, 1)
        nt.links.new(uv.outputs['UV'], mp.inputs['Vector'])
        vec = mp.outputs['Vector']
    if mr:   # the glTF way: one image, Separate Color, G → Roughness, B → Metallic
        tex = nt.nodes.new('ShaderNodeTexImage')
        tex.image = mr
        if vec:
            nt.links.new(vec, tex.inputs['Vector'])
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(tex.outputs['Color'], sep.inputs['Color'])
        nt.links.new(sep.outputs['Green'], b.inputs['Roughness'])
        nt.links.new(sep.outputs['Blue'], b.inputs['Metallic'])
    if nrm:  # the frosting's fine tooth: Image → Normal Map → Normal (glTF keeps it as its normal texture)
        tex = nt.nodes.new('ShaderNodeTexImage')
        tex.image = nrm
        if vec:
            nt.links.new(vec, tex.inputs['Vector'])
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = bump
        nt.links.new(tex.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    return m


def srgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


M = {
    # grey-white frosted plastic: satin, a fine tooth and light scratches
    'body': mat('Grey-white frosted plastic', srgb('#cfd2d6'), mr=FROST_MR, nrm=FROST_N, tile=2.5, bump=0.06),
    # stainless steel, faintly brushed
    'metal': mat('Stainless steel', srgb('#d3d6da'), metal=1.0, mr=STEEL_MR, tile=2.0),
    # the dark parts: glossy plastic (more shine, a clear coat)
    'navy': mat('Navy glossy plastic', srgb('#1d2550'), rough=0.22, coat=0.6),
    'black': mat('Black glossy plastic', srgb('#16181d'), rough=0.2, coat=0.6),
    # the reference's bright blue parts are yellow here (the inside, the deck, the prize door); metal and plastic as they are
    'blue': mat('Inside yellow', srgb('#ffd84d'), rough=0.55, emit=srgb('#ffcf3a'), strength=0.3),
    'deck': mat('Yellow glossy plastic', srgb('#ffcc1f'), rough=0.24, coat=0.5),
    'screen': mat('Sign screen', srgb('#0d1330'), rough=0.08, emit=srgb('#101a52'), strength=0.5),
    'sign': mat('Sign light', srgb('#fff6dc'), rough=0.3, emit=srgb('#ffeaa8'), strength=4.0),
    'glass': mat('Glass', srgb('#ffffff'), rough=0.04, alpha=0.05),
    'guard': mat('Clear acrylic', srgb('#eef3f6'), rough=0.06, alpha=0.22),
    'shaft': mat('Chute dark', srgb('#3a2c00'), rough=0.8),
    'yellow': mat('Smiley yellow', srgb('#ffbe1a'), rough=0.3, coat=0.5),
    'ink': mat('Face black', srgb('#1c1c1c'), rough=0.35),
    'pink': mat('Blush pink', srgb('#ff7aa8'), rough=0.5),
    'red': mat('Tongue red', srgb('#ff4f6d'), rough=0.45),
    'button': mat('Button grey', srgb('#9aa0a8'), rough=0.25, metal=0.6),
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


def beam(name, a, b, w, d, material):
    """a bar from point a to point b"""
    a, b = Vector(a), Vector(b)
    o = box(name, (w, d, (b - a).length), (a + b) / 2, material, bevel_w=min(w, d) * 0.3)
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


def empty(name, loc, rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    o.location = loc
    o.rotation_euler = rot
    o.empty_display_size = 0.05
    scene.collection.objects.link(o)
    return o


def offset(pts, d):
    """a polygon (y, z points) grown outwards by d (mitred corners, kept from spiking)"""
    n = len(pts)
    area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
    s = 1 if area > 0 else -1   # counter-clockwise: outward normal of (dy, dz) is (dz, -dy)
    out = []
    for i in range(n):
        a, p, b = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % n])
        e1, e2 = (p - a).normalized(), (b - p).normalized()
        n1, n2 = Vector((e1.y, -e1.x)) * s, Vector((e2.y, -e2.x)) * s
        m = (n1 + n2)
        m = m.normalized() if m.length > 1e-6 else n1
        k = min(2.5, 1 / max(0.2, m.dot(n1)))
        q = p + m * d * k
        out.append((q.x, q.y))
    return out


def prism(name, pts, x0, x1, material, bevel_w=0.0):
    """a solid from a side profile (y, z points), between x0 and x1, with texture coordinates"""
    bm = bmesh.new()
    a = [bm.verts.new((x0, y, z)) for y, z in pts]
    b = [bm.verts.new((x1, y, z)) for y, z in pts]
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
        bevel(o, bevel_w, 3)
    o.data.materials.append(material)
    return o


def face_normal(a):
    """the outward normal of a front face turned by `a` about X (0 = facing -Y)"""
    return Vector((0, -math.cos(a), -math.sin(a)))


def mid(p, q):
    return ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)


def length(p, q):
    return math.hypot(q[0] - p[0], q[1] - p[1])


# ---------- the cabinet: an arcade side profile (y, z), front to the left (-Y) ----------
W = 0.78                                   # width between the side panels
D0, D1 = (-0.47, 1.04), (-0.23, 1.09)      # the control panel, rising to the screen
S0, S1 = (-0.23, 1.12), (-0.10, 1.62)      # the window, leaning back
M0, M1 = (-0.12, 1.66), (-0.21, 1.90)      # the head's display, tipping forward
def bezier(p0, c, p1, n):
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0],
             (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1]) for t in (i / n for i in range(n + 1))]


# the lower body bows out in a soft curve, from under the deck down to the floor
BELLY = bezier((-0.46, 0.95), (-0.52, 0.42), (-0.37, 0.0), 28)
PROFILE = [(0.36, 0.0), (0.36, 1.95), (-0.19, 1.95), M1, M0, S1, S0, D1, D0, (-0.47, 0.97)] + BELLY


def belly_at(z):
    """the point on the curved front at height z, and the turn (about X) of the face there"""
    for p, q in zip(BELLY, BELLY[1:]):
        if q[1] <= z <= p[1]:
            t = (p[1] - z) / (p[1] - q[1])
            n = Vector((0, q[1] - p[1], -(q[0] - p[0]))).normalized()
            if n.y > 0:
                n = -n
            return Vector((0, p[0] + (q[0] - p[0]) * t, z)), math.atan2(-n.z, -n.y)
    raise ValueError(z)
body = prism('Body', PROFILE, -W / 2, W / 2, M['body'], bevel_w=0.035)
a_scr = -math.atan2(S1[0] - S0[0], S1[1] - S0[1])                  # the window leans back (about -15°)
a_sign = math.atan2(M0[0] - M1[0], M1[1] - M0[1])                  # the head tips forward (about 21°)
a_deck = math.atan((D1[1] - D0[1]) / (D1[0] - D0[0]))             # the deck rises to the back (about 12°)

# side panels: dark, a little larger than the body all round, like an arcade's side art and trim
PANEL = offset(PROFILE, 0.018)
for s in (-1, 1):
    x0, x1 = (W / 2, W / 2 + 0.03) if s > 0 else (-W / 2 - 0.03, -W / 2)
    prism(f'Side panel {"LR"[s > 0]}', PANEL, x0, x1, M['navy'], bevel_w=0.013)

# the window into the box: a cut in the leaning face, the box behind it, a metal frame and glass
sm = mid(S0, S1)
sl = length(S0, S1)
WIN_W, WIN_H = 0.58, sl * 0.84
cut(body, box('window-cut', (WIN_W, 0.12, WIN_H), (0, sm[0], sm[1]), None, bevel_w=0.06, rot=(a_scr, 0, 0)))
IN_X, IN_Y0, IN_Y1, IN_B, IN_T = 0.285, -0.21, 0.27, 1.17, 1.57
cut(body, box('cavity', (IN_X * 2, IN_Y1 - IN_Y0, IN_T - IN_B), (0, (IN_Y0 + IN_Y1) / 2, (IN_B + IN_T) / 2), None, bevel_w=0.02))
# the prize chute: a hole on the left of the box floor and a dark shaft under it
CH_X, CH_Y, CH_S = -0.19, -0.10, 0.17          # centre and size of the hole
SHAFT = 0.30                                    # how deep the chute goes into the body
cut(body, box('shaft-cut', (CH_S, CH_S, SHAFT), (CH_X, CH_Y, IN_B - SHAFT / 2 + 0.02), None))
# every wall is its own piece (named "In …"): the page makes its collision shapes from them.
# The floor is three slabs round the chute's hole.
HX1, HY0, HY1 = CH_X + CH_S / 2, CH_Y - CH_S / 2, CH_Y + CH_S / 2
box('In floor right', (IN_X - HX1, IN_Y1 - IN_Y0, 0.01), ((IN_X + HX1) / 2, (IN_Y0 + IN_Y1) / 2, IN_B + 0.005), M['blue'])
box('In floor front', (HX1 + IN_X, HY0 - IN_Y0, 0.01), ((HX1 - IN_X) / 2, (IN_Y0 + HY0) / 2, IN_B + 0.005), M['blue'])
box('In floor back', (HX1 + IN_X, IN_Y1 - HY1, 0.01), ((HX1 - IN_X) / 2, (HY1 + IN_Y1) / 2, IN_B + 0.005), M['blue'])
box('In back', (IN_X * 2, 0.01, IN_T - IN_B), (0, IN_Y1 - 0.005, (IN_B + IN_T) / 2), M['blue'])
box('In top', (IN_X * 2, IN_Y1 - IN_Y0, 0.01), (0, (IN_Y0 + IN_Y1) / 2, IN_T - 0.005), M['blue'])
box('In left', (0.01, IN_Y1 - IN_Y0, IN_T - IN_B), (-IN_X + 0.005, (IN_Y0 + IN_Y1) / 2, (IN_B + IN_T) / 2), M['blue'])
box('In right', (0.01, IN_Y1 - IN_Y0, IN_T - IN_B), (IN_X - 0.005, (IN_Y0 + IN_Y1) / 2, (IN_B + IN_T) / 2), M['blue'])
# the chute: four dark walls lining the shaft, and a steel rim round the hole
for i, (dx, dy, sx, sy) in enumerate(((-1, 0, 0.01, CH_S), (1, 0, 0.01, CH_S), (0, -1, CH_S, 0.01), (0, 1, CH_S, 0.01))):
    box(f'Chute wall {i + 1}', (sx, sy, SHAFT), (CH_X + dx * (CH_S / 2 - 0.005), CH_Y + dy * (CH_S / 2 - 0.005), IN_B - SHAFT / 2), M['shaft'])
rim = box('Chute rim', (CH_S + 0.03, CH_S + 0.03, 0.012), (CH_X, CH_Y, IN_B + 0.012), M['metal'], bevel_w=0.004)
cut(rim, box('rim-hole', (CH_S, CH_S, 0.1), (CH_X, CH_Y, IN_B), None))
empty('Chute', (CH_X, CH_Y, IN_B))
# a clear guard on the hole's two open sides (the cabinet wall and the glass close the others), so a
# ball cannot roll in by itself; the claw lifts its catch over it
GUARD_H = 0.07
box('Chute guard 1', (0.008, CH_S + 0.012, GUARD_H), (CH_X + CH_S / 2 + 0.004, CH_Y, IN_B + 0.01 + GUARD_H / 2), M['guard'], bevel_w=0.002)
box('Chute guard 2', (CH_S + 0.004, 0.008, GUARD_H), (CH_X - 0.004, CH_Y + CH_S / 2 + 0.004, IN_B + 0.01 + GUARD_H / 2), M['guard'], bevel_w=0.002)

n_scr = face_normal(a_scr)
frame = box('Window frame', (WIN_W + 0.06, 0.018, WIN_H + 0.06), Vector((0, *sm)) + n_scr * 0.006, M['metal'], bevel_w=0.008, rot=(a_scr, 0, 0))
cut(frame, box('frame-hole', (WIN_W, 0.1, WIN_H), Vector((0, *sm)), None, bevel_w=0.06, rot=(a_scr, 0, 0)))
box('Glass', (WIN_W, 0.004, WIN_H), Vector((0, *sm)) - n_scr * 0.012, M['glass'], bevel_w=0.06, rot=(a_scr, 0, 0))

# the head: a display screen set into a metal bezel, showing SMILE (the page draws the letters)
gm = mid(M0, M1)
gl = length(M0, M1)
n_sig = face_normal(a_sign)
bez = box('Sign bezel', (W - 0.08, 0.016, gl * 0.86), Vector((0, *gm)) + n_sig * 0.004, M['metal'], bevel_w=0.012, rot=(a_sign, 0, 0))
cut(bez, box('bezel-hole', (W - 0.14, 0.1, gl * 0.7), Vector((0, *gm)), None, bevel_w=0.02, rot=(a_sign, 0, 0)))
box('Sign screen', (W - 0.13, 0.01, gl * 0.72), Vector((0, *gm)) + n_sig * 0.002, M['screen'], bevel_w=0.015, rot=(a_sign, 0, 0))
# where the page puts the letters: an empty lying on the screen, facing out of it
anchor = empty('Sign anchor', Vector((0, *gm)) + n_sig * 0.009, (a_sign, 0, 0))
# the same letters in Blender, so the model reads in Blender too (the page hides these)
bpy.ops.object.text_add(location=anchor.location)
txt = bpy.context.active_object
txt.name = 'SMILE'
txt.data.body = 'SMILE'
txt.data.align_x = 'CENTER'
txt.data.align_y = 'CENTER'
txt.data.size = 0.15
txt.data.extrude = 0.002
txt.rotation_euler = (math.radians(90) + a_sign, 0, 0)
txt.data.materials.append(M['sign'])
activate(txt)
bpy.ops.object.convert(target='MESH')

# the control panel: a yellow plate on the rising deck, a metal edge, two buttons and a joystick
dm = mid(D0, D1)
dl = length(D0, D1)
n_deck = Vector((0, -math.sin(a_deck), math.cos(a_deck)))   # up out of the deck
box('Deck plate', (W - 0.06, dl * 0.86, 0.01), Vector((0, *dm)) + n_deck * 0.005, M['deck'], bevel_w=0.004, rot=(a_deck, 0, 0))
box('Deck edge', (W + 0.02, 0.016, 0.08), (0, D0[0] - 0.006, (D0[1] + 0.97) / 2), M['metal'], bevel_w=0.0075)


def on_deck(x, t, h):
    p = Vector((x, D0[0] + (D1[0] - D0[0]) * t, D0[1] + (D1[1] - D0[1]) * t))
    return p + n_deck * h


for i, x in enumerate((-0.26, -0.13)):
    cyl(f'Button {i + 1} ring', 0.04, 0.012, on_deck(x, 0.45, 0.012), M['metal'], rot=(a_deck, 0, 0))
    cyl(f'Button {i + 1}', 0.03, 0.024, on_deck(x, 0.45, 0.022), M['button'], rot=(a_deck, 0, 0))
cyl('Joystick base', 0.052, 0.014, on_deck(0.22, 0.45, 0.012), M['metal'], rot=(a_deck, 0, 0))
cyl('Joystick stick', 0.009, 0.12, on_deck(0.22, 0.45, 0.07), M['metal'], rot=(a_deck, 0, 0), verts=16)
ball('Joystick knob', 0.032, on_deck(0.22, 0.45, 0.14), M['ink'])

# under the deck, on the curved front: a black coin door with two steel coin slots (each a real
# opening, so the coin goes in), and the prize door below: a hollow with a floor that slopes
# gently out, so a ball dropped in rolls out by itself
cp, ca = belly_at(0.70)
cn = face_normal(ca)
box('Coin door', (0.32, 0.03, 0.30), cp - cn * 0.004, M['black'], bevel_w=0.024, rot=(ca, 0, 0))
for i, x in enumerate((-0.07, 0.07)):
    sp = cp + Vector((x, 0, 0.04)) + cn * 0.012
    slot = box(f'Coin slot {i + 1}', (0.085, 0.016, 0.14), sp, M['metal'], bevel_w=0.014, rot=(ca, 0, 0))
    cut(slot, box('slit-cut', (0.012, 0.2, 0.085), sp, None, rot=(ca, 0, 0)))
    box(f'Coin slit {i + 1}', (0.016, 0.06, 0.09), sp - cn * 0.035, M['ink'], rot=(ca, 0, 0))   # dark behind the slit
cut(body, box('slits-cut', (0.016, 0.1, 0.085), cp + Vector((0.07, 0, 0.04)), None, rot=(ca, 0, 0)))
empty('Coin target', cp + Vector((0.07, 0, 0.04)) + cn * 0.02, (ca, 0, 0))

DOOR_B, DOOR_T, DOOR_W, DOOR_D = 0.15, 0.49, 0.42, 0.22
dp, da = belly_at((DOOR_B + DOOR_T) / 2)
dn = face_normal(da)
cut(body, box('door-cut', (DOOR_W, DOOR_D * 2, DOOR_T - DOOR_B), Vector((0, dp.y, dp.z)), None, bevel_w=0.05))
back_y = dp.y + DOOR_D                          # the hollow goes straight back from the front
mid_y = (dp.y - 0.04 + back_y) / 2
box('Door back', (DOOR_W, 0.01, DOOR_T - DOOR_B), (0, back_y + 0.005, (DOOR_B + DOOR_T) / 2), M['blue'])
box('Door top', (DOOR_W, DOOR_D + 0.04, 0.01), (0, mid_y, DOOR_T - 0.005), M['blue'])
box('Door left', (0.01, DOOR_D + 0.04, DOOR_T - DOOR_B), (-DOOR_W / 2 + 0.005, mid_y, (DOOR_B + DOOR_T) / 2), M['blue'])
box('Door right', (0.01, DOOR_D + 0.04, DOOR_T - DOOR_B), (DOOR_W / 2 - 0.005, mid_y, (DOOR_B + DOOR_T) / 2), M['blue'])
# inside the hollow, at the back: a quarter-circle curve from the back wall down to the floor. A ball
# that comes down the chute lands at the top of it, rolls down the curve, across the floor and out
# of the opening. The curve is kept on the object (custom property "curve", exported as glTF extras)
# so the page's physics follows the very surface that shows
FLOOR_Z = DOOR_B + 0.012
ARC_R = 0.17
acy, acz = back_y - ARC_R, FLOOR_Z + ARC_R
ARC = [(acy + ARC_R * math.cos(t), acz + ARC_R * math.sin(t)) for t in (-math.pi / 2 * i / 24 for i in range(25))]
curve = prism('Door curve', ARC + [(back_y - ARC_R, DOOR_B), (back_y, DOOR_B)], -DOOR_W / 2 + 0.01, DOOR_W / 2 - 0.01, M['blue'])
curve['curve'] = [c for p in ARC for c in p]
curve['width'] = DOOR_W - 0.02
# the floor in front of the curve, out to the opening, falling 2° to the front
fl_back, fl_front = back_y - ARC_R, dp.y - 0.05
box('Door floor', (DOOR_W, fl_back - fl_front, 0.012), (0, (fl_back + fl_front) / 2, DOOR_B + 0.006), M['blue'], rot=(math.radians(2), 0, 0))
door_frame = box('Prize door frame', (DOOR_W + 0.06, 0.02, DOOR_T - DOOR_B + 0.05), dp + dn * 0.006, M['metal'], bevel_w=0.009, rot=(da, 0, 0))
cut(door_frame, box('frame-hole', (DOOR_W, 0.1, DOOR_T - DOOR_B), dp, None, bevel_w=0.05, rot=(da, 0, 0)))
kp, ka = belly_at(0.04)
box('Kick plate', (W, 0.012, 0.07), kp + face_normal(ka) * 0.002, M['navy'], bevel_w=0.004, rot=(ka, 0, 0))
empty('Prize spot', (0, back_y - 0.08, DOOR_T - 0.083))     # where a ball comes in, above the top of the curve

# ---------- the claw: a carriage on a rail, a cable, a hub and three prongs that open and close ----------
RAIL_Z = IN_T - 0.03
CX, CY = CH_X, CH_Y            # it waits over the chute, open and empty; the rail runs in line with it
box('Claw rail', (IN_X * 2 - 0.03, 0.02, 0.016), (0, CY, RAIL_Z), M['metal'], bevel_w=0.004)
box('Claw carriage', (0.07, 0.05, 0.03), (CX, CY, RAIL_Z - 0.02), M['metal'], bevel_w=0.008)
HUB_Z = RAIL_Z - 0.07
cyl('Claw cable', 0.004, RAIL_Z - HUB_Z, (CX, CY, (RAIL_Z + HUB_Z) / 2), M['ink'], verts=12)
cyl('Claw hub', 0.04, 0.05, (CX, CY, HUB_Z), M['metal'])
for k in range(3):
    a = math.radians(90 + k * 120)
    # the pivot sits on the hub's lower edge; its local X points out from the middle, so a turn about
    # its local Y swings the prong in (closing) or out (opening)
    pv = empty(f'Claw pivot {k}', (CX + math.cos(a) * 0.035, CY + math.sin(a) * 0.035, HUB_Z - 0.025), (0, 0, a))
    rotz = Matrix.Rotation(a, 3, 'Z')
    base = Vector(pv.location)
    A, B, C = (base + rotz @ Vector(p) for p in ((0, 0, 0), (0.04, 0, -0.06), (0.016, 0, -0.118)))
    prong = join([beam(f'prong{k}a', A, B, 0.016, 0.012, M['metal']), beam(f'prong{k}b', B, C, 0.016, 0.012, M['metal'])], f'Claw prong {k}')
    prong.parent = pv
    prong.matrix_parent_inverse = pv.matrix_world.inverted()

# ---------- the smiley balls ----------
R = 0.068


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
            parts.append(box(f'{name}-lens', (R * 0.42, R * 0.12, R * 0.3), (x + s * R * 0.3, eye_y - R * 0.05, z + R * 0.18), M['ink'], bevel_w=R * 0.1))
        parts.append(box(f'{name}-bridge', (R * 0.3, R * 0.06, R * 0.05), (x, eye_y - R * 0.06, z + R * 0.26), M['ink']))
        parts.append(mouth(R, x, y, z, 'smile', M['ink']))
    elif kind == 'wink':    # one eye shut, tongue out, blush
        parts.append(ball(f'{name}-eye', R * 0.11, (x - R * 0.3, eye_y, z + R * 0.22), M['ink'], scale=(1, 0.5, 1.35)))
        parts.append(box(f'{name}-shut', (R * 0.26, R * 0.05, R * 0.05), (x + R * 0.3, eye_y - R * 0.01, z + R * 0.22), M['ink'], bevel_w=R * 0.02))
        parts.append(mouth(R, x, y, z, 'smile', M['ink']))
        parts.append(ball(f'{name}-tongue', R * 0.15, (x + R * 0.08, eye_y - R * 0.04, z - R * 0.42), M['red'], scale=(1, 0.5, 1.2)))
        for s in (-1, 1):
            parts.append(ball(f'{name}-blush', R * 0.14, (x + s * R * 0.55, eye_y + R * 0.2, z - R * 0.02), M['pink'], scale=(1.2, 0.3, 0.7)))
    elif kind == 'calm':    # eyes closed, a small smile, blush
        for s in (-1, 1):
            parts.append(box(f'{name}-lid', (R * 0.24, R * 0.05, R * 0.05), (x + s * R * 0.3, eye_y - R * 0.01, z + R * 0.2), M['ink'], bevel_w=R * 0.02))
            parts.append(ball(f'{name}-blush', R * 0.13, (x + s * R * 0.55, eye_y + R * 0.2, z - R * 0.04), M['pink'], scale=(1.2, 0.3, 0.7)))
        parts.append(mouth(R, x, y, z, 'smile', M['ink']))
    else:                   # 'smile' or 'sad'
        for s in (-1, 1):
            parts.append(ball(f'{name}-eye', R * 0.11, (x + s * R * 0.3, eye_y, z + R * 0.22), M['ink'], scale=(1, 0.5, 1.35)))
        parts.append(mouth(R, x, y, z, 'smile' if kind == 'smile' else 'sad', M['ink']))
    o = join(parts, name)
    # turn the whole ball about its own centre, so the faces do not all look straight ahead
    activate(o)
    bpy.context.scene.cursor.location = c
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    o.rotation_euler = (0, 0, rot_z)
    return o


# the pile keeps to the right of the chute, six on the floor and two on top, none touching another or the
# glass; the ball in sunglasses lies at the front left, in line with the rail, for the claw to take
FLOOR = IN_B + 0.01 + R
TOP = FLOOR + 0.102
pile = [
    ('Ball cool', (-0.02, CY, FLOOR), 'cool', 0.05),
    ('Ball wink', (0.12, -0.11, FLOOR), 'wink', -0.1),
    ('Ball smile', (0.05, 0.02, FLOOR), 'smile', 0.15),
    ('Ball calm', (0.20, 0.0, FLOOR), 'calm', -0.25),
    ('Ball back 1', (-0.04, 0.16, FLOOR), 'smile', 0.3),
    ('Ball back 2', (0.12, 0.15, FLOOR), 'calm', -0.1),
    ('Ball top 1', (0.12, -0.033, TOP), 'sad', -0.2),
    ('Ball top 2', (0.04, 0.11, TOP), 'smile', 0.25),
]
for name, c, kind, rz in pile:
    face(name, c, kind, rz)

# ---------- the light, shared with the page (exported in the GLB) ----------
def sun(name, energy, rot):
    d = bpy.data.lights.new(name, 'SUN')
    d.energy = energy
    d.angle = math.radians(12)   # soft-edged shadows
    o = bpy.data.objects.new(name, d)
    o.rotation_euler = rot
    scene.collection.objects.link(o)
    return o


sun('Key light', 1.7, (math.radians(30), 0, math.radians(-22)))      # soft key from above, a little to the front left
sun('Fill light', 0.45, (math.radians(62), 0, math.radians(58)))     # gentle fill from the right
sun('Rim light', 0.9, (math.radians(-60), 0, math.radians(10)))      # a rim from behind
pl = bpy.data.lights.new('Inner light', 'POINT')
pl.energy = 4
pl.color = (1.0, 0.92, 0.7)
pl.shadow_soft_size = 0.2
inner = bpy.data.objects.new('Inner light', pl)
inner.location = (0, 0.0, IN_T - 0.08)
scene.collection.objects.link(inner)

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
nt.nodes['Background'].inputs['Strength'].default_value = 1.0
scene.world = world
scene.view_settings.view_transform = 'Standard'   # the page shows colours the same way (no tone curve)
scene.view_settings.look = 'None'

# ---------- baking: what a real-time page cannot work out itself, Cycles works out here ----------
# 1. ambient occlusion on every fixed part (the soft dark in corners, seams and under edges): one image
#    per part, wired to glTF's occlusion slot, so it travels in the GLB
# 2. the machine's soft shadow on the floor, saved as assets/3d/floor-shadow.png for the page
AO_DIR = os.path.join(TEX_DIR, 'ao')
os.makedirs(AO_DIR, exist_ok=True)
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 48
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
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.02)   # its own, non-overlapping UVs
    bpy.ops.object.mode_set(mode='OBJECT')
    safe = re.sub(r'[^A-Za-z0-9]+', '-', o.name).strip('-').lower()
    img = bpy.data.images.new(f'ao-{safe}', size, size, alpha=False)
    img.colorspace_settings.name = 'Non-Color'
    nodes = []
    for slot in o.material_slots:                  # its own copies of its materials
        m = slot.material.copy()
        slot.material = m
        t = m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image = img
        m.node_tree.nodes.active = t
        nodes.append((m, t))
    bpy.ops.object.bake(type='AO', margin=6, use_clear=True)
    path = os.path.join(AO_DIR, f'{img.name}.png')
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    for m, t in nodes:
        nt = m.node_tree
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        nt.links.new(t.outputs['Color'], sep.inputs['Color'])
        gn = nt.nodes.new('ShaderNodeGroup')
        gn.node_tree = gltf_output()
        nt.links.new(sep.outputs['Red'], gn.inputs['Occlusion'])


# a floor under the machine while baking (it darkens the machine's foot too)
bpy.ops.mesh.primitive_plane_add(size=2.6, location=(0, -0.15, 0))
bake_floor = bpy.context.active_object
bake_floor.name = 'bake floor'
bake_floor.data.materials.append(mat('bake floor white', (1, 1, 1), rough=0.9))
moving = re.compile(r'^(Claw|Ball|Glass|SMILE|Sign screen|Coin target|bake floor)')
for o in [o for o in scene.objects if o.type == 'MESH' and not moving.match(o.name)]:
    big = max(o.dimensions)
    bake_ao(o, 1024 if big > 1.0 else 512 if big > 0.25 else 256)

# the floor's own occlusion is the machine's contact shadow: black, its strength in the alpha
world.light_settings.distance = 0.7
fimg = bpy.data.images.new('floor-ao', 1024, 1024, alpha=False)
t = bake_floor.material_slots[0].material.node_tree.nodes.new('ShaderNodeTexImage')
t.image = fimg
bake_floor.material_slots[0].material.node_tree.nodes.active = t
activate(bake_floor)
bpy.ops.object.bake(type='AO', margin=4, use_clear=True)
ao = np.array(fimg.pixels[:], dtype=np.float32).reshape(1024, 1024, 4)[..., 0]
shade = np.zeros((1024, 1024, 4), dtype=np.float32)
shade[..., 3] = np.clip((1 - ao) * 1.15, 0, 1) ** 1.1
simg = bpy.data.images.new('floor-shadow', 1024, 1024, alpha=True)
simg.pixels.foreach_set(shade.ravel())
simg.filepath_raw = os.path.join(SITE, 'assets', '3d', 'floor-shadow.png')
simg.file_format = 'PNG'
simg.save()
bpy.data.objects.remove(bake_floor, do_unlink=True)
scene.render.engine = 'BLENDER_EEVEE'

# ---------- export ----------
os.makedirs(os.path.dirname(GLB), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', export_apply=True, export_yup=True, export_lights=True, export_cameras=False, export_extras=True)

# ---------- the preview: a white floor, a camera at a three-quarter view ----------
bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, 0))
floor = bpy.context.active_object
floor.name = 'Floor (preview only)'
floor.data.materials.append(mat('Floor white', (1, 1, 1), rough=0.9))
bpy.ops.object.camera_add(location=(1.55, -3.1, 1.6), rotation=(math.radians(88), 0, math.radians(27)))
cam = bpy.context.active_object
cam.data.lens = 40
scene.camera = cam
scene.render.engine = 'BLENDER_EEVEE'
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
