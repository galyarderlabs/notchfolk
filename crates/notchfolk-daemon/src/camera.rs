// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

//! The Camera1 D-Bus object: a photo, or a video, with the computer's camera,
//! from the notch. The daemon owns capture — ffmpeg, as the spoken-reply decode
//! in `assistant/cloud.rs` does — and the extension never touches `/dev/video*`.
//! A capture opens the camera, so the privacy dot lights while one runs; that is
//! correct, and is not suppressed for our own use. The live preview is the same
//! ffmpeg, writing one JPEG ~8 times a second to the cache dir for the page
//! to show; it holds the device, so a photo stops it first. A recording does
//! not: the device takes one reader, so the recording's own ffmpeg writes the
//! video and the same preview JPEG beside it, and hears the microphone when
//! there is a source to hear.

use std::fs;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use chrono::Local;
use serde::Serialize;
use tokio::io::AsyncReadExt;
use tokio::io::AsyncWriteExt;
use tokio::process::{Child, Command};
use tokio::time::{sleep, timeout};
use zbus::object_server::{InterfaceRef, SignalEmitter};
use zbus::{fdo, interface};

use crate::clock::now_ms;

/// How long a one-frame grab may take before the camera is called unanswering.
const GRAB_TIMEOUT: Duration = Duration::from_secs(15);
/// How long a fresh recording has to prove it is really running.
const START_SETTLE: Duration = Duration::from_millis(300);
/// How long a fresh preview has to write its first frame before the camera is called silent: a device that
/// accepts the open and then delivers nothing leaves an empty JPEG behind, which the page reads as a decode
/// error with no reason in it.
const PREVIEW_PATIENCE: Duration = Duration::from_secs(2);
/// How often that first frame is looked for while it is waited on.
const PREVIEW_POLL: Duration = Duration::from_millis(100);
/// How long a recording gets to finish its file after being asked to stop.
const STOP_TIMEOUT: Duration = Duration::from_secs(5);

/// A capture the page shows as its last one.
#[derive(Serialize, Clone)]
struct Capture {
    path: String,
    /// `photo` or `video`.
    kind: &'static str,
    /// When it finished, in milliseconds since the epoch.
    time: i64,
}

/// What `Camera1.State` carries, as JSON.
#[derive(Serialize)]
struct CameraState {
    /// A working camera was found (and ffmpeg is there to drive it).
    available: bool,
    /// The node captures use, once one has answered.
    device: Option<String>,
    /// The last probe or capture refusal, in plain words, if any.
    error: Option<String>,
    recording: bool,
    recording_path: Option<String>,
    /// When the recording started, in milliseconds since the epoch.
    recording_started: Option<i64>,
    /// The preview is running: ffmpeg overwriting the preview JPEG.
    preview: bool,
    /// The preview JPEG, while the preview runs.
    preview_path: Option<String>,
    last_capture: Option<Capture>,
}

/// A recording in progress: ffmpeg's child, its file, and when it started.
struct Recording {
    child: Child,
    path: PathBuf,
    /// The JPEG the same ffmpeg writes beside the video, for the page to show
    /// while it records.
    preview_path: PathBuf,
    started_ms: i64,
}

/// The live preview: ffmpeg's child and the JPEG it overwrites.
struct Preview {
    child: Child,
    path: PathBuf,
}

/// notchfolkd's `Camera1` D-Bus object.
#[derive(Default)]
pub struct CameraService {
    /// The node a probe found answering, if any.
    device: Option<PathBuf>,
    /// Whether a probe has run at all (so the page can tell "not looked yet"
    /// from "looked, and there is no camera").
    probed: bool,
    /// The last probe or capture refusal, in plain words, if any.
    error: Option<String>,
    /// Whether ffmpeg's encoders include libx264, once looked up.
    has_x264: Option<bool>,
    /// Whether the microphone could be heard, once a recording found out:
    /// `None` until one tries, `Some(false)` once it has refused, so the daemon
    /// stops asking a source that is not there.
    has_audio: Option<bool>,
    recording: Option<Recording>,
    /// The live preview, while it runs.
    preview: Option<Preview>,
    last_capture: Option<Capture>,
}

impl CameraService {
    /// The pictures folder captures go to: XDG Pictures, or `~/Pictures`.
    fn pictures_dir() -> PathBuf {
        dirs::picture_dir().unwrap_or_else(|| dirs::home_dir().unwrap_or_default().join("Pictures"))
    }

    /// A file in the pictures folder that does not exist yet: `notchfolk-20261118-111500.jpg`,
    /// with `-2`, `-3` … when two captures land in the same second.
    fn fresh_path(kind: &str, ext: &str) -> std::io::Result<PathBuf> {
        let dir = Self::pictures_dir();
        fs::create_dir_all(&dir)?;
        let stamp = Local::now().format("%Y%m%d-%H%M%S");
        let stem = format!("notchfolk-{stamp}-{kind}");
        let mut path = dir.join(format!("{stem}.{ext}"));
        let mut n = 2;
        while path.exists() {
            path = dir.join(format!("{stem}-{n}.{ext}"));
            n += 1;
        }
        Ok(path)
    }

    /// The preview JPEG: one file in the XDG cache dir, overwritten ~8 times
    /// a second while the preview runs. Cache, never Pictures — it is not a
    /// capture, and nothing else should ever list it.
    fn preview_path() -> PathBuf {
        let dir = dirs::cache_dir()
            .unwrap_or_else(|| dirs::home_dir().unwrap_or_default().join(".cache"))
            .join("notchfolk");
        dir.join("camera-preview.jpg")
    }

    /// Stops the preview child, if one runs, without publishing: the caller
    /// publishes once it has done its own work. The preview holds the device,
    /// so a photo or a recording calls this first — two ffmpeg readers on one
    /// v4l2 node do not share.
    async fn stop_preview_child(&mut self) {
        let Some(mut preview) = self.preview.take() else {
            return;
        };
        let _ = preview.child.kill().await;
        let _ = preview.child.wait().await;
    }
    fn camera_nodes() -> Vec<PathBuf> {
        let Ok(entries) = fs::read_dir("/dev") else {
            return Vec::new();
        };
        let mut nodes: Vec<PathBuf> = entries
            .flatten()
            .map(|entry| entry.path())
            .filter(|path| {
                path.file_name()
                    .and_then(|name| name.to_str())
                    .is_some_and(|name| name.starts_with("video"))
            })
            .collect();
        nodes.sort();
        nodes
    }

    /// One frame from `device` into `path`: the probe and the photo are the same
    /// command, so a node the probe accepts is one a photo can use.
    async fn grab_frame(device: &Path, path: &Path) -> fdo::Result<()> {
        let output = timeout(
            GRAB_TIMEOUT,
            Command::new("ffmpeg")
                .args(["-hide_banner", "-loglevel", "error"])
                .args(["-f", "v4l2", "-i"])
                .arg(device)
                .args(["-frames:v", "1", "-y"])
                .arg(path)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::piped())
                .kill_on_drop(true)
                .output(),
        )
        .await
        .map_err(|_| fdo::Error::Failed("the camera did not answer".into()))?
        .map_err(|err| {
            if err.kind() == std::io::ErrorKind::NotFound {
                fdo::Error::Failed("ffmpeg is missing (sudo pacman -S ffmpeg)".into())
            } else {
                fdo::Error::Failed(format!("could not run ffmpeg: {err}"))
            }
        })?;
        if output.status.success() && path.exists() {
            return Ok(());
        }
        Err(fdo::Error::Failed(last_line(&output.stderr)))
    }

    /// The first node a one-frame grab answers on, if any. A node that yields no
    /// frames is skipped — laptops with a second node (IR, metadata) must not end
    /// up recording the wrong one.
    async fn probe_device(&mut self) -> fdo::Result<PathBuf> {
        if let Some(device) = &self.device {
            return Ok(device.clone());
        }
        self.probed = true;
        let tmp =
            std::env::temp_dir().join(format!("notchfolk-cam-probe-{}.jpg", std::process::id()));
        for node in Self::camera_nodes() {
            if Self::grab_frame(&node, &tmp).await.is_ok() {
                let _ = fs::remove_file(&tmp);
                self.device = Some(node.clone());
                self.error = None;
                return Ok(node);
            }
        }
        let _ = fs::remove_file(&tmp);
        let reason = if Self::camera_nodes().is_empty() {
            "no camera on this computer"
        } else {
            "no camera answered"
        };
        self.error = Some(reason.into());
        Err(fdo::Error::Failed(reason.into()))
    }

    /// Whether ffmpeg can encode H.264, looked up once: the recording command
    /// uses libx264 when it is there, the ffmpeg default otherwise.
    async fn has_x264(&mut self) -> bool {
        if let Some(has) = self.has_x264 {
            return has;
        }
        let has = Command::new("ffmpeg")
            .args(["-hide_banner", "-encoders"])
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .kill_on_drop(true)
            .output()
            .await
            .is_ok_and(|output| {
                output.status.success()
                    && String::from_utf8_lossy(&output.stdout).contains("libx264")
            });
        self.has_x264 = Some(has);
        has
    }

    /// The JPEG the preview is being written to: the page open on its own's
    /// ffmpeg, or the recording's second output \u2014 one reader at a time, so one
    /// file. `None` when nothing is writing it.
    fn preview_file(&self) -> Option<&Path> {
        self.preview
            .as_ref()
            .map(|preview| preview.path.as_path())
            .or_else(|| {
                self.recording
                    .as_ref()
                    .map(|recording| recording.preview_path.as_path())
            })
    }

    /// The recording's ffmpeg: the camera, the microphone when `audio`, and
    /// `x264` when ffmpeg has it. Two outputs from the one reader — the device
    /// takes no second — the video, and the preview JPEG the page shows while
    /// it records.
    fn recording_command(
        device: &Path,
        path: &Path,
        preview: &Path,
        x264: bool,
        audio: bool,
    ) -> Command {
        let mut command = Command::new("ffmpeg");
        command
            .args(["-hide_banner", "-loglevel", "error"])
            .args(["-f", "v4l2", "-i"])
            .arg(device);
        if audio {
            command.args(["-f", "pulse", "-i", "default"]);
        }
        command.args(["-map", "0:v"]);
        if x264 {
            command.args(["-c:v", "libx264", "-pix_fmt", "yuv420p"]);
        } else {
            command.args(["-c:v", "mpeg4"]);
        }
        if audio {
            command.args(["-map", "1:a", "-c:a", "aac", "-b:a", "128k"]);
        }
        command
            .arg("-y")
            .arg(path)
            .args([
                "-map",
                "0:v",
                "-vf",
                "fps=8,scale=640:-2",
                "-q:v",
                "5",
                "-update",
                "1",
            ])
            .arg("-y")
            .arg(preview)
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::piped())
            .kill_on_drop(true);
        command
    }

    /// The state as the page reads it.
    fn snapshot(&self) -> CameraState {
        CameraState {
            available: self.device.is_some(),
            device: self
                .device
                .as_ref()
                .map(|device| device.to_string_lossy().into_owned()),
            error: self.error.clone(),
            recording: self.recording.is_some(),
            recording_path: self
                .recording
                .as_ref()
                .map(|recording| recording.path.to_string_lossy().into_owned()),
            recording_started: self
                .recording
                .as_ref()
                .map(|recording| recording.started_ms),
            preview: self.preview_file().is_some(),
            preview_path: self
                .preview_file()
                .map(|path| path.to_string_lossy().into_owned()),
            last_capture: self.last_capture.clone(),
        }
    }

    /// Tells the extension the state is new.
    async fn publish(&self, emitter: &SignalEmitter<'_>) -> zbus::Result<()> {
        self.state_changed(emitter).await
    }
}

#[interface(name = "io.galyarderlabs.notchfolk.Camera1")]
impl CameraService {
    /// Takes a photo with the camera and returns the path it was saved to.
    async fn capture_photo(
        &mut self,
        #[zbus(signal_emitter)] emitter: SignalEmitter<'_>,
    ) -> fdo::Result<String> {
        // The preview holds the device; stop it first or the grab fails busy.
        self.stop_preview_child().await;
        let device = self.probe_device().await?;
        let path = Self::fresh_path("photo", "jpg").map_err(|err| {
            fdo::Error::Failed(format!("could not make a file in Pictures: {err}"))
        })?;
        if let Err(err) = Self::grab_frame(&device, &path).await {
            let _ = fs::remove_file(&path);
            self.error = Some(plain(&err));
            self.publish(&emitter).await?;
            return Err(err);
        }
        let capture = Capture {
            path: path.to_string_lossy().into_owned(),
            kind: "photo",
            time: now_ms(),
        };
        self.last_capture = Some(capture);
        self.error = None;
        self.publish(&emitter).await?;
        Ok(self.last_capture.as_ref().expect("just set").path.clone())
    }

    /// Starts recording a video with the camera and returns the path it is
    /// being written to; stop it with `StopRecording`. The video carries the
    /// microphone when there is a source to hear, and the live preview is
    /// written beside it, so the page shows what it is recording.
    async fn start_recording(
        &mut self,
        #[zbus(signal_emitter)] emitter: SignalEmitter<'_>,
    ) -> fdo::Result<String> {
        if self.recording.is_some() {
            return Err(fdo::Error::Failed("already recording".into()));
        }
        // The preview holds the device; stop it first or ffmpeg fails busy.
        self.stop_preview_child().await;
        let device = self.probe_device().await?;
        let path = Self::fresh_path("video", "mp4").map_err(|err| {
            fdo::Error::Failed(format!("could not make a file in Pictures: {err}"))
        })?;
        let preview_path = Self::preview_path();
        if let Some(parent) = preview_path.parent() {
            fs::create_dir_all(parent).map_err(|err| {
                fdo::Error::Failed(format!("could not make a cache folder: {err}"))
            })?;
        }
        let x264 = self.has_x264().await;
        // A microphone that is not there must not cost the video: the first
        // attempt hears it, and a second one without it runs when the first
        // dies at once. A source that has refused is not asked again.
        let tries: &[bool] = if self.has_audio == Some(false) {
            &[false]
        } else {
            &[true, false]
        };
        let mut refused = None;
        for &audio in tries {
            let mut command = Self::recording_command(&device, &path, &preview_path, x264, audio);
            let mut child = command.spawn().map_err(|err| {
                if err.kind() == std::io::ErrorKind::NotFound {
                    fdo::Error::Failed("ffmpeg is missing (sudo pacman -S ffmpeg)".into())
                } else {
                    fdo::Error::Failed(format!("could not run ffmpeg: {err}"))
                }
            })?;
            // A fresh recording has to prove it is really running: a bad
            // device, a missing encoder or a microphone that is not there
            // kills ffmpeg at once, and a handle on a dead child would look
            // like a recording.
            sleep(START_SETTLE).await;
            let Ok(Some(status)) = child.try_wait() else {
                // The recording is really running: its stderr must be drained
                // for the whole of it. The pipe is only read above, on an
                // early exit — left unread, ffmpeg blocks once its errors fill
                // the pipe buffer, and the recording stalls. A drain task owns
                // the handle from here; it ends on its own when ffmpeg exits
                // and the pipe closes.
                if let Some(mut stderr) = child.stderr.take() {
                    tokio::spawn(async move {
                        let _ = tokio::io::copy(&mut stderr, &mut tokio::io::sink()).await;
                    });
                }
                let started_ms = now_ms();
                self.has_audio = Some(audio);
                self.recording = Some(Recording {
                    child,
                    path: path.clone(),
                    preview_path,
                    started_ms,
                });
                self.error = None;
                self.publish(&emitter).await?;
                return Ok(path.to_string_lossy().into_owned());
            };
            let mut stderr = String::new();
            if let Some(mut pipe) = child.stderr.take() {
                let _ = pipe.read_to_string(&mut stderr).await;
            }
            let _ = fs::remove_file(&path);
            refused = Some(if status.success() {
                "ffmpeg stopped at once".to_string()
            } else {
                last_line(stderr.as_bytes())
            });
        }
        let reason = refused.unwrap_or_else(|| "ffmpeg could not use the camera".into());
        self.error = Some(reason.clone());
        self.publish(&emitter).await?;
        Err(fdo::Error::Failed(reason))
    }

    /// Stops the recording and returns the path of the finished file.
    async fn stop_recording(
        &mut self,
        #[zbus(signal_emitter)] emitter: SignalEmitter<'_>,
    ) -> fdo::Result<String> {
        let mut recording = self
            .recording
            .take()
            .ok_or_else(|| fdo::Error::Failed("not recording".into()))?;
        // `q` on stdin lets ffmpeg finish the file cleanly; a kill would leave
        // a video without its trailer.
        if let Some(mut stdin) = recording.child.stdin.take() {
            let _ = stdin.write_all(b"q").await;
            let _ = stdin.flush().await;
        }
        match timeout(STOP_TIMEOUT, recording.child.wait()).await {
            Ok(Ok(status)) if status.success() => (),
            _ => {
                let _ = recording.child.kill().await;
                let _ = recording.child.wait().await;
                self.error = Some("the recording did not finish cleanly".into());
                self.publish(&emitter).await?;
                return Err(fdo::Error::Failed(
                    "the recording did not finish cleanly".into(),
                ));
            }
        }
        let capture = Capture {
            path: recording.path.to_string_lossy().into_owned(),
            kind: "video",
            time: now_ms(),
        };
        self.last_capture = Some(capture);
        self.error = None;
        self.publish(&emitter).await?;
        Ok(self.last_capture.as_ref().expect("just set").path.clone())
    }

    /// Starts the live preview and returns the JPEG it overwrites: one ffmpeg
    /// child writing ~8 frames a second to the cache dir. While recording it
    /// refuses — the device is busy. Called while already running it is a
    /// no-op success, returning the same path. The preview never resumes on
    /// its own; the page starts it again when it is active.
    async fn start_preview(
        &mut self,
        #[zbus(signal_emitter)] emitter: SignalEmitter<'_>,
    ) -> fdo::Result<String> {
        if self.recording.is_some() {
            return Err(fdo::Error::Failed("camera busy — recording".into()));
        }
        // A preview ffmpeg that has exited is not a preview, and the state that said one was running kept
        // the page on a still frame for good: it reads a path that nothing writes again, and never asks
        // again because the daemon says the preview is up. Reaped here, the ask restarts the picture.
        let stopped = self
            .preview
            .as_mut()
            .is_some_and(|preview| matches!(preview.child.try_wait(), Ok(Some(_))));
        if stopped {
            self.stop_preview_child().await;
        } else if let Some(preview) = &self.preview {
            return Ok(preview.path.to_string_lossy().into_owned());
        }
        let device = self.probe_device().await?;
        let path = Self::preview_path();
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).map_err(|err| {
                fdo::Error::Failed(format!("could not make a cache folder: {err}"))
            })?;
        }
        // The last preview's frame is removed first: "did this child write?" must not be answered by a file
        // an earlier one left behind, and the page must not show a stale picture as if it were live.
        let _ = fs::remove_file(&path);
        let mut child = Command::new("ffmpeg")
            .args(["-hide_banner", "-loglevel", "error"])
            .args(["-f", "v4l2", "-i"])
            .arg(&device)
            .args(["-vf", "fps=8,scale=640:-2", "-q:v", "5", "-update", "1"])
            .arg("-y")
            .arg(&path)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::piped())
            .kill_on_drop(true)
            .spawn()
            .map_err(|err| {
                if err.kind() == std::io::ErrorKind::NotFound {
                    fdo::Error::Failed("ffmpeg is missing (sudo pacman -S ffmpeg)".into())
                } else {
                    fdo::Error::Failed(format!("could not run ffmpeg: {err}"))
                }
            })?;
        // The preview runs for as long as the page is open: its stderr must be drained the whole time, or
        // ffmpeg blocks once the pipe fills, and its last line is kept — a preview that writes nothing is
        // the camera's own doing, and it says why in its own words.
        let log = Arc::new(Mutex::new(String::new()));
        if let Some(mut stderr) = child.stderr.take() {
            let log = Arc::clone(&log);
            tokio::spawn(async move {
                let mut buffer = [0u8; 4096];
                while let Ok(read) = stderr.read(&mut buffer).await {
                    if read == 0 {
                        break;
                    }
                    if let Ok(mut last) = log.lock() {
                        *last = last_line(&buffer[..read]);
                    }
                }
            });
        }
        // A fresh preview has to prove it is really running, the way a recording does — and prove it with a
        // frame: a device that accepts the open and then delivers nothing leaves an empty JPEG, which the
        // page read as a decode error while the daemon called the preview running.
        let mut waited = Duration::ZERO;
        loop {
            sleep(PREVIEW_POLL).await;
            waited += PREVIEW_POLL;
            // Both halves of "it is running": a frame on disk, and a child still there to write the next
            // one. A device that delivers a single frame and then dies is a frozen picture reported as a
            // live preview — and the page's retry stops the moment the state says a preview runs, so that
            // frame stayed until the tab was reopened.
            let wrote = fs::metadata(&path).is_ok_and(|meta| meta.len() > 0);
            let exited = child.try_wait().ok().flatten();
            if wrote && exited.is_none() {
                break;
            }
            if exited.is_none() && waited < PREVIEW_PATIENCE {
                continue;
            }
            let reason = match exited {
                Some(status) if status.success() => "ffmpeg stopped at once".to_string(),
                _ => {
                    let said = log
                        .lock()
                        .map(|last| last.trim().to_string())
                        .unwrap_or_default();
                    if said.is_empty() {
                        if exited.is_some() {
                            "ffmpeg stopped at once".to_string()
                        } else {
                            "the camera wrote no frame".to_string()
                        }
                    } else {
                        said
                    }
                }
            };
            let _ = child.kill().await;
            let _ = child.wait().await;
            self.error = Some(reason.clone());
            self.publish(&emitter).await?;
            return Err(fdo::Error::Failed(reason));
        }
        self.preview = Some(Preview {
            child,
            path: path.clone(),
        });
        self.error = None;
        self.publish(&emitter).await?;
        Ok(path.to_string_lossy().into_owned())
    }

    /// Stops the live preview and returns the JPEG it was overwriting, or an
    /// empty string when none was running. The last frame stays in the file,
    /// so the page keeps showing it until a new preview starts.
    async fn stop_preview(
        &mut self,
        #[zbus(signal_emitter)] emitter: SignalEmitter<'_>,
    ) -> fdo::Result<String> {
        let path = self
            .preview
            .as_ref()
            .map(|preview| preview.path.to_string_lossy().into_owned())
            .unwrap_or_default();
        self.stop_preview_child().await;
        self.publish(&emitter).await?;
        Ok(path)
    }

    /// The camera state as JSON, for the page.
    #[zbus(property)]
    fn state(&self) -> String {
        serde_json::to_string(&self.snapshot()).unwrap_or_default()
    }
}

/// Probes once at start-up, so the page knows before the first tap whether
/// there is a camera to use.
pub async fn run(iface: InterfaceRef<CameraService>) {
    {
        let mut service = iface.get_mut().await;
        let _ = service.probe_device().await;
    }
    if let Err(err) = iface.get().await.publish(iface.signal_emitter()).await {
        log::warn!("could not publish the camera state: {err}");
    }
}

/// The last non-empty line of ffmpeg's stderr, in plain words for the page;
/// ffmpeg's own words when it has any, a flat sentence when it has none.
fn last_line(stderr: &[u8]) -> String {
    let text = String::from_utf8_lossy(stderr);
    text.lines()
        .map(str::trim)
        .rfind(|line| !line.is_empty())
        .map(|line| {
            // ffmpeg tags its lines `[v4l2 @ 0x…] …`: the tag is noise on the page.
            match line.split_once(']') {
                Some((tag, rest)) if tag.starts_with('[') => rest.trim().to_string(),
                _ => line.to_string(),
            }
        })
        .filter(|line| !line.is_empty())
        .unwrap_or_else(|| "ffmpeg could not use the camera".into())
}

/// The plain words of a refusal, without the D-Bus error framing.
fn plain(err: &fdo::Error) -> String {
    match err {
        fdo::Error::Failed(message) => message.clone(),
        other => other.to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fresh_path_names_captures_by_time() {
        let path = CameraService::fresh_path("photo", "jpg").unwrap();
        let name = path.file_name().unwrap().to_string_lossy();
        assert!(name.starts_with("notchfolk-"));
        assert!(name.ends_with("-photo.jpg"));
        assert_eq!(name.len(), "notchfolk-YYYYMMDD-HHMMSS-photo.jpg".len());
    }

    #[test]
    fn fresh_path_does_not_collide() {
        let first = CameraService::fresh_path("video", "mp4").unwrap();
        fs::write(&first, []).unwrap();
        let second = CameraService::fresh_path("video", "mp4").unwrap();
        assert_ne!(first, second);
        assert!(second.to_string_lossy().ends_with("-2.mp4"));
        let _ = fs::remove_file(&first);
    }

    #[test]
    fn state_serialises_with_the_keys_the_page_reads() {
        let service = CameraService::default();
        // `state()` already returns the JSON string; serialising it again
        // would quote it a second time.
        let json = service.state();
        for key in [
            "available",
            "device",
            "error",
            "recording",
            "recording_path",
            "recording_started",
            "preview",
            "preview_path",
            "last_capture",
        ] {
            assert!(
                json.contains(&format!("\"{key}\":"),),
                "{key} missing in {json}"
            );
        }
    }

    #[test]
    fn preview_path_is_one_cache_jpeg() {
        let path = CameraService::preview_path();
        assert_eq!(
            path.file_name().unwrap().to_string_lossy(),
            "camera-preview.jpg"
        );
        assert_eq!(
            path.parent()
                .and_then(|parent| parent.file_name())
                .unwrap()
                .to_string_lossy(),
            "notchfolk"
        );
    }

    /// ffmpeg's arguments, as text, for a command the daemon has not run.
    fn arguments(command: &Command) -> Vec<String> {
        command
            .as_std()
            .get_args()
            .map(|arg| arg.to_string_lossy().into_owned())
            .collect()
    }

    #[test]
    fn a_recording_hears_the_microphone_and_writes_the_preview() {
        let command = CameraService::recording_command(
            Path::new("/dev/video0"),
            Path::new("/tmp/video.mp4"),
            Path::new("/tmp/preview.jpg"),
            true,
            true,
        );
        let args = arguments(&command);
        assert!(args.windows(2).any(|pair| pair == ["-f", "pulse"]));
        assert!(args.windows(2).any(|pair| pair == ["-map", "1:a"]));
        assert!(args.windows(2).any(|pair| pair == ["-c:a", "aac"]));
        assert!(args.iter().any(|arg| arg == "/tmp/preview.jpg"));
    }

    #[test]
    fn a_recording_without_a_microphone_keeps_its_video_and_preview() {
        let command = CameraService::recording_command(
            Path::new("/dev/video0"),
            Path::new("/tmp/video.mp4"),
            Path::new("/tmp/preview.jpg"),
            false,
            false,
        );
        let args = arguments(&command);
        assert!(!args.iter().any(|arg| arg == "pulse"));
        assert!(!args.iter().any(|arg| arg == "-c:a"));
        assert!(args.windows(2).any(|pair| pair == ["-c:v", "mpeg4"]));
        assert!(args.iter().any(|arg| arg == "/tmp/preview.jpg"));
    }

    #[test]
    fn last_line_takes_ffmpegs_last_word() {
        assert_eq!(
            last_line(b"[v4l2 @ 0x1] ioctl(VIDIOC_G_FMT): Invalid argument\n"),
            "ioctl(VIDIOC_G_FMT): Invalid argument"
        );
        assert_eq!(last_line(b""), "ffmpeg could not use the camera");
    }
}
