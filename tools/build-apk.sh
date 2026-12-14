#!/usr/bin/env bash
# Compila el APK autónomo de El Sistema (WebView + servidor loopback).
# Requiere: JDK 17, Android SDK con build-tools 34 y platform android-34.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ANDROID_DIR="$ROOT/android"
BUILD="$ANDROID_DIR/build"
MANIFEST="$ANDROID_DIR/AndroidManifest.xml"
KEYSTORE="$ANDROID_DIR/keystore.jks"
KEY_PROPS="$ANDROID_DIR/keystore.properties"

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
ANDROID_JAR="$SDK/platforms/android-34/android.jar"

if [[ -n "${JAVA_HOME:-}" && -x "$JAVA_HOME/bin/javac" ]]; then
  JAVAC="$JAVA_HOME/bin/javac"
  JAVA="$JAVA_HOME/bin/java"
  KEYTOOL="$JAVA_HOME/bin/keytool"
  JAR="$JAVA_HOME/bin/jar"
elif [[ -x /tmp/opencode/jdk17/bin/javac ]]; then
  JAVAC=/tmp/opencode/jdk17/bin/javac
  JAVA=/tmp/opencode/jdk17/bin/java
  KEYTOOL=/tmp/opencode/jdk17/bin/keytool
  JAR=/tmp/opencode/jdk17/bin/jar
else
  JAVAC="$(command -v javac || true)"
  JAVA="$(command -v java || true)"
  KEYTOOL="$(command -v keytool || true)"
  JAR="$(command -v jar || true)"
fi

if [[ -z "$JAVAC" || ! -x "$JAVAC" ]]; then
  echo "ERROR: falta un JDK 17 (javac). Instala uno o exporta JAVA_HOME." >&2
  exit 1
fi

# d8 y apksigner invocan `java` desde su propio script: el JDK debe estar en PATH.
export PATH="$(dirname "$JAVAC"):$PATH"
if [[ ! -f "$ANDROID_JAR" ]]; then
  echo "ERROR: no se encontró $ANDROID_JAR. Define ANDROID_HOME." >&2
  exit 1
fi

BUILD_TOOLS="$SDK/build-tools/34.0.0"
if [[ ! -x "$BUILD_TOOLS/aapt2" ]]; then
  BUILD_TOOLS="$(find "$SDK/build-tools" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -1)"
fi

AAPT2="$BUILD_TOOLS/aapt2"
D8="$BUILD_TOOLS/d8"
ZIPALIGN="$BUILD_TOOLS/zipalign"
APKSIGNER="$BUILD_TOOLS/apksigner"

for tool in "$AAPT2" "$D8" "$ZIPALIGN" "$APKSIGNER"; do
  if [[ ! -x "$tool" ]]; then
    echo "ERROR: falta $tool" >&2
    exit 1
  fi
done

VERSION_NAME="$(grep -o 'android:versionName="[^"]*"' "$MANIFEST" | head -1 | cut -d'"' -f2)"
VERSION_CODE="$(grep -o 'android:versionCode="[^"]*"' "$MANIFEST" | head -1 | cut -d'"' -f2)"
[[ -n "$VERSION_NAME" ]] || VERSION_NAME="1.0.0"
[[ -n "$VERSION_CODE" ]] || VERSION_CODE="1"

echo "== El Sistema APK $VERSION_NAME ($VERSION_CODE) =="
echo "SDK: $SDK"
echo "Build tools: $BUILD_TOOLS"

# Keystore: se conserva entre compilaciones para poder actualizar sin borrar datos.
if [[ ! -f "$KEYSTORE" ]]; then
  echo "-- Generando keystore de desarrollo"
  STORE_PASS="$(openssl rand -hex 16)"
  cat > "$KEY_PROPS" <<EOF
storeFile=keystore.jks
storePassword=$STORE_PASS
keyAlias=el-sistema
keyPassword=$STORE_PASS
EOF
  "$KEYTOOL" -genkeypair -v \
    -keystore "$KEYSTORE" \
    -alias el-sistema \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$STORE_PASS" -keypass "$STORE_PASS" \
    -dname "CN=El Sistema, OU=Personal, O=Local, L=Local, ST=Local, C=EC" >/dev/null
  echo "   Keystore creado en $KEYSTORE (¡guárdalo para futuras actualizaciones!)"
fi

# shellcheck disable=SC1090
source "$KEY_PROPS"
STORE_PASS="$storePassword"
KEY_PASS="${keyPassword:-$storePassword}"
ALIAS="${keyAlias:-el-sistema}"

echo "-- Preparando assets web"
rm -rf "$ANDROID_DIR/assets" "$BUILD"
mkdir -p "$ANDROID_DIR/assets/www" "$BUILD/res" "$BUILD/gen" "$BUILD/classes" "$BUILD/dex"
cp "$ROOT/index.html" "$ROOT/manifest.json" "$ANDROID_DIR/assets/www/"
cp -R "$ROOT/css" "$ROOT/js" "$ROOT/icons" "$ROOT/img" "$ROOT/sounds" "$ANDROID_DIR/assets/www/"

echo "-- Compilando recursos"
"$AAPT2" compile --dir "$ANDROID_DIR/res" -o "$BUILD/res.zip"

echo "-- Enlazando APK base"
"$AAPT2" link \
  -o "$BUILD/base.apk" \
  -I "$ANDROID_JAR" \
  --manifest "$MANIFEST" \
  -R "$BUILD/res.zip" \
  -A "$ANDROID_DIR/assets" \
  --java "$BUILD/gen" \
  --min-sdk-version 24 \
  --target-sdk-version 34 \
  --auto-add-overlay

echo "-- Compilando Java"
find "$ANDROID_DIR/src" "$BUILD/gen" -name '*.java' > "$BUILD/sources.txt"
"$JAVAC" -source 1.8 -target 1.8 -encoding UTF-8 \
  -bootclasspath "$ANDROID_JAR" \
  -classpath "$ANDROID_JAR" \
  -d "$BUILD/classes" \
  @"$BUILD/sources.txt" 2> >(grep -v 'bootstrap class path' >&2 || true)

"$JAR" cf "$BUILD/classes.jar" -C "$BUILD/classes" .

echo "-- Dex"
"$D8" --release --min-api 24 --lib "$ANDROID_JAR" --output "$BUILD/dex" "$BUILD/classes.jar"

echo "-- Empaquetando dex"
cp "$BUILD/base.apk" "$BUILD/unsigned.apk"
python3 - "$BUILD/unsigned.apk" "$BUILD/dex/classes.dex" <<'PY'
import sys
import zipfile

apk, dex = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(apk, "a", zipfile.ZIP_DEFLATED) as archive:
    archive.write(dex, "classes.dex")
PY

echo "-- Alineando y firmando"
"$ZIPALIGN" -f 4 "$BUILD/unsigned.apk" "$BUILD/aligned.apk"
OUT="$ANDROID_DIR/el-sistema-$VERSION_NAME.apk"
"$APKSIGNER" sign \
  --ks "$KEYSTORE" \
  --ks-key-alias "$ALIAS" \
  --ks-pass "pass:$STORE_PASS" \
  --key-pass "pass:$KEY_PASS" \
  --out "$OUT" \
  "$BUILD/aligned.apk"

"$APKSIGNER" verify --print-certs "$OUT" | head -8

echo
echo "APK listo: $OUT"
ls -lh "$OUT" | awk '{print $5, $9}'
