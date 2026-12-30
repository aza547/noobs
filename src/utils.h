#pragma once

#include <napi.h>
#include <obs.h>
#include <atomic>

void register_preview_window_class();
void log_handler(int lvl, const char *msg, va_list args, void *p);

// The dts of the keyframe the replay buffer was last cut to or NO_KEYFRAME. 
// The muxer only ever says which one it picked in a log message, so log_handler takes it from there.
const int64_t NO_KEYFRAME = INT64_MIN;
extern std::atomic<int64_t> selected_keyframe_usec;

Napi::Object data_to_napi(Napi::Env env,obs_data_t* data);
obs_data_t* napi_to_data(Napi::Object obj);

Napi::Object property_to_napi(Napi::Env env, obs_property_t* property);
Napi::Array properties_to_napi(Napi::Env env, obs_properties_t* properties);
std::string get_current_date_time();