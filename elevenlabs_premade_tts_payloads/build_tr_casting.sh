#!/usr/bin/env bash
# Türkçe casting MP3 pipeline.
#
# Her ElevenLabs premade sesi 8 rol için "Ben <İsim>. <Rol metni>" şeklinde okutur,
# 20+ ses × 8 rol = 160 klip üretir, sesler arasına 300 ms sessizlik ekleyerek
# rol başına tek bir mp3 üretir. Tek dinleyişle her rol için finalist seçilebilir.
#
# Kullanım:
#   export ELEVENLABS_API_KEY='sk_...'
#   ./elevenlabs_premade_tts_payloads/build_tr_casting.sh
#
#   # Eşzamanlılığı değiştirmek için:
#   MAX_PARALLEL=2 ./elevenlabs_premade_tts_payloads/build_tr_casting.sh
#
#   # Farklı rol metinleri (örn. B turu) için:
#   ROLE_TEXTS_FILE=elevenlabs_premade_tts_payloads/casting_tr/role_texts_b.tsv \
#     ./elevenlabs_premade_tts_payloads/build_tr_casting.sh
#
# Girdi dosyaları:
#   casting_tr/voices.tsv      — name<TAB>voice_id<TAB>gender (yorum/boş satırlar atlanır)
#   casting_tr/role_texts.tsv  — role<TAB>text                (yorum/boş satırlar atlanır)
#
# Çıktılar:
#   casting_tr/payloads/<role>/<Voice>.json   — gönderilen JSON payload
#   casting_tr/clips/<role>/<Voice>.mp3       — tekil ses klipleri
#   casting_tr/silence_300ms.mp3              — sesler arası ayraç
#   casting_tr/final/<role>.mp3               — TESLİM (rol başına 1 mp3, 8 dosya)
#
# Idempotent: var olan ve >1KB klipler tekrar üretilmez. Tüm rolleri yeniden
# oluşturmak için casting_tr/clips/ klasörünü silebilirsiniz.

set -euo pipefail

if [[ -z "${ELEVENLABS_API_KEY:-}" ]]; then
  echo "ELEVENLABS_API_KEY tanımlı değil. Önce: export ELEVENLABS_API_KEY='sk_...'" >&2
  exit 1
fi

MAX_PARALLEL="${MAX_PARALLEL:-4}"
if ! [[ "${MAX_PARALLEL}" =~ ^[1-9][0-9]*$ ]]; then
  echo "MAX_PARALLEL pozitif tam sayı olmalı (örn. 4)." >&2
  exit 1
fi

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="${DIR}/casting_tr"
VOICES_FILE="${ROOT}/voices.tsv"
ROLE_TEXTS_FILE="${ROLE_TEXTS_FILE:-${ROOT}/role_texts.tsv}"
PAYLOADS_DIR="${ROOT}/payloads"
CLIPS_DIR="${ROOT}/clips"
FINAL_DIR="${ROOT}/final"
SILENCE_FILE="${ROOT}/silence_300ms.mp3"

[[ -f "${VOICES_FILE}" ]]      || { echo "voices.tsv yok: ${VOICES_FILE}" >&2; exit 1; }
[[ -f "${ROLE_TEXTS_FILE}" ]]  || { echo "role_texts.tsv yok: ${ROLE_TEXTS_FILE}" >&2; exit 1; }
command -v jq     >/dev/null   || { echo "jq gerekli."     >&2; exit 1; }
command -v ffmpeg >/dev/null   || { echo "ffmpeg gerekli." >&2; exit 1; }
command -v curl   >/dev/null   || { echo "curl gerekli."   >&2; exit 1; }

mkdir -p "${PAYLOADS_DIR}" "${CLIPS_DIR}" "${FINAL_DIR}"

# ── Neutral style sabitleri (TR casting). Tek yerde tanımlı; tüm 160 çağrıda kullanılır.
LANGUAGE_CODE="tr"
MODEL_ID="eleven_turbo_v2_5"
STABILITY=0.5
SIMILARITY_BOOST=0.75
STYLE=0.0
USE_SPEAKER_BOOST=true
SPEED=1.0

# ── 300 ms sessizlik (bir kere üretilir)
if [[ ! -f "${SILENCE_FILE}" ]]; then
  ffmpeg -hide_banner -loglevel error -y \
    -f lavfi -i anullsrc=r=44100:cl=mono -t 0.3 \
    -c:a libmp3lame -b:a 128k -ar 44100 -ac 1 \
    "${SILENCE_FILE}"
fi

# Yardımcı: TSV satırlarını oku, yorum (#) ve boş satırları atla
read_tsv() { grep -Ev '^[[:space:]]*(#|$)' "$1"; }

# ── 1) Roller × sesler: payload üret + paralel TTS isteği
echo "TTS istekleri başlıyor (MAX_PARALLEL=${MAX_PARALLEL})..."
count=0
ok=0
fail=0
skip=0

while IFS=$'\t' read -r role role_text; do
  [[ -n "${role}" && -n "${role_text}" ]] || continue
  mkdir -p "${PAYLOADS_DIR}/${role}" "${CLIPS_DIR}/${role}"

  while IFS=$'\t' read -r vname vid vgender; do
    [[ -n "${vname}" && -n "${vid}" ]] || continue

    payload="${PAYLOADS_DIR}/${role}/${vname}.json"
    clip="${CLIPS_DIR}/${role}/${vname}.mp3"
    full_text="Ben ${vname}. ${role_text}"

    jq -n \
      --arg t  "${full_text}" \
      --arg lc "${LANGUAGE_CODE}" \
      --arg m  "${MODEL_ID}" \
      --argjson stab "${STABILITY}" \
      --argjson sim  "${SIMILARITY_BOOST}" \
      --argjson sty  "${STYLE}" \
      --argjson sb   "${USE_SPEAKER_BOOST}" \
      --argjson sp   "${SPEED}" \
      '{ text: $t, language_code: $lc, model_id: $m,
         voice_settings: { stability:$stab, similarity_boost:$sim, style:$sty,
                           use_speaker_boost:$sb, speed:$sp } }' \
      > "${payload}"

    # Idempotent: zaten 1KB'tan büyük geçerli klip varsa atla
    if [[ -s "${clip}" ]] && (( $(wc -c < "${clip}") > 1024 )); then
      skip=$((skip + 1))
      continue
    fi

    rm -f "${CLIPS_DIR}/${role}/${vname}.http_"*.txt 2>/dev/null || true

    (
      set +e
      http=$(curl -sS -w "%{http_code}" -o "${clip}" \
        "https://api.elevenlabs.io/v1/text-to-speech/${vid}" \
        -H "xi-api-key: ${ELEVENLABS_API_KEY}" \
        -H "Content-Type: application/json" \
        -d @"${payload}")
      rc=$?
      if [[ ${rc} -ne 0 ]]; then
        echo "[${role}] ${vname}: curl rc=${rc}" >&2
        exit 0
      fi
      if [[ "${http}" != "200" ]]; then
        mv -f "${clip}" "${CLIPS_DIR}/${role}/${vname}.http_${http}.txt" 2>/dev/null || true
        echo "[${role}] ${vname}: HTTP ${http} (detay: ${CLIPS_DIR}/${role}/${vname}.http_${http}.txt)" >&2
      else
        echo "[${role}] ${vname}: OK"
      fi
    ) &

    count=$((count + 1))
    if (( count % MAX_PARALLEL == 0 )); then
      wait
    fi
  done < <(read_tsv "${VOICES_FILE}")
done < <(read_tsv "${ROLE_TEXTS_FILE}")

wait
echo "TTS istekleri tamamlandı (yeni: ${count}, atlanan: ${skip})."

# ── 2) Her rol için concat list + ffmpeg birleştirme (300 ms ayraçla)
echo "Birleştirme başlıyor..."
while IFS=$'\t' read -r role _; do
  [[ -n "${role}" ]] || continue

  list="${ROOT}/${role}.concat.txt"
  : > "${list}"

  added=0
  while IFS=$'\t' read -r vname vid vgender; do
    [[ -n "${vname}" ]] || continue
    clip="${CLIPS_DIR}/${role}/${vname}.mp3"
    if [[ ! -f "${clip}" ]] || (( $(wc -c < "${clip}") <= 1024 )); then
      echo "[${role}] eksik/bozuk klip atlandı: ${vname}" >&2
      continue
    fi
    if (( added > 0 )); then
      printf "file '%s'\n" "${SILENCE_FILE}" >> "${list}"
    fi
    printf "file '%s'\n" "${clip}" >> "${list}"
    added=$((added + 1))
  done < <(read_tsv "${VOICES_FILE}")

  if (( added == 0 )); then
    echo "[${role}] hiç klip yok, atlandı." >&2
    rm -f "${list}"
    continue
  fi

  out="${FINAL_DIR}/${role}.mp3"
  ffmpeg -hide_banner -loglevel error -y \
    -f concat -safe 0 -i "${list}" \
    -c:a libmp3lame -b:a 128k -ar 44100 -ac 1 \
    -metadata title="TR casting — ${role}" \
    -metadata artist="ElevenLabs premade voices (neutral)" \
    -metadata album="kaka_mobile TR casting" \
    "${out}"

  echo "[${role}] final: ${out} (${added} ses)"
  rm -f "${list}"
done < <(read_tsv "${ROLE_TEXTS_FILE}")

echo
echo "Bitti. Final mp3'ler:"
ls -1 "${FINAL_DIR}" | sed "s|^|  ${FINAL_DIR}/|"
