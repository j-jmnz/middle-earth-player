#!/usr/bin/env bash
# Readies a Linux runner for the Android build of release.yml and full.yml (docs/releasing.md, Jobs), right after the install: disk space,
# the NDK, CMake and ccache. The two long ones go on behind the next steps, and build-apk.sh waits for them.
# Usage: android-prepare.sh
set -euo pipefail

# The native build needs more room than the runner leaves free, but not until Gradle runs. It starts only after the install:
# pnpm's setup runs the runner's own npm, which lives in /usr/local/lib/node_modules.
nohup sh -c 'sudo rm -rf /usr/share/dotnet /usr/local/lib/node_modules /opt/ghc /usr/local/.ghcup /usr/local/share/boost /opt/hostedtoolcache/CodeQL "$AGENT_TOOLSDIRECTORY/PyPy"; touch "$RUNNER_TEMP/disk.done"' > /dev/null 2>&1 &

# Gradle installs the NDK React Native pins and the Android Gradle plugin's default CMake (3.22.1, which no module
# overrides) while it configures, about a minute; this starts the same install now. If it fails, Gradle installs them itself.
ndk=$(sed -n 's/^ndkVersion = "\(.*\)"/\1/p' node_modules/react-native/gradle/libs.versions.toml)
nohup sh -c "yes | '$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager' --install 'ndk;$ndk' 'cmake;3.22.1' > '$RUNNER_TEMP/sdk.log' 2>&1; touch '$RUNNER_TEMP/sdk.done'" > /dev/null 2>&1 &
command -v ccache > /dev/null || .github/scripts/apt-install.sh ccache

# ccache keeps the compiled C++ of every native module (docs/releasing.md, Caches); CMake launches the compilers through it.
{
  echo "CCACHE_DIR=$RUNNER_TEMP/ccache"
  echo "CCACHE_MAXSIZE=1G"
  echo "CCACHE_BASEDIR=$GITHUB_WORKSPACE"
  # The NDK is installed fresh on every run, so its clang's mtime says nothing; its version does.
  echo "CCACHE_COMPILERCHECK=string:ndk-$ndk"
  # expo-modules-core compiles with a precompiled header.
  echo "CCACHE_SLOPPINESS=pch_defines,time_macros,include_file_mtime,include_file_ctime"
  echo "CMAKE_C_COMPILER_LAUNCHER=ccache"
  echo "CMAKE_CXX_COMPILER_LAUNCHER=ccache"
} >> "$GITHUB_ENV"
