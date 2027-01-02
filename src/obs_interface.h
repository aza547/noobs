#pragma once

// vended headers/libraries
#include <obs.h>
#include <napi.h>
#include <obs-data.h>

// platform system libs
#ifdef _WIN32
  #ifndef NOMINMAX
    #define NOMINMAX // using std
  #endif
  #include <windows.h>
#elif defined(__linux__)
  #include <X11/Xlib.h>
  #include <X11/Xutil.h>
#endif

// std
#include <atomic>
#include <cstdint>
#include <map>
#include <optional>
#include <string>


#ifdef _WIN32
#define AUDIO_INPUT "wasapi_input_capture"
#define AUDIO_OUTPUT "wasapi_output_capture"
#define AUDIO_PROCESS "wasapi_process_output_capture"
#elif defined(__linux__)
#define AUDIO_INPUT "pulse_input_capture"
#define AUDIO_OUTPUT "pulse_output_capture"
#define AUDIO_PROCESS "pipewire_audio_application_capture"
#endif

class ObsInterface;

struct SignalData {
  std::string type;
  std::string id;
  long long code;
  std::optional<float> value;
  std::optional<std::string> error;
  std::optional<std::string> path; // used by converted signal handler
};

struct SignalContext {
  ObsInterface* self;
  std::string id;
};

struct PreviewInfo {
  uint32_t canvasWidth, canvasHeight;
  uint32_t displayWidth, displayHeight;
};

struct PerformanceStats {
  double activeFps; // Averaged over the last second.
  double targetFps;
  double averageFrameTimeMs; // Averaged over the last second.
  uint32_t renderedFrames;
  uint32_t laggedFrames; // Missed due to rendering lag.
  uint32_t encodedFrames;
  uint32_t skippedFrames; // Skipped due to encoding lag.
};

struct SourceSize {
  uint32_t width;
  uint32_t height;
};

class ObsInterface {
  public:
    ObsInterface(
      const std::string& distPath,      // Where to look for plugins and data
      const std::string& logPath,       // Where to write logs to
      Napi::ThreadSafeFunction cb       // JavaScript callback
    );

    ~ObsInterface();

    bool is_shutting_down() const noexcept {
      return shutting_down.load(std::memory_order_relaxed);
    }

    void startBuffering(); // Start buffering to memory.
    void startRecording(int offset); // Convert the active buffered recording to a real one.
    void stopRecording(); // Stop the recording.
    void forceStopRecording(); // Force stop the recording, this will not save the current recording.
    std::string getLastRecording(); // Get the last recorded file path.
    void setBuffering(bool buffer, int secs, int maxSizeMb); // Enable or disable buffering.
    int getReplayBufferLengthSec(); // Get the length of the replay buffer.
    int getReplayBufferSizeMb(); // Get the size of the replay buffer.
    PerformanceStats getPerformanceStats(); // Get the libobs rendering and encoding stats.
    void setFragmentation(bool fragmented); // Enable or disable fragmented MP4.
    void setRecordingCfg(const std::string& recordingPath, const std::string& fileExtension); // Set the recording path.
    void setVideoContext(int fps, int width, int height); // Reset video settings.

    std::string createSource(std::string name, std::string type, obs_data_t* settings); // Create a new source, returns the name of the source which can vary from the requested.
    void deleteSource(std::string name); // Release a source.
    obs_data_t* getSourceSettings(std::string name); // Get the current settings.
    void setSourceSettings(std::string name, obs_data_t* settings); // Set settings.
    obs_properties_t* getSourceProperties(std::string name); // Get the settings schema.
    void setMuteAudioInputs(bool mute); // Mute or unmute all audio inputs.
    void setSourceVolume(std::string name, float volume); // Set the volume of an audio source.
    void setVolmeterEnabled(bool enabled); // Enable volmeters.
    void setAudioSuppression(bool enabled); // Enable audio suppression.
    void setForceMono(bool enabled); // Enable force mono audio.
    uint32_t getSourceAudioTracks(std::string name); // Get the audio tracks for a source.
    void setSourceAudioTracks(std::string name, uint32_t tracks); // Set the audio tracks for a source.

    void addSourceToScene(std::string name); // Add source to scene.
    void removeSourceFromScene(std::string name); // Remove source from scene.
    void setSceneItemOrder(std::string name, obs_order_movement movement); // Set the z-order of a scene item.
    void getSourcePos(std::string name, vec2* pos, vec2* size, vec2* scale, obs_sceneitem_crop* crop); // Size is returned to allow clients to calculate scale.
    void setSourcePos(std::string name, vec2* pos, vec2* scale, obs_sceneitem_crop* crop); // Size does not get set here because it's set by the source itself.

    void initPreview(uintptr_t parent_handle); // Must call this before showPreview to setup resources.
    void configurePreview(int x, int y, int width, int height); // Move and resize the preview display.
    void showPreview(); // Show the preview display.
    void hidePreview(); // Hide the preview display, but leave it running.
    void disablePreview(); // Disable the preview display, to save resources.
    PreviewInfo getPreviewInfo(); // Get the dimensions of the display, and the base canvas.
    void setDrawSourceOutline(bool enabled); // Red box around source
    bool getDrawSourceOutlineEnabled();

    std::vector<std::string> listAvailableVideoEncoders(); // Return a list of available video encoders.
    void setVideoEncoder(std::string id, obs_data_t* settings); // Set the video encoder to use.

    std::map<std::string, obs_source_t*> sources; // Map of source names to obs_source_t pointers. 
    std::map<std::string, SourceSize> sizes; // Map of source names to their last known size, used for firing callbacks on size changes. 
    std::map<std::string, obs_volmeter_t*> volmeters; // Map of source names to obs_volmeter_t pointers.
    std::map<std::string, SignalContext*> volmeter_cb_ctx; // Map of volmeter callback contexts.
    std::map<std::string, obs_source_t*> filters; // Map of source names to obs_source_t filter pointers.

    void sourceCallback(std::string name); // Send callback for source change.
    void zeroVolmeter(std::string name); // Zero the volmeter for a source.

    obs_scene_t *scene = nullptr;

  private:
    std::atomic<bool> shutting_down{false};
    obs_output_t *output = nullptr;

    obs_encoder_t *video_encoder = nullptr;
    obs_encoder_t* audio_encoders[MAX_AUDIO_MIXES] = { nullptr };
    
    obs_display_t *display = nullptr;
#ifdef _WIN32
    HWND preview_hwnd = nullptr; // window handle for scene preview
#elif defined(__linux__)
    Window preview_window = 0;
    Display* x11_display = nullptr;
#endif
    Napi::ThreadSafeFunction jscb; // javascript callback
    std::string recording_path = ""; 
    std::string unbuffered_output_filename = "";
    std::string file_extension = "mp4"; // File extension for recordings.

    bool buffering = false; // Whether we are buffering the recording in memory.
    int buffer_secs = 60; // Number of seconds to buffer when buffering is enabled.
    int buffer_max_size_mb = 1024; // Maximum buffer size in MB.
    bool fragmented = false; // Use fragmented MP4.
    bool drawSourceOutline = false; // Draw red outline around source
    void init_obs(const std::string& distPath);
    int reset_video(int fps, int width, int height);
    bool reset_audio();
    void load_module(const char* module, const char* data, bool allowFail); // Load a module, data is optional.
    void connect_signal_handlers(obs_output_t *output);
    void disconnect_signal_handlers(obs_output_t *output);

    SignalContext* starting_ctx;
    SignalContext* start_ctx;
    SignalContext* stopping_ctx;
    SignalContext* stop_ctx;
    SignalContext* activate_ctx;
    SignalContext* deactivate_ctx;
    SignalContext* converted_ctx;
    static void output_signal_handler(void *data, calldata_t *cd);

    void list_encoders(obs_encoder_type type = OBS_ENCODER_VIDEO);
    void list_source_types();
    void list_input_types();
    void list_output_types();

    void create_scene();
    void create_output();

    std::string video_encoder_id = "obs_x264"; // The video encoder ID to use.
    obs_data_t* video_encoder_settings = obs_data_create(); // Settings for the video encoder.
    void create_video_encoders();
    void create_audio_encoders();

    bool volmeter_enabled = false; // Whether the volmeter callback is enabled.
    bool audio_suppression = false; // Whether audio suppression is enabled.
    bool force_mono = false; // Whether force mono audio is enabled.

    static void volmeter_callback(
      void *data, 
      const float magnitude[MAX_AUDIO_CHANNELS],
      const float peak[MAX_AUDIO_CHANNELS], 
      const float inputPeak[MAX_AUDIO_CHANNELS]
    );
};
