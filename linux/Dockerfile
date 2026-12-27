# Builds the binaries in bin/native/linux and bin/obs-plugins/linux, see README.md.
FROM ubuntu:24.04@sha256:541f4bc68ba6724c7bbf055e3f8e9fd1be134f690a5521a22e7904249ed82f09 AS base
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential ca-certificates cmake curl git meson nasm ninja-build patchelf pkg-config python3 \
    clang extra-cmake-modules libasound2-dev libbz2-dev libcurl4-openssl-dev \
    libdrm-dev libegl-dev libgl-dev libglib2.0-dev libjansson-dev liblzma-dev libopengl-dev libopus-dev \
    libpci-dev libpipewire-0.3-dev libpulse-dev libsimde-dev libspeexdsp-dev libva-dev libvdpau-dev libvpl-dev \
    libwayland-dev libx11-dev libx11-xcb-dev libxcb-composite0-dev libxcb-randr0-dev \
    libxcb-shape0-dev libxcb-shm0-dev libxcb-xfixes0-dev libxcb-xinerama0-dev libxcb-xinput-dev \
    libxcb1-dev libxext-dev libxkbcommon-dev libxv-dev uthash-dev uuid-dev zlib1g-dev
WORKDIR /src


FROM base AS deps
RUN git clone --depth 1 --branch wow-recorder-linux https://github.com/sepdotgg/x264.git \
    && cd x264 \
    && ./configure --prefix=/usr/local --enable-shared --enable-pic --disable-cli \
    && make -j$(nproc) install

RUN git clone --depth 1 --branch v3.6.8 --recurse-submodules --shallow-submodules https://github.com/Mbed-TLS/mbedtls.git \
    && cd mbedtls \
    && python3 scripts/config.py set MBEDTLS_THREADING_C \
    && python3 scripts/config.py set MBEDTLS_THREADING_PTHREAD \
    && cmake -B build -DCMAKE_BUILD_TYPE=Release -DCMAKE_POSITION_INDEPENDENT_CODE=ON \
        -DENABLE_PROGRAMS=OFF -DENABLE_TESTING=OFF \
    && cmake --build build -j$(nproc) && cmake --install build

RUN git clone --depth 1 --branch 1.5.5 https://github.com/videolan/dav1d.git \
    && cd dav1d \
    && meson setup build --prefix=/usr/local --libdir=lib --buildtype=release --default-library=static \
        -Denable_tools=false -Denable_tests=false \
    && ninja -C build install

RUN git clone --depth 1 --branch n13.0.19.0 https://github.com/FFmpeg/nv-codec-headers.git \
    && make -C nv-codec-headers install


FROM deps AS ffmpeg
# OBS checks the FFmpeg version, which a shallow clone sets to a commit hash without VERSION.
# HAVE_ISATTY is disabled to avoid seccomp sandbox crashes in Electron.
RUN git clone --depth 1 --branch wow-recorder-linux-n9 https://github.com/sepdotgg/FFmpeg.git \
    && cd FFmpeg && cp RELEASE VERSION \
    && ./configure --prefix=/usr/local --enable-gpl --enable-version3 \
        --enable-libx264 --enable-libopus --enable-libdav1d --enable-mbedtls \
        --enable-vaapi --enable-nvenc --enable-shared --disable-static \
        --disable-sndio --disable-vulkan --disable-doc \
        --extra-cflags="-fPIC -include $PWD/glibc-compat.h" --extra-cxxflags="-fPIC" \
    && sed -i 's/#define HAVE_ISATTY 1/#define HAVE_ISATTY 0/' config.h \
    && make -j$(nproc) && make install && ldconfig


FROM ffmpeg AS obs
# OBS checks that the browser and websocket submodules exist, even when they're not built.
RUN git clone --depth 1 --branch wcr-linux-wip https://github.com/sepdotgg/obs-studio.git \
    && cd obs-studio \
    && mkdir -p plugins/obs-browser plugins/obs-websocket \
    && touch plugins/obs-browser/CMakeLists.txt plugins/obs-websocket/CMakeLists.txt \
    && LDFLAGS=-static-libstdc++ cmake -B build -G Ninja -Wno-dev \
        -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX=/usr -DCMAKE_INSTALL_LIBDIR=lib \
        -DCMAKE_COMPILE_WARNING_AS_ERROR=OFF -DOBS_VERSION_OVERRIDE=32.0.2 \
        -DENABLE_FRONTEND=OFF -DENABLE_SCRIPTING=OFF -DENABLE_AJA=OFF -DENABLE_ALSA=OFF \
        -DENABLE_DECKLINK=OFF -DENABLE_FREETYPE=OFF -DENABLE_NEW_MPEGTS_OUTPUT=OFF \
        -DENABLE_V4L2=OFF -DENABLE_VLC=OFF -DENABLE_VST=OFF -DENABLE_WEBRTC=OFF \
    && cmake --build build && DESTDIR=/obs cmake --install build --strip

RUN git clone --depth 1 --branch 1.2.1 https://github.com/dimtpap/obs-pipewire-audio-capture.git \
    && cd obs-pipewire-audio-capture \
    && cmake -B build -DCMAKE_BUILD_TYPE=Release -DCMAKE_PREFIX_PATH=/obs/usr -DCMAKE_SKIP_RPATH=ON \
    && cmake --build build -j$(nproc)


FROM obs AS bundle
WORKDIR /out/bin/native/linux
# noobs loads libobs-opengl.so by name, and npm pack drops symlinks.
RUN cp -P /obs/usr/lib/libobs*.so* /usr/local/lib/libx264.so* . \
    && mv libobs-opengl.so.30 libobs-opengl.so \
    && cp /obs/usr/bin/obs-ffmpeg-mux /obs/usr/bin/obs-nvenc-test /usr/local/bin/ffmpeg /usr/local/bin/ffprobe . \
    && for lib in avcodec.so.63 avdevice.so.63 avfilter.so.12 avformat.so.63 avutil.so.61 swresample.so.7 swscale.so.10; do \
        cp -L /usr/local/lib/lib$lib . || exit 1; done \
    && cp -L /usr/lib/x86_64-linux-gnu/libbz2.so.1.0 /usr/lib/x86_64-linux-gnu/libspeexdsp.so.1 .

WORKDIR /out/bin/obs-plugins/linux
RUN for plugin in image-source linux-pipewire linux-pulseaudio obs-ffmpeg obs-filters obs-nvenc obs-qsv11 obs-x264; do \
        cp /obs/usr/lib/obs-plugins/$plugin.so . || exit 1; done \
    && cp /src/obs-pipewire-audio-capture/build/linux-pipewire-audio.so .

COPY scripts/isolate_sonames.py /tmp/
RUN python3 /tmp/isolate_sonames.py /out


FROM scratch AS export
COPY --from=bundle /out/ /
