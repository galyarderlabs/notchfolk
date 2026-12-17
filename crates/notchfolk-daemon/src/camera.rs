// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 zickrian
// Copyright (C) 2026 Galyarder Labs

//! The Camera1 D-Bus object: a photo, or a video, with the computer's camera,
//! from the notch. The daemon owns capture — ffmpeg, as the spoken-reply decode
//! in `assistant/cloud.rs` does — and the extension never touches `/dev/video*`.
//! A capture opens the camera, so the privacy dot lights while one runs; that is
//! correct, and is not suppressed for our own use. The live preview is the same
//! ffmpeg, a still grab renamed into place a few times a second for the page
//! to show; it holds the device, so a photo stops it first. A recording does
//! not: the device takes one reader, so the recording's own ffmpeg writes the
//! video and the same preview JPEG beside it, and hears the microphone when
//! there is a source to hear.

use std::fs;
use std::os::fd::AsRawFd;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::atomic::{AtomicBool, Ordering};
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
/// How long a photo lets the camera's auto exposure settle before keeping a frame. A still grab is the
/// camera's first frame, and that frame is dark: measured on the reporting laptop, frame 1 was mean 0.012
/// and frame 15 (~0.5 s) was 0.125, so a photo taken immediately was black. The grab discards the frames
/// before this time and keeps the first one after it; the streamed preview stays open, so it was never dark.
const GRAB_SETTLE: Duration = Duration::from_millis(600);
/// How long a fresh recording has to prove it is really running.
const START_SETTLE: Duration = Duration::from_millis(300);
/// The size the preview asks the camera for. A v4l2 open that does not say takes whatever the device offers,
/// which on a laptop is its largest mode: streaming a 1080p sensor into a 640-wide JPEG several times a second
/// is where an open camera page's heat actually came from.
const PREVIEW_SIZE: &str = "640x480";
/// The format the preview asks the camera for. A v4l2 open that does not say is given the driver's own default,
/// and a UVC camera's default is the raw one: `ffmpeg -f v4l2 -list_formats all -i /dev/video0` on the machine this
/// was reported from lists `Raw: yuyv422` *and* `Compressed: mjpeg` at 640x480, and ffmpeg takes the raw one unless
/// it is told otherwise (ffmpeg trac #7596). That means 614 400 bytes per frame off the wire, converted to YUV and
/// then JPEG-encoded again in software, where the camera already has a JPEG encoder: the sensor's own pictures are
/// what a preview wants, and reading them as they are costs the machine almost nothing.
const PREVIEW_FORMAT: &str = "mjpeg";
/// The rate the preview asks ffmpeg for, in frames a second: 3 fps read as a slideshow, and 15 fps still juddered
/// against the page's polling; 30 fps is what this camera does at 640×480, and ffmpeg costs about a fifth of one
/// core for it (measured on the reporting laptop's camera).
const PREVIEW_FPS: &str = "30";
/// How long the stream gets to produce its first frame before the still-grab fallback takes over.
const STREAM_GRACE: Duration = Duration::from_secs(3);
/// How long the last preview frame is still worth showing as live. Longer than that (a picture left from the
/// last session) and it is cleared instead: a stale frame shown as the camera would be a lie about privacy.
const FRAME_STALE: Duration = Duration::from_secs(10);
/// How long the still-grab fallback waits between grabs: a grab is one `ffmpeg`, run back to back they streamed
/// the sensor continuously, which took a laptop's CPU to 90 °C.
const PREVIEW_INTERVAL: Duration = Duration::from_millis(500);
/// How long a preview grab may take. A photo gets `GRAB_TIMEOUT`, a preview cannot: a camera that answers
/// nothing spent those fifteen seconds of `ffmpeg` polling the device over and over, which is the other half
/// of the heat an open camera page made. Four seconds is longer than any camera here took, and short enough
/// that a dead one costs nearly nothing.
const PREVIEW_GRAB_TIMEOUT: Duration = Duration::from_secs(4);
/// How long the preview waits after a grab the camera refused. Waiting the frame interval instead asked a
/// camera that gives nothing as fast as one that works, so a refusal — often the four seconds above — was
/// followed straight away by another: a tight loop of `ffmpeg` on a camera that will not answer.
const PREVIEW_BACKOFF: Duration = Duration::from_secs(2);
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
    /// The running service's own version. A page that cannot read a frame can then say whether the daemon it is
    /// talking to is the one it was built beside: a service left running from before an update breaks a preview
    /// in ways its own log knows nothing about, because the old code is what is running.
    version: String,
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
    /// How many bytes that file has right now: what the daemon itself put there, so a page that can read none of
    /// it can say whether the daemon wrote nothing or wrote something the page cannot reach.
    frame_bytes: u64,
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

/// The live preview: the JPEG kept fresh, the loop taking its frames, and how to stop it. Frames are taken
/// one at a time with the same command the photo uses — a still grab, which is what answers on every camera
/// this page has met — and each lands by `rename`, so the page never reads one half written.
struct Preview {
    path: PathBuf,
    stop: Arc<AtomicBool>,
    /// The last refusal a grab made, once the frames stop coming; `None` while they arrive.
    trouble: Arc<Mutex<Option<String>>>,
    task: tokio::task::JoinHandle<()>,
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

    /// The preview JPEG: one file in the XDG cache dir, replaced a few times
    /// a second while the preview runs. Cache, never Pictures — it is not a
    /// capture, and nothing else should ever list it.
    fn preview_path() -> PathBuf {
        let dir = dirs::cache_dir()
            .unwrap_or_else(|| dirs::home_dir().unwrap_or_default().join(".cache"))
            .join("notchfolk");
        dir.join("camera-preview.jpg")
    }

    /// Stops the preview loop, if one runs, without publishing: the caller publishes once it has done its
    /// own work. The preview holds the camera, so a photo or a recording calls this first — one reader at a
    /// time on a v4l2 node, and a still grab is one reader.
    async fn stop_preview_child(&mut self) {
        let Some(preview) = self.preview.take() else {
            return;
        };
        preview.stop.store(true, Ordering::Relaxed);
        let _ = timeout(STOP_TIMEOUT, preview.task).await;
    }

    /// Keeps the preview JPEG fresh, streaming first: one `ffmpeg` holding the camera, read at 640×480 thirty
    /// times a second, its MJPEG frames written to the JPEG as they arrive. A camera that gives no frame to that
    /// at all falls back to the still grabs — the command a photo uses, which works on every camera here — and
    /// the reason it gave is kept as the state's own words, cleared by the next frame that lands.
    async fn preview_loop(
        device: PathBuf,
        path: PathBuf,
        stop: Arc<AtomicBool>,
        trouble: Arc<Mutex<Option<String>>>,
    ) {
        match Self::stream_preview(&device, &path, &stop, &trouble).await {
            // Stopped on request: the stream ran, and there is nothing left to do.
            Ok(()) => return,
            Err(err) => {
                if stop.load(Ordering::Relaxed) {
                    return;
                }
                let reason = plain(&err);
                log::warn!("camera preview: stream gave nothing ({reason}); using still grabs");
                if let Ok(mut said) = trouble.lock()
                    && said.as_deref() != Some(reason.as_str())
                {
                    *said = Some(reason);
                }
            }
        }
        Self::still_preview(&device, &path, &stop, &trouble).await;
    }

    /// The preview as one long-lived `ffmpeg`: the device is opened once, asked for 640×480 at `PREVIEW_FPS`, and
    /// the MJPEG images it writes to its standard output are written to the JPEG the page reads as they complete.
    /// Re-opening the camera for every frame — what the still-grab loop did — re-negotiated the sensor at its own
    /// size each time and, because a grab took longer than the interval, left no pause between two of them: the
    /// sensor streamed at full resolution for as long as the page was open. That was the heat.
    ///
    /// `Ok` when the preview was told to stop, `Err` with ffmpeg's own words when it produced no frame at all.
    async fn stream_preview(
        device: &Path,
        path: &Path,
        stop: &AtomicBool,
        trouble: &Mutex<Option<String>>,
    ) -> fdo::Result<()> {
        hold_steady_frame_rate(device);
        let mut command = Command::new("ffmpeg");
        command
            .args(["-hide_banner", "-loglevel", "error"])
            .args(["-f", "v4l2", "-input_format", PREVIEW_FORMAT])
            .args(["-video_size", PREVIEW_SIZE])
            .args(["-framerate", PREVIEW_FPS])
            .arg("-i")
            .arg(device)
            .args(["-an", "-vf", &format!("fps={PREVIEW_FPS}")])
            .args(["-c:v", "mjpeg", "-q:v", "6", "-f", "mjpeg", "-"])
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .kill_on_drop(true);
        // The service runs with 50 ms timer slack so its own timers bunch up. ffmpeg inherited that and its
        // 33 ms poll waited the whole slack: it wrote two frames at once every ~60 ms instead of one every
        // 33 ms. The child resets its own slack to the kernel's 50 us default (measured 30 fps, 30-41 ms apart).
        // SAFETY: prctl is async-signal-safe and only reads its integer arguments.
        unsafe {
            command.pre_exec(|| {
                libc::prctl(libc::PR_SET_TIMERSLACK, 50_000 as libc::c_ulong, 0, 0, 0);
                Ok(())
            });
        }
        let mut child = command.spawn().map_err(|err| {
            if err.kind() == std::io::ErrorKind::NotFound {
                fdo::Error::Failed("ffmpeg is missing (sudo pacman -S ffmpeg)".into())
            } else {
                fdo::Error::Failed(format!("could not run ffmpeg: {err}"))
            }
        })?;
        let mut stdout = child.stdout.take().expect("the stream's stdout is piped");
        let mut stderr = child.stderr.take().expect("the stream's stderr is piped");
        // Drained as it comes: a full pipe would stop ffmpeg instead of leaving a message for us.
        let said = Arc::new(Mutex::new(Vec::<u8>::new()));
        let sink = Arc::clone(&said);
        let drain = tokio::spawn(async move {
            let mut buf = [0u8; 4096];
            while let Ok(read) = stderr.read(&mut buf).await {
                if read == 0 {
                    break;
                }
                if let Ok(mut all) = sink.lock() {
                    all.extend_from_slice(&buf[..read]);
                }
            }
        });

        let temp = path.with_extension("stream.jpg");
        let began = std::time::Instant::now();
        let mut frames = Mjpeg::default();
        let mut written = 0usize;
        let mut buf = vec![0u8; 64 * 1024];
        while !stop.load(Ordering::Relaxed) {
            // A stream with nothing to say yet is given its grace, then the caller falls back.
            if written == 0 && began.elapsed() > STREAM_GRACE {
                break;
            }
            let read = match timeout(Duration::from_millis(400), stdout.read(&mut buf)).await {
                Err(_) => continue,
                Ok(Ok(0)) => break,
                Ok(Ok(read)) => read,
                Ok(Err(err)) => {
                    let _ = child.start_kill();
                    let _ = drain.await;
                    return Err(fdo::Error::Failed(format!(
                        "could not read the camera: {err}"
                    )));
                }
            };
            for frame in frames.push(&buf[..read]) {
                // Written beside it and renamed over it: a reader never sees half a picture.
                if fs::write(&temp, &frame).is_err() || fs::rename(&temp, path).is_err() {
                    continue;
                }
                written += 1;
                if written == 1 {
                    log::info!(
                        "camera preview: streaming {PREVIEW_SIZE} at {PREVIEW_FPS} fps, first frame {} bytes at {}",
                        frame.len(),
                        path.to_string_lossy()
                    );
                }
                if let Ok(mut note) = trouble.lock() {
                    *note = None;
                }
            }
        }
        let _ = child.start_kill();
        let _ = child.wait().await;
        let _ = drain.await;
        let _ = fs::remove_file(&temp);
        if written > 0 || stop.load(Ordering::Relaxed) {
            return Ok(());
        }
        let words = said.lock().map(|all| last_line(&all)).unwrap_or_default();
        Err(fdo::Error::Failed(format!(
            "no frame in {} s: {words}",
            STREAM_GRACE.as_secs()
        )))
    }

    /// The fallback: a still grab renamed into place, one at a time, with a real pause between them. A grab that
    /// refuses is kept as the state's own words, and cleared by the next frame that lands.
    async fn still_preview(
        device: &Path,
        path: &Path,
        stop: &AtomicBool,
        trouble: &Mutex<Option<String>>,
    ) {
        let frame = path.with_extension("grab.jpg");
        // What the camera is asked for, and what it is asked for if it will not give that: a driver that takes
        // no `mjpeg` at this size still previews, exactly as it did before the format was named. Only a refusal
        // costs the second ask, and the backoff below follows either way.
        let mut format = Some(PREVIEW_FORMAT);
        while !stop.load(Ordering::Relaxed) {
            let grabbed = match Self::grab_preview(device, &frame, format).await {
                Err(_) if format.is_some() => {
                    format = None;
                    Self::grab_preview(device, &frame, format).await
                }
                other => other,
            };
            match grabbed {
                Ok(()) => {
                    if fs::rename(&frame, path).is_ok()
                        && let Ok(mut said) = trouble.lock()
                    {
                        *said = None;
                    }
                    // A pause between grabs, waited whole: a grab takes the camera's own time (often longer than
                    // the interval itself), and counting its seconds against the pause left none at all — the
                    // sensor then streamed continuously, which is what took a machine to 90 °C.
                    nap(stop, PREVIEW_INTERVAL).await;
                }
                Err(err) => {
                    let _ = fs::remove_file(&frame);
                    let reason = plain(&err);
                    if let Ok(mut said) = trouble.lock()
                        && said.as_deref() != Some(reason.as_str())
                    {
                        // Said once per change: the page reads the state, and the journal keeps the record.
                        log::warn!("camera preview: {reason}");
                        *said = Some(reason);
                    }
                    // Nothing landed, so the backoff is waited whole: counting a refusal's own seconds against
                    // it is what made a camera that never answers a loop with no rest in it.
                    nap(stop, PREVIEW_BACKOFF).await;
                }
            }
        }
        let _ = fs::remove_file(&frame);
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

    /// The one-frame grab a photo is. Its command is built here so the tests can read what the camera is
    /// asked for, as the preview's own command is.
    fn grab_frame_command(device: &Path, path: &Path) -> Command {
        let mut command = Command::new("ffmpeg");
        command
            .args(["-hide_banner", "-loglevel", "error"])
            .args(["-f", "v4l2", "-i"])
            .arg(device)
            .args([
                "-vf",
                &format!("select=gte(t\\,{:.1})", GRAB_SETTLE.as_secs_f32()),
            ])
            .args(["-frames:v", "1", "-y"])
            .arg(path)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::piped())
            .kill_on_drop(true);
        command
    }

    /// One frame from `device` into `path`: the probe and the photo are the same
    /// command, so a node the probe accepts is one a photo can use.
    async fn grab_frame(device: &Path, path: &Path) -> fdo::Result<()> {
        let output = timeout(
            GRAB_TIMEOUT,
            Self::grab_frame_command(device, path).output(),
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
        if output.status.success() {
            if written(path) {
                return Ok(());
            }
            // Nought, and nothing in the file: this is the case that reached the page as a black preview with
            // no reason at all. It is the camera, not the page's decode, and it is said as such.
            return Err(fdo::Error::Failed(empty(&output.stderr)));
        }
        Err(fdo::Error::Failed(refusal(&output.status, &output.stderr)))
    }

    /// One frame for the fallback preview: the grab a photo is, asked for the preview's own size and downscaled
    /// inside ffmpeg, so the sensor is never read at its largest mode for a picture that is 640 wide. `format`
    /// names the camera's own format where the camera lists one (`PREVIEW_FORMAT`); `None` leaves the choice to
    /// ffmpeg, which is the driver's default — the raw one, on the camera that reported this.
    fn grab_preview_command(device: &Path, path: &Path, format: Option<&str>) -> Command {
        let mut command = Command::new("ffmpeg");
        command
            .args(["-hide_banner", "-loglevel", "error"])
            .args(["-f", "v4l2"]);
        if let Some(format) = format {
            command.args(["-input_format", format]);
        }
        command
            .args(["-video_size", PREVIEW_SIZE, "-i"])
            .arg(device)
            .args(["-frames:v", "1", "-vf", "scale=640:-2", "-q:v", "6", "-y"])
            .arg(path)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::piped())
            .kill_on_drop(true);
        command
    }

    /// Runs that grab, and answers in the camera's own words when it wrote nothing.
    async fn grab_preview(device: &Path, path: &Path, format: Option<&str>) -> fdo::Result<()> {
        let output = timeout(
            PREVIEW_GRAB_TIMEOUT,
            Self::grab_preview_command(device, path, format).output(),
        )
        .await
        .map_err(|_| {
            fdo::Error::Failed(format!(
                "the camera wrote no frame in {} s",
                PREVIEW_GRAB_TIMEOUT.as_secs()
            ))
        })?
        .map_err(|err| {
            if err.kind() == std::io::ErrorKind::NotFound {
                fdo::Error::Failed("ffmpeg is missing (sudo pacman -S ffmpeg)".into())
            } else {
                fdo::Error::Failed(format!("could not run ffmpeg: {err}"))
            }
        })?;
        if output.status.success() {
            if written(path) {
                return Ok(());
            }
            // Nought, and nothing in the file: this is the case that reached the page as a black preview with
            // no reason at all. It is the camera, not the page's decode, and it is said as such.
            return Err(fdo::Error::Failed(empty(&output.stderr)));
        }
        Err(fdo::Error::Failed(refusal(&output.status, &output.stderr)))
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
            version: env!("CARGO_PKG_VERSION").to_string(),
            available: self.device.is_some(),
            device: self
                .device
                .as_ref()
                .map(|device| device.to_string_lossy().into_owned()),
            error: self.error.clone().or_else(|| {
                self.preview
                    .as_ref()
                    .and_then(|preview| preview.trouble.lock().ok().and_then(|said| said.clone()))
            }),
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
            frame_bytes: self
                .preview_file()
                .and_then(|path| fs::metadata(path).ok())
                .map_or(0, |meta| meta.len()),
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

    /// Starts the live preview and returns the JPEG it keeps fresh. While a recording runs it refuses — the
    /// camera is busy. Called while already running it is a no-op success, returning the same path. The
    /// preview never resumes on its own; the page starts it again when it is active.
    ///
    /// The frames are still grabs with the command a photo uses, one at a time, not one long `ffmpeg` writing
    /// eight a second: a stream that opens and then delivers nothing wrote no file at all on the camera that
    /// reported this, while every photo it took worked. A grab is the one thing known to work on every camera
    /// here, so it is what the picture is made of.
    async fn start_preview(
        &mut self,
        #[zbus(signal_emitter)] emitter: SignalEmitter<'_>,
    ) -> fdo::Result<String> {
        if self.recording.is_some() {
            return Err(fdo::Error::Failed("camera busy — recording".into()));
        }
        if let Some(preview) = &self.preview {
            return Ok(preview.path.to_string_lossy().into_owned());
        }
        let device = self.probe_device().await?;
        let path = Self::preview_path();
        // Said out loud, once per ask: a preview that never appears used to leave the journal with nothing in it
        // at all, so "check the logs" answered nothing. The ask, the node, and its answer are now in there.
        log::info!("camera preview: asked, node {}", device.to_string_lossy());
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).map_err(|err| {
                fdo::Error::Failed(format!("could not make a cache folder: {err}"))
            })?;
        }
        // The last picture stays unless it is old enough to be yesterday's: a preview that is starting is not a
        // page with nothing to read, and clearing the file between two starts was what made a good picture blink
        // to black and say it had no frame. `probe_device` has already taken a full-size frame, so the node works;
        // the stream — or the still grabs behind it — fills the file from here.
        let aged = fs::metadata(&path)
            .and_then(|meta| meta.modified())
            .ok()
            .and_then(|when| when.elapsed().ok())
            .is_none_or(|age| age > FRAME_STALE);
        if aged {
            let _ = fs::remove_file(&path);
        }
        let stop = Arc::new(AtomicBool::new(false));
        let trouble = Arc::new(Mutex::new(None));
        let task = tokio::spawn(Self::preview_loop(
            device,
            path.clone(),
            Arc::clone(&stop),
            Arc::clone(&trouble),
        ));
        // What is on disk at the moment of the ask, not a frame this call took: the loop below writes the
        // pictures. Said as `on disk` because a start that logged `first frame, 0 bytes` read as a camera that had
        // answered with nothing, when it was a file that had been cleared a line earlier.
        log::info!(
            "camera preview: starting; {} bytes on disk at {}",
            fs::metadata(&path).map_or(0, |meta| meta.len()),
            path.to_string_lossy()
        );
        self.preview = Some(Preview {
            path: path.clone(),
            stop,
            trouble,
            task,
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

/// Makes the camera hold its frame rate in dim light. With `exposure_dynamic_framerate` on (the driver's
/// default), auto exposure stretched each frame to ~100 ms in a dim room, about 10 unique frames a second,
/// and ffmpeg's `fps=30` filled the gap by repeating each one. Turning the control off measured ~28 unique
/// frames a second at 640x480. A camera that does not have the control answers the ioctl with an error,
/// which is left alone.
fn hold_steady_frame_rate(device: &Path) {
    const VIDIOC_S_CTRL: libc::c_ulong = 0xC008_561C;
    const V4L2_CID_EXPOSURE_AUTO_PRIORITY: u32 = 0x009a_0903;
    #[repr(C)]
    struct V4l2Control {
        id: u32,
        value: i32,
    }
    let Ok(file) = fs::OpenOptions::new().read(true).write(true).open(device) else {
        return;
    };
    let mut control = V4l2Control {
        id: V4L2_CID_EXPOSURE_AUTO_PRIORITY,
        value: 0,
    };
    // SAFETY: VIDIOC_S_CTRL reads and writes one `struct v4l2_control`, which `V4l2Control` matches by layout.
    unsafe {
        libc::ioctl(file.as_raw_fd(), VIDIOC_S_CTRL as _, &mut control);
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

/// Complete JPEGs out of a byte stream, kept between reads: what a camera writes on a pipe is a run of
/// `FF D8 … FF D9` images with nothing between them, and a read may end anywhere inside one.
#[derive(Default)]
struct Mjpeg {
    buffer: Vec<u8>,
}

impl Mjpeg {
    /// Adds `data` and returns every image it completes, in order.
    fn push(&mut self, data: &[u8]) -> Vec<Vec<u8>> {
        self.buffer.extend_from_slice(data);
        let mut frames = Vec::new();
        loop {
            let Some(start) = marker(&self.buffer, 0xD8, 0) else {
                // Not the start of an image: keep a trailing 0xFF, which may be the first half of one.
                let keep = usize::from(self.buffer.last() == Some(&0xFF));
                let end = self.buffer.len() - keep;
                self.buffer.drain(..end);
                break;
            };
            self.buffer.drain(..start);
            let Some(end) = marker(&self.buffer, 0xD9, 2) else {
                // Half an image: the rest is the next read's.
                break;
            };
            frames.push(self.buffer.drain(..end + 2).collect());
        }
        frames
    }
}

/// Where `FF <byte>` sits in `buffer`, from `from` on.
fn marker(buffer: &[u8], byte: u8, from: usize) -> Option<usize> {
    (from..buffer.len().saturating_sub(1)).find(|&at| buffer[at] == 0xFF && buffer[at + 1] == byte)
}

/// Sleeps `total`, in slices that give up the moment the preview is told to stop. A preview torn down for a
/// photo stops the flag and then waits for this task: a dead camera's two-second backoff would otherwise hold
/// the device for both of them, and the photo waits for a camera that was only resting.
async fn nap(stop: &AtomicBool, total: Duration) {
    // Short enough that a stop is not felt, long enough that a backoff is not a spin.
    const SLICE: Duration = Duration::from_millis(100);
    let mut left = total;
    while !stop.load(Ordering::Relaxed) && !left.is_zero() {
        let step = left.min(SLICE);
        sleep(step).await;
        left -= step;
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

/// Whether a grab left a frame behind: a file, with something in it. A `ffmpeg` that exits nought having
/// written an empty file is not a preview, and calling it one is how an empty JPEG reached the page.
fn written(path: &Path) -> bool {
    fs::metadata(path).is_ok_and(|meta| meta.len() > 0)
}

/// What a grab that exited nought and left nothing has to say: ffmpeg's last line when it left one — a device
/// that gave no frame usually warns about why — and the plain fact when it did not.
fn empty(stderr: &[u8]) -> String {
    let said = last_line(stderr);
    if said == "ffmpeg could not use the camera" {
        "the camera wrote an empty frame".into()
    } else {
        format!("the camera wrote an empty frame: {said}")
    }
}

/// What a refused grab has to say: ffmpeg's own last line, or — when it went quiet — its exit status, which
/// is still something to act on. An empty message here reached the page as no message at all.
fn refusal(status: &std::process::ExitStatus, stderr: &[u8]) -> String {
    let said = last_line(stderr);
    if said == "ffmpeg could not use the camera" {
        format!("{said} ({status})")
    } else {
        said
    }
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

    /// An empty file is what reached the page as a black preview with nothing to read: `ffmpeg` exited
    /// nought having written nothing, and the daemon called it a frame.
    #[test]
    fn an_empty_file_is_not_a_frame() {
        let path = std::env::temp_dir().join("notchfolk-camera-test-empty.jpg");
        fs::write(&path, []).unwrap();
        assert!(!written(&path));
        fs::write(&path, [0xff, 0xd8, 0xff]).unwrap();
        assert!(written(&path));
        let _ = fs::remove_file(&path);
        assert!(!written(&path), "a file that is not there is not a frame");
    }

    #[test]
    fn an_empty_grab_says_why_in_ffmpegs_own_words() {
        assert_eq!(empty(b""), "the camera wrote an empty frame");
        assert_eq!(
            empty(b"[v4l2 @ 0x1] select timeout\n"),
            "the camera wrote an empty frame: select timeout"
        );
    }

    /// A camera on a pipe writes a run of JPEGs: the splitter has to find them whole, even when a read ends in
    /// the middle of one.
    #[test]
    fn the_streams_frames_are_found_whole() {
        let mut split = Mjpeg::default();
        let one = [0xFF, 0xD8, 1, 2, 3, 0xFF, 0xD9];
        let two = [0xFF, 0xD8, 9, 0xFF, 0xD9];
        let mut both = one.to_vec();
        both.extend_from_slice(&two);
        let frames = split.push(&both);
        assert_eq!(frames, vec![one.to_vec(), two.to_vec()]);
        assert!(
            split.buffer.is_empty(),
            "nothing left over from two whole images"
        );

        // Half an image, then the rest: one frame, in two reads.
        let frames = split.push(&one[..4]);
        assert!(frames.is_empty(), "a half image is not a frame");
        let frames = split.push(&one[4..]);
        assert_eq!(frames, vec![one.to_vec()]);
    }

    #[test]
    fn the_splitter_drops_what_is_not_an_image() {
        let mut split = Mjpeg::default();
        assert!(split.push(b"ffmpeg says something").is_empty());
        assert!(
            split.buffer.len() <= 1,
            "only a possible marker half is kept"
        );
        let frames = split.push(&[0xFF, 0xD8, 7, 0xFF, 0xD9]);
        assert_eq!(frames.len(), 1);
    }

    /// A photo is the camera's first frame, and the camera's auto exposure starts dark: measured on the
    /// reporting laptop, frame 1 was mean 0.012 and frame 15 was 0.125, so an immediate photo was black.
    /// The grab discards the first frames and keeps the first one after the exposure settles.
    #[test]
    fn a_photo_waits_for_the_camera_to_expose() {
        let command = CameraService::grab_frame_command(
            Path::new("/dev/video0"),
            Path::new("/tmp/photo.jpg"),
        );
        let args = arguments(&command);
        let filter = args
            .windows(2)
            .find(|pair| pair[0] == "-vf")
            .map(|pair| pair[1].as_str())
            .expect("a filter that waits for the exposure to settle");
        assert!(
            filter.starts_with("select=gte(t\\,"),
            "the grab keeps the first frame after the exposure settles, not the dark first frame: {filter}"
        );
    }

    /// A quiet `ffmpeg` left the page with no words at all: the exit status is still something to act on.
    /// The preview asks the camera for a small picture, in the camera's own compressed format: a v4l2 open that
    /// does not say takes the device's own largest mode and its own format — raw YUYV, 614 400 bytes a frame at
    /// 640x480, re-encoded to JPEG in software — and streaming that into a 640-wide JPEG is where an open camera
    /// page's heat came from.
    #[test]
    fn the_preview_asks_for_a_small_picture() {
        let command = CameraService::grab_preview_command(
            Path::new("/dev/video0"),
            Path::new("/tmp/preview.jpg"),
            Some(PREVIEW_FORMAT),
        );
        let args = arguments(&command);
        let input = args.iter().position(|arg| arg == "-i").expect("a device");
        // The format and the size are chosen before the device is opened; said after it, they are not read.
        for pair in [
            ["-input_format", PREVIEW_FORMAT],
            ["-video_size", PREVIEW_SIZE],
        ] {
            let at = args
                .iter()
                .position(|arg| arg == pair[0])
                .unwrap_or_else(|| panic!("{} is asked for", pair[0]));
            assert_eq!(args[at + 1], pair[1], "{} takes {}", pair[0], pair[1]);
            assert!(at < input, "{} comes before -i", pair[0]);
        }
        assert!(args.windows(2).any(|pair| pair == ["-vf", "scale=640:-2"]));
    }

    /// A camera that will not take the compressed format is asked plainly: naming the format is a choice made
    /// here, and not one a camera can be required to accept.
    #[test]
    fn a_grab_can_leave_the_format_to_ffmpeg() {
        let command = CameraService::grab_preview_command(
            Path::new("/dev/video0"),
            Path::new("/tmp/preview.jpg"),
            None,
        );
        let args = arguments(&command);
        assert!(!args.iter().any(|arg| arg == "-input_format"));
        assert!(
            args.windows(2)
                .any(|pair| pair == ["-video_size", PREVIEW_SIZE])
        );
    }

    #[test]
    fn a_silent_refusal_carries_its_exit_status() {
        let status = std::process::ExitStatus::default();
        assert_eq!(
            refusal(&status, b""),
            format!("ffmpeg could not use the camera ({status})")
        );
        assert_eq!(
            refusal(&status, b"[v4l2 @ 0x1] Device or resource busy\n"),
            "Device or resource busy"
        );
    }

    /// The preview asked for 3 fps and read as a slideshow, then 15 fps still juddered against the 50 ms poll;
    /// 30 fps is what the camera does at 640×480 and costs about a fifth of one core.
    #[test]
    fn the_preview_streams_at_a_smooth_rate() {
        let fps: u32 = PREVIEW_FPS
            .parse()
            .expect("a whole number of frames a second");
        assert!(
            (24..=30).contains(&fps),
            "preview at {fps} fps: below 24 still judders, above 30 only costs CPU at this camera size"
        );
    }

    /// Two things outside ffmpeg's own arguments decided whether those 30 frames arrived smoothly: the
    /// camera's low-light frame dropping (10 real frames a second, repeated three times) and the service's
    /// 50 ms timer slack, which made ffmpeg write pairs of frames every 60 ms instead of one every 33 ms.
    #[test]
    fn the_preview_stream_keeps_camera_and_child_clocks_steady() {
        let source = include_str!("camera.rs");
        assert!(
            source.contains("hold_steady_frame_rate(device);"),
            "the camera is asked to hold its frame rate before ffmpeg opens it"
        );
        assert!(
            source.contains("libc::PR_SET_TIMERSLACK, 50_000"),
            "ffmpeg gets the kernel's 50 us timer slack, not the service's 50 ms"
        );
        assert!(
            source.contains("V4L2_CID_EXPOSURE_AUTO_PRIORITY: u32 = 0x009a_0903"),
            "the control is exposure_dynamic_framerate, disabled by writing 0"
        );
        hold_steady_frame_rate(Path::new("/dev/not-a-camera"));
    }
}
