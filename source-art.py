"""Restore optional model sources for models.mjs and detail.mjs. No account needed."""
import hashlib
import json
from pathlib import Path
import subprocess

cache = Path(".cache/art")
cache.mkdir(parents=True, exist_ok=True)


def get(url):
    return subprocess.check_output(["curl", "-fsSL", "--max-time", "240", "--retry", "2",
                                    "-A", "AmherstDrive-Personal/1.0", url])


def ensure(name, url, expected, algorithm="md5"):
    file = cache / name
    data = file.read_bytes() if file.exists() else get(url)
    if hashlib.new(algorithm, data).hexdigest() != expected:
        raise RuntimeError(f"Source changed for {name}. Review the asset before replacing it.")
    if not file.exists():
        file.write_bytes(data)
    print("Verified", name, flush=True)


ensure("car.glb",
       "https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CarConcept/glTF-Binary/CarConcept.glb",
       "c272098089d78c5cd9fd9f24ff50ee8acf8d932c55f2d55fc10adb6c8998966b", "sha256")
for name in ["grass_medium_01", "shrub_04", "worn_asphalt", "leafy_grass"]:
    api = json.loads(get("https://api.polyhaven.com/files/" + name))
    if name in ("grass_medium_01", "shrub_04"):
        model = api["gltf"]["1k"]["gltf"]
        ensure(name + ".gltf", model["url"], model["md5"])
        for part, spec in model["include"].items():
            if part.endswith(".bin") or "_diff_" in part:
                ensure(Path(part).name, spec["url"], spec["md5"])
    else:
        for kind in (["nor_gl", "Diffuse"] if name == "worn_asphalt" else ["nor_gl"]):
            spec = api[kind]["2k"]["jpg"]
            ensure(name + "_" + kind + ".jpg", spec["url"], spec["md5"])
