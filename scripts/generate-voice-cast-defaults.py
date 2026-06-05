#!/usr/bin/env python3
"""Generate voice-cast-defaults.gen.ts from voicestable.xlsx (voicestable path via arg or default)."""
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

try:
    import openpyxl
except ImportError:
    print("pip install openpyxl", file=sys.stderr)
    raise

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "supabase" / "functions" / "_shared" / "voice-cast-defaults.gen.ts"
DEFAULT_XLSX = Path.home() / "Desktop" / "kaka" / "voicestable.xlsx"

# Matrix label -> catalog name fixes (sheet1 name col)
NAME_ALIASES = {
    ("tr", "veni_tr_fe_magicalbeing_2"): "veni_tr_fe_magicalbeing",
    ("en", "veni_tr_fe_magicalbeing_2"): "veni_tr_fe_magicalbeing",
}

# Premade ElevenLabs narrator pools — must stay in sync with src/constants/voiceCatalog.ts
# (3 female + 3 male per language; UI Account narrator picker uses the same voices).
PREMADE_NARRATOR_POOLS: dict[str, dict[str, list[str]]] = {
    "tr": {
        "female": [
            "hpp4J3VqNfWAUOO0d1Us",  # Bella / Maya
            "pFZP5JQG7iQjIQuC4Bku",  # Lily / Ada
            "cgSgspJ2msm6clMCkdW9",  # Jessica / Defne
        ],
        "male": [
            "iP95p4xoKVk53GoZ742B",  # Chris / Sinan
            "onwK4e9ZLuTAKqWW03F9",  # Daniel / Uras
            "bIHbv24MWmeRgasZH58o",  # Will / Ogeday
        ],
    },
    "en": {
        "female": [
            "hpp4J3VqNfWAUOO0d1Us",  # Bella / Grace
            "pFZP5JQG7iQjIQuC4Bku",  # Lily / Daphne
            "EXAVITQu4vr4xnSDxMaL",  # Sarah / Hannah
        ],
        "male": [
            "pqHfZKP75CvOlQylNhV4",  # Bill / Ben
            "N2lVS1w4EtoT3dr4eOWO",  # Callum / Colin
            "SOYHLrjzK2X1ezoPC6cr",  # Harry / Harold
        ],
    },
    "de": {
        "female": [
            "pFZP5JQG7iQjIQuC4Bku",  # Lily / Lilli
            "EXAVITQu4vr4xnSDxMaL",  # Sarah / Sara
            "Xb7hH8MSUJpSbSDYk0k2",  # Alice / Elise
        ],
        "male": [
            "TX3LPaxmHKxFdv7VOQHJ",  # Liam / Lukas
            "onwK4e9ZLuTAKqWW03F9",  # Daniel / Elias
            "JBFqnCBsd6RMkjVDRZzb",  # George / Georg
        ],
    },
    "es": {
        "female": [
            "hpp4J3VqNfWAUOO0d1Us",  # Bella / Belén
            "XrExE9yKIg1WjnnlVkGX",  # Matilda / Matilde
            "pFZP5JQG7iQjIQuC4Bku",  # Lily / Lía
        ],
        "male": [
            "iP95p4xoKVk53GoZ742B",  # Chris / Cristian
            "N2lVS1w4EtoT3dr4eOWO",  # Callum / Gael
            "bIHbv24MWmeRgasZH58o",  # Will / Guillermo
        ],
    },
}


def norm_role(s: str) -> str:
    s = (s or "").strip().lower().replace(" ", "_").replace("-", "_")
    m = {
        "child_hero": "child_hero",
        "child hero": "child_hero",
        "caregiver": "caregiver",
        "guide_mentor": "guide_mentor",
        "magical_being": "magical_being",
        "animal_small": "animal_small",
        "animal_big": "animal_large",
        "animal_large": "animal_large",
        "comic_sidekick": "comic_sidekick",
        "trickster": "trickster",
        "tense_but_safe": "tense_but_safe",
        "hero": "child_hero",
    }
    return m.get(s) or s


def main() -> None:
    xlsx = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_XLSX
    if not xlsx.is_file():
        print(f"Missing {xlsx}", file=sys.stderr)
        sys.exit(1)

    wb = openpyxl.load_workbook(xlsx, data_only=True)
    s1, s2 = wb["Sheet1"], wb["Sheet2"]

    name_lang_to_id: dict[tuple[str, str], str] = {}
    for r in range(6, 500):
        lang = s1.cell(r, 4).value
        name = s1.cell(r, 5).value
        vid = s1.cell(r, 6).value
        if not name or not vid or not isinstance(vid, str) or len(vid) < 8:
            continue
        if not lang:
            continue
        lang = str(lang).lower().strip()
        k = (str(name).strip().lower(), lang)
        name_lang_to_id[k] = str(vid).strip()

    def resolve(v: str, lang: str) -> str | None:
        v = (v or "").strip()
        if not v or "narrator" in v.lower() and "dışı" in v:
            return None
        al = NAME_ALIASES.get((lang, v)) or NAME_ALIASES.get((lang, v.lower()))
        if al:
            x = name_lang_to_id.get((al.lower(), lang))
            if x:
                return x
        return name_lang_to_id.get((v.lower(), lang))

    pools: dict[str, dict[str, dict[str, list[str]]]] = defaultdict(
        lambda: defaultdict(lambda: defaultdict(list))
    )

    col_map = [
        ("tr", "female", 3),
        ("tr", "male", 4),
        ("en", "female", 5),
        ("en", "male", 6),
        ("de", "female", 7),
        ("de", "male", 8),
    ]
    for r in range(3, 1000):
        role_m = s2.cell(r, 2).value
        if not role_m:
            break
        vrole = norm_role(str(role_m).strip())
        for lang, gender, c in col_map:
            v = s2.cell(r, c).value
            if not v or not isinstance(v, str):
                continue
            v = v.strip()
            if "narrator" in v.lower() and "dışı" in v:
                continue
            if v.lower() in ("none", "-", "null"):
                continue
            vid = resolve(v, lang)
            if not vid:
                print("UNRES", vrole, lang, gender, repr(v), file=sys.stderr)
                continue
            L = pools[lang][vrole][gender]
            if vid not in L:
                L.append(vid)

    # ES from Sheet1
    for r in range(6, 500):
        role_tag = s1.cell(r, 2).value
        gen = s1.cell(r, 3).value
        lang = s1.cell(r, 4).value
        vid = s1.cell(r, 6).value
        if not role_tag or not gen or not lang or not vid:
            continue
        if str(lang).lower() != "es":
            continue
        vrole = norm_role(str(role_tag).strip().replace(" ", "_"))
        g = (
            "female"
            if str(gen).lower() in ("fe", "f", "female")
            else "male"
            if str(gen).lower() in ("ma", "m", "male")
            else "neutral"
        )
        vid = str(vid).strip()
        L = pools["es"][vrole][g]
        if vid not in L:
            L.append(vid)

    # Merge es hero -> child_hero
    if "es" in pools and "hero" in pools["es"]:
        for g, ids in pools["es"]["hero"].items():
            for vid in ids:
                L = pools["es"]["child_hero"][g]
                if vid not in L:
                    L.append(vid)
        del pools["es"]["hero"]

    def _uniq_ids(ids: list) -> list:
        out: list = []
        for x in ids:
            if x and x not in out:
                out.append(x)
        return out

    def add_narrator_pools() -> None:
        """Narrator-class alternates — premade voices from voiceCatalog.ts (UI narrator picker)."""
        for lang, genders in PREMADE_NARRATOR_POOLS.items():
            d = {g: _uniq_ids(ids) for g, ids in genders.items() if ids}
            if d:
                pools[lang]["narrator"] = d

    add_narrator_pools()

    # Strip empty
    clean: dict = {}
    for lang, roles in pools.items():
        if not roles:
            continue
        clean[lang] = {}
        for role, genders in roles.items():
            cg = {g: ids for g, ids in genders.items() if ids}
            if cg:
                clean[lang][role] = cg

    assert "tr" in clean and "child_hero" in clean["tr"], "expected TR child_hero in voicestable"
    assert "narrator" in clean.get("tr", {}), "expected TR narrator pool for dedup"

    body = (
        "/** Auto-generated by scripts/generate-voice-cast-defaults.py — do not edit by hand. */\n\n"
        "export const VOICE_CAST_DEFAULTS: Record<string, Record<string, Record<string, readonly string[]>>> = "
        + json.dumps(clean, ensure_ascii=False, indent=2)
        + " as const;\n"
    )
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(body, encoding="utf-8")
    print("Wrote", OUT)


if __name__ == "__main__":
    main()
