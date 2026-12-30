"""Offline Cycles bake. Run with a Python interpreter containing bpy 4.5."""

import argparse
from pathlib import Path

import bpy
from mathutils import Vector
from model import DEPTH, ROOMS, build


def scene_for(name, samples, gpu):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = name
    scene.world = bpy.data.worlds.new("Daylight")
    scene.world.color = (0.32, 0.41, 0.56)
    scene.render.engine = "CYCLES"
    if gpu:
        settings = bpy.context.preferences.addons["cycles"].preferences
        settings.compute_device_type = "METAL"
        for device in settings.get_devices_for_type("METAL"):
            device.use = device.type == "METAL"
        scene.cycles.device = "GPU"
    scene.cycles.samples = samples
    scene.cycles.max_bounces = 5
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 2
    scene.cycles.sample_clamp_indirect = 4
    scene.cycles.use_denoising = True
    scene.cycles.seed = 101
    scene.cycles.use_adaptive_sampling = False
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 7
    scene.render.use_persistent_data = True
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.film_transparent = True
    scene.view_settings.exposure = -1.15
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    room = build(name)
    cam = bpy.data.objects.new("Projection", bpy.data.cameras.new("Projection"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    return scene, room


def capture(scene, path, origin, aim, size, width, height, layer=None):
    print("Pass", path, flush=True)
    cam = scene.camera
    cam.location = origin
    cam.rotation_euler = Vector(aim).to_track_quat("-Z", "Y").to_euler()
    # Use square pixels for the master renders. The atlas packer resamples
    # each plane at its allotted texel density and extrudes all four borders.
    if layer:
        cam.data.type = "ORTHO"
        cam.data.ortho_scale = size
    else:
        cam.data.type = "PERSP"
        cam.data.lens = size
    for obj in scene.objects:
        group = obj.get("pass")
        if group:
            if layer == "layout":
                # Remove the ceiling and the wall at the students' backs
                # for a single inspection render. Keep all indirect light.
                obj.visible_camera = group not in ("right", "ceiling", "projector", "daylight")
            else:
                obj.visible_camera = layer in group.split() if layer else group != "outside"
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def render(name, options):
    scene, room = scene_for(name, options.samples, options.metal)
    w, d, h = room.w, DEPTH, room.h
    folder = options.output.resolve() / name
    folder.mkdir(parents=True, exist_ok=True)
    print("Model", name, sum(len(mesh.polygons) for mesh in bpy.data.meshes), flush=True)
    if not options.preview:

        def plane(label, xyz, view, u, v, group=None):
            capture(
                scene,
                folder / (label + ".png"),
                xyz,
                view,
                max(u, v),
                round(options.density * u),
                round(options.density * v),
                group or label,
            )

        plane("rear", (0, -1, h / 2), (0, 1, 0), w, h)
        plane("left", (1, d / 2, h / 2), (-1, 0, 0), d, h)
        plane("right", (-1, d / 2, h / 2), (1, 0, 0), d, h)
        plane("floor", (0, d / 2, h + 1), (0, 0, -1), w, d)
        plane("ceiling", (0, d / 2, -1), (0, 0, 1), w, d)
        plane("desks", (0, d / 2, h + 1), (0, 0, -1), w, d)
        if name in ("lecture", "seminar"):
            plane("row0", (0, -1, 0.64), (0, 1, 0), w, 1.28, "profile")
            plane("row1", (w, d / 2, 0.64), (-1, 0, 0), d, 1.28, "chairs")
            plane("row2", (w, d / 2, 0.64), (-1, 0, 0), d, 1.28, "rail")
            # Share the last strip between the projector and the three
            # visible faces of the lectern. Crop just inside the edge bevel.
            plane("projector", (-0.935, -1, h - 0.64), (0, 1, 0), 1.28, 1.28)
            x, y = -w / 2 + 0.349, d / 2 + 1.405
            plane("lecternFront", (1, y, 0.54), (-1, 0, 0), 1.024, 1.044, "lectern")
            plane("lecternSide", (x, -1, 0.54), (0, 1, 0), 0.522, 1.044, "lectern")
            plane("lecternTop", (x, y, h), (0, 0, -1), 0.582, 1.086, "lectern")
        else:
            for i in range(4):
                plane("row" + str(i), (0, -1, 1.28), (0, 1, 0), w, 2.56)
    dorm = name == "residence"
    if name in ("lecture", "seminar"):
        if name == "lecture":
            capture(
                scene,
                folder / "layout.png",
                (12.0, d / 2 - 8.5, 14.85),
                (-12.0, 8.5, -13.0),
                13.8,
                options.width,
                round(options.width * 0.87),
                "layout",
            )
        capture(
            scene,
            folder / "side.png",
            (0.86, 0.29, 1.68),
            (-0.46, 1.0, -0.085),
            16.3,
            options.width,
            round(options.width * 9 / 16),
        )
        capture(
            scene,
            folder / "room.png",
            (3.55, 3.26, 1.68),
            (-1.0, -0.015, -0.058),
            19,
            options.width,
            round(options.width * 9 / 16),
        )
    else:
        capture(
            scene,
            folder / "room.png",
            (0.18 if dorm else -0.84, 0.12, 1.72),
            (-0.04 if dorm else 0.17, 1, -0.061),
            18 if dorm else 15.8,
            options.width,
            round(options.width * 9 / 16),
        )
    if options.save:
        scene.render.filepath = "//room.png"
        bpy.ops.wm.save_as_mainfile(filepath=str(folder / (name + ".blend")), compress=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    parser.add_argument("--rooms", choices=ROOMS, nargs="+", default=ROOMS)
    parser.add_argument("--samples", type=int, default=48)
    parser.add_argument("--density", type=int, default=125)
    parser.add_argument("--width", type=int, default=1600)
    parser.add_argument("--preview", action="store_true")
    parser.add_argument("--metal", action="store_true")
    parser.add_argument("--save", action="store_true")
    opts = parser.parse_args()
    for kind in opts.rooms:
        render(kind, opts)
