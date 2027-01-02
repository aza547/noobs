# Builds the binaries in bin/native/linux and bin/obs-plugins/linux, see README.md.
FROM scratch AS x264-src
ADD https://github.com/aza547/x264.git#e32105208c43cfe447748eabe87c2810c83228c8 /x264

FROM scratch AS mbedtls-src
ADD https://github.com/Mbed-TLS/mbedtls.git#v3.6.8 /mbedtls
ADD https://github.com/Mbed-TLS/mbedtls-framework.git#ced31491c5ec907a6be533512f19dc1779230ac1 /mbedtls/framework

FROM scratch AS dav1d-src
ADD https://github.com/videolan/dav1d.git#1.5.5 /dav1d

FROM scratch AS nv-codec-headers-src
ADD https://github.com/FFmpeg/nv-codec-headers.git#n13.0.19.0 /nv-codec-headers

FROM scratch AS ffmpeg-src
ADD https://github.com/aza547/FFmpeg.git#ec742e7e12bf657b08a73be2593eff975ca0833f /FFmpeg

FROM scratch AS obs-src
ADD https://github.com/aza547/warcraft-recorder-obs-studio.git#cce828d66f6d09208ba35f6cd40913f09f7778e7 /obs-studio

FROM scratch AS obs-pipewire-audio-capture-src
ADD https://github.com/dimtpap/obs-pipewire-audio-capture.git#1.2.1 /obs-pipewire-audio-capture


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


FROM base AS x264
COPY --from=x264-src /x264 x264
RUN cd x264 \
    && ./configure --prefix=/usr/local --enable-shared --enable-pic --disable-cli \
    && make -j$(nproc) install


FROM base AS mbedtls
COPY --from=mbedtls-src /mbedtls mbedtls
RUN cd mbedtls \
    && python3 scripts/config.py set MBEDTLS_THREADING_C \
    && python3 scripts/config.py set MBEDTLS_THREADING_PTHREAD \
    && cmake -B build -DCMAKE_BUILD_TYPE=Release -DCMAKE_POSITION_INDEPENDENT_CODE=ON \
        -DENABLE_PROGRAMS=OFF -DENABLE_TESTING=OFF \
    && cmake --build build -j$(nproc) && cmake --install build


FROM base AS dav1d
COPY --from=dav1d-src /dav1d dav1d
RUN cd dav1d \
    && meson setup build --prefix=/usr/local --libdir=lib --buildtype=release --default-library=static \
        -Denable_tools=false -Denable_tests=false \
    && ninja -C build install


FROM base AS ffmpeg
COPY --from=x264 /usr/local /usr/local
COPY --from=mbedtls /usr/local /usr/local
COPY --from=dav1d /usr/local /usr/local
COPY --from=nv-codec-headers-src /nv-codec-headers nv-codec-headers
RUN make -C nv-codec-headers install

COPY --from=ffmpeg-src /FFmpeg FFmpeg
# HAVE_ISATTY is disabled to avoid seccomp sandbox crashes in Electron.
RUN cd FFmpeg \
    && ./configure --prefix=/usr/local --enable-gpl --enable-version3 \
        --enable-libx264 --enable-libopus --enable-libdav1d --enable-mbedtls \
        --enable-vaapi --enable-nvenc --enable-shared --disable-static \
        --disable-sndio --disable-vulkan --disable-doc \
        --extra-cflags="-fPIC -include $PWD/glibc-compat.h" --extra-cxxflags="-fPIC" \
    && sed -i 's/#define HAVE_ISATTY 1/#define HAVE_ISATTY 0/' config.h \
    && make -j$(nproc) && make install && ldconfig


FROM ffmpeg AS obs
COPY --from=obs-src /obs-studio obs-studio
# OBS checks that the browser and websocket submodules exist, even when they're not built.
# frontend-tools needs Qt and has no option to disable it, so blank it out.
RUN cd obs-studio \
    && mkdir -p plugins/obs-browser plugins/obs-websocket \
    && touch plugins/obs-browser/CMakeLists.txt plugins/obs-websocket/CMakeLists.txt \
    && echo > plugins/frontend-tools/CMakeLists.txt \
    && LDFLAGS=-static-libstdc++ cmake -B build -G Ninja -Wno-dev \
        -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX=/usr -DCMAKE_INSTALL_LIBDIR=lib \
        -DCMAKE_COMPILE_WARNING_AS_ERROR=OFF -DOBS_VERSION_OVERRIDE=32.0.2 \
        -DENABLE_FRONTEND=OFF -DENABLE_SCRIPTING=OFF -DENABLE_AJA=OFF -DENABLE_ALSA=OFF \
        -DENABLE_DECKLINK=OFF -DENABLE_FREETYPE=OFF -DENABLE_NEW_MPEGTS_OUTPUT=OFF \
        -DENABLE_V4L2=OFF -DENABLE_VLC=OFF -DENABLE_VST=OFF -DENABLE_VST3=OFF -DENABLE_WEBRTC=OFF \
        -DENABLE_WEBSOCKET=OFF \
    && cmake --build build && DESTDIR=/obs cmake --install build --strip

COPY --from=obs-pipewire-audio-capture-src /obs-pipewire-audio-capture obs-pipewire-audio-capture
RUN cd obs-pipewire-audio-capture \
    && cmake -B build -DCMAKE_BUILD_TYPE=Release -DCMAKE_PREFIX_PATH=/obs/usr -DCMAKE_SKIP_RPATH=ON \
    && cmake --build build -j$(nproc)


FROM obs AS bundle
RUN mkdir -p /out/bin/native/linux /out/bin/obs-plugins/linux

WORKDIR /usr/lib/x86_64-linux-gnu
RUN cp -L \
    libbz2.so.1.0 \
    libspeexdsp.so.1 \
    /out/bin/native/linux/

WORKDIR /usr/local
RUN cp -L \
    bin/ffmpeg \
    bin/ffprobe \
    lib/libavcodec.so.63 \
    lib/libavdevice.so.63 \
    lib/libavfilter.so.12 \
    lib/libavformat.so.63 \
    lib/libavutil.so.61 \
    lib/libswresample.so.7 \
    lib/libswscale.so.10 \
    lib/libx264.so.165 \
    /out/bin/native/linux/

WORKDIR /obs/usr
RUN cp -P \
    bin/obs-ffmpeg-mux \
    bin/obs-nvenc-test \
    lib/libobs.so \
    lib/libobs.so.0 \
    lib/libobs.so.30 \
    lib/libobs-frontend-api.so \
    lib/libobs-frontend-api.so.0 \
    lib/libobs-frontend-api.so.30 \
    /out/bin/native/linux/
# noobs loads libobs-opengl.so by name, and npm pack drops symlinks.
RUN cp -L lib/libobs-opengl.so /out/bin/native/linux/

WORKDIR /obs/usr/lib/obs-modules/core
RUN cp \
    image-source.so \
    linux-pipewire.so \
    linux-pulseaudio.so \
    obs-ffmpeg.so \
    obs-filters.so \
    obs-nvenc.so \
    obs-qsv11.so \
    obs-x264.so \
    /src/obs-pipewire-audio-capture/build/linux-pipewire-audio.so \
    /out/bin/obs-plugins/linux/

COPY scripts/isolate_sonames.py /tmp/
RUN python3 /tmp/isolate_sonames.py /out


FROM scratch AS export
COPY --from=bundle /out/ /
