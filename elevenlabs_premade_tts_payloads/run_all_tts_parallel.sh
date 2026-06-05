#!/usr/bin/env bash
# Tüm premade TTS JSON payload'larına istek atar (sınırlı eşzamanlılık).
#
# Kullanım:
#   export ELEVENLABS_API_KEY='sk_...'
#   ./elevenlabs_premade_tts_payloads/run_all_tts_parallel.sh
#
# Dil seçimi (varsayılan Türkçe payload'lar, çıktı out/):
#   TTS_LANG=tr  — tts_eleven_turbo_v2_5__Adam__....json  →  out/Adam.mp3
#   TTS_LANG=en  — tts_eleven_turbo_v2_5__Adam_en__....json  →  out_en/Adam_en.mp3
#   TTS_LANG=de  — tts_eleven_turbo_v2_5__Adam_de__....json  →  out_de/Adam_de.mp3
#   TTS_LANG=es  — tts_eleven_turbo_v2_5__Adam_es__....json  →  out_es/Adam_es.mp3
#
#   TTS_LANG=en ./elevenlabs_premade_tts_payloads/run_all_tts_parallel.sh
#   TTS_LANG=de ./elevenlabs_premade_tts_payloads/run_all_tts_parallel.sh
#   TTS_LANG=es ./elevenlabs_premade_tts_payloads/run_all_tts_parallel.sh
#
# Aynı anda en fazla MAX_PARALLEL istek (varsayılan 4):
#   MAX_PARALLEL=2 TTS_LANG=en ./elevenlabs_premade_tts_payloads/run_all_tts_parallel.sh
#
# HTTP 200 değilse: <out_dir>/<SesAdı>.http_<kod>.txt

set -euo pipefail

if [[ -z "${ELEVENLABS_API_KEY:-}" ]]; then
  echo "ELEVENLABS_API_KEY tanımlı değil. Önce: export ELEVENLABS_API_KEY='sk_...'" >&2
  exit 1
fi

TTS_LANG="${TTS_LANG:-tr}"
if [[ "${TTS_LANG}" != "tr" && "${TTS_LANG}" != "en" && "${TTS_LANG}" != "de" && "${TTS_LANG}" != "es" ]]; then
  echo "TTS_LANG 'tr', 'en', 'de' veya 'es' olmalı." >&2
  exit 1
fi

MAX_PARALLEL="${MAX_PARALLEL:-4}"
if ! [[ "${MAX_PARALLEL}" =~ ^[1-9][0-9]*$ ]]; then
  echo "MAX_PARALLEL pozitif tam sayı olmalı (örn. 4)." >&2
  exit 1
fi

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [[ "${TTS_LANG}" == "en" ]]; then
  OUT="${DIR}/out_en"
elif [[ "${TTS_LANG}" == "de" ]]; then
  OUT="${DIR}/out_de"
elif [[ "${TTS_LANG}" == "es" ]]; then
  OUT="${DIR}/out_es"
else
  OUT="${DIR}/out"
fi
mkdir -p "${OUT}"

echo "TTS_LANG=${TTS_LANG}  Çıktı: ${OUT}"
echo "Eşzamanlılık: en fazla ${MAX_PARALLEL} istek"
echo "İstekler başlıyor…"

count=0
for json in "${DIR}"/tts_eleven_turbo_v2_5__*.json; do
  [[ -f "${json}" ]] || continue
  base=$(basename "${json}" .json)
  if [[ "${TTS_LANG}" == "tr" ]] && [[ "${base}" == *"_en__"* ]]; then
    continue
  fi
  if [[ "${TTS_LANG}" == "en" ]] && [[ "${base}" != *"_en__"* ]]; then
    continue
  fi
  if [[ "${TTS_LANG}" == "de" ]] && [[ "${base}" != *"_de__"* ]]; then
    continue
  fi
  if [[ "${TTS_LANG}" == "es" ]] && [[ "${base}" != *"_es__"* ]]; then
    continue
  fi
  if [[ "${TTS_LANG}" != "de" ]] && [[ "${base}" == *"_de__"* ]]; then
    continue
  fi
  if [[ "${TTS_LANG}" != "es" ]] && [[ "${base}" == *"_es__"* ]]; then
    continue
  fi

  rest="${base#tts_eleven_turbo_v2_5__}"
  name="${rest%%__*}"
  voice_id="${rest#*__}"

  (
    http=$(curl -sS -w "%{http_code}" -o "${OUT}/${name}.mp3" \
      "https://api.elevenlabs.io/v1/text-to-speech/${voice_id}" \
      -H "xi-api-key: ${ELEVENLABS_API_KEY}" \
      -H "Content-Type: application/json" \
      -d @"${json}")
    if [[ "${http}" != "200" ]]; then
      mv -f "${OUT}/${name}.mp3" "${OUT}/${name}.http_${http}.txt" 2>/dev/null || true
      echo "${name}: HTTP ${http} (detay: ${OUT}/${name}.http_${http}.txt)" >&2
    else
      echo "${name}: OK (${voice_id})"
    fi
  ) &

  count=$((count + 1))
  rem=$((count % MAX_PARALLEL))
  if [[ "${rem}" -eq 0 ]]; then
    wait
  fi
done

wait
echo "Bitti."
