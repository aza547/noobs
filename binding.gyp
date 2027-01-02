{
    "targets": [{
        "target_name": "noobs",
        "cflags!": [ "-fno-exceptions" ],
        "cflags_cc!": [ "-fno-exceptions" ],
        "sources": [
            "src/main.cpp",
            "src/obs_interface.cpp",
            "src/utils.cpp",
        ],
        'include_dirs': [
            "<!@(node -p \"require('node-addon-api').include\")",
            "deps/obs/include"
        ],
        'dependencies': [
            "<!(node -p \"require('node-addon-api').gyp\")"
        ],
        'defines': [ 'NAPI_DISABLE_CPP_EXCEPTIONS' ],
        'conditions': [
            ['OS=="win"', {
                'libraries': [
                    "../prebuilt/win64/bin/obs.lib",
                ],
            }],
            ['OS=="linux"', {
                'libraries': [
                    "-L<(module_root_dir)/prebuilt/linux/bin",
                    "-l:libobs.so.30",
                ],
                'ldflags': [
                    "-Wl,-rpath,'$$ORIGIN/bin/linux'",
                ],
            }],
        ],
    }]
}