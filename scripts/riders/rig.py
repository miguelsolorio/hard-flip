"""Run from project root with blender -b --factory-startup -P scripts/riders/rig.py
The per-scan landmarks are in thousandths of standing height, +Z forward and +Y up.
"""

import bpy, sys
from pathlib import Path
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parents[2]
art = root / "art/riders"
names = ("kai", "nova", "axel")
# Center hip, knee, ankle, toe splay, shoulder, elbow, wrist, fingertips, neck, crotch.
fits = [
    (
        (59, 447, -3),
        (68, 248, -10),
        (76, 56, -43),
        0.20,
        (121, 759, -20),
        (232, 671, -8),
        (310, 595, 34),
        (345, 492, 63),
        (0, 835, -14),
        372,
    ),
    (
        (62, 507, 14),
        (113, 278, 6),
        (153, 61, -29),
        0.25,
        (104, 761, 3),
        (226, 670, -6),
        (317, 588, 14),
        (342, 515, 26),
        (0, 826, 20),
        432,
    ),
    (
        (60, 463, -26),
        (87, 257, -24),
        (104, 56, -70),
        0.30,
        (125, 754, -43),
        (241, 704, -53),
        (328, 686, 23),
        (360, 610, 89),
        (0, 822, -18),
        383,
    ),
]


def ease(a, b, x):
    t = max(0, min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def vec(p):
    return Vector((p[0], -p[2], p[1]))


def unit(p):
    return vec(p) * 0.00176


def bake_occlusion(mesh, weld, a, b, count):
    # A short visibility bake only captures local cavities. Longer rays would
    # bake the A-pose arm shadows into the shirt even with raised arms.
    geo = mesh.data
    geo.update()
    tree = BVHTree.FromPolygons(
        [v.co for v in geo.vertices], [p.vertices[:] for p in geo.polygons]
    )
    rays = []
    for k in range(64):
        z = (k + 0.5) / 32 - 1
        r = (1 - z * z) ** 0.5
        theta = k * 2.39996323
        rays.append(Vector((r * np.cos(theta), r * np.sin(theta), z)))
    ao = np.ones(len(count))
    for i in np.unique(weld, return_index=True)[1]:
        v = geo.vertices[int(i)]
        n = v.normal
        origin = v.co + n * 0.0018
        occlusion = 0.0
        for ray in rays:
            cosine = n.dot(ray)
            if cosine <= 0:
                continue
            d = tree.ray_cast(origin, ray, 0.105)[3]
            if d is not None:
                occlusion += cosine * (1 - d / 0.105)
        ao[weld[i]] = max(0.65, 1 - 0.64 * occlusion / 16)
    for _ in range(2):
        ao = (
            0.6 * ao + 0.4 * np.bincount(a, weights=ao[b], minlength=len(count)) / count
        )
    color = geo.color_attributes.new(
        name="Occlusion", type="FLOAT_COLOR", domain="POINT"
    )
    rgba = np.ones((len(weld), 4), dtype=np.float32)
    rgba[:, :3] = ao[weld, None]
    color.data.foreach_set("color", rgba.ravel())
    geo.color_attributes.active_color = color


def rig(i):
    name = names[i]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(art / f"source-{i}.glb"))
    (mesh,) = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    mesh.name = name
    mesh.data.name = name + " scan"
    mesh.data.materials[0].name = name + " PBR"
    points = np.array([mesh.matrix_world @ v.co for v in mesh.data.vertices])
    # All three sources face +X. Express them in Blender's front view.
    pts = points[:, [1, 2, 0]]
    pts[:, 1] -= pts[:, 1].min()
    pts *= 1000 / np.ptp(pts[:, 1])
    pts[:, 0] -= np.median(pts[(pts[:, 1] > 440) & (pts[:, 1] < 730), 0])
    pts[:, 2] -= np.median(pts[(pts[:, 1] > 580) & (pts[:, 1] < 820), 2])
    mesh.parent = None
    mesh.matrix_world.identity()
    hip, knee, ankle, toe, shoulder, elbow, wrist, finger, neck, crotch = fits[i]
    center = (0, *hip[1:])
    chest = (0, hip[1] + (shoulder[1] - hip[1]) * 0.51, shoulder[2])
    waist = (0, hip[1] + (shoulder[1] - hip[1]) * 0.19, hip[2])
    mid_back = (np.array(waist) + np.array(chest)) * 0.5
    armature = bpy.data.armatures.new(name + " skeleton")
    rig = bpy.data.objects.new(name + " rig", armature)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")

    def bone(key, a, b, parent=None, up=(0, 0, 1)):
        j = armature.edit_bones.new(key)
        j.head = unit(a)
        j.tail = unit(b)
        j.align_roll(vec(up))
        if parent:
            j.parent = armature.edit_bones[parent]

    bone("pelvis", center, waist)
    bone("lumbar", waist, mid_back, "pelvis")
    bone("spine", mid_back, chest, "lumbar")
    collar = (0, shoulder[1] + 19, shoulder[2])
    bone("chest", chest, collar, "spine")
    bone("neck", collar, neck, "chest")
    bone("head", neck, (0, 990, neck[2]), "neck")
    if i == 1:
        bone("braid", (33, 930, -32), (56, 789, -58), "head")
    for sign, suffix in ((1, "L"), (-1, "R")):

        def flip(p):
            return sign * p[0], p[1], p[2]

        def make(key, a, b, parent, up=(0, 0, 1)):
            bone(key + suffix, flip(a), flip(b), parent, up)

        make("thigh", hip, knee, "pelvis")
        make("shin", knee, ankle, "thigh" + suffix)
        make(
            "knee",
            knee,
            np.array(knee) * 0.75 + np.array(ankle) * 0.25,
            "thigh" + suffix,
        )
        make(
            "foot",
            ankle,
            (ankle[0] + toe * 100, ankle[1], ankle[2] + 100),
            "shin" + suffix,
            (0, 1, 0),
        )
        make("clavicle", (18, shoulder[1] - 6, shoulder[2]), shoulder, "chest")
        make("arm", shoulder, elbow, "clavicle" + suffix)
        mid = np.array(elbow) * 0.5 + np.array(wrist) * 0.5
        make("forearm", elbow, mid, "arm" + suffix)
        make("twist", mid, wrist, "forearm" + suffix)
        knuckle = np.array(wrist) + 0.46 * (np.array(finger) - wrist)
        make("hand", wrist, knuckle, "twist" + suffix)
        make("grip", knuckle, finger, "hand" + suffix)
    bpy.ops.object.mode_set(mode="OBJECT")
    groups = {b.name: mesh.vertex_groups.new(name=b.name) for b in armature.bones}
    coords = np.array([shoulder, elbow, wrist, finger], float)
    directions = np.diff(coords, axis=0)
    lengths = np.linalg.norm(directions, axis=1)
    dirs = directions / lengths[:, None]
    # Two bisectors give continuous weights across elbow and wrist, even for bent hands.
    elbow_axis = (dirs[0] + dirs[1]) * 0.5
    wrist_axis = (dirs[1] + dirs[2]) * 0.5
    group_id = {key: g.index for key, g in groups.items()}
    influence = np.zeros((len(pts), len(groups)), dtype=np.float32)
    for v, p in zip(mesh.data.vertices, pts):
        v.co = unit(p)
        x, y, z = p
        side = "L" if x > 0 else "R"
        x = abs(x)
        rel = np.array([x, y, z])
        weights = {}
        # Arm/torso boundary follows the armpit and then the sleeve seam.
        cut = [147, 107, 163][i]
        if y < shoulder[1] - 48:
            boundary = cut
        else:
            boundary = cut - (y - shoulder[1] + 48) * 0.43
        arm = (
            ease(boundary - 12, boundary + 24, x)
            * ease(shoulder[1] + 80, shoulder[1] + 16, y)
            if y > 475
            else 0
        )
        # Detached sides of a sleeve and shirt must not cross-weight each other.
        if y < shoulder[1] - 68:
            threshold = (
                170 if i == 2 else cut + 12 + max(0, (shoulder[1] - 68 - y) * 0.55)
            )
            arm = 1 if x > threshold and y > 475 else 0
        if i == 2:
            # A hoodie has no clean break between torso and sleeve at the armpit.
            arm = (
                ease(boundary - 50, boundary + 55, x)
                * ease(563, 626, y)
                * ease(843, 778, y)
            )
        if arm:
            a = ease(-47, 43, (rel - coords[1]) @ elbow_axis)
            w = ease(-22, 16, (rel - coords[2]) @ wrist_axis)
            grip = ease(-14, 15, (rel - knuckle) @ dirs[2])
            twist = ease(-38, 38, (rel - mid) @ dirs[1])
            weights.update(
                {
                    "arm" + side: arm * (1 - a),
                    "forearm" + side: arm * a * (1 - w) * (1 - twist),
                    "twist" + side: arm * a * (1 - w) * twist,
                    "hand" + side: arm * a * w * (1 - grip),
                    "grip" + side: arm * a * w * grip,
                }
            )
        split = crotch + 12 + min(1, x / 100) * 21
        legs = (1 - arm) * (1 - ease(split - 14, hip[1] + 35, y))
        if legs:
            lower = ease(knee[1] + 62, knee[1] - 62, y)
            shoe = ease(ankle[1] + 32, ankle[1] - 12, y)
            # Keep a shared center line above the inseam to prevent a split on wide stances.
            together = ease(crotch - 102, crotch - 9, y) * (1 - ease(0, 58, x)) * 0.5
            # The helper holds the rounded patella through deep tucks.
            cap = 0.77 * ease(62, 7, abs(y - knee[1])) * ease(-46, 24, z - knee[2])
            weights["knee" + side] = legs * cap
            weights["thigh" + side] = legs * (1 - lower) * (1 - together) * (1 - cap)
            weights["thigh" + ("R" if side == "L" else "L")] = (
                legs * (1 - lower) * together
            )
            weights["shin" + side] = legs * lower * (1 - shoe) * (1 - cap)
            weights["foot" + side] = legs * lower * shoe
        torso = 1 - arm - legs
        h = ease(neck[1] - 9, neck[1] + 38, y)
        # The front of the jaw projects beyond the neck at nearly the same
        # height. It needs rigid skull weights even on a downward glance.
        jaw = ease(neck[1] - 16, neck[1] + 1, y) * ease(neck[2] + 9, neck[2] + 32, z)
        h = max(h, jaw * ease(75, 49, x))
        if i == 1 and y > 777:
            h = max(h, ease(-36, -65, z) * ease(793, 853, y) * 0.72)
        # Split the shirt at the small of the back. Blend across both joints
        # so a change of supporting leg can tilt the belt under level ribs.
        back = ease(waist[1] - 17, mid_back[1] + 24, y)
        c = ease(mid_back[1] - 25, chest[1] + 40, y)
        b = ease(hip[1] + 9, waist[1] + 28, y)
        throat = ease(collar[1] - 13, neck[1] + 4, y) * ease(99, 41, x)
        clavicle = ease(16, shoulder[0] - 12, x) * ease(
            shoulder[1] - 96, shoulder[1] + 4, y
        )
        upper = torso * b * c * (1 - h)
        weights["clavicle" + side] = upper * (1 - throat) * clavicle
        weights.update(
            pelvis=torso * (1 - b),
            lumbar=torso * b * (1 - c) * (1 - back),
            spine=torso * b * (1 - c) * back,
            chest=upper * (1 - throat) * (1 - clavicle),
            neck=upper * throat,
            head=torso * b * c * h,
        )
        if i == 1:
            # Nova's braid meets her shoulder at the tip. Blend both ends
            # into the scan and leave the hanging span free to swing.
            hair = (
                ease(782, 867, y)
                * ease(965, 892, y)
                * ease(-15, -48, z)
                * ease(12, 36, p[0])
                * ease(83, 55, p[0])
            )
            if hair:
                weights = {k: v * (1 - hair) for k, v in weights.items()}
                weights["braid"] = hair
        for key, value in weights.items():
            influence[v.index, group_id[key]] = value

    # Diffuse skin weights along the surface. Weld the UV seam indices just
    # for this step so two copies of the same point never pull apart.
    _, weld = np.unique(np.round(pts, 3), axis=0, return_inverse=True)
    weld = weld.ravel()
    edges = np.empty(len(mesh.data.edges) * 2, dtype=np.int32)
    mesh.data.edges.foreach_get("vertices", edges)
    edges = weld[edges.reshape(-1, 2)]
    a, b = np.vstack([edges, edges[:, ::-1]]).T
    count = np.bincount(a, minlength=weld.max() + 1).clip(min=1)
    smooth = np.empty((len(count), len(groups)), dtype=np.float32)
    smooth[weld] = influence
    for _ in range(12):
        for j in range(len(groups)):
            smooth[:, j] = (
                0.44 * smooth[:, j]
                + 0.56
                * np.bincount(a, weights=smooth[b, j], minlength=len(count))
                / count
            )
    for v, row in zip(mesh.data.vertices, smooth[weld]):
        active = np.argsort(row)[-4:]
        total = row[active].sum()
        for j in active:
            if row[j] > 0.0001:
                mesh.vertex_groups[int(j)].add(
                    [v.index], float(row[j] / total), "REPLACE"
                )
    bake_occlusion(mesh, weld, a, b, count)
    mesh.parent = rig
    mod = mesh.modifiers.new("Skate motion", "ARMATURE")
    mod.object = rig
    rig.show_in_front = True
    armature.display_type = "STICK"
    bpy.context.view_layer.update()
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(art / (name + ".blend")), compress=True)
    bpy.ops.export_scene.gltf(
        filepath=str(root / "src/models" / (name + ".glb")),
        export_format="GLB",
        export_animations=False,
        export_skins=True,
        export_texcoords=True,
        export_normals=True,
        export_vertex_color="ACTIVE",
        export_image_format="AUTO",
        export_yup=True,
        export_all_influences=False,
    )
    print(name, len(mesh.data.polygons), "faces", len(armature.bones), "bones")


for index in sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else range(3):
    rig(int(index))
