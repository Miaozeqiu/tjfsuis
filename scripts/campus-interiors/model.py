"""Original Binhai interiors, built in metres. X right, Y into room, Z up."""

import math
from collections import defaultdict
from random import Random

import bpy
from mathutils import Vector

# In the wall passes the courtyard elevation only contributes light and
# shadow. Interior views of the teaching rooms show its actual windows.
WIDTH, DEPTH, HEIGHT = 7.68, 6.4, 3.84
ROOMS = ("lecture", "seminar", "stacks", "residence")
ROWS = (1.12, 2.26, 3.40, 4.54)
PLASTER = "e2e0d5"
FRAME = "d6dbd9"
STEEL = "828e92"
INK = "293239"
OAK = "bc8962"
BOOKS = ("245571", "a4b2ac", "bf6c43", "932f28", "ede3bd", "879348", "4d3248", "f8f6ef", "486764")


def rgb(col):
    def linear(b):
        s = int(b, 16) / 255
        return s / 12.92 if s <= 0.04045 else ((s + 0.055) / 1.055) ** 2.4

    return tuple(linear(col[i : i + 2]) for i in (0, 2, 4))


def paint(key):
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    mat = bpy.data.materials.new(key)
    mat.use_nodes = True
    pigment = key.removeprefix("+")
    mat.diffuse_color = (*rgb(pigment), 1)
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = mat.diffuse_color
    bsdf.inputs["Roughness"].default_value = 0.63
    bsdf.inputs["Specular IOR Level"].default_value = 0.18 if key in ("193830", PLASTER) else 0.35
    if key.startswith("+"):
        bsdf.inputs["Emission Color"].default_value = mat.diffuse_color
        bsdf.inputs["Emission Strength"].default_value = 7
    if key in (STEEL, FRAME, INK):
        bsdf.inputs["Metallic"].default_value = 0.28
        bsdf.inputs["Roughness"].default_value = 0.36
    if key in (PLASTER, "193830", "dedcd0", "b6afa1", OAK, "957252"):
        # World-sized grain survives larger renders of the editable rooms.
        tex = nodes.new("ShaderNodeTexCoord")
        xyz = nodes.new("ShaderNodeVectorMath")
        xyz.operation = "MULTIPLY"
        wood = key in (OAK, "957252")
        xyz.inputs[1].default_value = (1, 19, 24) if wood else (1, 1, 1)
        noise = nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 4 if wood else 37
        noise.inputs["Detail"].default_value = 3.2
        tint = nodes.new("ShaderNodeMixRGB")
        shade = 0.51 if wood or key == "193830" else 0.81
        tint.inputs[1].default_value = (*[x * shade for x in rgb(key)], 1)
        tint.inputs[2].default_value = mat.diffuse_color
        link(tex.outputs["Object"], xyz.inputs[0])
        link(xyz.outputs[0], noise.inputs[0])
        link(noise.outputs["Fac"], tint.inputs[0])
        link(tint.outputs[0], bsdf.inputs["Base Color"])
    return mat


class Model:
    """Batch by projection plane. Thousands of books need only a few objects."""

    def __init__(self, kind):
        self.kind = kind
        self.w = WIDTH / 2 if kind == "residence" else WIDTH
        self.h = 3.2 if kind == "residence" else HEIGHT
        self.rng = Random(421 + ROOMS.index(kind))
        self.parts = defaultdict(lambda: ([], [], []))

    def solid(self, group, col, a, b):
        vertices, faces, colors = self.parts[group]
        j, n = len(vertices), len(a)
        vertices.extend(a)
        vertices.extend(b)
        faces.append(tuple(range(j + n - 1, j - 1, -1)))
        faces.append(tuple(range(j + n, j + 2 * n)))
        for k in range(n):
            following = (k + 1) % n
            faces.append((j + k, j + following, j + following + n, j + k + n))
        colors.extend([col] * (n + 2))

    def box(self, g, col, x, y, z, w, d, h, angle=0):
        c, s = math.cos(angle), math.sin(angle)

        def rim(dz):
            return [
                (x + c * u * w - s * v * d, y + s * u * w + c * v * d, z + dz * h)
                for u, v in ((-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5))
            ]

        self.solid(g, col, rim(-0.5), rim(0.5))

    def bar(self, g, col, a, b, radius, n=10):
        v = (Vector(b) - Vector(a)).normalized()
        u = v.orthogonal().normalized()
        w = v.cross(u)
        ring = [(u * math.cos(math.tau * i / n) + w * math.sin(math.tau * i / n)) * radius for i in range(n)]
        self.solid(g, col, [Vector(a) + r for r in ring], [Vector(b) + r for r in ring])

    def finish(self):
        for group, (verts, faces, colors) in self.parts.items():
            mesh = bpy.data.meshes.new(group)
            mesh.from_pydata(verts, [], faces)
            colorset = dict.fromkeys(colors)
            for i, key in enumerate(colorset):
                colorset[key] = i
                mesh.materials.append(paint(key))
            mesh.polygons.foreach_set("material_index", [colorset[c] for c in colors])
            mesh.update()
            obj = bpy.data.objects.new(group, mesh)
            bpy.context.scene.collection.objects.link(obj)
            obj["pass"] = group
            if group == "daylight":
                obj.visible_shadow = obj.visible_diffuse = obj.visible_glossy = False
                obj.visible_transmission = obj.visible_volume_scatter = False
            elif group != "outside":
                bevel = obj.modifiers.new("Edge highlights", "BEVEL")
                bevel.width = 0.004 if group.startswith("row") else 0.002
                bevel.segments = 2
                bevel.use_clamp_overlap = False
                bevel.harden_normals = True
                obj.modifiers.new("Flat faces", "WEIGHTED_NORMAL")
        self.parts.clear()

    def light(self, name, x, y, z, watts, color, w=1.0, d=0.3, towards=(0, 0, -1)):
        lamp = bpy.data.lights.new(name, "AREA")
        lamp.shape = "RECTANGLE"
        lamp.energy, lamp.color = watts, rgb(color)
        lamp.size, lamp.size_y = w, d
        obj = bpy.data.objects.new(name, lamp)
        bpy.context.scene.collection.objects.link(obj)
        obj.location = x, y, z
        obj.rotation_euler = Vector(towards).to_track_quat("-Z", "Y").to_euler()

    def shell(self):
        box, w, h, d = self.box, self.w, self.h, DEPTH
        dorm = self.kind == "residence"
        box("rear", PLASTER, 0, d + 0.08, h / 2, w + 0.22, 0.16, h + 0.1)
        box("rear", "6a6561", 0, d - 0.016, 0.076, w, 0.032, 0.152)
        for sign, label in ((-1, "left"), (1, "right")):
            box(label, PLASTER, sign * (w / 2 + 0.08), d / 2, h / 2, 0.16, d + 0.2, h + 0.1)
            box(label, "6a6561", sign * (w / 2 - 0.016), d / 2, 0.076, 0.032, d, 0.152)
        box("floor", "b6afa1", 0, d / 2, -0.061, w + 0.03, d + 0.04, 0.115)
        for i in range(round(w / 0.64)):
            for j in range(10):
                box(
                    "floor",
                    self.rng.choice(("dedcd0", "cecac1", "d6d6cf")),
                    -w / 2 + 0.32 + i * 0.64,
                    0.32 + j * 0.64,
                    -0.008,
                    0.638,
                    0.638,
                    0.016,
                )
        box("ceiling", "f1f0e7", 0, d / 2, h + 0.072, w + 0.18, d + 0.04, 0.144)
        if self.kind == "stacks":
            for i in range(13):
                box("ceiling", "999b93", i * 0.64 - w / 2, d / 2, h - 0.006, 0.021, d, 0.014)
            for j in range(10):
                box("ceiling", "999b93", 0, j * 0.64, h - 0.006, w, 0.022, 0.014)
        else:
            for y in (0.24, 3.24, 6.2):
                box("ceiling", PLASTER, 0, y, h - 0.138, w, 0.31, 0.284)
        teaching = self.kind in ("lecture", "seminar")
        for y in (1.32, 3.20, 5.22) if teaching else (1.32, 3.76, 5.58):
            for x in (0,) if dorm else (-2.45, 0.0, 2.45):
                drop = 0.372 if teaching else 0.115
                if teaching:
                    for end in (-1, 1):
                        self.bar("ceiling", STEEL, (x + end * 0.46, y, h - 0.34), (x + end * 0.46, y, h), 0.012)
                box("ceiling", STEEL, x, y, h - drop, 1.34, 0.235, 0.082)
                for s in (-1, 1):
                    box("ceiling", "+fffaed", x, y + 0.061 * s, h - drop - 0.049, 1.22, 0.057, 0.028)
                self.light(
                    "Fluorescent strip",
                    x,
                    y,
                    h - drop - 0.08,
                    13 if dorm else 20,
                    "fff2df" if self.kind in ("stacks", "residence") else "f3f7ff",
                    1.22,
                    0.215,
                )
        if teaching:
            self.window_wall()
        else:
            sill = 0.7 if dorm else 0.89
            for z0, z1 in ((0, sill), (h - 0.57, h)):
                box("outside", PLASTER, 0, -0.11, (z0 + z1) / 2, w, 0.22, z1 - z0)
            for s in (-1, 1):
                box("outside", PLASTER, s * (w / 2 - 0.24), -0.12, h / 2, 0.48, 0.24, h)
            if not dorm:
                box("outside", PLASTER, 0, -0.1, h / 2, 1.1, 0.2, h)
            for x in (-0.63, 0.63) if dorm else (-2.4, -1.45, 1.45, 2.4):
                box("outside", FRAME, x, -0.136, h / 2, 0.052, 0.1, h)
            box("outside", FRAME, 0, -0.12, h - 0.97, w, 0.11, 0.066)
        self.light(
            "Open sky", 0, -0.47, 1.86, 360 if dorm else 885 if teaching else 640, "e2f1ff", w, 2.9, (0, 1, 0)
        )
        self.light(
            "Courtyard sun", -3.4, -5.7, 4.4, 2750 if dorm else 5100, "ffdfa8", 0.48, 0.48, (0.52, 1, -0.37)
        )

    def door(self, x):
        b, y = self.box, DEPTH
        b("rear", "424b50", x, y - 0.052, 1.23, 1.125, 0.104, 2.46)
        b("rear", "728481", x, y - 0.116, 1.189, 0.98, 0.05, 2.358)
        for z in (0.62, 1.72):
            b("rear", FRAME, x, y - 0.156, z, 0.809, 0.036, 0.897)
            b("rear", "b4bdba" if z < 1 else "374f59", x, y - 0.185, z, 0.744, 0.033, 0.832)
        b("rear", STEEL, x - 0.36, y - 0.178, 1.09, 0.073, 0.06, 0.21)
        b("rear", INK, x - 0.286, y - 0.226, 1.095, 0.193, 0.049, 0.038)
        b("rear", "435953", x, y - 0.058, 2.713, 0.94, 0.076, 0.39)
        for k in range(3):
            b("rear", "a3c2c3", x - 0.3 + 0.3 * k, y - 0.109, 2.713, 0.268, 0.038, 0.316)

    def clock(self, x, z, front=False):
        def draw(col, a, b, radius, n=10):
            if front:

                def point(p):
                    return DEPTH - p[1] - self.w / 2, DEPTH / 2 + p[0], p[2]

                self.bar("left", col, point(a), point(b), radius, n)
            else:
                self.bar("rear", col, a, b, radius, n)

        for y, r, col in ((0.074, 0.209, INK), (0.089, 0.186, "fbf5de")):
            draw(col, (x, DEPTH - y, z), (x, DEPTH - y + 0.05, z), r, 48)
        for a in range(12):
            dx, dz = math.sin(math.pi * a / 6), math.cos(math.pi * a / 6)
            draw(
                INK,
                (x + 0.143 * dx, DEPTH - 0.098, z + 0.143 * dz),
                (x + 0.169 * dx, DEPTH - 0.098, z + 0.169 * dz),
                0.008,
            )
        for dx, dz in ((-0.082, 0.054), (0.10, 0.115)):
            draw(INK, (x, DEPTH - 0.109, z), (x + dx, DEPTH - 0.109, z + dz), 0.012)

    def notice(self, side, y, wide=1.4):
        g = "right" if side > 0 else "left"

        def card(color, inset, offset, z, width, height):
            self.box(g, color, side * (self.w / 2 - inset), y + offset, z, 0.021, width, height)

        card(STEEL, 0.034, 0, 1.84, wide + 0.094, 1.03)
        card("355b61", 0.055, 0, 1.84, wide, 0.934)
        for i in range(5):
            a = wide * (i - 2) * 0.19
            h = self.rng.uniform(0.23, 0.52)
            card(self.rng.choice(("fffbf5", "dbc6a0", "e7ebde")), 0.074, a, 2.16 - h / 2, wide * 0.162, h)
            card(self.rng.choice(BOOKS), 0.092, a, 2.06, wide * 0.143, 0.055)
            card("8a3a2a", 0.102, a, 2.135, 0.027, 0.028)
        card("d18b40", 0.079, -wide * 0.19, 1.534, wide * 0.51, 0.157)

    def window_wall(self):
        # Only the long edge y=0 opens to the courtyard. Two high-silled
        # bays line up with the exterior pair in the in-game mesh.
        b, w, h = self.box, self.w, self.h
        g = "windows"
        for y0, y1 in ((0, 0.94), (3.12, h)):
            b(g, PLASTER, 0, -0.085, (y0 + y1) / 2, w, 0.17, y1 - y0)
        for x, thickness in ((-3.42, 0.84), (0, 1.32), (3.42, 0.84)):
            b(g, PLASTER, x, -0.094, 2.03, thickness, 0.188, 2.18)
        # Outside brick leaf and the pale stone sill. Both project into
        # the incoming sunlight, and are visible in the cutaway.
        for z0, z1 in ((0.012, 0.922), (3.122, h)):
            b(g, "a05947", 0, -0.202, (z0 + z1) / 2, w, 0.059, z1 - z0)
        for x, width in ((-3.42, 0.84), (0, 1.32), (3.42, 0.84)):
            b(g, "a05947", x, -0.215, 2.022, width, 0.057, 2.201)
        for mid in (-1.83, 1.83):
            for j in range(4):
                b(g, FRAME, mid + (j - 1.5) * 0.78, -0.072, 2.03, 0.072, 0.12, 2.18)
            for z in (0.98, 2.543, 3.081):
                b(g, FRAME, mid, -0.072, z, 2.34, 0.12, 0.077)
            b(g, "d7d4c6", mid, -0.017, 0.93, 2.58, 0.37, 0.065)
            b(g, "d7d4c6", mid, -0.206, 0.915, 2.57, 0.27, 0.082)
            b(g, STEEL, mid, 0.104, 3.258, 2.92, 0.058, 0.061)
            for edge in (-1, 1):
                for i in range(6):
                    x = mid + edge * (1.057 + i * 0.071)
                    self.bar(g, "638896", (x, 0.142, 0.525), (x, 0.139, 3.252), 0.054)
        # A bright sky beyond the exterior frame, invisible to shadow rays.
        b("daylight", "+c1dfec", 0, -1.18, 1.94, 12, 0.031, 6)

    def seat(self, group, x, y, col):
        # The front of every seat faces -X, not the windows at -Y.
        b = self.box
        for s in (-1, 1):
            v = y + s * 0.207
            self.bar(group, STEEL, (x + 0.078, v, 0.168), (x + 0.294, v, 0.467), 0.022)
            self.bar(group, STEEL, (x + 0.294, v, 0.467), (x + 0.545, v, 0.50), 0.022)
            self.bar(group, STEEL, (x + 0.545, v, 0.5), (x + 0.612, v, 0.722), 0.022)
        b(group, col, x + 0.364, y, 0.474, 0.364, 0.529, 0.052)
        outline = [
            (-0.239, 0.512),
            (0.239, 0.512),
            (0.261, 0.824),
            (0.254, 0.894),
            (0.234, 0.93),
            (0.194, 0.941),
            (-0.194, 0.941),
            (-0.234, 0.93),
            (-0.254, 0.894),
            (-0.261, 0.824),
        ]

        def edge(offset):
            return [(x + 0.562 + offset + 0.194 * (z - 0.62) - 0.7 * u * u, y + u, z) for u, z in outline]

        self.solid(group, col, edge(-0.028), edge(0.028))
        b(group, "819092", x + 0.586, y, 0.576, 0.025, 0.387, 0.069)
        for s in (-1, 1):
            v = y + s * 0.146
            self.bar(group, STEEL, (x + 0.583, v, 0.578), (x + 0.612, v, 0.578), 0.014)
        for k in range(3):
            b(
                group,
                "a1acac" if col == "c9d0ca" else "28628c",
                x + 0.626 + 0.004 * k,
                y,
                0.769 + k * 0.024,
                0.014,
                0.238,
                0.011,
            )

    def lettering(self, group, text, xyz, size, tint):
        font = bpy.data.curves.new("Chalk", "FONT")
        font.body = text
        font.size = size
        font.space_line = 1.35
        font.shear = 0.15
        font.materials.append(paint(tint))
        obj = bpy.data.objects.new("Chalk", font)
        bpy.context.scene.collection.objects.link(obj)
        obj["pass"] = group
        obj.location = xyz
        obj.rotation_euler.x = math.pi / 2
        if group == "left":
            obj.rotation_euler.z = math.pi / 2

    def board(self):
        def point(x, z):
            return -self.w * 0.5 + 0.134, DEPTH / 2 + x, z

        self.lettering("left", "Unit 3     On campus", point(-1.62, 2.198), 0.155, "d5dcc5")
        self.lettering(
            "left", "across from   /   next to\nbetween   /   behind", point(-1.588, 1.904), 0.119, "bdd1cd"
        )
        self.box("left", "c4ad84", *point(-0.975, 2.13), 0.005, 1.38, 0.01)
        for x, z in ((0.48, 1.939), (1.0, 1.931), (1.439, 1.532), (0.87, 1.532)):
            for sign in (-1, 1):
                self.box("left", "abc2ad", *point(x + sign * 0.155, z), 0.006, 0.009, 0.232)
                self.box("left", "abc2ad", *point(x, z + sign * 0.116), 0.006, 0.31, 0.01)
        for a, b in (
            ((0.252, 1.73), (1.35, 1.73)),
            ((1.35, 1.73), (1.35, 2.173)),
            ((1.35, 2.173), (1.267, 2.08)),
            ((1.35, 2.173), (1.431, 2.075)),
        ):
            self.bar("left", "d6ba79", point(*a), point(*b), 0.009)

    def plant(self, group, x, y, z, scale=1.0):
        def p(a, b, c):
            return x + a * scale, y + b * scale, z + c * scale

        self.bar(group, "a4684e", p(0, 0, 0), p(0, 0, 0.27), 0.17 * scale, 24)
        self.bar(group, "623828", p(0, 0, 0.27), p(0, 0, 0.283), 0.159 * scale, 24)
        for i in range(23):
            a = i * 2.4
            h = self.rng.uniform(0.66, 1.24)
            dx, dy = math.sin(a), math.cos(a)
            self.bar(group, "34442b", p(0, 0, 0.28), p(dx * 0.23, dy * 0.23, h - 0.09), 0.006 * scale, 6)
            blade = [
                p(dx * r - dy * t, dy * r + dx * t, u)
                for r, t, u in (
                    (0.08, 0, h - 0.23),
                    (0.257, 0.086, h - 0.078),
                    (0.374, 0, h),
                    (0.241, -0.085, h - 0.054),
                )
            ]
            self.solid(
                group,
                self.rng.choice(("486c42", "758145", "2f5c40")),
                blade,
                [(px, py, pz + 0.006) for px, py, pz in blade],
            )

    def class_furniture(self, seminar):
        # Six desk rows run across the room. Bake a side profile of the first
        # seat in each and the orthogonal faces of one entire row. Reuse the
        # captures where the same furniture repeats, without flattening its depth.
        b = self.box
        for i in range(6):
            x = -2.14 + i * 0.98
            for mid, n in ((1.0, 2), (3.2, 3), (5.4, 2)):
                width = 0.60 * n + 0.046
                b("desks", "dcb88a" if seminar else "1589b4", x, mid, 0.752, 0.421, width, 0.056)
                group = "rail" if i == 2 else "fittings"
                # A narrow lip also appears in the upright captures, so a
                # grazing ray can see the edge of the desktop.
                edge = "946436" if seminar else "106690"
                b(group, edge, x + 0.208, mid, 0.752, 0.018, width, 0.049)
                if mid == 1.0:
                    b("profile", edge, x, mid - width / 2, 0.752, 0.422, 0.011, 0.050)
                b(group, "966f4c" if seminar else "185e86", x, mid, 0.701, 0.09, width, 0.073)
                for z in (0.548, 0.659):
                    b(group, "606a70", x - 0.089, mid, z, 0.038, width - 0.131, 0.034)
                for j in range(n):
                    v = mid + (j - (n - 1) * 0.5) * 0.6
                    profile = " profile" if v < 1.0 else ""
                    self.seat(
                        ("chairs" if i == 2 else "fittings") + profile, x, v, "126d9f" if seminar else "c9d0ca"
                    )
                    # A fixed steel standard anchored to the floor, with a
                    # cantilevered seat and a light wire book rack.
                    g = group + profile
                    self.bar(g, STEEL, (x + 0.093, v, 0.045), (x - 0.016, v, 0.729), 0.041, 12)
                    self.bar(g, "5c6367", (x + 0.093, v, 0.016), (x + 0.093, v, 0.047), 0.115, 16)
                    b(g, "68777c", x + 0.055, v, 0.265, 0.087, 0.494, 0.057)
                    b(g, STEEL, x - 0.106, v, 0.693, 0.246, 0.048, 0.049)
                    for a in (-1, 1):
                        self.bar(
                            g, STEEL, (x - 0.086, v + a * 0.222, 0.551), (x + 0.139, v + a * 0.222, 0.551), 0.011
                        )
                        self.bar(
                            g, STEEL, (x + 0.139, v + a * 0.222, 0.551), (x + 0.139, v + a * 0.222, 0.726), 0.011
                        )
                    if self.rng.random() < 0.21:
                        self.book(x + 0.018, v, 0.789)

    def classroom(self):
        # Local +X runs from the blackboard to the back row; +Y runs from
        # the outer wall to the corridor. Based on P43 and P44, not a survey.
        b, h, d = self.box, self.h, DEPTH
        seminar = self.kind == "seminar"
        self.door(-3.101)
        self.door(3.078)
        # P43: transom lights, a pocket organiser and teaching notices on
        # the corridor side. The two end walls have no windows.
        for x in (-1.73, 0.061, 1.826):
            b("rear", FRAME, x, d - 0.044, 2.731, 1.512, 0.073, 0.429)
            for k in (-1, 0, 1):
                b("rear", "726f62", x + k * 0.483, d - 0.091, 2.735, 0.429, 0.024, 0.305)
        b("rear", "344c5a", -1.973, d - 0.074, 1.478, 0.776, 0.1, 1.546)
        for j in range(10):
            for k in range(5):
                x = -2.262 + k * 0.144
                b("rear", "476171", x, d - 0.129, 0.817 + j * 0.142, 0.133, 0.025, 0.105)
                b("rear", "c5c7bb", x, d - 0.146, 0.839 + j * 0.142, 0.064, 0.017, 0.029)
        for k in range(3):
            x = 0.668 * k - 0.414
            b("rear", STEEL, x, d - 0.047, 1.868, 0.52, 0.055, 0.736)
            b("rear", "f3efdf", x, d - 0.078, 1.868, 0.462, 0.026, 0.69)
            b("rear", "508296" if k != 2 else "914337", x, d - 0.10, 2.147, 0.464, 0.02, 0.088)
            for j in range(6):
                b("rear", "888582", x, d - 0.103, 2.029 - j * 0.069, 0.391 - 0.052 * (j % 3), 0.014, 0.016)
        b("rear", "c4c3b6", 0, d - 0.036, 0.47, 7.68, 0.036, 0.053)
        for x in (-2.407, -0.981, 1.64, 2.343):
            b("rear", FRAME, x, d - 0.075, 0.871, 0.138, 0.043, 0.118)
        self.notice(1, 2.88, 2.16)
        b("right", OAK, 3.727, 4.969, 0.52, 0.237, 1.482, 1.026)
        b("right", "86684e", 3.687, 4.969, 1.036, 0.319, 1.527, 0.065)
        for j in range(4):
            b("right", "e0c599", 3.602, 4.432 + j * 0.363, 0.574, 0.048, 0.348, 0.869)
        for s in (-1, 1):
            b("right", FRAME, 3.692, 3.2 + s * 1.961, 3.102, 0.278, 1.182, 0.307)
            b("right", "4f5456", 3.544, 3.2 + s * 1.961, 3.021, 0.058, 1.065, 0.043)

        # End-wall coordinates: horizontal u from the board centre, v from
        # the front plaster towards the desks. The clock and chalk lettering
        # rotate with the board in the source geometry and all captures.
        x = -self.w / 2

        def front(col, u, v, z, width, deep, height, group="left"):
            b(group, col, x + v, d / 2 + u, z, deep, width, height)

        for col, z, width, height, out in (
            (STEEL, 1.807, 3.85, 1.376, 0.07),
            ("193830", 1.807, 3.751, 1.274, 0.097),
            (INK, 1.148, 3.957, 0.041, 0.154),
            (FRAME, 1.179, 3.919, 0.023, 0.15),
            (FRAME, 2.547, 3.853, 0.066, 0.086),
        ):
            front(col, 0, out, z, width, 0.057, height)
        for u in (-1.26, -0.064, 1.23):
            front("cda572" if u > 1 else "efebc8", u, 0.156, 1.208, 0.13, 0.05, 0.041)
        self.clock(1.497 if seminar else 0, 2.886, front=True)
        if seminar:
            front("453e38", -0.326, 0.172, 1.991, 2.72, 0.04, 1.53)
            front("f5f1db", -0.326, 0.202, 1.991, 2.62, 0.04, 1.45)
            front("45484a", -0.326, 0.186, 2.795, 2.88, 0.112, 0.123)
            front(INK, -0.326, 0.19, 1.237, 2.73, 0.048, 0.072)
        else:
            self.board()
        for s in (-1, 1):
            front(INK, s * 2.723, 0.149, 3.194, 0.32, 0.27, 0.406)
            for i in range(5):
                front("535964", s * 2.723, 0.289, 3.076 + 0.055 * i, 0.251, 0.027, 0.018)
        front(OAK, 1.405, 0.349, 0.522, 1.036, 0.536, 1.023, "lectern")
        front("644532", 1.405, 0.349, 1.035, 1.099, 0.596, 0.068, "lectern")
        front("ae7248", 1.405, 0.627, 0.52, 0.84, 0.034, 0.796, "lectern")
        front(INK, 1.405, 0.4, 1.204, 0.468, 0.048, 0.29)
        front("d5d3cb", -1.369, 0.161, 3.052, 1.079, 0.312, 0.283)
        front("6c7271", -1.369, 0.318, 2.954, 0.95, 0.019, 0.049)
        for u in (-2.609, -2.148, 2.403):
            front("758284", u, 0.047, 1.99, 0.377, 0.054, 0.642)
            front("e5e1d3", u, 0.079, 1.99, 0.338, 0.036, 0.517)
            front("577288", u, 0.106, 2.195, 0.337, 0.018, 0.042)
            for j in range(6):
                front("9d9990", u, 0.102, 2.106 - 0.055 * j, 0.259 - (j % 3) * 0.022, 0.009, 0.009)
        self.plant("left", x + 0.268, 0.528, 0.02, 1.165)
        b("projector", INK, -0.935, d / 2, h - 0.36, 0.049, 0.050, 0.756)
        b("projector", STEEL, -0.935, d / 2, h - 0.30, 0.069, 0.073, 0.075)
        b("projector", STEEL, -0.935, d / 2, h - 0.691, 0.227, 0.216, 0.047)
        b("projector", "ddd8cc", -0.935, d / 2, h - 0.772, 0.386, 0.453, 0.157)
        b("projector", "454e50", -0.935, d / 2, h - 0.851, 0.343, 0.392, 0.013)
        for k in range(8):
            b("projector", "51595b", -0.825 - 0.031 * k, d / 2 - 0.231, h - 0.78, 0.015, 0.024, 0.064)
        for v in (-0.131, -0.038, 0.054, 0.135):
            b("projector", INK, -0.739, d / 2 + v, h - 0.781, 0.018, 0.071, 0.044)
        for col, r, x0 in ((INK, 0.068, -1.167), ("446376", 0.049, -1.178)):
            self.bar("projector", col, (x0, d / 2 + 0.097, h - 0.778), (-1.12, d / 2 + 0.097, h - 0.778), r, 24)
        self.class_furniture(seminar)

    def book(self, x, y, z):
        col = self.rng.choice(BOOKS)
        angle = self.rng.uniform(-0.3, 0.3)
        for dz, c in ((0.0, col), (0.016, "efe3c5"), (0.03, col)):
            self.box("desks", c, x, y, z + dz, 0.226, 0.296, 0.014, angle)

    def library(self):
        b, rng = self.box, self.rng
        self.door(0.0)
        self.clock(0, 3.234)
        self.plant("row1", -0.43, 2.332, 0.01, 0.91)
        for s in (-1, 1):
            b("ceiling", FRAME, s * 3.02, 2.78, self.h - 0.026, 1.05, 0.8, 0.075)
            for i in range(12):
                b("ceiling", STEEL, s * 3.02, 2.444 + 0.063 * i, self.h - 0.07, 1.01, 0.029, 0.021)
        self.notice(-1, 1.77)
        for s in (-1, 1):
            g = "left" if s < 0 else "right"
            for y in (1.11, 4.21, 5.82):
                b(g, "babcba", s * (self.w / 2 - 0.066), y, 1.92, 0.17, 0.139, 3.84)
            # Stagger the stacks so one can see down the aisle.
            for i, y in enumerate((ROWS[2], ROWS[3], 6.13)):
                g = ("row2", "row3", "rear")[i]
                for j in range(3):
                    x = s * (1.116 + j * 0.961) + s * (0.238 if i % 2 == 0 else 0.066)
                    b(g, "5e5e55", x, y + 0.126, 1.17, 0.948, 0.109, 2.18)
                    for end in (-1, 1):
                        b(g, "b7bfc1", x + 0.457 * end, y, 1.154, 0.044, 0.447, 2.266)
                    for k in range(7):
                        z = 0.117 + 0.348 * k
                        b(g, "c9cfc7", x, y, z, 0.959, 0.461, 0.043)
                        if k == 6:
                            continue
                        u = x - 0.43
                        while u < x + 0.37:
                            width = rng.uniform(0.028, 0.079)
                            height = rng.uniform(0.186, 0.31)
                            b(
                                g,
                                rng.choice(BOOKS),
                                u + width / 2,
                                y - 0.071,
                                z + 0.025 + height / 2,
                                width - 0.004,
                                0.256,
                                height,
                            )
                            if rng.random() > 0.24:
                                b(g, "ede9da", u + width / 2, y - 0.206, z + 0.084, width - 0.005, 0.014, 0.042)
                            u += width
                    b(g, "eeebe6", x, y - 0.051, 2.277, 0.952, 0.36, 0.138)
                    b(g, "375665", x, y - 0.237, 2.277, 0.33, 0.034, 0.112)
        for j, y in enumerate(ROWS[:2]):
            g = "row" + str(j)
            for x in (-2.09, 1.93):
                b("desks", OAK, x, y, 0.756, 2.472, 0.618, 0.066)
                b(g, "957252", x, y, 0.674, 2.41, 0.196, 0.127)
                for s in (-1, 1):
                    b(g, "524b40", x + s * 1.07, y, 0.352, 0.094, 0.14, 0.708)
                for a in range(-1, 2):
                    u = x + 0.756 * a
                    b(g, "7b3929", u, y - 0.43, 0.763, 0.49, 0.105, 0.565)
                    b(g, "a86346", u, y - 0.292, 0.466, 0.484, 0.417, 0.081)
                    for s in (-1, 1):
                        b(g, STEEL, u + s * 0.203, y - 0.394, 0.238, 0.046, 0.051, 0.476)
                    b(g, STEEL, u, y + 0.104, 0.953, 0.038, 0.041, 0.345)
                    b(g, "415d51", u, y + 0.104, 1.128, 0.583, 0.198, 0.097)
                    b(g, "+fce5ac", u, y + 0.104, 1.063, 0.535, 0.163, 0.04)
                    for k in range(rng.randint(1, 4)):
                        self.book(u - 0.123, y - 0.072, 0.805 + k * 0.049)

    def residence(self):
        b = self.box
        self.door(0)
        b("rear", FRAME, 0, 6.174, 2.987, 1.014, 0.346, 0.236)
        b("rear", "3b4142", 0, 5.989, 2.931, 0.837, 0.022, 0.046)
        for dy in (1.91, 4.675):
            self.bar("ceiling", STEEL, (0, dy, 2.84), (0, dy, 3.199), 0.027)
            self.bar("ceiling", FRAME, (0, dy, 2.825), (0, dy, 2.952), 0.115, 22)
            for i in range(3):
                a = 0.4 + i * math.tau / 3
                b(
                    "ceiling",
                    "b6b6aa",
                    0.346 * math.cos(a),
                    dy + 0.346 * math.sin(a),
                    2.899,
                    0.568,
                    0.101,
                    0.022,
                    a,
                )
        for s in (-1, 1):
            g = "left" if s < 0 else "right"
            x = s * 1.403
            for k, y in enumerate((2.0, 4.62)):
                textile = ("48647a", "ab685d", "759091", "e3b779")[k * 2 + int(s > 0)]
                b(g, "dac5a3", x, y, 0.751, 0.917, 2.241, 1.493)
                b(g, "eadbbf", x - s * 0.467, y + 0.72, 0.756, 0.064, 0.79, 1.44)
                b(g, "a58968", x - s * 0.449, y - 0.45, 0.43, 0.053, 1.318, 0.625)
                b(g, "715e4d", x - s * 0.475, y - 0.45, 1.124, 0.088, 1.321, 0.655)
                b(g, "d7b27f", x - s * 0.496, y - 0.45, 0.751, 0.108, 1.409, 0.062)
                for i in range(11):
                    b(g, self.rng.choice(BOOKS), x - s * 0.52, y - 0.86 + i * 0.047, 1.246, 0.062, 0.039, 0.266)
                b(g, "ecdfcb", x - s * 0.52, y - 0.477, 1.075, 0.072, 1.236, 0.043)
                b(g, INK, x - s * 0.52, y - 0.477, 0.938, 0.065, 0.437, 0.222)
                b(g, FRAME, x, y, 1.635, 1.028, 2.316, 0.131)
                b(g, textile, x, y, 1.793, 0.954, 2.214, 0.186)
                b(g, "e7e4da", x, y + 0.852, 1.913, 0.692, 0.403, 0.128)
                for j in range(3):
                    b(g, "778e85" if s < 0 else "c08365", x, y - 0.824, 1.928 + j * 0.058, 0.833, 0.404, 0.053)
                for j in range(6):
                    b(g, "ddddce", x - s * 0.47, y + 0.402 + j * 0.074, 1.369, 0.057, 0.046, 0.146)
                self.bar(g, STEEL, (x - s * 0.525, y + 0.456, 0.973), (x - s * 0.576, y + 0.456, 0.973), 0.033)
                b(g, "efe6cc", x - s * 0.499, y + 0.638, 1.228, 0.027, 0.194, 0.203)
                for offset in (-1.12, 0.9):
                    for z in (1.95, 2.182):
                        b(g, FRAME, x - s * 0.486, y + offset * 0.399, z, 0.051, 0.915, 0.044)
                    for j in (-1, 1):
                        b(g, FRAME, x - s * 0.486, y + offset * 0.399 + j * 0.43, 1.91, 0.045, 0.063, 0.572)
                for i in range(6):
                    b(g, FRAME, x - s * 0.56, y + 0.983, 0.264 + 0.274 * i, 0.072, 0.462, 0.041)
                for off in (0.768, 1.195):
                    b(g, FRAME, x - s * 0.56, y + off, 0.89, 0.065, 0.063, 1.78)
            for j, y in enumerate((0.88, 3.12, 3.50, 5.74)):
                g = "row" + str(j)
                b(g, "c6ad87", x, y, 0.781, 0.87, 0.091, 1.49)
                b(g, FRAME, x, y, 1.622, 1.017, 0.085, 0.136)
                b(g, "a6b3ba" if s < 0 else "8da3a4", x, y, 1.813, 0.918, 0.084, 0.235)
                for u in (-0.479, 0.479):
                    b(g, FRAME, x + u, y, 1.107, 0.05, 0.068, 2.174)
                for z in (1.904, 2.155):
                    b(g, FRAME, x, y, z, 0.978, 0.075, 0.043)
                if j % 2 == 0:
                    b(g, "ac8d66", x, y - 0.058, 0.768, 0.061, 0.032, 1.471)
                    b(g, "64594a", x + s * 0.111, y - 0.071, 0.835, 0.037, 0.069, 0.154)
                if j % 2 == 0:
                    b("desks", "bac6ca" if s < 0 else "9faba9", x, y + 1.12, 1.907, 0.934, 2.23, 0.032)


def build(kind):
    room = Model(kind)
    room.shell()
    if kind == "residence":
        room.residence()
    elif kind == "stacks":
        room.library()
    else:
        room.classroom()
    room.finish()
    return room
