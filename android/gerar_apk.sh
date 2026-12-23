#!/usr/bin/env bash
# Gera o APK do jogo sem Android Studio. Veja docs/android.md.
#   KAIROS_CHAVE=/caminho/kairos.p12 KAIROS_SENHA=... android/gerar_apk.sh [saida.apk]
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"; AQUI="$RAIZ/android"; OBRA="$AQUI/_obra"
SAIDA="$(realpath -m "${1:-$AQUI/_obra/KAIROS.apk}")"
: "${KAIROS_CHAVE:?defina KAIROS_CHAVE (arquivo .p12 da assinatura)}" "${KAIROS_SENHA:?defina KAIROS_SENHA}"
export KAIROS_SENHA
V=14-robolectric-10818077
JAR="${ANDROID_JAR:-$AQUI/_cache/android-all-$V.jar}"
if [ ! -f "$JAR" ]; then
  mkdir -p "$(dirname "$JAR")"
  curl -fsSL -o "$JAR.parte" "https://repo1.maven.org/maven2/org/robolectric/android-all/$V/android-all-$V.jar"
  mv "$JAR.parte" "$JAR"
fi
rm -rf "$OBRA"; mkdir -p "$OBRA"/{classes,assets/www}
# os mesmos arquivos que vão para o site
cp -r "$RAIZ"/{index.html,css,js,assets} "$OBRA/assets/www/"
javac -nowarn --release 8 -classpath "$JAR" -d "$OBRA/classes" $(find "$AQUI/src" -name '*.java')
dalvik-exchange --dex --min-sdk-version=24 --output="$OBRA/classes.dex" "$OBRA/classes"
aapt package -f -M "$AQUI/AndroidManifest.xml" -S "$AQUI/res" -A "$OBRA/assets" -I "$JAR" -0 arsc -F "$OBRA/bruto.apk"
(cd "$OBRA" && aapt add bruto.apk classes.dex >/dev/null)
zipalign -f -p 4 "$OBRA/bruto.apk" "$OBRA/alinhado.apk"
apksigner sign --ks "$KAIROS_CHAVE" --ks-type PKCS12 --ks-pass env:KAIROS_SENHA --out "$SAIDA" "$OBRA/alinhado.apk"
apksigner verify "$SAIDA"
echo "Pronto: $SAIDA ($(du -h "$SAIDA" | cut -f1))"
