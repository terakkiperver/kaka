#!/usr/bin/env python3
import os
import sys
from typing import Any

import requests


API_KEY = os.getenv("FISH_API_KEY")
if not API_KEY:
    print("Hata: FISH_API_KEY ortam degiskeni yok.")
    print("Ornek: export FISH_API_KEY='your_key'")
    sys.exit(1)

BASE_URL = "https://api.fish.audio"
HEADERS = {
    "Authorization": f"Bearer {API_KEY}",
    "Content-Type": "application/json",
}


def fetch_page(page_number: int, page_size: int = 50) -> dict[str, Any] | list[Any]:
    params = {
        "page_number": page_number,
        "page_size": page_size,
        "self_only": "false",
    }
    resp = requests.get(f"{BASE_URL}/model", headers=HEADERS, params=params, timeout=30)
    resp.raise_for_status()
    return resp.json()


def extract_items(payload: dict[str, Any] | list[Any]) -> list[dict[str, Any]]:
    if isinstance(payload, dict):
        for key in ("items", "data", "models", "voices", "results"):
            value = payload.get(key)
            if isinstance(value, list):
                return [v for v in value if isinstance(v, dict)]
    if isinstance(payload, list):
        return [v for v in payload if isinstance(v, dict)]
    return []


def main() -> None:
    page = 1
    total_printed = 0
    lang_filter = "tr"

    while True:
        data = fetch_page(page)
        items = extract_items(data)
        if not items:
            break

        for voice in items:
            voice_id = voice.get("id") or voice.get("_id") or "-"
            title = voice.get("title") or voice.get("name") or "-"
            languages = voice.get("languages") or []
            normalized_langs = [str(l).strip().lower() for l in languages]
            if lang_filter not in normalized_langs:
                continue
            likes = voice.get("like_count", 0)
            tasks = voice.get("task_count", 0)
            visibility = voice.get("visibility", "-")
            print(
                f"{title}\t{voice_id}\tlangs={languages}\tlikes={likes}\ttasks={tasks}\tvisibility={visibility}"
            )
            total_printed += 1

        total = data.get("total") if isinstance(data, dict) else None
        current_page_size = data.get("page_size", 50) if isinstance(data, dict) else 50

        if total is not None:
            if page * current_page_size >= total:
                break
        elif len(items) < 50:
            break

        page += 1

    print(f"\nToplam listelenen voice: {total_printed}")


if __name__ == "__main__":
    main()
