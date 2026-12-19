"""Upload one JPEG or edit its metadata, then publish the whole site."""

import argparse
import json
import os
import time
from datetime import datetime
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from uuid import UUID, uuid4


def request(path, method="GET", data=None, media_type="application/json"):
    headers = {"Authorization": "Bearer " + os.environ["CROCUTA_API_TOKEN"], "Content-Type": media_type}
    url = os.environ["CROCUTA_API_URL"].rstrip("/") + path
    with urlopen(Request(url, data=data, headers=headers, method=method), timeout=120) as response:
        return json.load(response)


def publish(photo_id, state):
    while True:
        try:
            run = request("/tasks/blog-build/runs", "POST")
            break
        except HTTPError as exc:
            if exc.code != 409:
                raise
            detail = json.load(exc)["detail"]
            if detail != "This task already has an active run.":
                raise SystemExit(detail)
            print("已有构建正在运行，稍后重新触发。", flush=True)
            time.sleep(5)

    run_id = run["id"]
    print(f"blog-build {run_id}", flush=True)
    (state / f"{photo_id}.run").write_text(run_id, encoding="ascii")
    while run["status"] in ("queued", "running"):
        time.sleep(3)
        run = request(f"/task-runs/{run_id}")
    if run["status"] != "succeeded":
        raise SystemExit(f"构建失败 {run_id}  {run['error']}")

    site = os.environ.get("DRWF_SITE_URL", "https://drwf.ink").rstrip("/")
    url = f"{site}/photography/{photo_id}"
    with urlopen(url, timeout=30) as response:
        if f"/statics/photography/{photo_id}/view.webp".encode() not in response.read():
            raise SystemExit(f"构建成功，未在 {url} 找到作品。请检查执行器的 BlogPublishRoot。")
    print(url)


def main():
    parser = argparse.ArgumentParser(description="上传后自动发布。请仅指定可公开的 JPEG 成图。")
    commands = parser.add_subparsers(dest="command", required=True)
    upload = commands.add_parser("upload", help="上传一张成图，同一路径重试会复用 ID")
    upload.add_argument("file", type=Path)
    upload.add_argument("--id", type=UUID, help="手动指定作品 UUID")
    edit = commands.add_parser("edit", help="编辑作品，传空字符串清除对应字段")
    edit.add_argument("id", type=UUID)
    edit.add_argument("--note")
    edit.add_argument("--location")
    edit.add_argument("--taken-at", help="相机本地时间 YYYY-MM-DDTHH:MM:SS")
    commands.add_parser("build", help="重新触发整站构建并检查指定作品").add_argument("id", type=UUID)
    args = parser.parse_args()
    if not os.getenv("CROCUTA_API_URL") or not os.getenv("CROCUTA_API_TOKEN"):
        parser.error("请设置 CROCUTA_API_URL 和 CROCUTA_API_TOKEN")
    state = Path.home() / ".drwf" / "photography"
    state.mkdir(parents=True, exist_ok=True)
    photo_id = args.id
    if args.command == "upload":
        file = args.file.resolve(strict=True)
        data = file.read_bytes()
        registry = state / "uploads.json"
        saved = json.loads(registry.read_text(encoding="utf-8")) if registry.exists() else {}
        key = os.path.normcase(str(file))
        photo_id = photo_id or (UUID(saved[key]) if key in saved else uuid4())
        saved[key] = str(photo_id)
        registry.write_text(json.dumps(saved, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"作品 {photo_id}", flush=True)
    path = f"/api/photography/photos/{photo_id}"
    if args.command == "upload":
        stat = file.stat()
        created = getattr(stat, "st_birthtime", stat.st_ctime if os.name == "nt" else None)
        if created is not None:
            path += "?file_created_at=" + datetime.fromtimestamp(created).isoformat(timespec="seconds")
        request(path, "PUT", data, "image/jpeg")
    elif args.command == "edit":
        changes = {name: value or None for name in ("note", "location", "taken_at")
                   if (value := getattr(args, name)) is not None}
        if not changes:
            parser.error("至少指定一项要修改的信息")
        request(path, "PATCH", json.dumps(changes).encode())
    print(f"作品已保存。构建失败可运行 python scripts/upload-photo.py build {photo_id}", flush=True)
    publish(photo_id, state)


if __name__ == "__main__":
    try:
        main()
    except HTTPError as exc:
        raise SystemExit(f"{exc.url}  HTTP {exc.code}  {exc.read().decode(errors='replace')[:500]}") from exc
    except OSError as exc:
        raise SystemExit(str(exc)) from exc
